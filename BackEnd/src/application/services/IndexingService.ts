/**
 * IndexingService - orchestrates the document indexing pipeline:
 *   Document → Chunking → Embedding → Storage
 */

import { randomUUID } from "node:crypto";
import { PostgresClient } from "../../infrastructure/database/PostgresClient";
import { EmbeddingService } from "../../adapters/ai/EmbeddingService";

export interface IndexInfo {
  id: string;
  name: string;
  description: string;
  embedding_model: string;
  chunk_size: number;
  chunk_overlap: number;
  status: string;
  doc_count: number;
  chunk_count: number;
  created_at: string;
}

export interface SearchResult {
  chunk_id: string;
  document_id: string;
  document_title: string;
  chunk_text: string;
  chunk_order: number;
  score: number;
}

export class IndexingService {
  private embedding: EmbeddingService;

  constructor(private readonly db: PostgresClient) {
    this.embedding = new EmbeddingService(db);
  }

  // ── Index CRUD ──

  async createIndex(name: string, description?: string, chunkSize?: number, chunkOverlap?: number): Promise<IndexInfo> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO knowledge_indices (id, name, description, chunk_size, chunk_overlap) VALUES ($1, $2, $3, $4, $5)`,
      [id, name, description ?? "", chunkSize ?? 500, chunkOverlap ?? 50],
    );
    return {
      id, name, description: description ?? "",
      embedding_model: "text-embedding-3-small",
      chunk_size: chunkSize ?? 500,
      chunk_overlap: chunkOverlap ?? 50,
      status: "ACTIVE", doc_count: 0, chunk_count: 0,
      created_at: new Date().toISOString(),
    };
  }

  async listIndices(): Promise<IndexInfo[]> {
    const { rows } = await this.db.query(
      `SELECT ki.*,
              COALESCE(d.cnt, 0) AS doc_count,
              COALESCE(c.cnt, 0) AS chunk_count
       FROM knowledge_indices ki
       LEFT JOIN (SELECT index_id, COUNT(*) AS cnt FROM knowledge_documents WHERE index_id IS NOT NULL GROUP BY index_id) d ON d.index_id = ki.id
       LEFT JOIN (SELECT index_id, COUNT(*) AS cnt FROM knowledge_chunks GROUP BY index_id) c ON c.index_id = ki.id
       ORDER BY ki.created_at DESC`,
    );
    return rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? "",
      embedding_model: r.embedding_model,
      chunk_size: r.chunk_size,
      chunk_overlap: r.chunk_overlap,
      status: r.status,
      doc_count: Number(r.doc_count),
      chunk_count: Number(r.chunk_count),
      created_at: new Date(r.created_at).toISOString(),
    }));
  }

  async deleteIndex(id: string): Promise<void> {
    await this.db.query(`DELETE FROM knowledge_chunks WHERE index_id = $1`, [id]);
    await this.db.query(`UPDATE knowledge_documents SET index_id = NULL, status = 'UPLOADED', chunk_count = 0 WHERE index_id = $1`, [id]);
    await this.db.query(`DELETE FROM knowledge_indices WHERE id = $1`, [id]);
  }

  // ── Indexing Pipeline ──

  async indexDocument(documentId: string, indexId: string): Promise<{ chunks: number; status: string }> {
    // 1. Get document
    const { rows: docs } = await this.db.query(
      `SELECT id, title, content_text, status FROM knowledge_documents WHERE id = $1`,
      [documentId],
    );
    if (docs.length === 0) throw new Error(`Document ${documentId} not found`);
    const doc = docs[0];

    if (!doc.content_text || doc.content_text.trim().length === 0) {
      throw new Error("Document has no content to index. Upload content first.");
    }

    // 2. Get index config
    const { rows: indices } = await this.db.query(
      `SELECT chunk_size, chunk_overlap FROM knowledge_indices WHERE id = $1`,
      [indexId],
    );
    if (indices.length === 0) throw new Error(`Index ${indexId} not found`);
    const idx = indices[0];

    // 3. Update status to INDEXING
    await this.db.query(
      `UPDATE knowledge_documents SET status = 'INDEXING', index_id = $1, error_message = NULL WHERE id = $2`,
      [indexId, documentId],
    );

    try {
      // 4. Remove old chunks for this doc
      await this.db.query(`DELETE FROM knowledge_chunks WHERE document_id = $1`, [documentId]);

      // 5. Split into chunks
      const chunks = this.embedding.splitIntoChunks(doc.content_text, idx.chunk_size, idx.chunk_overlap);

      if (chunks.length === 0) {
        await this.db.query(
          `UPDATE knowledge_documents SET status = 'ERROR', error_message = 'No chunks generated from content' WHERE id = $1`,
          [documentId],
        );
        return { chunks: 0, status: "ERROR" };
      }

      // 6. Generate embeddings
      const embeddings = await this.embedding.embed(chunks);

      // 7. Store chunks with embeddings
      for (let i = 0; i < embeddings.length; i++) {
        const e = embeddings[i];
        await this.db.query(
          `INSERT INTO knowledge_chunks (id, document_id, index_id, chunk_order, chunk_text, token_count, embedding)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [randomUUID(), documentId, indexId, i, e.text, e.tokenCount, JSON.stringify(e.embedding)],
        );
      }

      // 8. Update document status
      await this.db.query(
        `UPDATE knowledge_documents SET status = 'INDEXED', chunk_count = $1 WHERE id = $2`,
        [embeddings.length, documentId],
      );

      return { chunks: embeddings.length, status: "INDEXED" };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      await this.db.query(
        `UPDATE knowledge_documents SET status = 'ERROR', error_message = $1 WHERE id = $2`,
        [message, documentId],
      );
      throw err;
    }
  }

  // ── Semantic Search ──

  async search(query: string, indexId?: string, topK: number = 5): Promise<SearchResult[]> {
    // 1. Embed the query
    const [queryEmbedding] = await this.embedding.embed([query]);

    // 2. Load all chunks (for the given index or all)
    let sql = `SELECT kc.id, kc.document_id, kc.chunk_text, kc.chunk_order, kc.embedding, kd.title AS document_title
               FROM knowledge_chunks kc
               JOIN knowledge_documents kd ON kd.id = kc.document_id`;
    const params: unknown[] = [];
    if (indexId) {
      sql += ` WHERE kc.index_id = $1`;
      params.push(indexId);
    }
    const { rows } = await this.db.query(sql, params);

    // 3. Compute cosine similarity for each chunk
    const scored: SearchResult[] = rows.map((row: any) => {
      const chunkEmbedding: number[] = typeof row.embedding === "string" ? JSON.parse(row.embedding) : row.embedding;
      const score = EmbeddingService.cosineSimilarity(queryEmbedding.embedding, chunkEmbedding);
      return {
        chunk_id: row.id,
        document_id: row.document_id,
        document_title: row.document_title,
        chunk_text: row.chunk_text,
        chunk_order: row.chunk_order,
        score,
      };
    });

    // 4. Sort by score descending, return top K
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  // ── Stats ──

  async getStats(): Promise<{
    totalIndices: number;
    totalDocuments: number;
    indexedDocuments: number;
    pendingDocuments: number;
    totalChunks: number;
    errorDocuments: number;
  }> {
    const results = await Promise.all([
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_indices`),
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents`),
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents WHERE status = 'INDEXED'`),
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents WHERE status = 'UPLOADED'`),
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_chunks`),
      this.db.query(`SELECT COUNT(*) AS cnt FROM knowledge_documents WHERE status = 'ERROR'`),
    ]);
    return {
      totalIndices: Number(results[0].rows[0].cnt),
      totalDocuments: Number(results[1].rows[0].cnt),
      indexedDocuments: Number(results[2].rows[0].cnt),
      pendingDocuments: Number(results[3].rows[0].cnt),
      totalChunks: Number(results[4].rows[0].cnt),
      errorDocuments: Number(results[5].rows[0].cnt),
    };
  }
}

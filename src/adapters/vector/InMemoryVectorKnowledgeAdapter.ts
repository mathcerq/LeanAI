import { VectorKnowledgePort } from "../../ports/integrations";

export class InMemoryVectorKnowledgeAdapter implements VectorKnowledgePort {
  private readonly items = new Map<string, { title: string; content: string; source?: string }>();

  async upsertKnowledgeItem(input: {
    id: string;
    title: string;
    content: string;
    source?: string;
  }): Promise<void> {
    this.items.set(input.id, {
      title: input.title,
      content: input.content,
      source: input.source,
    });
  }

  listIndexedIds(): string[] {
    return [...this.items.keys()];
  }
}

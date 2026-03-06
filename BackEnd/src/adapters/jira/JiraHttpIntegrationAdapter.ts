import { JiraIntegrationPort } from "../../ports/integrations";

interface JiraHttpIntegrationAdapterOptions {
  baseUrl: string;
  projectKey: string;
  email: string;
  apiToken: string;
  timeoutMs?: number;
}

export class JiraHttpIntegrationAdapter implements JiraIntegrationPort {
  private readonly timeoutMs: number;

  constructor(private readonly options: JiraHttpIntegrationAdapterOptions) {
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  private authHeader(): string {
    const value = Buffer.from(`${this.options.email}:${this.options.apiToken}`, "utf8").toString("base64");
    return `Basic ${value}`;
  }

  private async createIssue(input: {
    summary: string;
    description: string;
    issueType: "Epic" | "Story";
    parentKey?: string;
  }): Promise<{ key: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const body: Record<string, unknown> = {
        fields: {
          project: { key: this.options.projectKey },
          summary: input.summary,
          description: input.description,
          issuetype: { name: input.issueType },
        },
      };
      if (input.parentKey) {
        (body.fields as Record<string, unknown>).parent = { key: input.parentKey };
      }

      const response = await fetch(`${this.options.baseUrl.replace(/\/+$/, "")}/rest/api/3/issue`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          authorization: this.authHeader(),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`jira issue creation failed with status ${response.status}`);
      const payload = (await response.json()) as { key: string };
      return { key: payload.key };
    } finally {
      clearTimeout(timeout);
    }
  }

  async createEpic(input: {
    epicId: string;
    title: string;
    description?: string;
  }): Promise<{ externalId: string }> {
    const issue = await this.createIssue({
      summary: input.title,
      description: input.description ?? "",
      issueType: "Epic",
    });
    return { externalId: issue.key };
  }

  async createStories(input: {
    epicId: string;
    initiativeId?: string;
    parentExternalId?: string;
  }): Promise<{ storyIds: string[] }> {
    const initiativeLabel = input.initiativeId ? ` for initiative ${input.initiativeId}` : "";
    const created = await Promise.all([
      this.createIssue({
        summary: `Discovery story${initiativeLabel}`,
        description: `Generated story for epic ${input.epicId}`,
        issueType: "Story",
        parentKey: input.parentExternalId,
      }),
      this.createIssue({
        summary: `Delivery story${initiativeLabel}`,
        description: `Generated story for epic ${input.epicId}`,
        issueType: "Story",
        parentKey: input.parentExternalId,
      }),
    ]);
    return { storyIds: created.map((item) => item.key) };
  }
}

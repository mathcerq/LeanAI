import { EventBusPort } from "../../ports/integrations";

interface WebhookEventBusAdapterOptions {
  endpoint: string;
  authToken?: string;
  timeoutMs?: number;
}

export class WebhookEventBusAdapter implements EventBusPort {
  private readonly timeoutMs: number;

  constructor(private readonly options: WebhookEventBusAdapterOptions) {
    this.timeoutMs = options.timeoutMs ?? 10000;
  }

  async publishEvent<TPayload>(event: {
    name: string;
    occurredAt: string;
    payload: TPayload;
  }): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (this.options.authToken) {
        headers.authorization = `Bearer ${this.options.authToken}`;
      }

      const response = await fetch(this.options.endpoint, {
        method: "POST",
        signal: controller.signal,
        headers,
        body: JSON.stringify(event),
      });
      if (!response.ok) {
        throw new Error(`event webhook failed with status ${response.status}`);
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}

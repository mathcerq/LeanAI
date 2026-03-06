import { ClockPort, IdGenerator } from "../../ports/integrations";

export class SystemClockAdapter implements ClockPort {
  nowIso(): string {
    return new Date().toISOString();
  }
}

export class IncrementalIdGenerator implements IdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `00000000-0000-0000-0000-${String(this.counter).padStart(12, "0")}`;
  }
}

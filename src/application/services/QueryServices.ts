import { EpicRepositoryPort, InitiativeRepositoryPort } from "../../ports/repositories";
import { Epic, UUID } from "../../domain/epic/types";
import { Initiative } from "../../domain/initiative/types";

export class EpicQueryService {
  constructor(private readonly epics: EpicRepositoryPort) {}

  async listEpics(): Promise<Epic[]> {
    return this.epics.listEpics();
  }

  async getEpicById(id: UUID): Promise<Epic | null> {
    return this.epics.getEpicById(id);
  }
}

export class InitiativeBoardQueryService {
  constructor(private readonly initiatives: InitiativeRepositoryPort) {}

  async listInitiatives(): Promise<Initiative[]> {
    return this.initiatives.listInitiatives();
  }
}

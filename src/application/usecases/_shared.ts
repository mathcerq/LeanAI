import { Epic, EpicStage } from "../../domain/epic/types";
import { AppError, AppErrorCode } from "../errors";

export const assert = (
  condition: unknown,
  message: string,
  code: AppErrorCode = "VALIDATION_ERROR",
): asserts condition => {
  if (!condition) {
    throw new AppError(message, { code });
  }
};

export const moveEpicStage = (epic: Epic, to: EpicStage, updatedAt: string): Epic => ({
  ...epic,
  stage: to,
  updatedAt,
});

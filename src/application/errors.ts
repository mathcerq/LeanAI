export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "INTERNAL_ERROR";

const defaultStatusByCode: Record<AppErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  FORBIDDEN: 403,
  UNAUTHORIZED: 401,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;

  constructor(
    message: string,
    options?: {
      code?: AppErrorCode;
      status?: number;
      cause?: unknown;
    },
  ) {
    super(message);
    this.name = "AppError";
    this.code = options?.code ?? "VALIDATION_ERROR";
    this.status = options?.status ?? defaultStatusByCode[this.code];
    if (options?.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;

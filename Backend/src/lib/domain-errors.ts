import { AppError } from "@/lib/app-error";
import { ERROR_CODES } from "@/types/api";

/** Stable, documented domain error constructors (409 / 503 contracts shared with the frontend). */
export const domainErrors = {
  idempotencyKeyReused(): AppError {
    return new AppError(
      "Idempotency key was already used with a different request",
      409,
      ERROR_CODES.IDEMPOTENCY_KEY_REUSED,
    );
  },
  idempotencyInProgress(): AppError {
    return new AppError(
      "A request with this idempotency key is still being processed",
      409,
      ERROR_CODES.IDEMPOTENCY_IN_PROGRESS,
    );
  },
  versionConflict(entity: string): AppError {
    return new AppError(
      `${entity} was changed by someone else. Reload and try again.`,
      409,
      ERROR_CODES.VERSION_CONFLICT,
    );
  },
  outOfStock(title: string): AppError {
    return new AppError(`Insufficient stock for ${title}`, 409, ERROR_CODES.OUT_OF_STOCK, [
      { field: "items", message: `Insufficient stock for ${title}` },
    ]);
  },
  invalidTransition(from: string, to: string): AppError {
    return new AppError(
      `Order cannot move from ${from} to ${to}`,
      409,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      [{ field: "status", message: "Invalid status transition" }],
    );
  },
  unavailable(message = "Service temporarily unavailable"): AppError {
    return new AppError(message, 503, ERROR_CODES.SERVICE_UNAVAILABLE);
  },
};

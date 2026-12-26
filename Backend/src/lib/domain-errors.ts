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
  /** `stock` is what was left just before the attempt; a competing order may have taken more since. */
  outOfStock(title: string, stock: number): AppError {
    const message = stock < 1 ? `${title} is sold out.` : `There is not enough stock of ${title}. Lower the quantity in your bag.`;
    return new AppError(message, 409, ERROR_CODES.OUT_OF_STOCK, [{ field: "items", message }]);
  },
  priceChanged(total: string): AppError {
    return new AppError(`The total of this order is now ${total}.`, 409, ERROR_CODES.PRICE_CHANGED);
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

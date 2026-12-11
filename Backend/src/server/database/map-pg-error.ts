import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import { logger } from "@/lib/logger";
import { ERROR_CODES } from "@/types/api";

type PgLikeError = {
  code?: string | undefined;
  constraint?: string | undefined;
  column?: string | undefined;
  detail?: string | undefined;
  message?: string | undefined;
};

/** Lock wait / statement deadline / admin shutdown / too many connections. */
const UNAVAILABLE_SQLSTATES = new Set(["55P03", "57014", "57P01", "57P02", "57P03", "53300"]);

/** pg-pool and socket failures carry no SQLSTATE; recognise them by message. */
const CONNECTION_FAILURE = /timeout exceeded when trying to connect|Connection terminated|ECONNREFUSED|ECONNRESET/i;

function constraintHint(constraint: string | undefined): string {
  switch (constraint) {
    case "product_categories_check":
      return "One or more product categories are not allowed";
    case "product_category_check":
      return "Primary category is not allowed";
    case "product_tile_color_check":
      return "Card backdrop must be a #RRGGBB color";
    case "product_glow_color_check":
    case "product_category_glow_color_check":
      return "Glow colour must be a #RRGGBB color";
    case "product_glow_custom_color_check":
    case "product_category_glow_custom_color_check":
      return "Pick a glow colour for a custom glow";
    default:
      return constraint ? `Constraint failed (${constraint})` : "Constraint failed";
  }
}

export function mapPgError(error: unknown): never {
  const pg = typeof error === "object" && error ? (error as PgLikeError) : ({} as PgLikeError);
  const code = String(pg.code ?? "");
  if (code === "23505") {
    throw AppError.conflict("Resource already exists");
  }
  if (code === "23503") {
    throw new AppError("Related record is invalid", 422, ERROR_CODES.UNPROCESSABLE);
  }
  if (code === "23514" || code === "23502") {
    logger.warn(
      { code, constraint: pg.constraint, column: pg.column, detail: pg.detail, message: pg.message },
      "Postgres constraint rejected write",
    );
    throw AppError.validation([{ field: pg.column || "body", message: constraintHint(pg.constraint) }]);
  }
  if (code === "40001" || code === "40P01") {
    logger.warn({ code }, "Transaction aborted by concurrent update");
    throw domainErrors.unavailable("The request conflicted with a concurrent update. Please retry.");
  }
  if (UNAVAILABLE_SQLSTATES.has(code) || (!code && CONNECTION_FAILURE.test(String(pg.message ?? "")))) {
    logger.error({ code, message: pg.message }, "Database unavailable");
    throw domainErrors.unavailable();
  }
  throw error;
}

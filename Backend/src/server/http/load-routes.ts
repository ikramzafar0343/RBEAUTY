import { AppError } from "@/lib/app-error";
import type { RequestContext } from "@/server/http/respond";
import type { RateLimitPolicy } from "@/server/middleware/rate-limit";

/**
 * Route model shared by every handler module and the explicit registry in routes.ts.
 * Handler files export `definition` (method + path) and `handler`; nothing is discovered
 * from the filesystem — only routes listed in routes.ts are served.
 */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type RouteDefinition = {
  readonly method: HttpMethod;
  readonly path: string;
};

export type RouteHandler = (ctx: RequestContext) => Promise<unknown>;

export type RouteModule = {
  readonly definition: RouteDefinition;
  readonly handler: RouteHandler;
};

export const DEFAULT_MAX_BODY_BYTES = 256 * 1024;

export type RouteOptions = {
  /** "hmac" (default): only the signed Next BFF may call it. "public": probes, no signature. */
  readonly auth?: "hmac" | "public";
  /** Route-specific per-IP policy, applied before the body is read (in addition to "signed"). */
  readonly rateLimit?: RateLimitPolicy;
  /** Request body cap; defaults to DEFAULT_MAX_BODY_BYTES. Larger only for upload contracts. */
  readonly maxBodyBytes?: number;
  /** Status for a plain (non-HttpResult) handler return value. Defaults to 200. */
  readonly successStatus?: 200 | 201;
  readonly cacheControl?: string;
  /** Count failures in rbeauty_checkout_failures_total{stage="request"}. */
  readonly checkoutMetric?: boolean;
};

export type RegisteredRoute = RouteModule & { readonly options: RouteOptions };

export type CompiledRoute = RegisteredRoute & {
  readonly method: HttpMethod;
  readonly path: string;
  readonly pattern: RegExp;
  readonly paramNames: readonly string[];
};

export function registerRoute(module: RouteModule, options: RouteOptions = {}): RegisteredRoute {
  return { definition: module.definition, handler: module.handler, options };
}

function compilePath(routePath: string): { pattern: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const source = routePath
    .split("/")
    .map((segment) => {
      const param = /^:([A-Za-z0-9_]+)$/.exec(segment);
      if (param?.[1]) {
        paramNames.push(param[1]);
        return "([^/]+)";
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { pattern: new RegExp(`^${source}/?$`), paramNames };
}

/** Static paths win over parameterised ones; duplicates are a startup error. */
export function compileRoutes(routes: readonly RegisteredRoute[]): CompiledRoute[] {
  const seen = new Set<string>();
  const compiled = routes.map((route) => {
    const key = `${route.definition.method} ${route.definition.path}`;
    if (seen.has(key)) {
      throw new Error(`Duplicate route registration: ${key}`);
    }
    seen.add(key);
    return { ...route, method: route.definition.method, path: route.definition.path, ...compilePath(route.definition.path) };
  });
  return compiled.sort((left, right) => {
    if (left.paramNames.length !== right.paramNames.length) {
      return left.paramNames.length - right.paramNames.length;
    }
    return right.path.length - left.path.length;
  });
}

function decodeParam(name: string, raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw AppError.validation([{ field: name, message: "Malformed URL parameter" }]);
  }
}

export type RouteMatch =
  | { readonly kind: "matched"; readonly route: CompiledRoute; readonly params: Record<string, string> }
  | { readonly kind: "method-not-allowed"; readonly allow: readonly HttpMethod[] }
  | { readonly kind: "not-found" };

export function matchRoute(routes: readonly CompiledRoute[], method: string, pathname: string): RouteMatch {
  const allow: HttpMethod[] = [];
  for (const route of routes) {
    const matched = route.pattern.exec(pathname);
    if (!matched) {
      continue;
    }
    if (route.method !== method) {
      allow.push(route.method);
      continue;
    }
    const params: Record<string, string> = {};
    route.paramNames.forEach((name, index) => {
      params[name] = decodeParam(name, matched[index + 1] ?? "");
    });
    return { kind: "matched", route, params };
  }
  return allow.length > 0 ? { kind: "method-not-allowed", allow } : { kind: "not-found" };
}

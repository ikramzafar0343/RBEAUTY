import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Static check of the explicit registry (no imports, so no env/DB needed): every handler
 * file under src/server/api is imported by routes.ts, passed to registerRoute(), and
 * documented in Backend/openapi.json.
 */
const httpDir = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.resolve(httpDir, "../api");
const registry = readFileSync(path.join(httpDir, "routes.ts"), "utf8");
const openapi = JSON.parse(readFileSync(path.resolve(httpDir, "../../../openapi.json"), "utf8")) as {
  paths: Record<string, Record<string, unknown>>;
};

function handlerFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return handlerFiles(full);
    }
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [full] : [];
  });
}

function importedAs(modulePath: string): string | undefined {
  const escaped = modulePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`import \\* as (\\w+) from "${escaped}";`).exec(registry)?.[1];
}

describe("route registry", () => {
  const files = handlerFiles(apiDir);

  it("finds handler files", () => {
    assert.ok(files.length > 10);
  });

  for (const file of files) {
    const modulePath = `@/server/api/${path.relative(apiDir, file).replace(/\\/g, "/").replace(/\.ts$/, "")}`;
    it(`registers ${modulePath}`, () => {
      const source = readFileSync(file, "utf8");
      assert.match(source, /export const definition: RouteDefinition/, `${modulePath} must export a definition`);
      assert.match(source, /export async function handler\(/, `${modulePath} must export a handler`);
      const alias = importedAs(modulePath);
      assert.ok(alias, `${modulePath} is not imported in routes.ts`);
      assert.match(registry, new RegExp(`registerRoute\\(${alias}[,)]`), `${modulePath} is imported but not registered`);
      const method = /method: "([A-Z]+)"/.exec(source)?.[1]?.toLowerCase() ?? "";
      const routePath = (/path: "([^"]+)"/.exec(source)?.[1] ?? "").replace(/:(\w+)/g, "{$1}");
      assert.ok(openapi.paths[routePath]?.[method], `${method.toUpperCase()} ${routePath} is missing from openapi.json`);
    });
  }
});

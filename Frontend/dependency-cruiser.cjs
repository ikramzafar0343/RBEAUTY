/**
 * Import-boundary rules (rules §3). Run with `npm run check:boundaries`.
 * Direction: app → features → shared (src/lib, src/components, src/constants, src/schemas, src/types).
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      comment: "Dependency cycles make initialisation order and boundaries unpredictable.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-feature-to-feature",
      comment:
        "Features compose only through shared modules or in src/app; never import another feature. " +
        "Narrow exception (rules §3): a feature's exported Server Action entry point (actions.ts).",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/([^/]+)/", pathNot: ["^src/features/$1/", "^src/features/[^/]+/actions\\.ts$"] },
    },
    {
      name: "no-shared-to-feature-or-app",
      comment: "Shared code (lib, components, constants, schemas, types) must not depend on features or routes.",
      severity: "error",
      from: { path: "^src/(lib|components|constants|schemas|types)/" },
      to: { path: "^src/(features|app)/" },
    },
    {
      name: "no-feature-to-app",
      comment: "Features must not import route files.",
      severity: "error",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "\\.test\\.ts$" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};

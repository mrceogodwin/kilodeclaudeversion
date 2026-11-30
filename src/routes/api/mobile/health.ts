import { createFileRoute } from "@tanstack/react-router";
import { neonStorageIsConfigured } from "@/lib/neon-storage.server";

/**
 * Mobile readiness probe. It reports required configuration only and never
 * returns credential values.
 */
function configured(...names: string[]) {
  return names.some((name) => Boolean(process.env[name]?.trim()));
}

export const Route = createFileRoute("/api/mobile/health")({
  server: {
    handlers: {
      GET: async () => {
        const database = configured("DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL", "NEON_DATABASE_URL");
        const authEnabled = process.env.VITE_AUTH_ENABLED?.trim() !== "false";
        const productionAuth =
          configured("BETTER_AUTH_URL") &&
          configured("GROK_AUTH_ISSUER") &&
          configured("GROK_AUTH_CLIENT_ID") &&
          configured("GROK_AUTH_CLIENT_SECRET");
        const storage = neonStorageIsConfigured();
        const ready = database && authEnabled && productionAuth;

        return Response.json(
          {
            ok: true,
            ready,
            service: "kilode-mobile-bridge",
            version: 2,
            checks: {
              http: true,
              database: database ? "configured" : "missing",
              auth: !authEnabled ? "disabled" : productionAuth ? "configured" : "production_credentials_missing",
              mediaStorage: storage ? "neon_object_storage_configured" : "neon_object_storage_missing",
            },
            ts: Date.now(),
          },
          { status: ready ? 200 : 503 },
        );
      },
    },
  },
});

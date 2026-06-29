// aidev-admin — tunn push-adapter for Deno edge functions (observability).
// Pushar en trace per LLM-anrop till aidev-admin (/api/ingest), taggad med project.
// Fail-silent: observability far ALDRIG krascha en funktion. waitUntil haller
// isolatet vid liv tills pushen kommit fram (annars kan svaret kapa den).
//
// Konfig via Deno-env (supabase secrets / --env-file):
//   AIDEV_INGEST_KEY  (kravs; ingen nyckel -> no-op)
//   AIDEV_ENDPOINT    (valfri, default http://localhost:5007)
//   AIDEV_PROJECT     (valfri, default "produlog")

export function traceLLM(record: Record<string, unknown>): void {
  const key = Deno.env.get("AIDEV_INGEST_KEY");
  if (!key) return;
  const endpoint = Deno.env.get("AIDEV_ENDPOINT") || "http://localhost:5007";
  const project = Deno.env.get("AIDEV_PROJECT") || "produlog";
  try {
    const p = fetch(`${endpoint}/api/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-ingest-key": key },
      body: JSON.stringify({ project, ...record }),
    }).catch(() => {});
    // Supabase/Deno: hall funktionen vid liv tills pushen klar; annars fire-and-forget.
    (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil?.(p);
  } catch { /* fail-silent */ }
}

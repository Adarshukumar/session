const base = (process.env.BASE_URL ?? "").replace(/\/$/, "");
const expected = process.env.EXPECTED_BUILD_REVISION;
if (!base || !expected) throw new Error("BASE_URL and EXPECTED_BUILD_REVISION are required");
const deadline = Date.now() + 8 * 60 * 1000;
let observed = "no response";
while (Date.now() < deadline) {
  try {
    const response = await fetch(`${base}/api/capabilities?revision=${encodeURIComponent(expected)}&attempt=${Date.now()}`, { cache: "no-store" });
    if (response.ok) {
      const body = await response.json();
      observed = body.buildRevision || "an older deployment without a revision";
      if (body.buildRevision === expected) {
        console.log(`Production is serving the tested revision ${expected}`);
        process.exit(0);
      }
    } else observed = `HTTP ${response.status}`;
  } catch (error) {
    observed = error instanceof Error ? error.message : String(error);
  }
  console.log(`Waiting for production revision ${expected.slice(0, 12)}; currently ${observed}`);
  await new Promise((resolve) => setTimeout(resolve, 15_000));
}
throw new Error(`Production did not serve ${expected}; last observation: ${observed}`);

// Next runs this once when the server starts, in dev and in production.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { careerOpsRoot } = await import("@/lib/career-ops");
      const { createFirstRunFiles } = await import("@/lib/first-run-files");
      createFirstRunFiles(careerOpsRoot());
    } catch (err) {
      // The app works without them (each is also created on first save), so still start.
      console.error(`career-ops web: could not create the starting data files: ${(err as Error).message}`);
    }
  }
}

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureHandoversFile } = await import("@/lib/storage");
    await ensureHandoversFile();
  }
}

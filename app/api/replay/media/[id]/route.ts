import { readStoredRecording } from "@/lib/replay-store";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const pathname = decodeURIComponent(id);
  if (!pathname.startsWith("replays/")) return new Response("Not found", { status: 404 });
  const file = await readStoredRecording(pathname);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "video/mp4",
      "Cache-Control": "private, max-age=60",
    },
  });
}

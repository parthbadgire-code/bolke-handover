import { NextRequest } from "next/server";
import { getRequestUser, unauthorizedResponse } from "@/lib/auth";
import { onHandoverEvent } from "@/lib/events-bus";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getRequestUser(req);
  if (!user) return unauthorizedResponse();

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendRaw = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream closed
        }
      };

      sendRaw(
        `event: ready\ndata: ${JSON.stringify({ connected: true, userId: user.id })}\n\n`
      );

      const unsubscribe = onHandoverEvent((ev) => {
        sendRaw(`data: ${JSON.stringify(ev)}\n\n`);
      });

      const keepalive = setInterval(() => {
        sendRaw(`: ping ${Date.now()}\n\n`);
      }, 20000);

      cleanup = () => {
        clearInterval(keepalive);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener("abort", () => {
        cleanup?.();
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

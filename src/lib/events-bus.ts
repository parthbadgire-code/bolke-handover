import { EventEmitter } from "node:events";

export interface HandoverRealtimeEvent {
  type: "created" | "updated" | "deleted" | "cleared" | "reset";
  handoverId?: string;
  actor?: string;
  timestamp: string;
}

const g = globalThis as unknown as {
  __bolkeEventBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!g.__bolkeEventBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    g.__bolkeEventBus = emitter;
  }
  return g.__bolkeEventBus;
}

export function emitHandoverEvent(
  event: Omit<HandoverRealtimeEvent, "timestamp"> & { timestamp?: string }
): void {
  const payload: HandoverRealtimeEvent = {
    ...event,
    timestamp: event.timestamp || new Date().toISOString(),
  };
  getBus().emit("handover", payload);
}

export function onHandoverEvent(
  listener: (event: HandoverRealtimeEvent) => void
): () => void {
  const bus = getBus();
  bus.on("handover", listener);
  return () => {
    bus.off("handover", listener);
  };
}

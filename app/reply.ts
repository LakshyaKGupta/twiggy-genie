import type { Reply } from "@/lib/agent/turn";
import { checkResponse } from "./client-api";

export type Turn = Reply & { id: string; thread: string };
type Event = { type: "text"; text: string } | { type: "done"; reply: Turn } | { type: "error"; error: string };

export async function readTurn(response: Response, onText: (text: string) => void): Promise<Turn> {
  await checkResponse(response);
  if (!response.headers.get("content-type")?.includes("application/x-ndjson")) return response.json();
  if (!response.body) throw new Error("Genie returned an empty response.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let completed: Turn | undefined;
  function consume(line: string) {
    if (!line.trim()) return;
    const event: Event = JSON.parse(line);
    if (event.type === "text") onText(event.text);
    if (event.type === "done") completed = event.reply;
    if (event.type === "error") throw new Error(event.error);
  }
  try {
    while (!completed) {
      const item = await reader.read();
      if (item.done) break;
      const lines = (buffer + item.value).split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(consume);
    }
    if (!completed) consume(buffer);
  } finally {
    reader.releaseLock();
  }
  if (!completed) throw new Error("The reply was interrupted. Review your cart before trying again.");
  return completed;
}

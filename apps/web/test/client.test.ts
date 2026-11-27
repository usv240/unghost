// Engine client example tests (spec 04 task 2.5): init is sent once, and one check runs at a time.
// Validates: 04:1.10. A stand-in worker object records what the client posts and answers as the
// worker protocol of design.md "Data models" does; no Pyodide is involved here.
import { describe, expect, test } from "vitest";
import { EngineClient } from "../src/engine/client.ts";

type Listener = (event: { data: unknown }) => void;

class RecordingWorker {
  readonly posted: { type: string; id?: string }[] = [];
  private listeners: Listener[] = [];
  addEventListener(type: string, listener: Listener): void {
    if (type === "message") this.listeners.push(listener);
  }
  postMessage(message: { type: string; id?: string }): void {
    this.posted.push(message);
  }
  terminate(): void {}
  reply(data: unknown): void {
    for (const l of this.listeners) l({ data });
  }
}

function client(): { c: EngineClient; w: RecordingWorker; progress: unknown[] } {
  const w = new RecordingWorker();
  const progress: unknown[] = [];
  const c = new EngineClient({ createWorker: () => w as unknown as Worker, onProgress: (m) => progress.push(m) });
  return { c, w, progress };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("EngineClient", () => {
  test("sends init once and resolves with the first ready, passing progress on", async () => {
    const { c, w, progress } = client();
    const a = c.init();
    const b = c.init();
    expect(w.posted).toEqual([{ type: "init" }]);
    w.reply({ type: "progress", loadedBytes: 1, totalBytes: 2 });
    w.reply({ type: "ready" });
    expect(await a).toEqual({ type: "ready" });
    expect(await b).toEqual({ type: "ready" });
    expect(progress).toEqual([{ type: "progress", loadedBytes: 1, totalBytes: 2 }]);
  });

  test("posts the second check only after the first one's result", async () => {
    const { c, w } = client();
    void c.init();
    w.reply({ type: "ready" });
    const first = c.check("records-match", {}, false);
    const second = c.check("pasted", {}, true);
    await flush();
    expect(w.posted.filter((m) => m.type === "check").map((m) => m.id)).toEqual(["records-match"]);
    expect(c.busy).toBe(true);
    w.reply({ type: "result", id: "records-match", result: {}, evidenceLines: [] });
    expect(await first).toMatchObject({ type: "result", id: "records-match" });
    await flush();
    expect(w.posted.filter((m) => m.type === "check").map((m) => m.id)).toEqual(["records-match", "pasted"]);
    w.reply({ type: "checkError", id: "pasted", exitCode: 2, errorClass: null });
    expect(await second).toEqual({ type: "checkError", id: "pasted", exitCode: 2, errorClass: null });
    expect(c.busy).toBe(false);
  });
});

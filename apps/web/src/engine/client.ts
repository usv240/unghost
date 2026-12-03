// The main-thread side of the check engine (spec 04, design "Data models", worker message
// protocol). It starts the worker, sends init once, and runs one check at a time: a check asked
// for while another runs waits for it. It posts and returns codes and data, never sentences.
// Validates: 04:1.1, 04:1.10.
import type { FromWorker, ToWorker } from "./protocol";

export type EngineOutcome = Extract<FromWorker, { type: "ready" } | { type: "failed" }>;
export type CheckOutcome = Extract<FromWorker, { type: "result" } | { type: "checkError" }>;
export type ProgressMessage = Extract<FromWorker, { type: "progress" }>;

export interface EngineClientOptions {
  workerUrl?: string;
  onProgress?: (message: ProgressMessage) => void;
  createWorker?: (url: string) => Worker;
}

export class EngineClient {
  private readonly worker: Worker;
  private readonly onProgress: ((message: ProgressMessage) => void) | undefined;
  private ready: Promise<EngineOutcome> | null = null;
  private resolveReady: ((outcome: EngineOutcome) => void) | null = null;
  private pending: { id: string; resolve: (outcome: CheckOutcome) => void } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private workerError: string | null = null;

  constructor(options: EngineClientOptions = {}) {
    const url = options.workerUrl ?? "worker.js";
    this.worker = (options.createWorker ?? ((u) => new Worker(u)))(url);
    this.onProgress = options.onProgress;
    this.worker.addEventListener("message", (event: MessageEvent<FromWorker>) => this.receive(event.data));
    this.worker.addEventListener("error", (event: ErrorEvent) => {
      event.preventDefault();
      this.workerError = "WorkerError";
      this.resolveReady?.({ type: "failed", step: "loadPyodide", file: null });
      this.resolveReady = null;
      const p = this.pending;
      this.pending = null;
      p?.resolve({ type: "checkError", id: p.id, exitCode: null, errorClass: "WorkerError" });
    });
  }

  // Sends init once; resolves with the first ready or failed message.
  init(): Promise<EngineOutcome> {
    if (!this.ready) {
      this.ready = new Promise<EngineOutcome>((resolve) => {
        this.resolveReady = resolve;
      });
      this.post({ type: "init" });
    }
    return this.ready;
  }

  // Runs one check after any check already asked for has finished.
  check(id: string, listing: unknown, deactivation: boolean): Promise<CheckOutcome> {
    const run = this.queue.then(() => this.runOne(id, listing, deactivation));
    this.queue = run.catch(() => undefined);
    return run;
  }

  // A candidate pick (04:5.3, 04:5.4): the same listing with npi set to the candidate's NPI.
  // It runs as a pasted listing: id "pasted", with the replay set's Deactivation File (04:1.4).
  // The listing given is not changed; the NPI stays a string.
  pick(listing: Readonly<Record<string, unknown>>, npi: string): Promise<CheckOutcome> {
    return this.check("pasted", { ...listing, npi: String(npi) }, true);
  }

  // Spec 08 (08:6.7): a live check of one NPI from the forwarded NPPES reply, queued like any check.
  checkLive(npi: string, reply: string, listing: Readonly<Record<string, string>>): Promise<CheckOutcome> {
    const run = this.queue.then(() => this.runMessage({ type: "checkLive", id: "live", npi, reply, listing }));
    this.queue = run.catch(() => undefined);
    return run;
  }

  // True while a check is running in the worker.
  get busy(): boolean {
    return this.pending !== null;
  }

  terminate(): void {
    this.worker.terminate();
  }

  private runOne(id: string, listing: unknown, deactivation: boolean): Promise<CheckOutcome> {
    return this.runMessage({ type: "check", id, listing, deactivation });
  }

  private runMessage(message: Extract<ToWorker, { type: "check" | "checkLive" }>): Promise<CheckOutcome> {
    const id = message.id;
    if (this.workerError) {
      return Promise.resolve({ type: "checkError", id, exitCode: null, errorClass: this.workerError });
    }
    return new Promise<CheckOutcome>((resolve) => {
      this.pending = { id, resolve };
      this.post(message);
    });
  }

  private post(message: ToWorker): void {
    this.worker.postMessage(message);
  }

  private receive(message: FromWorker): void {
    if (!message || typeof message !== "object") return;
    switch (message.type) {
      case "progress":
        this.onProgress?.(message);
        return;
      case "ready":
      case "failed":
        this.resolveReady?.(message);
        this.resolveReady = null;
        return;
      case "result":
      case "checkError": {
        const p = this.pending;
        if (!p || p.id !== message.id) return;
        this.pending = null;
        p.resolve(message);
        return;
      }
    }
  }
}

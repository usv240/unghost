// Test-only page script for e2e/engine.spec.ts (spec 04 task 2.4). Served by page.route at
// /__engine-harness.js in Playwright runs only; never built into dist/.
// It starts the test-only wrapper worker, which loads the product worker dist/worker.js unchanged,
// and exposes window.engineHarness so the spec can drive the worker message protocol of
// design.md "Data models" (init, check; progress, ready, failed, result, checkError).
(() => {
  const queue = [];
  const errors = [];
  const seenTypes = [];
  let listeners = [];
  let worker = null;
  let seq = 0;

  function notify() {
    for (const f of [...listeners]) f();
  }

  function push(message) {
    seenTypes.push(message && message.type);
    queue.push(message);
    notify();
  }

  function take(predicate, timeoutMs, label) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const done = () => {
        clearTimeout(timer);
        listeners = listeners.filter((f) => f !== check);
      };
      const check = () => {
        const i = queue.findIndex(predicate);
        if (i >= 0) {
          const [m] = queue.splice(i, 1);
          done();
          resolve(m);
          return true;
        }
        if (errors.length) {
          done();
          reject(new Error(`worker error while waiting for ${label}: ${errors.join(" | ")}`));
          return true;
        }
        return false;
      };
      timer = setTimeout(() => {
        done();
        reject(new Error(`timed out after ${timeoutMs} ms waiting for ${label}; messages seen: ${JSON.stringify(seenTypes)}`));
      }, timeoutMs);
      if (!check()) listeners.push(check);
    });
  }

  window.engineHarness = {
    start() {
      worker = new Worker("/__engine-harness-worker.js");
      worker.addEventListener("message", (e) => push(e.data));
      worker.addEventListener("error", (e) => {
        errors.push(e.message || "worker error event with no message");
        e.preventDefault();
        notify();
      });
      worker.addEventListener("messageerror", () => {
        errors.push("messageerror: a message could not be deserialized");
        notify();
      });
    },
    // init, then the first of ready or failed. Progress messages are left in the queue.
    async init(timeoutMs) {
      worker.postMessage({ type: "init" });
      return take((m) => m && (m.type === "ready" || m.type === "failed"), timeoutMs, "ready or failed");
    },
    async check(id, listing, deactivation, timeoutMs) {
      worker.postMessage({ type: "check", id, listing, deactivation });
      return take((m) => m && (m.type === "result" || m.type === "checkError") && m.id === id, timeoutMs, `result or checkError for ${id}`);
    },
    // Test-only requests answered by the wrapper worker, never by the product worker.
    async harness(op, payload, timeoutMs) {
      const n = ++seq;
      worker.postMessage({ type: "__harness", seq: n, op, ...payload });
      const reply = await take((m) => m && m.type === "__harness_reply" && m.seq === n, timeoutMs, `harness reply ${op}`);
      if (reply.error) throw new Error(`harness ${op}: ${reply.error}`);
      return reply.value;
    },
    seenTypes() {
      return [...seenTypes];
    },
    stop() {
      if (worker) worker.terminate();
      worker = null;
    },
  };
})();

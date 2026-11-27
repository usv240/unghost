// Test-only wrapper worker for e2e/engine.spec.ts (spec 04 task 2.4). Served by page.route at
// /__engine-harness-worker.js in Playwright runs only; never built into dist/. The product holds no
// test hook (answer 4 of the user): this file wraps the unchanged product worker from outside.
//
// It does two things before loading dist/worker.js with importScripts:
// 1. wraps importScripts so that, once pyodide.js has defined the global loadPyodide, the Pyodide
//    instance the product worker loads is kept here;
// 2. registers a message listener first, which answers only messages of type "__harness" and stops
//    them from reaching the product worker. Every other message passes through unchanged.
// It is served from the site root, so relative URLs in the product worker resolve as for /worker.js.
let harnessPyodide = null;
const realImportScripts = self.importScripts.bind(self);

function wrapLoadPyodide() {
  const real = self.loadPyodide;
  if (typeof real !== "function" || real.__harnessWrapped) return;
  const wrapped = async (...args) => {
    const py = await real(...args);
    harnessPyodide = py;
    return py;
  };
  wrapped.__harnessWrapped = true;
  self.loadPyodide = wrapped;
}

self.importScripts = (...urls) => {
  realImportScripts(...urls);
  wrapLoadPyodide();
};

self.addEventListener("message", (event) => {
  const d = event.data;
  if (!d || d.type !== "__harness") return;
  event.stopImmediatePropagation();
  const reply = (body) => self.postMessage({ type: "__harness_reply", seq: d.seq, ...body });
  try {
    if (!harnessPyodide) throw new Error("the product worker has not loaded Pyodide through the global loadPyodide");
    if (d.op === "info") {
      reply({ value: { version: harnessPyodide.version, loadedPackages: Object.keys(harnessPyodide.loadedPackages).sort() } });
    } else if (d.op === "py") {
      const value = harnessPyodide.runPython(d.code);
      reply({ value: typeof value === "string" ? value : String(value) });
    } else {
      throw new Error(`unknown harness op ${d.op}`);
    }
  } catch (e) {
    reply({ error: String(e && e.stack ? e.stack : e) });
  }
});

importScripts("worker.js");

// Shares many small jobs between the cores of this computer. A file that is its own worker
// answers with `serve`; the same file hands out the work with `share`.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";

// A test machine has nothing else to do, so it gives every core.
export const spare = () => process.env.CI ? availableParallelism() : Math.max(1, availableParallelism() - 3);
// Answers come back in the order the jobs were given.
export async function share(file, jobs, { workers = spare(), data } = {}) {
  const answers = []; let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs.length, workers)) }, () => new Promise((done, fail) => {
    const w = new Worker(file, { workerData: { fleet: file, data } });
    const give = () => { if (next < jobs.length) { const n = next++; w.postMessage({ n, job: jobs[n] }); } else w.terminate().then(done); };
    w.on("error", fail); w.on("message", ({ ready, n, answer }) => { if (!ready) answers[n] = answer; give(); });
  })));
  return answers;
}
export async function serve(file, make) {
  if (isMainThread || workerData?.fleet !== file) return;
  const work = await make(workerData.data);
  parentPort.on("message", async ({ n, job }) => parentPort.postMessage({ n, answer: await work(job) }));
  parentPort.postMessage({ ready: true });
}

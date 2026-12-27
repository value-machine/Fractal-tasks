/** Without requestIdleCallback (Safari), wait this long instead. */
const FALLBACK_MS = 1500;

/** Runs `task` once the browser has nothing better to do; returns a cancel function. */
export const whenIdle = (task: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task);
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, FALLBACK_MS);
  return () => window.clearTimeout(handle);
};

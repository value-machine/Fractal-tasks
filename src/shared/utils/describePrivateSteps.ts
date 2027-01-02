/**
 * "2 private steps". The `point-at` function has its own copy (`pointAt/visibility.ts`), because
 * the site and the function cannot import each other's code.
 */
export const countPrivateSteps = (n: number): string =>
  `${n} private ${n === 1 ? "step" : "steps"}`;

/**
 * "2 private steps open": what others learn about steps people keep to themselves. Null when there
 * are none, or when the answer comes from a function version that does not count them yet.
 */
export const describePrivateSteps = (open: number | undefined): string | null =>
  open ? `${countPrivateSteps(open)} open` : null;

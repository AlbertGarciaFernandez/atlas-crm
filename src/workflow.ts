export type Step<S> = {
  id: string;
  kind: 'deterministic';
  run: (state: Readonly<S>) => S | Promise<S>;
};
export type Trace = {
  step: string;
  status: 'completed' | 'failed';
  durationMs: number;
  error?: string;
};
// In-process, ordered, no side effects or model calls supplied by the runner.
// The runner does not claim sandboxing, persistence, retry or transaction guarantees.
export async function runWorkflow<S>(initial: S, steps: readonly Step<S>[]) {
  const ids = new Set<string>();
  for (const s of steps) {
    if (!s.id || ids.has(s.id)) throw new Error('Duplicate or empty step ID');
    ids.add(s.id);
  }
  const trace: Trace[] = [];
  let state = initial;
  for (const step of steps) {
    const started = performance.now();
    try {
      state = await step.run(state);
      trace.push({step: step.id, status: 'completed', durationMs: performance.now() - started});
    } catch {
      trace.push({
        step: step.id,
        status: 'failed',
        durationMs: performance.now() - started,
        error: 'Step failed; review locally',
      });
      return {state, trace, status: 'failed' as const, modelCalls: 0};
    }
  }
  return {state, trace, status: 'completed' as const, modelCalls: 0};
}

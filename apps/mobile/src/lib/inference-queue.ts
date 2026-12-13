/** One FIFO per native model session. The UI's timeout doesn't release the
 * model: only the native promise settling makes unmount safe. */
export function createInferenceQueue() {
  let tail = Promise.resolve();
  let pending = 0;
  return {
    get busy() {
      return pending !== 0;
    },
    run<T>(task: () => Promise<T>): Promise<T> {
      pending++;
      const result = tail.then(task).finally(() => { pending--; });
      // Callers see their own error; later requests and idle waiters do not.
      tail = result.then(() => undefined, () => undefined);
      return result;
    },
    whenIdle: () => tail,
  };
}

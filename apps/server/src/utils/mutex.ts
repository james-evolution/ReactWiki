/**
 * Serializes async operations run through it. A local git working directory isn't safe for
 * concurrent `git` invocations, so every operation that pulls/commits/pushes goes through one
 * shared Mutex instance rather than running interleaved.
 */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.tail.then(fn, fn);
    // Swallow rejections in the chain itself so one failed op doesn't wedge the queue;
    // the caller of run() still sees the real rejection via `result`.
    this.tail = result.catch(() => undefined);
    return result;
  }
}

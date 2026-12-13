import { describe, expect, it, vi } from "vitest";
import { createInferenceQueue } from "./inference-queue";

describe("single on-device session", () => {
  it("blocks teardown until the native call settles, even after the caller gives up", async () => {
    const queue = createInferenceQueue();
    const native = Promise.withResolvers<string>();
    const result = queue.run(() => native.promise);
    const idle = vi.fn();
    const waiting = queue.whenIdle().then(idle);
    expect(queue.busy).toBe(true);
    await Promise.resolve();
    expect(idle).not.toHaveBeenCalled();
    native.resolve("stopped");
    await waiting;
    expect(await result).toBe("stopped");
    expect(queue.busy).toBe(false);
  });

  it("keeps queued work protected across a failed generation", async () => {
    const queue = createInferenceQueue();
    const first = Promise.withResolvers<string>();
    const second = Promise.withResolvers<string>();
    const next = vi.fn(() => second.promise);
    const a = queue.run(() => first.promise);
    const b = queue.run(next);
    await Promise.resolve();
    expect(next).not.toHaveBeenCalled();
    first.reject(new Error("interrupted"));
    await expect(a).rejects.toThrow("interrupted");
    expect(next).toHaveBeenCalledOnce();
    expect(queue.busy).toBe(true);
    second.resolve("done");
    await expect(b).resolves.toBe("done");
    await queue.whenIdle();
    expect(queue.busy).toBe(false);
  });
});

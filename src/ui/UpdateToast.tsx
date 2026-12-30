import { Show } from "solid-js";
import { applyUpdate, isUpdateReady } from "./update.ts";

/** Friendly bottom toast when a new version finished downloading in the background. */
export function UpdateToast() {
  return (
    <Show when={isUpdateReady()}>
      <div class="pointer-events-none fixed inset-x-0 bottom-3 z-[80] flex justify-center px-3">
        <div class="pointer-events-auto flex animate-pop-in flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-bolt-400 bg-space-800 px-4 py-2.5 shadow-toy">
          <span class="text-xl" aria-hidden="true">
            ✨
          </span>
          <span class="font-display text-sm font-extrabold text-white">
            A new version of STxCode is ready!
          </span>
          <button
            type="button"
            onClick={applyUpdate}
            class="rounded-xl border-b-4 border-emerald-700 bg-bolt-500 px-3 py-1.5 font-display text-sm font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
          >
            Update now
          </button>
        </div>
      </div>
    </Show>
  );
}

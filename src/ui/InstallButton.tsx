import { Show, createSignal } from "solid-js";
import { canInstall, needsIosInstallHelp, promptInstall } from "./install.ts";

/**
 * Shows an "Install app" button when the browser offers installation (Chrome/Edge/Android),
 * or an "Add to Home Screen" button with instructions on iPad/iPhone (Safari has no install prompt).
 */
export function InstallButton(props: { class?: string }) {
  const [helpOpen, setHelpOpen] = createSignal(false);

  return (
    <>
      <Show when={canInstall()}>
        <button
          type="button"
          onClick={() => void promptInstall()}
          title="Install STxCode as an app — works offline!"
          class={`flex items-center gap-1.5 rounded-2xl border-2 border-bolt-400/60 bg-bolt-400/15 px-2.5 py-1.5 font-display text-xs font-extrabold text-bolt-400 shadow-toy-sm transition hover:bg-bolt-400/25 active:translate-y-0.5 ${
            props.class ?? ""
          }`}
        >
          <span aria-hidden="true">📲</span>
          <span class="hidden sm:inline">Install app</span>
        </button>
      </Show>

      <Show when={needsIosInstallHelp()}>
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          title="Add STxCode to your Home Screen — works offline!"
          class={`flex items-center gap-1.5 rounded-2xl border-2 border-bolt-400/60 bg-bolt-400/15 px-2.5 py-1.5 font-display text-xs font-extrabold text-bolt-400 shadow-toy-sm transition hover:bg-bolt-400/25 active:translate-y-0.5 ${
            props.class ?? ""
          }`}
        >
          <span aria-hidden="true">📲</span>
          <span class="hidden sm:inline">Add to Home Screen</span>
        </button>
      </Show>

      {/* iOS / iPadOS instructions */}
      <Show when={helpOpen()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm"
          onClick={() => setHelpOpen(false)}
        >
          <div
            class="w-full max-w-md animate-pop-in rounded-3xl border-2 border-space-600 bg-space-800 p-5 shadow-toy"
            role="dialog"
            aria-modal="true"
            aria-label="Add STxCode to your Home Screen"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="text-center">
              <div class="text-4xl">📲</div>
              <h2 class="mt-1 font-display text-2xl font-extrabold text-white">
                Add STxCode to your Home Screen
              </h2>
              <p class="mt-1 text-sm font-bold text-slate-400">
                Install as an app — it works offline!
              </p>
            </div>

            <ol class="mt-4 flex flex-col gap-2.5">
              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  1
                </span>
                <span class="text-sm font-bold text-slate-100">
                  Open this page in{" "}
                  <span class="text-cyan-300">Safari</span> (not Private
                  Browsing), then tap the{" "}
                  <span class="whitespace-nowrap font-extrabold text-white">
                    Share button <span aria-hidden="true">📤</span>
                  </span>{" "}
                  (the square with an up arrow) in the toolbar — top right, or
                  next to the address bar on iPad.
                </span>
              </li>
              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  2
                </span>
                <span class="text-sm font-bold text-slate-100">
                  Scroll down the menu and tap{" "}
                  <span class="font-extrabold text-white">
                    Add to Home Screen
                  </span>{" "}
                  <span aria-hidden="true">➕</span>
                </span>
              </li>
              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  3
                </span>
                <span class="text-sm font-bold text-slate-100">
                  Tap{" "}
                  <span class="font-extrabold text-white">Add</span>. The
                  STxCode icon appears on your Home Screen — open it like any
                  app, even with no internet!
                </span>
              </li>
            </ol>

            <p class="mt-3 text-center text-xs font-bold text-slate-400">
              Tip: If you don't see "Add to Home Screen", make sure you're in
              Safari and not a private tab.
            </p>

            <div class="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                class="rounded-2xl border-b-4 border-emerald-700 bg-bolt-500 px-5 py-2 font-display text-sm font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
              >
                Got it!
              </button>
            </div>
          </div>
        </div>
      </Show>
    </>
  );
}

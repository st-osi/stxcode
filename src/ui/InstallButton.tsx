import { Show, createSignal } from "solid-js";
import {
  canInstall,
  isIosOtherBrowser,
  needsIosInstallHelp,
  promptInstall,
} from "./install.ts";

/** The iOS/iPadOS Safari Share icon: a square with an arrow pointing up. */
function SafariShareIcon(props: { class?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      class={props.class ?? "inline-block h-4 w-4 align-[-3px]"}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M8 9H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-2" />
      <path d="M12 14V3" />
      <path d="M8.5 6.5 12 3l3.5 3.5" />
    </svg>
  );
}

/**
 * Shows an "Install app" button when the browser offers installation (Chrome/Edge/Android),
 * or an "Add to Home Screen" button with step-by-step instructions on iPad/iPhone.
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

      {/* iOS / iPadOS step-by-step instructions */}
      <Show when={helpOpen()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm"
          onClick={() => setHelpOpen(false)}
        >
          <div
            class="max-h-[92vh] w-full max-w-md animate-pop-in overflow-y-auto rounded-3xl border-2 border-space-600 bg-space-800 p-5 shadow-toy"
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
                Install it as an app — it works offline!
              </p>
            </div>

            <Show when={isIosOtherBrowser()}>
              <div class="mt-4 flex items-start gap-2 rounded-2xl border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm font-bold text-amber-100">
                <span aria-hidden="true">⚠️</span>
                <span>
                  You're not in Safari. On iPad/iPhone, adding to the Home
                  Screen only works from <span class="text-amber-200">Safari</span>{" "}
                  — open this page in Safari first.
                </span>
              </div>
            </Show>

            <ol class="mt-4 flex flex-col gap-2.5">
              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  1
                </span>
                <div class="min-w-0 flex-1 text-sm font-bold text-slate-100">
                  <p>
                    Open this page in{" "}
                    <span class="text-cyan-300">Safari</span> (not Private
                    Browsing) and{" "}
                    <span class="font-extrabold text-white">
                      tap the Share icon
                    </span>
                    :
                  </p>
                  <div class="mt-2 flex items-center gap-3 rounded-xl border-2 border-space-600 bg-space-900/70 px-3 py-2">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-sky-400/60 bg-sky-400/15 text-sky-200">
                      <SafariShareIcon class="h-5 w-5" />
                    </span>
                    <span class="text-xs leading-snug text-slate-300">
                      The square with an <b>arrow pointing up</b> — at the top
                      right of Safari, next to the address bar. (On newer iPadOS
                      it may be inside the <b>⋯</b> menu at the top right.)
                    </span>
                  </div>
                </div>
              </li>

              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  2
                </span>
                <div class="min-w-0 flex-1 text-sm font-bold text-slate-100">
                  <p>
                    In the Share menu,{" "}
                    <span class="font-extrabold text-white">
                      find and tap "Add to Home Screen"
                    </span>
                    :
                  </p>
                  <div class="mt-2 flex items-center gap-3 rounded-xl border-2 border-space-600 bg-space-900/70 px-3 py-2">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-slate-400/50 bg-slate-500/20 text-lg font-extrabold text-slate-100">
                      ➕
                    </span>
                    <span class="text-xs leading-snug text-slate-300">
                      Scroll down the list of actions until you see{" "}
                      <b class="text-white">Add to Home Screen</b>{" "}
                      <span class="text-slate-400">(with a ➕ icon)</span>. If
                      you don't see it, scroll to the very bottom and tap{" "}
                      <b>Edit Actions…</b> to enable it.
                    </span>
                  </div>
                </div>
              </li>

              <li class="flex items-start gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-display text-sm font-extrabold text-space-950">
                  3
                </span>
                <span class="text-sm font-bold text-slate-100">
                  Tap{" "}
                  <span class="font-extrabold text-white">Add</span>{" "}
                  (top-right corner). The STxCode icon appears on your Home
                  Screen — open it like any app, even with no internet!
                </span>
              </li>
            </ol>

            <p class="mt-3 text-center text-xs font-bold text-slate-400">
              Tip: If you still don't see "Add to Home Screen", leave Private
              Browsing and make sure the page is opened in Safari.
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

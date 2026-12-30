import { Show } from "solid-js";
import { canInstall, promptInstall } from "./install.ts";

/** Shows an "Install app" button only when the browser offers installation. */
export function InstallButton(props: { class?: string }) {
  return (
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
  );
}

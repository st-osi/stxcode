import { Show } from "solid-js";

/** Small brand mark: a bolt (lightning + robot visor vibe) on the STxCode navy tile. */
export function BrandMark(props: { class?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      class={props.class ?? "h-9 w-9"}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="stx-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#1e3159" />
          <stop offset="1" stop-color="#0f1a2e" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="url(#stx-bg)"
        stroke="#5ee6a0"
        stroke-width="3"
      />
      <line
        x1="32"
        y1="20"
        x2="32"
        y2="12"
        stroke="#93c5fd"
        stroke-width="3.5"
        stroke-linecap="round"
      />
      <circle cx="32" cy="9.5" r="3.5" fill="#fb7185" stroke="#9f1239" stroke-width="1.5" />
      <path
        d="M36 20 L22 37 H30 L27 48 L43 30 H34 Z"
        fill="#ffd166"
        stroke="#b45309"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** STxCode wordmark. The "x" is the accent letter. */
export function Wordmark(props: { class?: string; size?: "sm" | "lg" }) {
  const sizeClass = () => (props.size === "lg" ? "text-2xl sm:text-3xl" : "text-lg");
  return (
    <span
      class={`font-display font-extrabold tracking-tight text-white ${sizeClass()} ${
        props.class ?? ""
      }`}
    >
      ST<span class="text-cyan-300">x</span>
      <span class="text-bolt-400">Code</span>
    </span>
  );
}

/** Compact brand lockup: icon + wordmark. */
export function Brand(props: { size?: "sm" | "lg"; class?: string; tagline?: boolean }) {
  const isLarge = () => props.size === "lg";
  return (
    <span class={`inline-flex items-center gap-2 ${props.class ?? ""}`}>
      <BrandMark class={isLarge() ? "h-12 w-12 sm:h-14 sm:w-14" : "h-7 w-7"} />
      <span class="flex flex-col items-start leading-none">
        <Wordmark size={props.size} />
        <Show when={props.tagline}>
          <span class="mt-1 text-[11px] font-bold tracking-wide text-slate-400">
            Bolt's Code Lab
          </span>
        </Show>
      </span>
    </span>
  );
}

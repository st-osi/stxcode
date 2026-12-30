import { Show } from "solid-js";

export function ProfilePill(props: {
  profile: { emoji: string; name: string; stars: Record<string, number> };
  showStars?: boolean;
  title?: string;
  onClick: () => void;
}) {
  const starCount = () =>
    Object.values(props.profile.stars).reduce((sum, n) => sum + n, 0);

  return (
    <button
      type="button"
      onClick={props.onClick}
      title={props.title ?? "Switch kid profile"}
      class="flex items-center gap-1.5 rounded-2xl border-2 border-space-600 bg-space-800 px-2.5 py-1.5 font-display text-xs font-extrabold text-white shadow-toy-sm transition hover:bg-space-700 active:translate-y-0.5"
    >
      <span class="flex h-7 w-7 items-center justify-center rounded-full bg-space-700 text-lg leading-none">
        {props.profile.emoji}
      </span>
      <span class="max-w-24 truncate">{props.profile.name}</span>
      <Show when={props.showStars}>
        <span class="text-amber-300">⭐{starCount()}</span>
      </Show>
      <span class="text-cyan-300" aria-hidden="true">
        ▾
      </span>
    </button>
  );
}

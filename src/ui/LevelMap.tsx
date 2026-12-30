import { For, Show, createMemo } from "solid-js";
import type { Level } from "../engine/types.ts";
import { ALL_LEVELS, WORLDS, getLevelIndex, levelsByWorld } from "../levels/index.ts";
import { goalText } from "../engine/simulator.ts";
import type { Profile } from "../progress/db.ts";
import { Brand, BrandMark, Wordmark } from "./Brand.tsx";
import { ProfilePill } from "./ProfilePill.tsx";
import { InstallButton } from "./InstallButton.tsx";

interface Props {
  profile: Profile;
  onPlay: (levelId: string) => void;
  onSwitchProfile: () => void;
}

function Stars(props: { count: number; class?: string }) {
  return (
    <span class={props.class ?? "text-sm tracking-tight"}>
      <For each={[0, 1, 2]}>
        {(i) => (
          <span class={i < props.count ? "text-amber-300" : "text-space-600"}>
            {i < props.count ? "★" : "☆"}
          </span>
        )}
      </For>
    </span>
  );
}

function LevelCard(props: {
  level: Level;
  stars: number;
  isNextUp: boolean;
  onPlay: () => void;
}) {
  const number = () => getLevelIndex(props.level.id) + 1;
  return (
    <button
      type="button"
      onClick={props.onPlay}
      class={`group relative flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left shadow-toy-sm transition hover:-translate-y-0.5 active:translate-y-0 ${
        props.isNextUp
          ? "border-bolt-400 bg-bolt-400/10 hover:bg-bolt-400/15"
          : props.stars > 0
            ? "border-space-600 bg-space-800 hover:bg-space-700"
            : "border-space-700 bg-space-800/70 hover:bg-space-700"
      }`}
    >
      <div
        class={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold shadow-inner ${
          props.stars > 0
            ? "bg-bolt-400 text-space-950"
            : "bg-space-700 text-cyan-200"
        }`}
      >
        {props.stars > 0 ? "✓" : number()}
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="truncate font-display text-base font-extrabold text-white">
            {props.level.title}
          </span>
          <Show when={props.isNextUp}>
            <span class="shrink-0 rounded-full bg-bolt-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-space-950">
              Next up
            </span>
          </Show>
        </div>
        <div class="truncate text-xs font-bold text-slate-400">
          {goalText(props.level)}
        </div>
        <Stars count={props.stars} class="text-sm tracking-tight" />
      </div>
      <span class="text-xl text-cyan-300 transition group-hover:translate-x-0.5">
        ▶
      </span>
    </button>
  );
}

export function LevelMap(props: Props) {
  const stars = () => props.profile.stars;

  const nextUpId = createMemo(
    () => ALL_LEVELS.find((l) => !(stars()[l.id] > 0))?.id ?? null,
  );

  const totalStars = createMemo(() =>
    ALL_LEVELS.reduce((sum, l) => sum + (stars()[l.id] ?? 0), 0),
  );
  const maxStars = ALL_LEVELS.length * 3;
  const completedCount = createMemo(
    () => ALL_LEVELS.filter((l) => (stars()[l.id] ?? 0) > 0).length,
  );

  return (
    <div class="mx-auto flex w-full max-w-5xl flex-col gap-6 px-3 py-6 sm:px-4 lg:px-6">
      {/* Hero */}
      <header class="relative rounded-3xl border-2 border-space-600 bg-space-800/70 p-5 pt-14 text-center shadow-toy sm:p-7 sm:pt-14">
        <div class="absolute right-3 top-3 flex items-center gap-2">
          <InstallButton />
          <ProfilePill
            profile={props.profile}
            showStars={true}
            title="Switch kid profile"
            onClick={props.onSwitchProfile}
          />
        </div>
        <div class="mb-3 flex justify-center animate-float">
          <Brand size="lg" tagline />
        </div>
        <h1 class="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Learn to code with <span class="text-cyan-300">Bolt</span> the robot!
        </h1>
        <p class="mx-auto mt-2 max-w-xl text-sm font-bold text-slate-300 sm:text-base">
          Give Bolt simple word commands like{" "}
          <code class="rounded-md bg-space-900 px-1.5 py-0.5 font-display text-cyan-300">
            MOVE
          </code>{" "}
          and{" "}
          <code class="rounded-md bg-space-900 px-1.5 py-0.5 font-display text-cyan-300">
            REPEAT
          </code>{" "}
          to solve funny puzzles. Free, no sign-up, no ads!
        </p>

        {/* Progress */}
        <div class="mx-auto mt-4 max-w-md">
          <div class="flex items-center justify-between text-xs font-extrabold text-slate-300">
            <span>
              {completedCount()}/{ALL_LEVELS.length} levels done
            </span>
            <span class="text-amber-300">
              ⭐ {totalStars()}/{maxStars}
            </span>
          </div>
          <div class="mt-1 h-3 overflow-hidden rounded-full border border-space-600 bg-space-900">
            <div
              class="h-full rounded-full bg-gradient-to-r from-cyan-400 to-bolt-400 transition-all duration-500"
              style={{ width: `${(totalStars() / maxStars) * 100}%` }}
            />
          </div>
        </div>
      </header>

      {/* Worlds */}
      <For each={WORLDS}>
        {(world) => (
          <section class="flex flex-col gap-3">
            <div class="flex items-center gap-3">
              <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-space-700 text-2xl">
                {world.emoji}
              </div>
              <div>
                <h2 class="font-display text-xl font-extrabold text-white">
                  World {world.id}: {world.name}
                </h2>
                <p class="text-xs font-bold text-slate-400">{world.tagline}</p>
              </div>
            </div>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <For each={levelsByWorld(world.id)}>
                {(level) => (
                  <LevelCard
                    level={level}
                    stars={stars()[level.id] ?? 0}
                    isNextUp={nextUpId() === level.id}
                    onPlay={() => props.onPlay(level.id)}
                  />
                )}
              </For>
            </div>
          </section>
        )}
      </For>

      {/* Footer */}
      <footer class="flex flex-col items-center gap-2 pb-4 text-center">
        <div class="flex items-center gap-1.5 opacity-80">
          <BrandMark class="h-5 w-5" />
          <Wordmark size="sm" class="text-sm" />
          <span class="text-xs font-bold text-slate-500">· Bolt's Code Lab</span>
        </div>
        <p class="text-xs font-bold text-slate-500">
          Progress is saved only in this browser, per profile. Nothing is sent anywhere.
        </p>
      </footer>
    </div>
  );
}

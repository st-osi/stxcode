import { For, Show, createSignal } from "solid-js";
import { ALL_LEVELS, WORLDS } from "../levels/index.ts";
import { COMMANDS } from "../engine/commands.ts";
import {
  MAX_NAME_LENGTH,
  PROFILE_EMOJIS,
} from "../progress/db.ts";
import type { Profile } from "../progress/db.ts";
import { Brand, BrandMark, Wordmark } from "./Brand.tsx";
import { DemoBoard } from "./DemoBoard.tsx";
import { ProfilePill } from "./ProfilePill.tsx";
import { InstallButton } from "./InstallButton.tsx";

interface Props {
  profiles: Profile[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: (name: string, emoji: string) => void;
  onResetProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onResetAll: () => void;
}

const MAX_STARS = ALL_LEVELS.length * 3;

const STEPS = [
  {
    emoji: "🧑‍🚀",
    title: "Pick your buddy",
    text: "Choose a funny emoji and your name. Your stars are saved just for you.",
    tint: "from-cyan-400/15 to-transparent border-cyan-400/40",
  },
  {
    emoji: "🧩",
    title: "Build a program",
    text: "Tap or drag word commands like MOVE, PICK and REPEAT into Bolt's program.",
    tint: "from-violet-400/15 to-transparent border-violet-400/40",
  },
  {
    emoji: "🎉",
    title: "Watch Bolt go!",
    text: "Press Run and see Bolt roll, spin and say silly things. Solve puzzles, win stars!",
    tint: "from-amber-400/15 to-transparent border-amber-400/40",
  },
];

const SHOWCASE = [
  {
    type: "MOVE" as const,
    name: "MOVE",
    icon: "⬆️",
    desc: "Roll Bolt forward 1 tile",
  },
  {
    type: "TURN_LEFT" as const,
    name: "TURN LEFT",
    icon: "↰",
    desc: "Spin Bolt around to face a new way",
  },
  {
    type: "PICK" as const,
    name: "PICK",
    icon: "🤲",
    desc: "Grab the shiny screw on this tile",
  },
  {
    type: "SAY" as const,
    name: "SAY",
    icon: "💬",
    desc: "Make Bolt say something silly",
  },
  {
    type: "REPEAT" as const,
    name: "REPEAT 3",
    icon: "🔁",
    desc: "Do the same commands again & again",
  },
];

function starCount(profile: Profile): number {
  return Object.values(profile.stars).reduce((sum, n) => sum + n, 0);
}

function doneCount(profile: Profile): number {
  return ALL_LEVELS.filter((l) => (profile.stars[l.id] ?? 0) > 0).length;
}

export function ProfileScreen(props: Props) {
  const [creating, setCreating] = createSignal(false);
  const [newEmoji, setNewEmoji] = createSignal(PROFILE_EMOJIS[0]!);
  const [newName, setNewName] = createSignal("");

  const [gateOpen, setGateOpen] = createSignal(false);
  const [gateA, setGateA] = createSignal(3);
  const [gateB, setGateB] = createSignal(4);
  const [gateInput, setGateInput] = createSignal("");
  const [gateError, setGateError] = createSignal("");
  const [manageOpen, setManageOpen] = createSignal(false);

  const activeProfile = () =>
    props.profiles.find((p) => p.id === props.activeId) ?? null;

  function scrollToProfiles() {
    document
      .getElementById("profiles")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openCreate() {
    const pick =
      PROFILE_EMOJIS[Math.floor(Math.random() * PROFILE_EMOJIS.length)] ??
      PROFILE_EMOJIS[0]!;
    setNewEmoji(pick);
    setNewName("");
    setCreating(true);
  }

  function submitCreate(e: SubmitEvent) {
    e.preventDefault();
    const name = newName().trim().slice(0, MAX_NAME_LENGTH) || "Coder";
    props.onCreate(name, newEmoji());
    setCreating(false);
  }

  function openGate() {
    setGateA(3 + Math.floor(Math.random() * 7)); // 3..9
    setGateB(3 + Math.floor(Math.random() * 7));
    setGateInput("");
    setGateError("");
    setGateOpen(true);
  }

  function submitGate(e: SubmitEvent) {
    e.preventDefault();
    if (Number(gateInput()) === gateA() * gateB()) {
      setGateOpen(false);
      setManageOpen(true);
    } else {
      setGateError("Not quite — try again!");
      setGateInput("");
    }
  }

  return (
    <div class="min-h-screen w-full">
      {/* Top menu */}
      <header class="sticky top-0 z-40 border-b-2 border-space-700/70 bg-space-900/85 backdrop-blur">
        <div class="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <Brand size="sm" />

          <nav class="flex items-center gap-2" aria-label="Main menu">
            <Show
              when={activeProfile()}
              fallback={
                <button
                  type="button"
                  onClick={scrollToProfiles}
                  class="flex items-center gap-1.5 rounded-2xl border-2 border-space-600 bg-space-800 px-2.5 py-1.5 font-display text-xs font-extrabold text-white shadow-toy-sm transition hover:bg-space-700 active:translate-y-0.5"
                >
                  <span aria-hidden="true">👤</span>
                  <span>Profiles</span>
                </button>
              }
            >
              {(profile) => (
                <ProfilePill
                  profile={profile()}
                  title="Pick a kid profile"
                  onClick={scrollToProfiles}
                />
              )}
            </Show>

            <InstallButton />

            <button
              type="button"
              onClick={openGate}
              title="Grown-ups: manage kid profiles"
              class="flex items-center gap-1.5 rounded-2xl border-2 border-space-600 bg-space-800/80 px-2.5 py-1.5 font-display text-xs font-extrabold text-slate-200 shadow-toy-sm transition hover:border-amber-400/60 hover:text-amber-200 active:translate-y-0.5"
            >
              <span aria-hidden="true">👪</span>
              <span class="hidden sm:inline">Grown-ups</span>
            </button>
          </nav>
        </div>
      </header>

      <div class="mx-auto flex w-full max-w-5xl flex-col gap-8 px-3 py-6 sm:px-4 sm:py-8">
        {/* Hero */}
        <section class="grid items-center gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div class="text-center lg:text-left">
            <span class="inline-flex items-center gap-2 rounded-full border-2 border-cyan-400/40 bg-cyan-400/10 px-3 py-1 font-display text-xs font-extrabold text-cyan-200">
              🚀 Learn to code · ages 8–12
            </span>
            <h1 class="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Teach <span class="text-cyan-300">Bolt</span> the robot with{" "}
              <span class="text-bolt-400">tiny word commands!</span>
            </h1>
            <p class="mt-3 text-sm font-bold text-slate-300 sm:text-base">
              Solve funny puzzles, collect shiny screws and earn stars. Free, no
              sign-up, no ads.
            </p>

            {/* floating command chips */}
            <div class="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              <span class="animate-float rounded-xl border-b-4 border-sky-700 bg-sky-500 px-2.5 py-1 font-display text-xs font-extrabold text-white shadow-toy-sm sm:text-sm">
                ⬆️ MOVE
              </span>
              <span
                class="animate-float rounded-xl border-b-4 border-violet-700 bg-violet-500 px-2.5 py-1 font-display text-xs font-extrabold text-white shadow-toy-sm sm:text-sm"
                style={{ "animation-delay": "0.4s" }}
              >
                🔁 REPEAT 3
              </span>
              <span
                class="animate-float rounded-xl border-b-4 border-pink-700 bg-pink-500 px-2.5 py-1 font-display text-xs font-extrabold text-white shadow-toy-sm sm:text-sm"
                style={{ "animation-delay": "0.8s" }}
              >
                💬 SAY "beep"
              </span>
              <span
                class="animate-float rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-2.5 py-1 font-display text-xs font-extrabold text-white shadow-toy-sm sm:text-sm"
                style={{ "animation-delay": "1.2s" }}
              >
                🤲 PICK
              </span>
            </div>

            {/* stat pills */}
            <div class="mt-4 flex flex-wrap justify-center gap-2 text-xs font-extrabold text-slate-200 lg:justify-start">
              <span class="rounded-full border-2 border-space-600 bg-space-800 px-3 py-1">
                🌍 {WORLDS.length} worlds
              </span>
              <span class="rounded-full border-2 border-space-600 bg-space-800 px-3 py-1">
                🧩 {ALL_LEVELS.length} puzzles
              </span>
              <span class="rounded-full border-2 border-space-600 bg-space-800 px-3 py-1">
                ⭐ {MAX_STARS} stars to win
              </span>
              <span class="rounded-full border-2 border-bolt-400/50 bg-bolt-400/10 px-3 py-1 text-bolt-400">
                💯 Free forever
              </span>
            </div>
          </div>

          <DemoBoard />
        </section>

        {/* Kid profiles — right below the hero */}
        <section id="profiles" class="scroll-mt-20">
          <div class="text-center">
            <h2 class="font-display text-2xl font-extrabold text-white sm:text-3xl">
              Who's coding today?{" "}
              <span class="inline-block animate-float">👋</span>
            </h2>
            <p class="mt-1 text-sm font-bold text-slate-400">
              Pick your buddy — everyone keeps their own stars and progress on
              this device.
            </p>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <For each={props.profiles}>
              {(profile) => (
                <button
                  type="button"
                  onClick={() => props.onSelect(profile.id)}
                  class={`group relative flex items-center gap-3 rounded-3xl border-2 p-4 text-left shadow-toy-sm transition hover:-translate-y-0.5 active:translate-y-0 ${
                    profile.id === props.activeId
                      ? "border-bolt-400 bg-bolt-400/10 hover:bg-bolt-400/15"
                      : "border-space-600 bg-space-800 hover:bg-space-700"
                  }`}
                >
                  <span
                    class={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-4xl shadow-inner ${
                      profile.id === props.activeId
                        ? "bg-bolt-400/20"
                        : "bg-space-700"
                    }`}
                  >
                    {profile.emoji}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-2">
                      <span class="truncate font-display text-xl font-extrabold text-white">
                        {profile.name}
                      </span>
                      <Show when={profile.id === props.activeId}>
                        <span class="shrink-0 rounded-full bg-bolt-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-space-950">
                          Last played
                        </span>
                      </Show>
                    </span>
                    <span class="mt-1 block text-sm font-extrabold text-amber-300">
                      ⭐ {starCount(profile)}/{MAX_STARS}
                    </span>
                    <span class="block text-xs font-bold text-slate-400">
                      {doneCount(profile)}/{ALL_LEVELS.length} levels done
                    </span>
                  </span>
                  <span class="text-2xl text-cyan-300 transition group-hover:translate-x-0.5">
                    ▶
                  </span>
                </button>
              )}
            </For>

            {/* Add profile card */}
            <button
              type="button"
              onClick={openCreate}
              class="flex min-h-28 items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-cyan-400/50 bg-space-800/50 p-4 font-display text-lg font-extrabold text-cyan-300 transition hover:border-cyan-300 hover:bg-cyan-400/10 active:translate-y-0.5"
            >
              <span class="text-2xl">＋</span>
              <span>New coder</span>
            </button>
          </div>

          <Show when={props.profiles.length === 0}>
            <p class="mt-3 text-center text-sm font-extrabold text-cyan-200">
              No coders yet — tap “New coder” to create your first buddy! 🚀
            </p>
          </Show>
        </section>

        {/* What you can do */}
        <section>
          <h2 class="text-center font-display text-2xl font-extrabold text-white sm:text-3xl">
            What you can do
          </h2>
          <div class="mt-4 grid gap-3 sm:grid-cols-3">
            <For each={STEPS}>
              {(step, i) => (
                <div
                  class={`rounded-3xl border-2 bg-gradient-to-b p-4 text-center shadow-toy-sm ${step.tint} bg-space-800/70`}
                >
                  <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-space-700 text-2xl">
                    {step.emoji}
                  </div>
                  <div class="mt-2 font-display text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                    Step {i() + 1}
                  </div>
                  <h3 class="font-display text-lg font-extrabold text-white">
                    {step.title}
                  </h3>
                  <p class="mt-1 text-sm font-bold text-slate-300">
                    {step.text}
                  </p>
                </div>
              )}
            </For>
          </div>
        </section>

        {/* Command showcase */}
        <section class="rounded-3xl border-2 border-space-600 bg-space-800/60 p-4 shadow-toy-sm sm:p-5">
          <div class="text-center">
            <h2 class="font-display text-2xl font-extrabold text-white sm:text-3xl">
              Commands you'll use
            </h2>
            <p class="mt-1 text-sm font-bold text-slate-400">
              Real coding words — small enough for your first programs.
            </p>
          </div>
          <div class="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <For each={SHOWCASE}>
              {(cmd) => {
                const info = () => COMMANDS[cmd.type];
                return (
                  <div class="flex flex-col gap-2 rounded-2xl border-2 border-space-600 bg-space-800 p-3">
                    <span
                      class={`inline-flex w-fit items-center gap-1.5 rounded-xl border-b-4 px-2.5 py-1.5 font-display text-xs font-extrabold text-white shadow-toy-sm sm:text-sm ${info().chip}`}
                    >
                      <span aria-hidden="true">{cmd.icon}</span>
                      <span>{cmd.name}</span>
                    </span>
                    <span class="text-xs font-bold leading-snug text-slate-300">
                      {cmd.desc}
                    </span>
                  </div>
                );
              }}
            </For>
          </div>
          <p class="mt-4 text-center text-xs font-bold text-slate-400">
            🏆 {WORLDS.length} worlds to explore:{" "}
            <For each={WORLDS}>
              {(world, i) => (
                <>
                  <span class="whitespace-nowrap text-cyan-200">
                    {world.emoji} {world.name}
                  </span>
                  {i() < WORLDS.length - 1 ? " · " : ""}
                </>
              )}
            </For>{" "}
            — can you get 3 stars on every level?
          </p>
        </section>

        {/* Footer */}
        <footer class="flex flex-col items-center gap-2 pb-4 text-center">
          <div class="flex items-center gap-1.5 opacity-80">
            <BrandMark class="h-5 w-5" />
            <Wordmark size="sm" class="text-sm" />
            <span class="text-xs font-bold text-slate-500">
              · Bolt's Code Lab
            </span>
          </div>
          <p class="text-xs font-bold text-slate-500">
            Play free in your browser. No ads, no accounts — progress stays on
            this device.
          </p>
        </footer>
      </div>

      {/* Create profile modal */}
      <Show when={creating()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitCreate}
            class="w-full max-w-md animate-pop-in rounded-3xl border-2 border-space-600 bg-space-800 p-5 shadow-toy"
          >
            <h2 class="font-display text-2xl font-extrabold text-white">
              New coder! 🎉
            </h2>
            <p class="mt-1 text-sm font-bold text-slate-400">
              Pick a buddy and a name.
            </p>

            <label
              class="mt-4 block font-display text-sm font-extrabold text-cyan-300"
              for="profile-name"
            >
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={newName()}
              maxLength={MAX_NAME_LENGTH}
              placeholder="Coder"
              autocomplete="off"
              onInput={(e) => setNewName(e.currentTarget.value)}
              class="mt-1 w-full rounded-2xl border-2 border-space-600 bg-space-900 px-4 py-3 font-display text-lg font-extrabold text-white outline-none placeholder:text-slate-600 focus:border-cyan-300"
            />

            <div class="mt-4 font-display text-sm font-extrabold text-cyan-300">
              Pick your emoji buddy
            </div>
            <div class="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-8">
              <For each={PROFILE_EMOJIS}>
                {(emoji) => (
                  <button
                    type="button"
                    aria-label={`Choose ${emoji}`}
                    onClick={() => setNewEmoji(emoji)}
                    class={`flex h-11 items-center justify-center rounded-xl border-2 text-2xl transition ${
                      newEmoji() === emoji
                        ? "scale-110 border-cyan-300 bg-cyan-400/20 shadow-[0_0_12px_rgba(103,232,249,0.45)]"
                        : "border-space-600 bg-space-700/50 hover:border-space-500 hover:bg-space-700"
                    }`}
                  >
                    {emoji}
                  </button>
                )}
              </For>
            </div>

            <div class="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                class="rounded-2xl border-b-4 border-slate-900 bg-slate-600 px-4 py-2.5 font-display text-sm font-extrabold text-white shadow-toy-sm transition hover:bg-slate-500 active:translate-y-0.5"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="rounded-2xl border-b-4 border-emerald-700 bg-bolt-500 px-5 py-2.5 font-display text-sm font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
              >
                Start coding ▶
              </button>
            </div>
          </form>
        </div>
      </Show>

      {/* Grown-ups gate */}
      <Show when={gateOpen()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitGate}
            class="w-full max-w-sm animate-pop-in rounded-3xl border-2 border-space-600 bg-space-800 p-5 text-center shadow-toy"
          >
            <div class="text-4xl">👪</div>
            <h2 class="mt-1 font-display text-2xl font-extrabold text-white">
              Grown-ups only
            </h2>
            <p class="mt-1 text-sm font-bold text-slate-400">
              Solve this to manage kid profiles:
            </p>
            <div class="mt-3 font-display text-3xl font-extrabold text-cyan-300">
              {gateA()} × {gateB()} = ?
            </div>
            <input
              type="number"
              inputMode="numeric"
              value={gateInput()}
              autofocus
              onInput={(e) => setGateInput(e.currentTarget.value)}
              class="mt-3 w-32 rounded-2xl border-2 border-space-600 bg-space-900 px-4 py-2.5 text-center font-display text-2xl font-extrabold text-white outline-none focus:border-cyan-300"
            />
            <Show when={gateError()}>
              <p class="mt-2 text-sm font-extrabold text-rose-300">
                {gateError()}
              </p>
            </Show>
            <div class="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setGateOpen(false)}
                class="rounded-2xl border-b-4 border-slate-900 bg-slate-600 px-4 py-2 font-display text-sm font-extrabold text-white shadow-toy-sm transition hover:bg-slate-500 active:translate-y-0.5"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="rounded-2xl border-b-4 border-amber-700 bg-amber-500 px-4 py-2 font-display text-sm font-extrabold text-space-950 shadow-toy-sm transition hover:bg-amber-400 active:translate-y-0.5"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      </Show>

      {/* Parent management panel */}
      <Show when={manageOpen()}>
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm">
          <div class="max-h-[90vh] w-full max-w-lg animate-pop-in overflow-y-auto rounded-3xl border-2 border-space-600 bg-space-800 p-5 shadow-toy">
            <h2 class="font-display text-2xl font-extrabold text-white">
              👪 Parent zone
            </h2>
            <p class="mt-1 text-sm font-bold text-slate-400">
              Reset stars or remove profiles on this device. This cannot be
              undone.
            </p>

            <div class="mt-4 flex flex-col gap-2">
              <For each={props.profiles}>
                {(profile) => (
                  <div class="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-space-600 bg-space-700/40 p-3">
                    <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-space-700 text-2xl">
                      {profile.emoji}
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="truncate font-display text-base font-extrabold text-white">
                        {profile.name}
                      </div>
                      <div class="text-xs font-bold text-slate-400">
                        ⭐ {starCount(profile)}/{MAX_STARS} ·{" "}
                        {doneCount(profile)}/{ALL_LEVELS.length} levels
                      </div>
                    </div>
                    <div class="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(`Reset all stars for ${profile.name}?`)
                          ) {
                            props.onResetProfile(profile.id);
                          }
                        }}
                        class="rounded-xl border-b-2 border-amber-700 bg-amber-500 px-3 py-1.5 font-display text-xs font-extrabold text-space-950 transition hover:bg-amber-400 active:translate-y-0.5"
                      >
                        Reset stars
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete profile "${profile.name}" and all their progress?`,
                            )
                          ) {
                            props.onDeleteProfile(profile.id);
                          }
                        }}
                        class="rounded-xl border-b-2 border-rose-800 bg-rose-600 px-3 py-1.5 font-display text-xs font-extrabold text-white transition hover:bg-rose-500 active:translate-y-0.5"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </For>
              <Show when={props.profiles.length === 0}>
                <p class="rounded-2xl border-2 border-dashed border-space-600 px-4 py-5 text-center text-sm font-bold text-slate-400">
                  No profiles right now.
                </p>
              </Show>
            </div>

            <div class="mt-5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={props.profiles.length === 0}
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete ALL kid profiles and all progress on this device? This cannot be undone.",
                    )
                  ) {
                    props.onResetAll();
                    setManageOpen(false);
                  }
                }}
                class="rounded-2xl border-b-4 border-rose-900 bg-rose-700 px-4 py-2 font-display text-sm font-extrabold text-white shadow-toy-sm transition hover:bg-rose-600 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-35"
              >
                Delete all profiles
              </button>
              <button
                type="button"
                onClick={() => setManageOpen(false)}
                class="rounded-2xl border-b-4 border-emerald-700 bg-bolt-500 px-5 py-2 font-display text-sm font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}

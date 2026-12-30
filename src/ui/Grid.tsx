import { For, Show, createMemo } from "solid-js";
import type { Frame, Gate, Level, Plate } from "../engine/types.ts";
import { Bolt } from "./Bolt.tsx";

interface Cell {
  x: number;
  y: number;
  key: string;
  wall: boolean;
  oil: boolean;
  charger: boolean;
  gate: Gate | null;
  plate: Plate | null;
  /** index into goal.tiles for paint goals, -1 otherwise */
  targetIndex: number;
}

const PAINT_GRADIENTS = [
  "from-pink-400 via-amber-300 to-cyan-300",
  "from-cyan-400 via-sky-300 to-violet-300",
  "from-amber-400 via-orange-300 to-rose-300",
  "from-emerald-400 via-lime-300 to-cyan-300",
];

const ITEM_EMOJI: Record<string, string> = {
  screw: "🔩",
  key: "🔑",
  battery: "🔋",
};

function itemEmoji(type: string): string {
  return ITEM_EMOJI[type] ?? "🔩";
}

export function Grid(props: { level: Level; frame: Frame }) {
  const W = () => props.level.grid.width;
  const H = () => props.level.grid.height;
  const state = () => props.frame.state;

  const targetIndexByKey = createMemo(() => {
    const map = new Map<string, number>();
    const g = props.level.goal;
    if (g.type === "visit") {
      g.tiles.forEach((t, i) => map.set(`${t.x},${t.y}`, i));
    }
    return map;
  });

  const cells = createMemo<Cell[]>(() => {
    const g = props.level.grid;
    const out: Cell[] = [];
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        const key = `${x},${y}`;
        out.push({
          x,
          y,
          key,
          wall: (g.walls || []).some((w) => w.x === x && w.y === y),
          oil: (g.hazards || []).some((h) => h.x === x && h.y === y),
          charger: !!g.goalTile && g.goalTile.x === x && g.goalTile.y === y,
          gate: (g.gates || []).find((gg) => gg.x === x && gg.y === y) ?? null,
          plate: (g.plates || []).find((p) => p.x === x && p.y === y) ?? null,
          targetIndex: targetIndexByKey().get(key) ?? -1,
        });
      }
    }
    return out;
  });

  const trailKeys = createMemo<Set<string>>(() => {
    const s = state();
    const set = new Set<string>();
    for (const t of s.trail) set.add(`${t.x},${t.y}`);
    return set;
  });

  const visibleItems = createMemo(() => state().items.filter((it) => !it.picked));

  const pctLeft = (x: number) => `${(x / W()) * 100}%`;
  const pctTop = (y: number) => `${(y / H()) * 100}%`;

  const gateOpen = (gate: Gate) => state().active.includes(gate.opensBy);
  const plateOn = (plate: Plate) => state().active.includes(plate.id);

  return (
    <div
      class="relative w-full rounded-3xl border-4 border-space-600 bg-space-900 shadow-toy select-none"
      style={{ "aspect-ratio": `${W()} / ${H()}` }}
    >
      <div
        class="grid h-full w-full overflow-hidden rounded-2xl"
        style={{
          "grid-template-columns": `repeat(${W()}, minmax(0, 1fr))`,
          "grid-template-rows": `repeat(${H()}, minmax(0, 1fr))`,
        }}
      >
        <For each={cells()}>
          {(cell) => {
            const onTrail = () =>
              trailKeys().has(cell.key) &&
              !(cell.x === state().x && cell.y === state().y);
            const painted = () => cell.targetIndex >= 0 && trailKeys().has(cell.key);
            const isOpenGate = () => !!cell.gate && gateOpen(cell.gate);
            return (
              <div
                class={`relative border border-space-900/60 ${
                  (cell.x + cell.y) % 2 === 0 ? "bg-space-700/55" : "bg-space-700/30"
                }`}
              >
                {/* trail dot */}
                <Show when={onTrail() && !cell.wall}>
                  <div class="absolute left-1/2 top-1/2 h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300/50" />
                </Show>

                {/* wall crate */}
                <Show when={cell.wall}>
                  <div class="absolute inset-[4%] flex items-center justify-center rounded-lg border-2 border-amber-950 bg-gradient-to-br from-amber-600 to-amber-800 text-[clamp(10px,2.2vw,22px)] shadow-inner">
                    📦
                  </div>
                </Show>

                {/* charging pad / goal tile */}
                <Show when={cell.charger && !cell.wall}>
                  <div class="absolute inset-[10%] flex items-center justify-center rounded-full border-2 border-bolt-400/70 bg-bolt-400/10 shadow-[0_0_18px_rgba(52,211,153,0.45)]">
                    <span class="animate-pulse text-[clamp(12px,2.6vw,26px)]">⚡</span>
                  </div>
                </Show>

                {/* oil puddle */}
                <Show when={cell.oil && !cell.wall}>
                  <div class="absolute inset-[8%] animate-pulse rounded-[45%] bg-gradient-to-br from-purple-400 via-fuchsia-500 to-indigo-700 opacity-85 shadow-inner">
                    <div class="absolute left-[22%] top-[28%] h-[14%] w-[14%] rounded-full bg-white/50" />
                    <div class="absolute right-[24%] top-[52%] h-[10%] w-[10%] rounded-full bg-white/40" />
                  </div>
                </Show>

                {/* paint goal target tile */}
                <Show when={cell.targetIndex >= 0 && !cell.wall}>
                  <Show
                    when={painted()}
                    fallback={
                      <div class="absolute inset-[10%] rounded-lg border-2 border-dashed border-amber-300/70 bg-amber-300/5" />
                    }
                  >
                    <div
                      class={`absolute inset-[6%] rounded-lg bg-gradient-to-br opacity-90 shadow-[0_0_12px_rgba(253,224,71,0.55)] ${
                        PAINT_GRADIENTS[cell.targetIndex % PAINT_GRADIENTS.length]
                      }`}
                    >
                      <div class="absolute left-[18%] top-[16%] h-[22%] w-[22%] rounded-full bg-white/50" />
                    </div>
                  </Show>
                </Show>

                {/* pressure plate / button */}
                <Show when={cell.plate && !cell.wall}>
                  <div
                    class={`absolute inset-[20%] flex items-center justify-center rounded-full border-2 transition-colors ${
                      plateOn(cell.plate!)
                        ? "border-emerald-300 bg-emerald-400/40 shadow-[0_0_14px_rgba(52,211,153,0.85)]"
                        : "border-slate-400/70 bg-slate-600/60"
                    }`}
                  >
                    <div
                      class={`h-[32%] w-[32%] rounded-full ${
                        plateOn(cell.plate!) ? "bg-emerald-200" : "bg-slate-400/80"
                      }`}
                    />
                  </div>
                </Show>

                {/* gate */}
                <Show when={cell.gate}>
                  <Show
                    when={isOpenGate()}
                    fallback={
                      <div class="absolute inset-[4%] flex items-center justify-center rounded-lg border-2 border-rose-900 bg-gradient-to-b from-slate-500 to-slate-700 text-[clamp(10px,2.2vw,20px)] shadow-inner">
                        🔒
                      </div>
                    }
                  >
                    <div class="absolute inset-[8%] rounded-lg border-2 border-dashed border-emerald-400/60 bg-emerald-400/10 shadow-[0_0_10px_rgba(52,211,153,0.35)]" />
                  </Show>
                </Show>
              </div>
            );
          }}
        </For>
      </div>

      {/* items */}
      <For each={visibleItems()}>
        {(item) => (
          <div
            class="pointer-events-none absolute z-10 flex animate-float items-center justify-center text-[clamp(12px,2.6vw,26px)] transition-opacity"
            style={{
              left: pctLeft(item.x),
              top: pctTop(item.y),
              width: `${100 / W()}%`,
              height: `${100 / H()}%`,
            }}
          >
            <span class="drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]">
              {itemEmoji(item.type)}
            </span>
          </div>
        )}
      </For>

      {/* Bolt */}
      <div
        class="pointer-events-none absolute z-20 flex items-center justify-center transition-[left,top] duration-200 ease-out"
        style={{
          left: pctLeft(state().x),
          top: pctTop(state().y),
          width: `${100 / W()}%`,
          height: `${100 / H()}%`,
        }}
      >
        <div class="relative flex h-[86%] w-[86%] items-center justify-center">
          <Bolt dir={state().dir} mood={state().mood} />
          <Show when={state().said}>
            <div class="absolute -top-1 left-1/2 z-30 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-2xl border-2 border-space-900 bg-white px-2.5 py-1 font-display text-xs font-extrabold text-space-900 shadow-toy-sm animate-pop-in sm:text-sm">
              {state().said}
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}

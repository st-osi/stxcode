import { For } from "solid-js";
import { Bolt } from "./Bolt.tsx";

const WIDTH = 5;
const HEIGHT = 4;
const WALLS = new Set(["1,1", "3,2", "4,2"]);
const SCREW = "0,1";
const CHARGER = "4,1";

/** Decorative animated mini-board for the landing page (pure CSS animation). */
export function DemoBoard() {
  const tiles = () => {
    const out: { key: string; wall: boolean; screw: boolean; charger: boolean }[] = [];
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const key = `${x},${y}`;
        out.push({
          key,
          wall: WALLS.has(key),
          screw: key === SCREW,
          charger: key === CHARGER,
        });
      }
    }
    return out;
  };

  return (
    <div class="relative mx-auto w-full max-w-xs sm:max-w-sm" aria-hidden="true">
      {/* soft glow behind the board */}
      <div class="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-cyan-400/20 via-transparent to-bolt-400/20 blur-xl" />

      <div class="relative aspect-[5/4] w-full rounded-3xl border-4 border-space-600 bg-space-900 shadow-toy">
        {/* tiles */}
        <div class="grid h-full w-full grid-cols-5 grid-rows-4 overflow-hidden rounded-2xl">
          <For each={tiles()}>
            {(tile) => (
              <div
                class={`relative border border-space-900/60 ${
                  tile.key.split(",").reduce((a, b) => a + Number(b), 0) % 2 === 0
                    ? "bg-space-700/55"
                    : "bg-space-700/30"
                }`}
              >
                {tile.wall && (
                  <div class="absolute inset-[4%] flex items-center justify-center rounded-lg border-2 border-amber-950 bg-gradient-to-br from-amber-600 to-amber-800 text-[clamp(10px,2.2vw,20px)] shadow-inner">
                    📦
                  </div>
                )}
                {tile.charger && (
                  <div class="absolute inset-[10%] flex items-center justify-center rounded-full border-2 border-bolt-400/70 bg-bolt-400/10 shadow-[0_0_18px_rgba(52,211,153,0.45)]">
                    <span class="animate-pulse text-[clamp(12px,2.6vw,24px)]">⚡</span>
                  </div>
                )}
                {tile.screw && (
                  <div class="absolute inset-0 flex animate-float items-center justify-center text-[clamp(12px,2.6vw,24px)] drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]">
                    🔩
                  </div>
                )}
              </div>
            )}
          </For>
        </div>

        {/* animated Bolt: (0,3) -> (2,3) -> up to (2,1) -> right to (4,1) */}
        <div class="demo-bolt pointer-events-none absolute z-20 flex items-center justify-center">
          <div class="demo-bolt-spin flex h-[86%] w-[86%] items-center justify-center">
            <Bolt dir="E" mood="happy" />
          </div>
        </div>

        {/* speech bubble */}
        <div class="demo-say pointer-events-none absolute left-[62%] top-0 z-30 whitespace-nowrap rounded-2xl border-2 border-space-900 bg-white px-2.5 py-1 font-display text-xs font-extrabold text-space-900 shadow-toy-sm sm:text-sm">
          beep boop!
        </div>
      </div>

      {/* caption under the board */}
      <div class="mt-3 text-center font-display text-xs font-extrabold text-slate-400 sm:text-sm">
        <span class="text-cyan-300">REPEAT</span> ·{" "}
        <span class="text-bolt-400">RUN</span> ·{" "}
        <span class="text-amber-300">WIN STARS ⭐</span>
      </div>
    </div>
  );
}

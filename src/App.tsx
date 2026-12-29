import { Show, createMemo, createSignal } from "solid-js";
import { ALL_LEVELS, getLevel, getLevelIndex, getNextLevel } from "./levels/index.ts";
import {
  clearProgress,
  loadProgress,
  recordStars,
  saveProgress,
} from "./progress/storage.ts";
import type { Progress } from "./progress/storage.ts";
import { GameScreen } from "./ui/GameScreen.tsx";
import { LevelMap } from "./ui/LevelMap.tsx";

type View = { kind: "map" } | { kind: "play"; levelId: string };

export default function App() {
  const [progress, setProgress] = createSignal<Progress>(loadProgress());
  const [view, setView] = createSignal<View>({ kind: "map" });

  const currentLevel = createMemo(() => {
    const v = view();
    return v.kind === "play" ? getLevel(v.levelId) : undefined;
  });

  function handleWin(levelId: string, stars: number) {
    setProgress((prev) => {
      const next = recordStars(prev, levelId, stars);
      saveProgress(next);
      return next;
    });
  }

  function handleResetProgress() {
    clearProgress();
    setProgress({ stars: {} });
  }

  return (
    <main class="min-h-screen w-full">
      <Show when={currentLevel()} keyed>
        {(level) => (
          <GameScreen
            level={level}
            levelNumber={getLevelIndex(level.id) + 1}
            totalLevels={ALL_LEVELS.length}
            hasNext={!!getNextLevel(level.id)}
            onExit={() => setView({ kind: "map" })}
            onNext={() => {
              const next = getNextLevel(level.id);
              if (next) setView({ kind: "play", levelId: next.id });
              else setView({ kind: "map" });
            }}
            onWin={(stars) => handleWin(level.id, stars)}
          />
        )}
      </Show>
      <Show when={!currentLevel()}>
        <LevelMap
          progress={progress()}
          onPlay={(levelId) => setView({ kind: "play", levelId })}
          onResetProgress={handleResetProgress}
        />
      </Show>
    </main>
  );
}

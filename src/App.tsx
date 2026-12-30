import { Show, createMemo, createSignal, onMount } from "solid-js";
import { ALL_LEVELS, getLevel, getLevelIndex, getNextLevel } from "./levels/index.ts";
import { recordStars } from "./progress/storage.ts";
import {
  loadProfileStore,
  makeProfileId,
  saveProfileStore,
  takeLegacyStars,
} from "./progress/db.ts";
import type { Profile, ProfileStore } from "./progress/db.ts";
import { GameScreen } from "./ui/GameScreen.tsx";
import { LevelMap } from "./ui/LevelMap.tsx";
import { ProfileScreen } from "./ui/ProfileScreen.tsx";
import { Brand } from "./ui/Brand.tsx";
import { UpdateToast } from "./ui/UpdateToast.tsx";

type View =
  | { kind: "profiles" }
  | { kind: "map" }
  | { kind: "play"; levelId: string };

export default function App() {
  const [store, setStore] = createSignal<ProfileStore>({
    profiles: [],
    activeId: null,
  });
  const [loaded, setLoaded] = createSignal(false);
  const [view, setView] = createSignal<View>({ kind: "profiles" });

  onMount(async () => {
    const s = await loadProfileStore();
    setStore(s);
    setLoaded(true);
    if (s.activeId && s.profiles.some((p) => p.id === s.activeId)) {
      setView({ kind: "map" });
    }
  });

  function commit(next: ProfileStore) {
    setStore(next);
    void saveProfileStore(next);
  }

  const activeProfile = createMemo(() => {
    const s = store();
    return s.profiles.find((p) => p.id === s.activeId) ?? null;
  });

  const currentLevel = createMemo(() => {
    const v = view();
    return v.kind === "play" ? getLevel(v.levelId) : undefined;
  });

  function selectProfile(id: string) {
    commit({ ...store(), activeId: id });
    setView({ kind: "map" });
  }

  function createProfile(name: string, emoji: string) {
    const s = store();
    // Old single-player progress (if any) becomes the first kid's stars once.
    const stars = s.profiles.length === 0 ? takeLegacyStars() : {};
    const profile: Profile = {
      id: makeProfileId(),
      name,
      emoji,
      createdAt: Date.now(),
      stars,
    };
    commit({ profiles: [...s.profiles, profile], activeId: profile.id });
    setView({ kind: "map" });
  }

  function updateProfile(id: string, fn: (p: Profile) => Profile) {
    const s = store();
    commit({
      ...s,
      profiles: s.profiles.map((p) => (p.id === id ? fn(p) : p)),
    });
  }

  function handleWin(levelId: string, stars: number) {
    const active = activeProfile();
    if (!active) return;
    updateProfile(active.id, (p) => ({
      ...p,
      stars: recordStars({ stars: p.stars }, levelId, stars).stars,
    }));
  }

  function resetProfileProgress(id: string) {
    updateProfile(id, (p) => ({ ...p, stars: {} }));
  }

  function deleteProfile(id: string) {
    const s = store();
    const profiles = s.profiles.filter((p) => p.id !== id);
    const activeId = s.activeId === id ? null : s.activeId;
    commit({ profiles, activeId });
    if (!activeId) setView({ kind: "profiles" });
  }

  function resetAllProfiles() {
    commit({ profiles: [], activeId: null });
    setView({ kind: "profiles" });
  }

  return (
    <main class="min-h-screen w-full">
      <Show
        when={loaded()}
        fallback={
          <div class="flex min-h-screen flex-col items-center justify-center gap-3">
            <Brand size="lg" tagline />
            <p class="text-sm font-bold text-slate-400">Waking up Bolt…</p>
          </div>
        }
      >
        <Show when={view().kind === "profiles" || !activeProfile()}>
          <ProfileScreen
            profiles={store().profiles}
            activeId={store().activeId}
            onSelect={selectProfile}
            onCreate={createProfile}
            onResetProfile={resetProfileProgress}
            onDeleteProfile={deleteProfile}
            onResetAll={resetAllProfiles}
          />
        </Show>

        <Show when={view().kind !== "profiles" ? activeProfile() : null}>
          {(profile) => (
            <>
              <Show when={currentLevel()} keyed>
                {(level) => (
                  <GameScreen
                    level={level}
                    profile={profile()}
                    levelNumber={getLevelIndex(level.id) + 1}
                    totalLevels={ALL_LEVELS.length}
                    hasNext={!!getNextLevel(level.id)}
                    onSwitchProfile={() => setView({ kind: "profiles" })}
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
                  profile={profile()}
                  onSwitchProfile={() => setView({ kind: "profiles" })}
                  onPlay={(levelId) => setView({ kind: "play", levelId })}
                />
              </Show>
            </>
          )}
        </Show>
      </Show>
      <UpdateToast />
    </main>
  );
}

# STxCode — Bolt's Code Lab (stxcode)

A free, browser-only coding game for kids ages 8–12. Kids give **Bolt the robot** simple
**word commands** (`MOVE`, `TURN LEFT`, `PICK`, `SAY`, `REPEAT`) to solve funny puzzles.

- **No backend, no database server, no external services.** Every level is a TypeScript
  file in the repo; the whole app ships to the browser as static files.
- **Kid profiles with emoji avatars.** Each kid gets their own stars and progress, stored
  locally in **IndexedDB** (with a `localStorage` mirror/fallback). Nothing leaves the device.
- **Parent zone** on the profile screen (behind a simple multiplication gate) to reset a
  kid's stars, delete a profile, or delete all profiles/progress.
- **Installable PWA / works offline.** After the first visit (or an install), Bolt's Code Lab
  runs with no network at all: a generated service worker precaches the app shell and all
  assets, and a web manifest + icons let kids install it to their home screen/desktop.
- **Stack:** SolidJS + TypeScript + Tailwind CSS v4 + Vite.

## Run it locally

You need [Node.js](https://nodejs.org/) 20+ (developed on Node 24).

```bash
npm install
npm run dev
```

Open the URL printed in the terminal (usually **http://localhost:5173**).

Other scripts:

```bash
npm test         # engine + level solvability tests (Node test runner, TypeScript)
npm run build    # typecheck + production build into dist/ (also generates dist/sw.js)
npm run preview  # serve the production build locally (PWA + offline work here)
```

To test the PWA: run `npm run build && npm run preview`, open the preview URL, then use the
browser's install button (or the **📲 Install app** button when the browser offers it). Once
loaded, the app keeps working offline. Service workers require `localhost` or HTTPS.
Regenerate the PNG icons any time with `powershell -File tools/make-icons.ps1`.

### Updating an installed / offline app

Every build produces a new `sw.js` with a content-hash cache name (`stxcode-<hash>`) and a
fresh precache list, so updates are safe and atomic:

1. Deploy the new build (the old app keeps working offline until then).
2. When the app next runs online — on launch, when it returns to the foreground, when the
   network comes back, or every 30 minutes — the browser downloads the new `sw.js` and
   precaches the new assets in the background. It does **not** activate yet.
3. The app shows a bottom toast: **"✨ A new version of STxCode is ready! [Update now]"**.
4. Tapping **Update now** activates the new worker (`SKIP_WAITING`), old `stxcode-*`
   caches are deleted, and the page reloads once into the new version.
5. Anyone offline simply stays on the cached version and gets the toast the next time
   they're online.

Profiles and stars live in IndexedDB and are never touched by updates. Tip: when hosting,
serve `sw.js` with `Cache-Control: no-cache` (GitHub Pages revalidates automatically and
browsers bypass the HTTP cache for service worker scripts by default).

## Worlds (6 worlds × 6 levels = 36 puzzles)

| World | Theme | Teaches |
|---|---|---|
| 1 🌅 Bolt Wakes Up | sequence | `MOVE`, turns, `PICK`, `SAY` |
| 2 🔁 The Loopy Lab | `REPEAT` | loops, counting, loop patterns |
| 3 🛠️ The Glitch Factory | debugging | fix-the-bug levels (wrong turn, missing step, wrong count, extra command) |
| 4 🎨 Pixel Art Lab | paint goals | `REPEAT` + turns draw lines, squares, letters and pictures |
| 5 🔐 The Locked Lab | plates & gates | step on buttons or `PICK` keys to open locked gates |
| 6 🗼 Loop-de-Loop Tower | nested `REPEAT` | loops inside loops (up to 3 deep), lap badges for each loop |

## How the game works

- Pick a level, read the story, build a program with the command chips (click to add,
  drag the ⠿ handle to reorder or to drag commands into/out of `REPEAT` loops — including
  nested loops; drag & drop uses Pointer Events so it works with mouse, touch (iPad) and
  pen. The small arrow buttons `↳` / `↱` / `▲` / `▼` / `✕` are handy shortcuts too).
- Press **Run** to watch Bolt act out each command step by step. **Step** runs one command
  at a time; **Reset** puts Bolt back at the start and clears your program.
- `REPEAT 3 … END` shows a lap counter (`lap 2 of 3`) while running so kids can *see* the
  loop. Nested loops show a lap badge on both the outer and inner loop.
- Solve a level to earn up to 3 stars:
  1. ⭐ solved
  2. ⭐⭐ solved with a program no longer than the level's solution
  3. ⭐⭐⭐ solved on the very first Run

## Project layout

```text
src/
  engine/        # framework-free game logic
    types.ts     # shared TypeScript types
    commands.ts  # command metadata, palette, helpers
    parser.ts    # compiles REPEAT..END programs into flat execution steps
    program.ts   # editable row model (drag & drop, append, remove, reorder)
    simulator.ts # runs a program against a level, returns animation frames
    simulator.test.ts
  levels/        # content-as-code: one file per world
    world1.ts    # World 1: Bolt Wakes Up (sequence)
    world2.ts    # World 2: The Loopy Lab (REPEAT)
    world3.ts    # World 3: The Glitch Factory (debugging)
    world4.ts    # World 4: Pixel Art Lab (paint/visit goals)
    world5.ts    # World 5: The Locked Lab (plates, keys, gates)
    world6.ts    # World 6: Loop-de-Loop Tower (nested REPEAT)
    index.ts
  progress/      # profiles + per-profile stars
    db.ts        # IndexedDB store (localStorage fallback), emoji list, legacy migration
    storage.ts   # star-recording helper
  ui/            # SolidJS components
    ProfileScreen.tsx  # emoji profile picker, new coder form, parent zone
    ProfilePill.tsx    # avatar + name "switch profile" button
    LevelMap.tsx
    GameScreen.tsx
    Grid.tsx
    Bolt.tsx
    ProgramBuilder.tsx
    WinModal.tsx
    Brand.tsx    # STxCode logo mark + wordmark
    install.ts   # beforeinstallprompt hook for the Install app button
    InstallButton.tsx
    update.ts    # service worker update checks + "Update now" activation
    UpdateToast.tsx
  App.tsx
  main.tsx       # renders app + initializes install prompt and SW updates
  index.css      # Tailwind v4 + theme tokens
public/
  manifest.webmanifest  # PWA manifest (standalone, icons, theme)
  favicon.svg
  icons/                # PNG icons generated by tools/make-icons.ps1
tools/
  make-icons.ps1        # code-generated PWA icons
```

## Add a new level (all in code)

Add an object to one of the `src/levels/world*.ts` files:

```ts
{
  id: "w2-7",
  world: 2,
  worldName: "The Loopy Lab",
  title: "My New Level",
  story: "A short, funny mission for Bolt.",
  // goal options:
  //   { type: "reach", x: 4, y: 2 }
  //   { type: "pick", itemType: "screw" }         (items: type "screw" | "key" | ...)
  //   { type: "visit", tiles: [{ x: 1, y: 1 }, ...] }   (paint goal)
  goal: { type: "reach", x: 4, y: 2 },
  learn: "The one idea this level teaches.",
  grid: {
    width: 5,
    height: 5,
    start: { x: 0, y: 2, dir: "E" },
    walls: [],
    hazards: [],                               // { x, y, type: "oil" }
    items: [],
    goalTile: { x: 4, y: 2, type: "charger" },
    // optional world 5 mechanics:
    // plates: [{ x: 1, y: 1, id: "p1" }],     // latched buttons
    // gates:  [{ x: 3, y: 1, opensBy: "p1" }], // stays locked until plate/key id is active
  },
  allowed: ["MOVE", "REPEAT"],
  // REPEAT..END can be nested (up to 3 levels deep) in starter/solution:
  starter: [{ type: "REPEAT", arg: 3 }, { type: "MOVE" }, { type: "END" }],
  solution: [{ type: "REPEAT", arg: 4 }, { type: "MOVE" }, { type: "END" }],
  hints: ["First hint.", "Second hint."],
  maxLines: 8,
  win: { line: "Bolt says something silly!" },
}
```

Then run `npm test` — every level's `solution` is automatically simulated and must win.

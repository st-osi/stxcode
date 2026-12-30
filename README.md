# STxCode — Bolt's Code Lab (stxcode)

A free, browser-only coding game for kids ages 8–10. Kids give **Bolt the robot** simple
**word commands** (`MOVE`, `TURN LEFT`, `PICK`, `SAY`, `REPEAT`) to solve funny puzzles.

- **No backend, no database server, no external services.** Every level is a TypeScript
  file in the repo; the whole app ships to the browser as static files.
- **Kid profiles with emoji avatars.** Each kid gets their own stars and progress, stored
  locally in **IndexedDB** (with a `localStorage` mirror/fallback). Nothing leaves the device.
- **Parent zone** on the profile screen (behind a simple multiplication gate) to reset a
  kid's stars, delete a profile, or delete all profiles/progress.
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
npm run build    # typecheck + production build into dist/
npm run preview  # serve the production build locally
```

## How the game works

- Pick a level, read the story, build a program with the command chips (click to add,
  drag to reorder, drag into/out of a `REPEAT` loop, or use the small arrow buttons).
- Press **Run** to watch Bolt act out each command step by step. **Step** runs one command
  at a time; **Reset** puts Bolt back at the start and clears your program.
- `REPEAT 3 … END` shows a lap counter (`lap 2 of 3`) while running so kids can *see* the loop.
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
  App.tsx
  main.tsx
  index.css      # Tailwind v4 + theme tokens
```

## Add a new level (all in code)

Add an object to `src/levels/world1.ts` or `src/levels/world2.ts`:

```ts
{
  id: "w2-7",
  world: 2,
  worldName: "The Loopy Lab",
  title: "My New Level",
  story: "A short, funny mission for Bolt.",
  goal: { type: "reach", x: 4, y: 2 },        // or { type: "pick", itemType: "screw" }
  learn: "The one idea this level teaches.",
  grid: {
    width: 5,
    height: 5,
    start: { x: 0, y: 2, dir: "E" },
    walls: [],
    hazards: [],
    items: [],
    goalTile: { x: 4, y: 2, type: "charger" },
  },
  allowed: ["MOVE", "REPEAT"],
  starter: [{ type: "REPEAT", arg: 3 }, { type: "MOVE" }, { type: "END" }],
  solution: [{ type: "REPEAT", arg: 4 }, { type: "MOVE" }, { type: "END" }],
  hints: ["First hint.", "Second hint."],
  maxLines: 8,
  win: { line: "Bolt says something silly!" },
}
```

Then run `npm test` — every level's `solution` is automatically simulated and must win.

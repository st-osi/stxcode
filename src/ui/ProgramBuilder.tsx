import { For, Show, createMemo, createSignal, onCleanup } from "solid-js";
import type { JSX } from "solid-js";
import type { CmdType, ProgramCmd, RepeatFrame } from "../engine/types.ts";
import { COMMANDS, PALETTE } from "../engine/commands.ts";
import {
  appendCommand,
  countChips,
  cycleSayAt,
  dropItem,
  moveRowAt,
  removeRowAt,
  setRepeatCountAt,
} from "../engine/program.ts";
import type {
  CmdRow,
  DropTarget,
  RepeatRow,
  Row,
  RowPath,
} from "../engine/program.ts";

interface Props {
  rows: Row[];
  setRows: (updater: (rows: Row[]) => Row[]) => void;
  allowed: CmdType[];
  maxLines: number;
  disabled: boolean;
  activeLine: number | null;
  activeRepeats: RepeatFrame[];
}

const REPEAT_THEMES = [
  {
    border: "border-violet-400/40",
    bg: "bg-violet-500/10",
    active: "border-cyan-300/80 bg-violet-500/20",
    rail: "border-violet-400/50",
    hint: "border-violet-400/40 text-violet-200/70",
  },
  {
    border: "border-fuchsia-400/40",
    bg: "bg-fuchsia-500/10",
    active: "border-cyan-300/80 bg-fuchsia-500/20",
    rail: "border-fuchsia-400/50",
    hint: "border-fuchsia-400/40 text-fuchsia-200/70",
  },
  {
    border: "border-pink-400/40",
    bg: "bg-pink-500/10",
    active: "border-cyan-300/80 bg-pink-500/20",
    rail: "border-pink-400/50",
    hint: "border-pink-400/40 text-pink-200/70",
  },
];

interface DragInfo {
  src: RowPath;
  label: string;
  icon: string;
  chip: string;
}

interface GapEntry {
  key: () => string;
  target: () => DropTarget;
}

function gapKey(container: RowPath, index: number): string {
  return `${container.join(".")}#${index}`;
}

function pathStartsWith(prefix: RowPath, path: RowPath): boolean {
  return (
    prefix.length <= path.length && prefix.every((v, i) => path[i] === v)
  );
}

export function ProgramBuilder(props: Props) {
  // Active pointer drag (mouse, touch or pen). `pos` is the pointer position.
  const [drag, setDrag] = createSignal<
    (DragInfo & { x: number; y: number }) | null
  >(null);
  const [dropTargetKey, setDropTargetKey] = createSignal<string | null>(null);

  const dragging = () => drag() !== null;
  const paletteTypes = createMemo(() =>
    PALETTE.filter((t) => props.allowed.includes(t)),
  );
  const chipCount = createMemo(() => countChips(props.rows));
  const costOf = (t: CmdType) => (t === "REPEAT" ? 3 : 1);
  const canAdd = (t: CmdType) =>
    !props.disabled && chipCount() + costOf(t) <= props.maxLines;

  /** flat program index of every command id, matching the parser's lineIndex */
  const flatIndex = createMemo(() => {
    const map = new Map<string, number>();
    let idx = 0;
    const walk = (list: Row[]) => {
      for (const row of list) {
        if (row.kind === "cmd") {
          map.set(row.cmd.id, idx++);
        } else {
          map.set(row.header.id, idx++);
          walk(row.body);
          map.set(row.end.id, idx++);
        }
      }
    };
    walk(props.rows);
    return map;
  });

  const lineOf = (id: string) => flatIndex().get(id) ?? -1;

  const update = (fn: (rows: Row[]) => Row[] | null) => {
    if (props.disabled) return;
    const next = fn(props.rows);
    if (next) props.setRows(() => next);
  };

  // --- Pointer drag & drop -------------------------------------------------

  const gapRegistry = new Map<HTMLElement, GapEntry>();
  let scrollEl: HTMLDivElement | undefined;

  let pending:
    | {
        pointerId: number;
        startX: number;
        startY: number;
        info: DragInfo;
        started: boolean;
      }
    | null = null;
  let lastPointer = { x: 0, y: 0 };
  let scrollTimer: number | undefined;

  function stopScrollTimer() {
    if (scrollTimer !== undefined) {
      window.clearInterval(scrollTimer);
      scrollTimer = undefined;
    }
  }

  function removeWindowListeners() {
    window.removeEventListener("pointermove", onWinPointerMove);
    window.removeEventListener("pointerup", onWinPointerUp);
    window.removeEventListener("pointercancel", onWinPointerCancel);
    stopScrollTimer();
  }

  onCleanup(() => {
    removeWindowListeners();
  });

  function beginDrag(e: PointerEvent, info: DragInfo) {
    if (props.disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (!targetEl) return;
    // Buttons inside chips (arrows, +/- , delete) must keep working normally.
    if (targetEl.closest("button")) return;
    // On touch, only the grip handle starts a drag so the page can still scroll.
    const onHandle = !!targetEl.closest("[data-drag-handle]");
    if (e.pointerType !== "mouse" && !onHandle) return;

    removeWindowListeners();
    pending = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      info,
      started: false,
    };
    window.addEventListener("pointermove", onWinPointerMove, { passive: false });
    window.addEventListener("pointerup", onWinPointerUp);
    window.addEventListener("pointercancel", onWinPointerCancel);
  }

  function onWinPointerMove(e: PointerEvent) {
    if (!pending || e.pointerId !== pending.pointerId) return;
    const dx = e.clientX - pending.startX;
    const dy = e.clientY - pending.startY;
    if (!pending.started) {
      if (dx * dx + dy * dy < 36) return; // small movement threshold (6px)
      pending.started = true;
      setDrag({ ...pending.info, x: e.clientX, y: e.clientY });
      scrollTimer = window.setInterval(autoScrollTick, 60);
    }
    if (e.cancelable) e.preventDefault();
    updateDragPosition(e.clientX, e.clientY);
  }

  function onWinPointerUp(e: PointerEvent) {
    if (!pending || e.pointerId !== pending.pointerId) return;
    const started = pending.started;
    const info = pending.info;
    removeWindowListeners();
    pending = null;

    if (started) {
      const key = dropTargetKey() ?? hitTestGap(e.clientX, e.clientY);
      const entry = key ? findGapByKey(key) : undefined;
      if (entry) {
        const res = dropItem(props.rows, info.src, entry.target());
        if (res) props.setRows(() => res);
      }
    }
    setDrag(null);
    setDropTargetKey(null);
  }

  function onWinPointerCancel() {
    removeWindowListeners();
    pending = null;
    setDrag(null);
    setDropTargetKey(null);
  }

  function updateDragPosition(x: number, y: number) {
    lastPointer = { x, y };
    setDrag((d) => (d ? { ...d, x, y } : d));
    const key = hitTestGap(x, y);
    if (dropTargetKey() !== key) setDropTargetKey(key);
  }

  function autoScrollTick() {
    if (!scrollEl || !pending || !pending.started) return;
    const r = scrollEl.getBoundingClientRect();
    const edge = 56;
    let delta = 0;
    if (lastPointer.y < r.top + edge) delta = -16;
    else if (lastPointer.y > r.bottom - edge) delta = 16;
    if (delta !== 0) {
      const before = scrollEl.scrollTop;
      scrollEl.scrollTop += delta;
      if (scrollEl.scrollTop !== before) {
        updateDragPosition(lastPointer.x, lastPointer.y);
      }
    }
  }

  function hitTestGap(x: number, y: number): string | null {
    const active = drag();
    let best: { key: string; dist: number } | null = null;
    for (const [el, entry] of gapRegistry) {
      if (!el.isConnected) {
        gapRegistry.delete(el);
        continue;
      }
      const target = entry.target();
      // A REPEAT block can't be dropped into its own body.
      if (active && pathStartsWith(active.src, target.container)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const padX = 32;
      const padY = Math.max(18, r.height / 2 + 6);
      if (x < r.left - padX || x > r.right + padX) continue;
      if (y < r.top - padY || y > r.bottom + padY) continue;
      const dist = Math.abs(y - cy) + Math.abs(x - cx) * 0.05;
      if (!best || dist < best.dist) best = { key: entry.key(), dist };
    }
    return best?.key ?? null;
  }

  function findGapByKey(key: string): GapEntry | undefined {
    for (const [el, entry] of gapRegistry) {
      if (!el.isConnected) {
        gapRegistry.delete(el);
        continue;
      }
      if (entry.key() === key) return entry;
    }
    return undefined;
  }

  // --- UI helpers ----------------------------------------------------------

  function IconButton(
    action: () => void,
    label: string,
    disabled: boolean,
    text: string,
  ) {
    return (
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          action();
        }}
        class="flex h-6 w-6 items-center justify-center rounded-lg bg-space-900/40 text-[11px] font-bold text-white/90 transition hover:bg-space-900/70 disabled:cursor-not-allowed disabled:opacity-25"
      >
        {text}
      </button>
    );
  }

  function DragHandle() {
    return (
      <span
        data-drag-handle
        title="Drag to move"
        aria-hidden="true"
        class={`flex h-6 w-6 shrink-0 touch-none select-none items-center justify-center rounded-lg bg-space-900/35 text-sm leading-none text-white/85 ${
          props.disabled ? "opacity-40" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        ⠿
      </span>
    );
  }

  function Gap(p: {
    container: RowPath;
    index: number;
    tall?: boolean;
    hint?: string;
    tone?: string;
  }) {
    const key = () => gapKey(p.container, p.index);
    const active = () => dropTargetKey() === key();
    const register = (node: HTMLDivElement) => {
      gapRegistry.set(node, {
        key,
        target: () => ({ container: p.container, index: p.index }),
      });
    };

    return (
      <Show
        when={!p.tall}
        fallback={
          <div
            ref={register}
            class={`flex min-h-12 items-center justify-center rounded-xl border-2 border-dashed px-3 py-2 text-center text-[11px] font-bold transition-colors ${
              active()
                ? "border-cyan-300 bg-cyan-300/15 text-cyan-100"
                : (p.tone ?? "border-violet-400/40 text-violet-200/70")
            }`}
          >
            {p.hint ?? "Drag a command here"}
          </div>
        }
      >
        <div
          ref={register}
          class={`relative shrink-0 transition-all ${
            dragging()
              ? `h-7 rounded-lg border-2 border-dashed ${
                  active()
                    ? "border-cyan-300 bg-cyan-300/15"
                    : "border-space-600/80 bg-space-700/25"
                }`
              : "h-1.5"
          }`}
        >
          <Show when={active()}>
            <div class="pointer-events-none absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.95)]" />
          </Show>
        </div>
      </Show>
    );
  }

  function Chip(c: {
    cmd: ProgramCmd;
    path: RowPath;
    lineNo: number;
    active: boolean;
    canUp: boolean;
    canDown: boolean;
    intoTarget: DropTarget | null;
    outTarget: DropTarget | null;
  }) {
    const info = () => COMMANDS[c.cmd.type];
    const isSay = () => c.cmd.type === "SAY";
    const label = () =>
      isSay() ? `SAY "${String(c.cmd.arg ?? "beep")}"` : info().label;
    return (
      <div
        onPointerDown={(e) =>
          beginDrag(e, {
            src: c.path,
            label: label(),
            icon: info().icon,
            chip: info().chip,
          })
        }
        onContextMenu={(e) => e.preventDefault()}
        class={`flex items-center gap-1.5 rounded-xl border-b-4 px-2 py-1.5 font-display text-xs font-extrabold text-white shadow-sm transition select-none sm:text-sm ${
          info().chip
        } ${
          c.active
            ? "ring-2 ring-cyan-200 ring-offset-2 ring-offset-space-800 brightness-110"
            : ""
        } ${props.disabled ? "opacity-60" : ""}`}
      >
        <DragHandle />
        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-space-900/45 text-[10px] font-bold text-white/80">
          {c.lineNo}
        </span>
        <span aria-hidden="true">{info().icon}</span>
        <span class="whitespace-nowrap">{label()}</span>
        <Show when={isSay()}>
          {IconButton(
            () => update((r) => cycleSayAt(r, c.path)),
            "Change what Bolt says",
            props.disabled,
            "🔄",
          )}
        </Show>
        <span class="ml-1 flex items-center gap-0.5">
          <Show when={c.intoTarget}>
            {IconButton(
              () => {
                const target = c.intoTarget;
                if (target) update((r) => dropItem(r, c.path, target));
              },
              "Move inside the loop",
              props.disabled,
              "↳",
            )}
          </Show>
          <Show when={c.outTarget}>
            {IconButton(
              () => {
                const target = c.outTarget;
                if (target) update((r) => dropItem(r, c.path, target));
              },
              "Move out of the loop",
              props.disabled,
              "↱",
            )}
          </Show>
          {IconButton(
            () => update((r) => moveRowAt(r, c.path, -1)),
            "Move up",
            props.disabled || !c.canUp,
            "▲",
          )}
          {IconButton(
            () => update((r) => moveRowAt(r, c.path, 1)),
            "Move down",
            props.disabled || !c.canDown,
            "▼",
          )}
          {IconButton(
            () => update((r) => removeRowAt(r, c.path)),
            "Remove",
            props.disabled,
            "✕",
          )}
        </span>
      </div>
    );
  }

  function RepeatBlock(b: {
    row: RepeatRow;
    path: RowPath;
    lineNo: number;
    canUp: boolean;
    canDown: boolean;
    activeInfo: RepeatFrame | undefined;
  }) {
    const depth = () => b.path.length;
    const theme = () =>
      REPEAT_THEMES[Math.min(depth() - 1, REPEAT_THEMES.length - 1)]!;
    const active = () => b.activeInfo !== undefined;
    const lapBadge = () =>
      b.activeInfo
        ? `lap ${b.activeInfo.lap} of ${b.activeInfo.totalLaps}`
        : null;
    const count = () => Number(b.row.header.arg ?? 2);

    return (
      <div
        class={`rounded-2xl border-2 p-1.5 transition-colors ${
          active() ? theme().active : `${theme().border} ${theme().bg}`
        }`}
      >
        {/* REPEAT header */}
        <div
          onPointerDown={(e) =>
            beginDrag(e, {
              src: b.path,
              label: `REPEAT ${count()}`,
              icon: "🔁",
              chip: COMMANDS.REPEAT.chip,
            })
          }
          onContextMenu={(e) => e.preventDefault()}
          class={`flex flex-wrap items-center gap-1.5 rounded-xl border-b-4 px-2 py-1.5 font-display text-xs font-extrabold text-white select-none sm:text-sm ${
            COMMANDS.REPEAT.chip
          } ${
            active()
              ? "ring-2 ring-cyan-200 ring-offset-2 ring-offset-space-800"
              : ""
          } ${props.disabled ? "opacity-60" : ""}`}
        >
          <DragHandle />
          <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-space-900/45 text-[10px] font-bold text-white/80">
            {b.lineNo}
          </span>
          <span aria-hidden="true">🔁</span>
          <span>REPEAT</span>
          <span class="flex items-center gap-1 rounded-lg bg-space-900/40 px-1 py-0.5">
            {IconButton(
              () => update((r) => setRepeatCountAt(r, b.path, -1)),
              "Fewer times",
              props.disabled || count() <= 2,
              "−",
            )}
            <span class="w-5 text-center text-sm font-extrabold">
              {count()}
            </span>
            {IconButton(
              () => update((r) => setRepeatCountAt(r, b.path, 1)),
              "More times",
              props.disabled || count() >= 9,
              "+",
            )}
          </span>
          <Show when={lapBadge()}>
            <span class="rounded-full bg-cyan-300 px-2 py-0.5 text-[10px] font-extrabold text-space-900">
              {lapBadge()}
            </span>
          </Show>
          <span class="ml-auto flex items-center gap-0.5">
            {IconButton(
              () => update((r) => moveRowAt(r, b.path, -1)),
              "Move loop up",
              props.disabled || !b.canUp,
              "▲",
            )}
            {IconButton(
              () => update((r) => moveRowAt(r, b.path, 1)),
              "Move loop down",
              props.disabled || !b.canDown,
              "▼",
            )}
            {IconButton(
              () => update((r) => removeRowAt(r, b.path)),
              "Remove loop",
              props.disabled,
              "✕",
            )}
          </span>
        </div>

        {/* REPEAT body */}
        <div class={`mt-1.5 flex flex-col border-l-4 pl-2 ${theme().rail}`}>
          <Show
            when={b.row.body.length > 0}
            fallback={
              <Gap
                container={b.path}
                index={0}
                tall={true}
                hint="Drag a command here to put it in the loop"
                tone={theme().hint}
              />
            }
          >
            <Gap container={b.path} index={0} />
            <For each={b.row.body}>
              {(row, rowIdx) =>
                renderRowWith(
                  () => b.row.body,
                  row,
                  rowIdx,
                  () => b.path,
                )
              }
            </For>
          </Show>
        </div>

        {/* END footer */}
        <div class="mt-1 flex items-center gap-2 rounded-lg bg-slate-700/60 px-2 py-1 font-display text-[11px] font-extrabold text-slate-300 sm:text-xs">
          <span class="flex h-5 w-5 items-center justify-center rounded-full bg-space-900/45 text-[10px]">
            {lineOf(b.row.end.id) + 1}
          </span>
          <span aria-hidden="true">🔚</span>
          <span>END</span>
        </div>
      </div>
    );
  }

  function renderRowWith(
    siblings: () => Row[],
    row: Row,
    rowIdx: () => number,
    container: () => RowPath,
  ): JSX.Element {
    const path = () => [...container(), rowIdx()];
    return (
      <div class="flex flex-col">
        <Show
          when={row.kind === "repeat"}
          fallback={(() => {
            const cmdRow = row as CmdRow;
            const intoTarget = (): DropTarget | null => {
              const i = rowIdx();
              if (i <= 0) return null;
              const prev = siblings()[i - 1];
              if (!prev || prev.kind !== "repeat") return null;
              return {
                container: [...container(), i - 1],
                index: prev.body.length,
              };
            };
            const outTarget = (): DropTarget | null => {
              const c = container();
              if (c.length === 0) return null;
              return {
                container: c.slice(0, -1),
                index: c[c.length - 1]! + 1,
              };
            };
            return (
              <Chip
                cmd={cmdRow.cmd}
                path={path()}
                lineNo={lineOf(cmdRow.cmd.id) + 1}
                active={props.activeLine === lineOf(cmdRow.cmd.id)}
                canUp={rowIdx() > 0}
                canDown={rowIdx() < siblings().length - 1}
                intoTarget={intoTarget()}
                outTarget={outTarget()}
              />
            );
          })()}
        >
          {(() => {
            const block = row as RepeatRow;
            const info = () =>
              props.activeRepeats.find(
                (a) => a.lineIndex === lineOf(block.header.id),
              );
            return (
              <RepeatBlock
                row={block}
                path={path()}
                lineNo={lineOf(block.header.id) + 1}
                canUp={rowIdx() > 0}
                canDown={rowIdx() < siblings().length - 1}
                activeInfo={info()}
              />
            );
          })()}
        </Show>
        <Gap container={container()} index={rowIdx() + 1} />
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-3 rounded-3xl border-2 border-space-600 bg-space-800/80 p-3 shadow-toy">
      <div>
        <h2 class="font-display text-base font-extrabold text-white sm:text-lg">
          Commands
        </h2>
        <p class="text-xs font-semibold text-slate-400">
          Click to add · drag the ⠿ handle to move a command (works with touch
          too)
        </p>
      </div>

      {/* Palette */}
      <div class="flex flex-wrap gap-2">
        <For each={paletteTypes()}>
          {(type) => {
            const info = () => COMMANDS[type];
            return (
              <button
                type="button"
                disabled={!canAdd(type)}
                title={info().desc}
                onClick={() => {
                  if (!canAdd(type)) return;
                  props.setRows((r) => appendCommand(r, type));
                }}
                class={`flex items-center gap-1.5 rounded-xl border-b-4 px-3 py-2 font-display text-sm font-extrabold text-white shadow-toy-sm transition active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-35 ${info().chip}`}
              >
                <span aria-hidden="true">{info().icon}</span>
                <span>{info().label}</span>
                <span class="text-base leading-none">+</span>
              </button>
            );
          }}
        </For>
      </div>

      {/* Program */}
      <div class="flex flex-col">
        <div class="mb-1 flex items-center justify-between">
          <span class="font-display text-sm font-extrabold uppercase tracking-wide text-cyan-300">
            Your program
          </span>
          <span
            class={`text-xs font-bold ${
              chipCount() > props.maxLines ? "text-rose-400" : "text-slate-400"
            }`}
          >
            {chipCount()}/{props.maxLines} lines
          </span>
        </div>

        <div
          ref={scrollEl}
          class={`max-h-[420px] overflow-y-auto pr-1 ${
            dragging() ? "touch-none" : ""
          }`}
        >
          <div class="flex flex-col">
            <Gap container={[]} index={0} />
            <For each={props.rows}>
              {(row, rowIdx) =>
                renderRowWith(
                  () => props.rows,
                  row,
                  rowIdx,
                  () => [],
                )
              }
            </For>
          </div>

          <Show when={props.rows.length === 0}>
            <div class="mt-1 rounded-xl border-2 border-dashed border-slate-500/50 px-3 py-4 text-center text-xs font-bold text-slate-400">
              No commands yet. Click a command above to start!
            </div>
          </Show>
        </div>
      </div>

      {/* Floating drag ghost that follows the finger / cursor */}
      <Show when={drag()}>
        {(d) => (
          <div
            class="pointer-events-none fixed z-[100] -translate-x-1/2 -translate-y-[150%]"
            style={{ left: `${d().x}px`, top: `${d().y}px` }}
          >
            <div
              class={`flex items-center gap-1.5 rounded-xl border-b-4 px-2.5 py-1.5 font-display text-xs font-extrabold text-white opacity-95 shadow-toy ${d().chip}`}
            >
              <span aria-hidden="true">{d().icon}</span>
              <span class="whitespace-nowrap">{d().label}</span>
            </div>
          </div>
        )}
      </Show>
    </div>
  );
}

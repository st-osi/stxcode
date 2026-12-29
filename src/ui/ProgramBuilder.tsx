import { For, Show, createMemo, createSignal } from "solid-js";
import type { CmdType, ProgramCmd } from "../engine/types.ts";
import { COMMANDS, PALETTE } from "../engine/commands.ts";
import {
  appendCommand,
  countChips,
  cycleSayArg,
  dropItem,
  moveItem,
  removeFromBody,
  removeRow,
  setRepeatCount,
} from "../engine/program.ts";
import type { CmdRow, DragSource, DropTarget, RepeatRow, Row } from "../engine/program.ts";

interface Props {
  rows: Row[];
  setRows: (updater: (rows: Row[]) => Row[]) => void;
  allowed: CmdType[];
  maxLines: number;
  disabled: boolean;
  activeLine: number | null;
  repeatLine: number | null;
  lap: number | null;
  totalLaps: number | null;
}

export function ProgramBuilder(props: Props) {
  const [dragSrc, setDragSrc] = createSignal<DragSource | null>(null);
  const [dropTarget, setDropTarget] = createSignal<string | null>(null);

  const dragging = () => dragSrc() !== null;
  const paletteTypes = createMemo(() =>
    PALETTE.filter((t) => props.allowed.includes(t)),
  );
  const chipCount = createMemo(() => countChips(props.rows));
  const unlimited = () => !Number.isFinite(props.maxLines);
  const costOf = (t: CmdType) => (t === "REPEAT" ? 3 : 1);
  const canAdd = (t: CmdType) =>
    !props.disabled &&
    (unlimited() || chipCount() + costOf(t) <= props.maxLines);

  /** flat program index of every command id, matching the parser's lineIndex */
  const flatIndex = createMemo(() => {
    const map = new Map<string, number>();
    let idx = 0;
    for (const row of props.rows) {
      if (row.kind === "cmd") {
        map.set(row.cmd.id, idx++);
      } else {
        map.set(row.header.id, idx++);
        for (const c of row.body) map.set(c.id, idx++);
        map.set(row.end.id, idx++);
      }
    }
    return map;
  });

  const lineOf = (id: string) => flatIndex().get(id) ?? -1;
  const update = (fn: (rows: Row[]) => Row[] | null) => {
    if (props.disabled) return;
    const next = fn(props.rows);
    if (next) props.setRows(() => next);
  };

  function startDrag(e: DragEvent, src: DragSource) {
    if (props.disabled) {
      e.preventDefault();
      return;
    }
    setDragSrc(src);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "stxcode");
    }
  }

  function endDrag() {
    setDragSrc(null);
    setDropTarget(null);
  }

  function Gap(propsGap: {
    kind: "row" | "body";
    row?: number;
    index: number;
    tall?: boolean;
    hint?: string;
  }) {
    const target = (): DropTarget =>
      propsGap.kind === "row"
        ? { kind: "row", index: propsGap.index }
        : { kind: "body", row: propsGap.row ?? 0, index: propsGap.index };
    const key = () => {
      const t = target();
      return t.kind === "row" ? `row:${t.index}` : `body:${t.row}:${t.index}`;
    };
    const active = () => dropTarget() === key();

    const handleOver = (e: DragEvent) => {
      if (props.disabled || !dragging()) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      if (dropTarget() !== key()) setDropTarget(key());
    };
    const handleLeave = () => {
      if (dropTarget() === key()) setDropTarget(null);
    };
    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      const src = dragSrc();
      setDropTarget(null);
      setDragSrc(null);
      if (!src || props.disabled) return;
      const res = dropItem(props.rows, src, target());
      if (res) props.setRows(() => res);
    };

    return (
      <Show
        when={!propsGap.tall}
        fallback={
          <div
            class={`flex min-h-10 items-center justify-center rounded-xl border-2 border-dashed px-3 py-2 text-center text-[11px] font-bold transition-colors ${
              active()
                ? "border-cyan-300 bg-cyan-300/15 text-cyan-100"
                : "border-violet-400/40 text-violet-200/70"
            }`}
            onDragOver={handleOver}
            onDragLeave={handleLeave}
            onDrop={handleDrop}
          >
            {propsGap.hint ?? "Drag a command here"}
          </div>
        }
      >
        <div
          class={`relative shrink-0 transition-all ${
            dragging() ? "h-3.5" : "h-1.5"
          }`}
          onDragOver={handleOver}
          onDragLeave={handleLeave}
          onDrop={handleDrop}
        >
          <Show when={active()}>
            <div class="pointer-events-none absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.95)]" />
          </Show>
        </div>
      </Show>
    );
  }

  function IconButton(action: () => void, label: string, disabled: boolean, text: string) {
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

  function Chip(c: {
    cmd: ProgramCmd;
    lineNo: number;
    rowIndex: number;
    bodyIndex?: number;
    active: boolean;
    canUp: boolean;
    canDown: boolean;
    showIntoLoop?: boolean;
    showOutOfLoop?: boolean;
  }) {
    const info = () => COMMANDS[c.cmd.type];
    const isSay = () => c.cmd.type === "SAY";
    return (
      <div
        draggable={!props.disabled}
        onDragStart={(e) => startDrag(e, { rowIndex: c.rowIndex, bodyIndex: c.bodyIndex })}
        onDragEnd={endDrag}
        class={`flex items-center gap-1.5 rounded-xl border-b-4 px-2 py-1.5 font-display text-xs font-extrabold text-white shadow-sm transition sm:text-sm ${
          info().chip
        } ${c.active ? "ring-2 ring-cyan-200 ring-offset-2 ring-offset-space-800 brightness-110" : ""} ${
          props.disabled ? "opacity-60" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-space-900/45 text-[10px] font-bold text-white/80">
          {c.lineNo}
        </span>
        <span aria-hidden="true">{info().icon}</span>
        <span class="whitespace-nowrap">
          {isSay() ? `SAY "${String(c.cmd.arg ?? "beep")}"` : info().label}
        </span>
        <Show when={isSay()}>
          {IconButton(
            () => update((r) => cycleSayArg(r, c.rowIndex, c.bodyIndex)),
            "Change what Bolt says",
            props.disabled,
            "🔄",
          )}
        </Show>
        <span class="ml-1 flex items-center gap-0.5">
          <Show when={c.showIntoLoop}>
            {IconButton(
              () => {
                const prev = props.rows[c.rowIndex - 1];
                if (prev && prev.kind === "repeat") {
                  update((r) =>
                    dropItem(
                      r,
                      { rowIndex: c.rowIndex },
                      { kind: "body", row: c.rowIndex - 1, index: prev.body.length },
                    ),
                  );
                }
              },
              "Move inside the loop",
              props.disabled,
              "↳",
            )}
          </Show>
          <Show when={c.showOutOfLoop}>
            {IconButton(
              () =>
                update((r) =>
                  dropItem(
                    r,
                    { rowIndex: c.rowIndex, bodyIndex: c.bodyIndex ?? 0 },
                    { kind: "row", index: c.rowIndex + 1 },
                  ),
                ),
              "Move out of the loop",
              props.disabled,
              "↱",
            )}
          </Show>
          {IconButton(
            () => update((r) => moveItem(r, c.rowIndex, c.bodyIndex, -1)),
            "Move up",
            props.disabled || !c.canUp,
            "▲",
          )}
          {IconButton(
            () => update((r) => moveItem(r, c.rowIndex, c.bodyIndex, 1)),
            "Move down",
            props.disabled || !c.canDown,
            "▼",
          )}
          {IconButton(
            () => {
              const bodyIdx = c.bodyIndex;
              if (bodyIdx === undefined) {
                update((r) => removeRow(r, c.rowIndex));
              } else {
                update((r) => removeFromBody(r, c.rowIndex, bodyIdx));
              }
            },
            "Remove",
            props.disabled,
            "✕",
          )}
        </span>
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
          Click to add · drag chips to move them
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
      <div class="flex min-h-0 flex-1 flex-col">
        <div class="mb-1 flex items-center justify-between">
          <span class="font-display text-sm font-extrabold uppercase tracking-wide text-cyan-300">
            Your program
          </span>
          <span
            class={`text-xs font-bold ${
              !unlimited() && chipCount() > props.maxLines
                ? "text-rose-400"
                : "text-slate-400"
            }`}
          >
            {unlimited()
              ? `${chipCount()} line${chipCount() === 1 ? "" : "s"}`
              : `${chipCount()}/${props.maxLines} lines`}
          </span>
        </div>

        <div class="max-h-[420px] overflow-y-auto pr-1">
          <div class="flex flex-col">
            <Gap kind="row" index={0} />
            <For each={props.rows}>
              {(row, rowIdx) => (
                <div class="flex flex-col">
                  <Show
                    when={row.kind === "cmd"}
                    fallback={
                      (() => {
                        const block = row as RepeatRow;
                        const headerIdx = () => rowIdx();
                        const headerActive = () =>
                          props.repeatLine === lineOf(block.header.id);
                        const lapBadge = () =>
                          headerActive() && props.lap !== null && props.totalLaps !== null
                            ? `lap ${props.lap} of ${props.totalLaps}`
                            : null;
                        return (
                          <div
                            class={`rounded-2xl border-2 p-1.5 transition-colors ${
                              headerActive()
                                ? "border-cyan-300/80 bg-violet-500/20"
                                : "border-violet-400/40 bg-violet-500/10"
                            }`}
                          >
                            {/* REPEAT header */}
                            <div
                              draggable={!props.disabled}
                              onDragStart={(e) =>
                                startDrag(e, { rowIndex: headerIdx() })
                              }
                              onDragEnd={endDrag}
                              class={`flex flex-wrap items-center gap-1.5 rounded-xl border-b-4 px-2 py-1.5 font-display text-xs font-extrabold text-white sm:text-sm ${
                                COMMANDS.REPEAT.chip
                              } ${headerActive() ? "ring-2 ring-cyan-200 ring-offset-2 ring-offset-space-800" : ""} ${
                                props.disabled ? "opacity-60" : "cursor-grab active:cursor-grabbing"
                              }`}
                            >
                              <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-space-900/45 text-[10px] font-bold text-white/80">
                                {lineOf(block.header.id) + 1}
                              </span>
                              <span aria-hidden="true">🔁</span>
                              <span>REPEAT</span>
                              <span class="flex items-center gap-1 rounded-lg bg-space-900/40 px-1 py-0.5">
                                {IconButton(
                                  () =>
                                    update((r) =>
                                      setRepeatCount(r, headerIdx(), -1),
                                    ),
                                  "Fewer times",
                                  props.disabled || Number(block.header.arg ?? 2) <= 2,
                                  "−",
                                )}
                                <span class="w-5 text-center text-sm font-extrabold">
                                  {Number(block.header.arg ?? 2)}
                                </span>
                                {IconButton(
                                  () =>
                                    update((r) =>
                                      setRepeatCount(r, headerIdx(), 1),
                                    ),
                                  "More times",
                                  props.disabled || Number(block.header.arg ?? 2) >= 9,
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
                                  () =>
                                    update((r) => moveItem(r, headerIdx(), undefined, -1)),
                                  "Move loop up",
                                  props.disabled || headerIdx() === 0,
                                  "▲",
                                )}
                                {IconButton(
                                  () =>
                                    update((r) => moveItem(r, headerIdx(), undefined, 1)),
                                  "Move loop down",
                                  props.disabled ||
                                    headerIdx() >= props.rows.length - 1,
                                  "▼",
                                )}
                                {IconButton(
                                  () => update((r) => removeRow(r, headerIdx())),
                                  "Remove loop",
                                  props.disabled,
                                  "✕",
                                )}
                              </span>
                            </div>

                            {/* REPEAT body */}
                            <div class="mt-1.5 flex flex-col border-l-4 border-violet-400/50 pl-2">
                              <Gap
                                kind="body"
                                row={headerIdx()}
                                index={0}
                                tall={block.body.length === 0}
                                hint="Drag a command here to put it in the loop"
                              />
                              <For each={block.body}>
                                {(cmd, bIdx) => (
                                  <div class="flex flex-col">
                                    <Chip
                                      cmd={cmd}
                                      lineNo={lineOf(cmd.id) + 1}
                                      rowIndex={headerIdx()}
                                      bodyIndex={bIdx()}
                                      active={props.activeLine === lineOf(cmd.id)}
                                      canUp={bIdx() > 0}
                                      canDown={bIdx() < block.body.length - 1}
                                      showOutOfLoop={true}
                                    />
                                    <Gap
                                      kind="body"
                                      row={headerIdx()}
                                      index={bIdx() + 1}
                                    />
                                  </div>
                                )}
                              </For>
                            </div>

                            {/* END footer */}
                            <div class="mt-1 flex items-center gap-2 rounded-lg bg-slate-700/60 px-2 py-1 font-display text-[11px] font-extrabold text-slate-300 sm:text-xs">
                              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-space-900/45 text-[10px]">
                                {lineOf(block.end.id) + 1}
                              </span>
                              <span aria-hidden="true">🔚</span>
                              <span>END</span>
                            </div>
                          </div>
                        );
                      })()
                    }
                  >
                    {(() => {
                      const cmdRow = row as CmdRow;
                      const idx = rowIdx();
                      const prevIsRepeat = () =>
                        idx > 0 && props.rows[idx - 1]?.kind === "repeat";
                      return (
                        <Chip
                          cmd={cmdRow.cmd}
                          lineNo={lineOf(cmdRow.cmd.id) + 1}
                          rowIndex={idx}
                          active={props.activeLine === lineOf(cmdRow.cmd.id)}
                          canUp={idx > 0}
                          canDown={idx < props.rows.length - 1}
                          showIntoLoop={prevIsRepeat()}
                        />
                      );
                    })()}
                  </Show>
                  <Gap kind="row" index={rowIdx() + 1} />
                </div>
              )}
            </For>
          </div>

          <Show when={props.rows.length === 0}>
            <div class="mt-1 rounded-xl border-2 border-dashed border-slate-500/50 px-3 py-4 text-center text-xs font-bold text-slate-400">
              No commands yet. Click a command above to start!
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}

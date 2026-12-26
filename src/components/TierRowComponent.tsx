import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { ChevronDown, ChevronUp, Eraser, Palette, Trash2 } from "lucide-react";
import type { CardFormat, CardSize, SteamGame, TierRow } from "../types";
import { TIER_COLOR_PALETTE } from "../utils/storage";
import { GameCard } from "./GameCard";

interface TierRowComponentProps {
  tier: TierRow;
  index: number;
  totalTiers: number;
  gamesMap: Record<string, SteamGame>;
  allTiers: TierRow[];
  cardFormat: CardFormat;
  cardSize: CardSize;
  showTitles: boolean;
  showPlaytime: boolean;
  readOnly?: boolean;
  onUpdateLabel: (tierId: string, label: string) => void;
  onUpdateColor: (tierId: string, color: string) => void;
  onMoveRow: (index: number, direction: -1 | 1) => void;
  onClearRow: (tierId: string) => void;
  onDeleteRow: (tierId: string) => void;
  onMoveGame: (gameId: string, targetContainerId: string) => void;
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#0f172a";
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0f172a" : "#ffffff";
}

export function TierRowComponent({
  tier,
  index,
  totalTiers,
  gamesMap,
  allTiers,
  cardFormat,
  cardSize,
  showTitles,
  showPlaytime,
  readOnly = false,
  onUpdateLabel,
  onUpdateColor,
  onMoveRow,
  onClearRow,
  onDeleteRow,
  onMoveGame,
}: TierRowComponentProps) {
  const [colorOpen, setColorOpen] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: tier.id,
    data: { containerId: tier.id },
    disabled: readOnly,
  });

  const textColor = getContrastTextColor(tier.color);
  const validGameIds = tier.gameIds.filter((id) => Boolean(gamesMap[id]));

  return (
    <div
      className={`group/row flex min-h-[116px] items-stretch border-b border-slate-800/90 last:border-b-0 transition-colors ${
        isOver ? "bg-sky-500/10" : "bg-[#101726]/80"
      }`}
    >
      {/* Tier label column */}
      <div
        className="relative flex w-24 shrink-0 flex-col items-center justify-center p-2 text-center sm:w-28"
        style={{ backgroundColor: tier.color, color: textColor }}
      >
        {readOnly ? (
          <span className="font-display break-words text-lg font-bold leading-tight sm:text-xl">{tier.label}</span>
        ) : (
          <textarea
            value={tier.label}
            onChange={(e) => onUpdateLabel(tier.id, e.target.value)}
            rows={tier.label.length > 7 ? 2 : 1}
            maxLength={24}
            aria-label={`Nom du tier ${tier.label}`}
            className="font-display w-full resize-none bg-transparent text-center text-lg font-bold leading-tight outline-none focus:rounded focus:bg-black/15 sm:text-xl"
            style={{ color: textColor }}
          />
        )}
      </div>

      {/* Droppable games area */}
      <div ref={setNodeRef} className="flex flex-1 flex-wrap content-start items-start gap-2 p-2.5 sm:p-3">
        <SortableContext items={validGameIds} strategy={rectSortingStrategy}>
          {validGameIds.map((gameId) => {
            const game = gamesMap[gameId];
            if (!game) return null;
            return (
              <GameCard
                key={game.id}
                game={game}
                containerId={tier.id}
                format={cardFormat}
                size={cardSize}
                showTitle={showTitles}
                showPlaytime={showPlaytime}
                readOnly={readOnly}
                tiers={allTiers}
                onMoveToContainer={onMoveGame}
              />
            );
          })}
        </SortableContext>

        {validGameIds.length === 0 && !readOnly && (
          <div
            data-export-ignore="true"
            className={`flex h-full min-h-[92px] w-full items-center justify-center rounded-lg border border-dashed text-xs transition-colors ${
              isOver
                ? "border-sky-400/70 bg-sky-500/10 text-sky-300"
                : "border-slate-800/80 text-slate-500"
            }`}
          >
            Glisse des jeux ici
          </div>
        )}
      </div>

      {/* Row controls (excluded from PNG export) */}
      {!readOnly && (
        <div
          data-export-ignore="true"
          className="relative flex w-10 shrink-0 flex-col items-center justify-center gap-1 border-l border-slate-800/80 bg-slate-950/40 py-1.5"
        >
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMoveRow(index, -1)}
            title="Monter ce tier"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setColorOpen((prev) => !prev)}
            title="Changer la couleur"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={validGameIds.length === 0}
            onClick={() => onClearRow(tier.id)}
            title="Vider ce tier"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={totalTiers <= 1}
            onClick={() => onDeleteRow(tier.id)}
            title="Supprimer ce tier"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={index === totalTiers - 1}
            onClick={() => onMoveRow(index, 1)}
            title="Descendre ce tier"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {colorOpen && (
            <div className="absolute top-1/2 right-11 z-40 w-44 -translate-y-1/2 rounded-xl border border-slate-700 bg-slate-900 p-2.5 shadow-2xl">
              <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-300">
                <span>Couleur du tier</span>
                <button
                  type="button"
                  onClick={() => setColorOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {TIER_COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      onUpdateColor(tier.id, c);
                      setColorOpen(false);
                    }}
                    className={`h-6 w-6 rounded-md border transition-transform hover:scale-110 cursor-pointer ${
                      tier.color.toLowerCase() === c ? "border-white ring-2 ring-sky-400" : "border-white/15"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label
                  title="Couleur personnalisée"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-dashed border-slate-500 text-[10px] text-slate-300 hover:border-white"
                >
                  +
                  <input
                    type="color"
                    value={tier.color}
                    onChange={(e) => onUpdateColor(tier.id, e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

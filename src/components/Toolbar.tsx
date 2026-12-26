import { Clock, LayoutGrid, Plus, RectangleHorizontal, RectangleVertical, Square, Type } from "lucide-react";
import type { CardFormat, CardSize } from "../types";
import { TIER_PRESETS } from "../utils/storage";

interface ToolbarProps {
  cardFormat: CardFormat;
  cardSize: CardSize;
  showTitles: boolean;
  showPlaytime: boolean;
  onCardFormatChange: (format: CardFormat) => void;
  onCardSizeChange: (size: CardSize) => void;
  onToggleTitles: () => void;
  onTogglePlaytime: () => void;
  onAddTier: () => void;
  onApplyPreset: (presetIndex: number) => void;
}

export function Toolbar({
  cardFormat,
  cardSize,
  showTitles,
  showPlaytime,
  onCardFormatChange,
  onCardSizeChange,
  onToggleTitles,
  onTogglePlaytime,
  onAddTier,
  onApplyPreset,
}: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/70 px-3.5 py-2.5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-2">
        {/* Card Format */}
        <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950/70 p-0.5">
          <button
            type="button"
            onClick={() => onCardFormatChange("portrait")}
            title="Jaquettes verticales (2:3)"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
              cardFormat === "portrait" ? "bg-sky-500/20 text-sky-300" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <RectangleVertical className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Jaquette</span>
          </button>
          <button
            type="button"
            onClick={() => onCardFormatChange("square")}
            title="Carré (1:1)"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
              cardFormat === "square" ? "bg-sky-500/20 text-sky-300" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Square className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Carré</span>
          </button>
          <button
            type="button"
            onClick={() => onCardFormatChange("landscape")}
            title="Bannières horizontales Steam"
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
              cardFormat === "landscape" ? "bg-sky-500/20 text-sky-300" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <RectangleHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Bannière</span>
          </button>
        </div>

        {/* Card Size */}
        <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950/70 p-0.5">
          {(["sm", "md", "lg"] as CardSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onCardSizeChange(sz)}
              className={`rounded-md px-2 py-1 text-xs font-semibold uppercase transition-colors cursor-pointer ${
                cardSize === sz ? "bg-sky-500/20 text-sky-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {sz}
            </button>
          ))}
        </div>

        {/* Display toggles */}
        <button
          type="button"
          onClick={onToggleTitles}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            showTitles
              ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
              : "border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200"
          }`}
        >
          <Type className="h-3.5 w-3.5" />
          <span>Titres</span>
        </button>

        <button
          type="button"
          onClick={onTogglePlaytime}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            showPlaytime
              ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
              : "border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Temps</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <LayoutGrid className="h-3.5 w-3.5 text-slate-400" />
          <select
            aria-label="Modèle de tiers"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value !== "") {
                onApplyPreset(Number(e.target.value));
                e.target.value = "";
              }
            }}
            className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="" disabled>
              Modèles de tiers…
            </option>
            {TIER_PRESETS.map((preset, idx) => (
              <option key={preset.name} value={idx}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onAddTier}
          className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Ajouter un tier</span>
        </button>
      </div>
    </div>
  );
}

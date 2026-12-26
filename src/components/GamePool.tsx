import { useMemo, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { Eye, Plus, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import type { CardFormat, CardSize, SortOption, SteamGame, TierRow } from "../types";
import { GameCard } from "./GameCard";

interface GamePoolProps {
  poolIds: string[];
  hiddenIds: string[];
  gamesMap: Record<string, SteamGame>;
  tiers: TierRow[];
  cardFormat: CardFormat;
  cardSize: CardSize;
  showTitles: boolean;
  showPlaytime: boolean;
  hasReplayData: boolean;
  placedCount: number;
  onMoveGame: (gameId: string, targetContainerId: string) => void;
  onHideGame: (gameId: string) => void;
  onRestoreHidden: () => void;
  onResetBoard: () => void;
  onOpenAddModal: () => void;
}

export function GamePool({
  poolIds,
  hiddenIds,
  gamesMap,
  tiers,
  cardFormat,
  cardSize,
  showTitles,
  showPlaytime,
  hasReplayData,
  placedCount,
  onMoveGame,
  onHideGame,
  onRestoreHidden,
  onResetBoard,
  onOpenAddModal,
}: GamePoolProps) {
  const [search, setSearch] = useState("");
  const [minMinutes, setMinMinutes] = useState(0);
  const [sortBy, setSortBy] = useState<SortOption>(hasReplayData ? "replay" : "playtime");

  const { setNodeRef, isOver } = useDroppable({
    id: "pool",
    data: { containerId: "pool" },
  });

  const filteredIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = poolIds
      .map((id) => gamesMap[id])
      .filter((g): g is SteamGame => Boolean(g))
      .filter((g) => {
        if (q && !g.name.toLowerCase().includes(q)) return false;
        if (minMinutes > 0 && g.source !== "manual" && (g.playtimeForever ?? 0) < minMinutes) return false;
        return true;
      });

    list.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name, "fr");
      if (sortBy === "recent") return (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0);
      if (sortBy === "replay") {
        const diff = (b.replayPercent ?? -1) - (a.replayPercent ?? -1);
        if (diff !== 0) return diff;
      }
      return (b.playtimeForever ?? 0) - (a.playtimeForever ?? 0);
    });

    return list.map((g) => g.id);
  }, [poolIds, gamesMap, search, minMinutes, sortBy]);

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 backdrop-blur-sm">
      {/* Pool Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-base font-bold text-slate-100">Jeux à classer</h2>
          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
            {filteredIds.length}
            {filteredIds.length !== poolIds.length ? ` / ${poolIds.length}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer mes jeux…"
              className="w-40 rounded-lg border border-slate-800 bg-slate-950/80 py-1.5 pr-2.5 pl-8 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-500 sm:w-48"
            />
          </div>

          {/* Min playtime filter */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1 text-xs text-slate-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Temps de jeu minimum"
              value={minMinutes}
              onChange={(e) => setMinMinutes(Number(e.target.value))}
              className="bg-transparent text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value={0} className="bg-slate-900">
                Tous les temps
              </option>
              <option value={30} className="bg-slate-900">
                &gt; 30 min
              </option>
              <option value={120} className="bg-slate-900">
                &gt; 2 heures
              </option>
              <option value={600} className="bg-slate-900">
                &gt; 10 heures
              </option>
            </select>
          </div>

          {/* Sort */}
          <select
            aria-label="Trier les jeux"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500 cursor-pointer"
          >
            {hasReplayData && (
              <option value="replay" className="bg-slate-900">
                Tri : Part 2026
              </option>
            )}
            <option value="playtime" className="bg-slate-900">
              Tri : Temps total
            </option>
            <option value="recent" className="bg-slate-900">
              Tri : Dernière session
            </option>
            <option value="name" className="bg-slate-900">
              Tri : Nom (A-Z)
            </option>
          </select>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Ajouter un jeu</span>
          </button>

          {hiddenIds.length > 0 && (
            <button
              type="button"
              onClick={onRestoreHidden}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Restaurer ({hiddenIds.length})</span>
            </button>
          )}

          {placedCount > 0 && (
            <button
              type="button"
              onClick={onResetBoard}
              title="Remettre tous les jeux classés dans cette liste"
              className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-300 hover:border-amber-500/50 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Réinitialiser</span>
            </button>
          )}
        </div>
      </div>

      {/* Droppable pool area */}
      <div
        ref={setNodeRef}
        className={`min-h-[150px] p-4 transition-colors ${isOver ? "bg-sky-500/10" : ""}`}
      >
        {filteredIds.length > 0 ? (
          <SortableContext items={filteredIds} strategy={rectSortingStrategy}>
            <div className="flex flex-wrap gap-2.5">
              {filteredIds.map((id) => {
                const game = gamesMap[id];
                if (!game) return null;
                return (
                  <GameCard
                    key={game.id}
                    game={game}
                    containerId="pool"
                    format={cardFormat}
                    size={cardSize}
                    showTitle={showTitles}
                    showPlaytime={showPlaytime}
                    tiers={tiers}
                    onMoveToContainer={onMoveGame}
                    onHideGame={onHideGame}
                  />
                );
              })}
            </div>
          </SortableContext>
        ) : (
          <div className="flex min-h-[110px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center text-sm text-slate-400">
            {poolIds.length === 0 && placedCount > 0 ? (
              <p className="font-medium text-emerald-400">Bravo ! Tous tes jeux sont classés 🎉</p>
            ) : (
              <p>Aucun jeu ne correspond aux filtres actuels.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

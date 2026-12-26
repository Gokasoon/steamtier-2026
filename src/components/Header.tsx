import { CopyPlus, Download, Gamepad2, RefreshCw, Share2, Sparkles } from "lucide-react";
import type { DataSource, SteamPlayer } from "../types";

interface HeaderProps {
  player: SteamPlayer | null;
  source: DataSource;
  year: string;
  hasGames: boolean;
  isSharedView: boolean;
  exportingPng: boolean;
  onOpenConnect: () => void;
  onDownloadPng: () => void;
  onOpenShare: () => void;
  onCloneShared?: () => void;
  onExitShared?: () => void;
}

const SOURCE_LABELS: Record<DataSource, string> = {
  replay: "Steam Replay",
  "replay+owned": "Steam Replay + Biblio",
  owned: "Bibliothèque Steam",
  demo: "Mode Démo",
  empty: "",
};

export function Header({
  player,
  source,
  year,
  hasGames,
  isSharedView,
  exportingPng,
  onOpenConnect,
  onDownloadPng,
  onOpenShare,
  onCloneShared,
  onExitShared,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090d16]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-white">SteamTier</span>
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                {year === "all" ? "ALL" : year}
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-400 sm:block">Tier list de tes jeux Steam</p>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex flex-wrap items-center gap-2">
          {player && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5">
              {player.avatarUrl ? (
                <img src={player.avatarUrl} alt={player.personaName} className="h-6 w-6 rounded-md object-cover" />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-500/25 text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
              )}
              <div className="hidden leading-tight sm:block">
                <p className="text-xs font-semibold text-slate-100">{player.personaName}</p>
                {SOURCE_LABELS[source] && (
                  <p className="text-[10px] text-sky-400">{SOURCE_LABELS[source]}</p>
                )}
              </div>
              {!isSharedView && (
                <button
                  type="button"
                  onClick={onOpenConnect}
                  title="Changer de compte Steam ou d'année"
                  className="ml-1 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {isSharedView ? (
            <>
              <button
                type="button"
                onClick={onCloneShared}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <CopyPlus className="h-3.5 w-3.5" />
                <span>Cloner &amp; modifier</span>
              </button>
              <button
                type="button"
                onClick={onExitShared}
                className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              >
                <span>Créer la mienne</span>
              </button>
            </>
          ) : (
            hasGames && (
              <>
                <button
                  type="button"
                  disabled={exportingPng}
                  onClick={onDownloadPng}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{exportingPng ? "Export…" : "PNG"}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Partager / Exporter</span>
                </button>
              </>
            )
          )}
        </div>
      </div>
    </header>
  );
}

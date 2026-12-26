import { useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDownToLine, EyeOff, Layers, X } from "lucide-react";
import type { CardFormat, CardSize, SteamGame, TierRow } from "../types";
import { formatPlaytime, getGameImageUrl } from "../utils/storage";

interface GameCardProps {
  game: SteamGame;
  containerId: string;
  format: CardFormat;
  size: CardSize;
  showTitle: boolean;
  showPlaytime: boolean;
  readOnly?: boolean;
  isOverlay?: boolean;
  tiers?: TierRow[];
  onMoveToContainer?: (gameId: string, targetContainerId: string) => void;
  onHideGame?: (gameId: string) => void;
}

const SIZE_CLASSES: Record<CardFormat, Record<CardSize, string>> = {
  portrait: {
    sm: "w-[74px] h-[111px]",
    md: "w-[96px] h-[144px]",
    lg: "w-[120px] h-[180px]",
  },
  square: {
    sm: "w-[80px] h-[80px]",
    md: "w-[104px] h-[104px]",
    lg: "w-[132px] h-[132px]",
  },
  landscape: {
    sm: "w-[126px] h-[59px]",
    md: "w-[164px] h-[77px]",
    lg: "w-[206px] h-[96px]",
  },
};

export function GameCard({
  game,
  containerId,
  format,
  size,
  showTitle,
  showPlaytime,
  readOnly = false,
  isOverlay = false,
  tiers = [],
  onMoveToContainer,
  onHideGame,
}: GameCardProps) {
  const [imgError, setImgError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: game.id,
    data: { containerId, game },
    disabled: readOnly || isOverlay,
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const imgUrl = getGameImageUrl(game.appid, format, game.customImage, game.libraryAsset, game.headerAsset);

  useEffect(() => {
    setImgError(false);
  }, [imgUrl]);
  const sizeClass = SIZE_CLASSES[format][size];
  const isInTier = containerId !== "pool";

  const badgeText =
    typeof game.replayPercent === "number" && game.replayPercent >= 0.5
      ? `${game.replayPercent.toFixed(game.replayPercent >= 10 ? 0 : 1)}%`
      : game.playtimeForever > 0
        ? formatPlaytime(game.playtimeForever)
        : null;

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay || readOnly ? {} : attributes)}
      {...(isOverlay || readOnly ? {} : listeners)}
      title={`${game.name}${game.playtimeForever > 0 ? ` — ${formatPlaytime(game.playtimeForever)}` : ""}${
        typeof game.replayPercent === "number" ? ` (${game.replayPercent}% du temps 2026)` : ""
      }`}
      onMouseLeave={() => setMenuOpen(false)}
      className={`group relative select-none overflow-visible rounded-lg border transition-all ${sizeClass} ${
        isOverlay
          ? "scale-105 cursor-grabbing border-sky-400 shadow-2xl shadow-sky-500/30 ring-2 ring-sky-400/60"
          : isDragging
            ? "opacity-30 border-sky-400/60"
            : readOnly
              ? "border-white/10"
              : "cursor-grab border-white/10 hover:border-sky-400/70 hover:shadow-lg hover:shadow-black/50 active:cursor-grabbing"
      } bg-slate-900`}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[7px]">
        {imgUrl && !imgError ? (
          <img
            src={imgUrl}
            alt={game.name}
            loading="lazy"
            draggable={false}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 p-2 text-center">
            <span className="line-clamp-3 text-[11px] font-semibold leading-tight text-slate-200">{game.name}</span>
          </div>
        )}

        {/* Playtime / Replay badge */}
        {showPlaytime && badgeText && (
          <div className="pointer-events-none absolute top-1 right-1 rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-sky-300 backdrop-blur-xs border border-white/10">
            {badgeText}
          </div>
        )}

        {/* Title overlay */}
        {showTitle && !imgError && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent px-1.5 pt-4 pb-1">
            <p className="truncate text-[10px] font-medium leading-tight text-slate-100 drop-shadow">{game.name}</p>
          </div>
        )}
      </div>

      {/* Hover quick actions (excluded from PNG export) */}
      {!readOnly && !isOverlay && (
        <div
          data-export-ignore="true"
          className="absolute top-1 left-1 z-20 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onMoveToContainer && tiers.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              title="Déplacer rapidement vers un tier"
              className="flex h-5 w-5 items-center justify-center rounded bg-slate-950/90 text-slate-200 hover:bg-sky-500 hover:text-slate-950 border border-white/15 transition-colors cursor-pointer"
            >
              <Layers className="h-3 w-3" />
            </button>
          )}
          {isInTier && onMoveToContainer ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveToContainer(game.id, "pool");
              }}
              title="Remettre dans la liste"
              className="flex h-5 w-5 items-center justify-center rounded bg-slate-950/90 text-slate-200 hover:bg-amber-500 hover:text-slate-950 border border-white/15 transition-colors cursor-pointer"
            >
              <ArrowDownToLine className="h-3 w-3" />
            </button>
          ) : (
            onHideGame && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onHideGame(game.id);
                }}
                title="Masquer ce jeu"
                className="flex h-5 w-5 items-center justify-center rounded bg-slate-950/90 text-slate-200 hover:bg-rose-500 hover:text-white border border-white/15 transition-colors cursor-pointer"
              >
                <EyeOff className="h-3 w-3" />
              </button>
            )
          )}
        </div>
      )}

      {/* Quick move menu */}
      {menuOpen && !readOnly && !isOverlay && onMoveToContainer && (
        <div
          data-export-ignore="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-7 left-1 z-40 min-w-[130px] rounded-lg border border-slate-700 bg-slate-900/95 p-1.5 shadow-xl backdrop-blur-md"
        >
          <div className="mb-1 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Classer dans</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {tiers.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => {
                  onMoveToContainer(game.id, tier.id);
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-2 rounded px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                  containerId === tier.id
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-slate-200 hover:bg-slate-800"
                }`}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: tier.color }} />
                <span className="truncate font-medium">{tier.label}</span>
              </button>
            ))}
            {isInTier && (
              <button
                type="button"
                onClick={() => {
                  onMoveToContainer(game.id, "pool");
                  setMenuOpen(false);
                }}
                className="mt-1 border-t border-slate-800 pt-1 text-left px-2 py-1 text-xs text-amber-300 hover:bg-slate-800 rounded cursor-pointer"
              >
                Retirer du classement
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

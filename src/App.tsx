import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { AddGameModal } from "./components/AddGameModal";
import { ConnectPanel } from "./components/ConnectPanel";
import { GameCard } from "./components/GameCard";
import { GamePool } from "./components/GamePool";
import { Header } from "./components/Header";
import { ShareModal } from "./components/ShareModal";
import { TierRowComponent } from "./components/TierRowComponent";
import { Toolbar } from "./components/Toolbar";
import { DEMO_GAMES, DEMO_PLAYER } from "./data/demoGames";
import type { SteamGame, SteamGamesApiResponse, TierListState } from "./types";
import { copyTierListPngToClipboard, downloadCoversZip, downloadTierListPng } from "./utils/export";
import { buildShareUrl, decodeShareState } from "./utils/share";
import {
  createInitialState,
  loadSavedState,
  saveState,
  TIER_COLOR_PALETTE,
  TIER_PRESETS,
} from "./utils/storage";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  cancelled: "Connexion Steam annulée.",
  invalid: "La vérification OpenID Steam a échoué. Réessaie ou saisis directement ton URL de profil.",
  no_steamid: "Impossible de lire ton identifiant Steam depuis la réponse OpenID.",
  network: "Erreur réseau lors de la connexion à Steam. Réessaie dans quelques instants.",
};

const collisionDetectionStrategy: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCenter(args);
};

export default function App() {
  const [sharedState, setSharedState] = useState<TierListState | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const shareParam = params.get("share");
    return shareParam ? decodeShareState(shareParam) : null;
  });

  const [state, setState] = useState<TierListState>(() => loadSavedState() ?? createInitialState());
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const [loadingSteam, setLoadingSteam] = useState(false);
  const [steamError, setSteamError] = useState<string | null>(null);
  const [steamWarning, setSteamWarning] = useState<string | null>(null);

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "info" | "error"; message: string } | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);

  const isSharedView = sharedState !== null;
  const displayState = sharedState ?? state;

  const showToast = useCallback((message: string, type: "success" | "info" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  // Persist user state to localStorage
  useEffect(() => {
    if (!isSharedView) {
      saveState(state);
    }
  }, [state, isSharedView]);

  const fetchSteamGames = useCallback(
    async (input: string, year: string) => {
      setLoadingSteam(true);
      setSteamError(null);
      setSteamWarning(null);
      try {
        const res = await fetch(
          `/api/steam/games?input=${encodeURIComponent(input)}&year=${encodeURIComponent(year)}`
        );
        const data = (await res.json()) as SteamGamesApiResponse;

        if (!res.ok) {
          setSteamError(data.message || "Impossible de récupérer les jeux Steam pour ce profil.");
          return;
        }

        const gamesMap: Record<string, SteamGame> = {};
        const poolIds: string[] = [];

        for (const g of data.games) {
          const id = `steam-${g.appid}`;
          gamesMap[id] = {
            id,
            appid: g.appid,
            name: g.name,
            playtimeForever: g.playtimeForever,
            playtime2Weeks: g.playtime2Weeks,
            lastPlayed: g.lastPlayed,
            replayPercent: g.replayPercent,
            replaySessions: g.replaySessions,
            newThisYear: g.newThisYear,
            libraryAsset: g.libraryAsset,
            headerAsset: g.headerAsset,
            source: "steam",
          };
          poolIds.push(id);
        }

        if (data.warning) {
          setSteamWarning(data.warning);
        }

        setState((prev) => {
          const samePlayerAndYear =
            prev.player?.steamId === data.player.steamId && prev.year === String(data.year);

          if (samePlayerAndYear && poolIds.length > 0) {
            // Preserve existing placements for the same player & year
            const mergedGames = { ...prev.games, ...gamesMap };
            const placedSet = new Set(prev.tiers.flatMap((t) => t.gameIds));
            const hiddenSet = new Set(prev.hiddenIds);
            const mergedPool = Array.from(
              new Set([
                ...prev.poolIds.filter((id) => Boolean(mergedGames[id])),
                ...poolIds.filter((id) => !placedSet.has(id) && !hiddenSet.has(id)),
              ])
            );
            return {
              ...prev,
              player: data.player,
              source: data.source,
              games: mergedGames,
              poolIds: mergedPool,
            };
          }

          return {
            ...prev,
            title:
              data.year === "all"
                ? `Tier List Steam — ${data.player.personaName}`
                : `Tier List Steam ${data.year} — ${data.player.personaName}`,
            year: String(data.year),
            player: data.player,
            source: data.source,
            games: gamesMap,
            tiers: prev.tiers.map((t) => ({ ...t, gameIds: [] })),
            poolIds,
            hiddenIds: [],
          };
        });

        if (poolIds.length > 0) {
          setShowConnectModal(false);
          showToast(`${poolIds.length} jeu(x) importé(s) pour ${data.player.personaName} !`, "success");
        }
      } catch {
        setSteamError("Erreur réseau lors de la communication avec le serveur.");
      } finally {
        setLoadingSteam(false);
      }
    },
    [showToast]
  );

  // Handle Steam OpenID redirect query params on initial mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const steamId = params.get("steamid");
    const authError = params.get("auth_error");

    if (steamId && /^\d{17}$/.test(steamId)) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("steamid");
      cleanUrl.searchParams.delete("auth");
      window.history.replaceState({}, "", cleanUrl.toString());
      setSharedState(null);
      void fetchSteamGames(steamId, "2026");
    } else if (authError) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("auth_error");
      window.history.replaceState({}, "", cleanUrl.toString());
      setSteamError(AUTH_ERROR_MESSAGES[authError] || "Erreur lors de l'authentification Steam.");
    }
  }, [fetchSteamGames]);

  const handleLoadDemo = () => {
    const gamesMap: Record<string, SteamGame> = {};
    const poolIds: string[] = [];
    for (const g of DEMO_GAMES) {
      gamesMap[g.id] = g;
      poolIds.push(g.id);
    }

    setSteamError(null);
    setSteamWarning(null);
    setShowConnectModal(false);
    setState((prev) => ({
      ...prev,
      title: "Ma Tier List Steam 2026 (Démo)",
      year: "2026",
      player: DEMO_PLAYER,
      source: "demo",
      games: gamesMap,
      tiers: prev.tiers.map((t) => ({ ...t, gameIds: [] })),
      poolIds,
      hiddenIds: [],
    }));
    showToast("Mode démo chargé avec 18 jeux Steam !", "info");
  };

  // Drag & Drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const findContainer = useCallback(
    (id: string): string | null => {
      if (id === "pool") return "pool";
      if (state.tiers.some((t) => t.id === id)) return id;
      if (state.poolIds.includes(id)) return "pool";
      const foundTier = state.tiers.find((t) => t.gameIds.includes(id));
      return foundTier ? foundTier.id : null;
    },
    [state.tiers, state.poolIds]
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer || activeContainer === overContainer) {
      return;
    }

    setState((prev) => {
      const nextTiers = prev.tiers.map((t) => ({ ...t, gameIds: [...t.gameIds] }));
      let nextPool = [...prev.poolIds];

      // Remove from active container
      if (activeContainer === "pool") {
        nextPool = nextPool.filter((id) => id !== activeId);
      } else {
        const src = nextTiers.find((t) => t.id === activeContainer);
        if (src) src.gameIds = src.gameIds.filter((id) => id !== activeId);
      }

      // Insert into over container
      if (overContainer === "pool") {
        if (!nextPool.includes(activeId)) {
          const overIdx = nextPool.indexOf(overId);
          if (overIdx >= 0) {
            nextPool.splice(overIdx, 0, activeId);
          } else {
            nextPool.push(activeId);
          }
        }
      } else {
        const dst = nextTiers.find((t) => t.id === overContainer);
        if (dst && !dst.gameIds.includes(activeId)) {
          const overIdx = dst.gameIds.indexOf(overId);
          if (overIdx >= 0) {
            dst.gameIds.splice(overIdx, 0, activeId);
          } else {
            dst.gameIds.push(activeId);
          }
        }
      }

      return { ...prev, tiers: nextTiers, poolIds: nextPool };
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer) return;

    if (activeContainer === overContainer && activeId !== overId) {
      setState((prev) => {
        if (activeContainer === "pool") {
          const oldIdx = prev.poolIds.indexOf(activeId);
          const newIdx = prev.poolIds.indexOf(overId);
          if (oldIdx < 0 || newIdx < 0) return prev;
          return { ...prev, poolIds: arrayMove(prev.poolIds, oldIdx, newIdx) };
        }

        const nextTiers = prev.tiers.map((tier) => {
          if (tier.id !== activeContainer) return tier;
          const oldIdx = tier.gameIds.indexOf(activeId);
          const newIdx = tier.gameIds.indexOf(overId);
          if (oldIdx < 0 || newIdx < 0) return tier;
          return { ...tier, gameIds: arrayMove(tier.gameIds, oldIdx, newIdx) };
        });

        return { ...prev, tiers: nextTiers };
      });
    }
  };

  // Direct quick-move helper (for click menu / mobile)
  const handleMoveGame = (gameId: string, targetContainerId: string) => {
    setState((prev) => {
      const nextTiers = prev.tiers.map((t) => ({
        ...t,
        gameIds: t.gameIds.filter((id) => id !== gameId),
      }));
      let nextPool = prev.poolIds.filter((id) => id !== gameId);

      if (targetContainerId === "pool") {
        nextPool = [gameId, ...nextPool];
      } else {
        const dst = nextTiers.find((t) => t.id === targetContainerId);
        if (dst) dst.gameIds.push(gameId);
      }

      return { ...prev, tiers: nextTiers, poolIds: nextPool };
    });
  };

  const handleHideGame = (gameId: string) => {
    setState((prev) => ({
      ...prev,
      poolIds: prev.poolIds.filter((id) => id !== gameId),
      hiddenIds: prev.hiddenIds.includes(gameId) ? prev.hiddenIds : [...prev.hiddenIds, gameId],
    }));
  };

  const handleRestoreHidden = () => {
    setState((prev) => ({
      ...prev,
      poolIds: Array.from(new Set([...prev.poolIds, ...prev.hiddenIds])),
      hiddenIds: [],
    }));
    showToast("Jeux masqués restaurés dans la liste.", "info");
  };

  const handleResetBoard = () => {
    setState((prev) => {
      const placedIds = prev.tiers.flatMap((t) => t.gameIds);
      return {
        ...prev,
        tiers: prev.tiers.map((t) => ({ ...t, gameIds: [] })),
        poolIds: Array.from(new Set([...placedIds, ...prev.poolIds])),
      };
    });
    showToast("Classement réinitialisé.", "info");
  };

  const handleAddGame = (game: SteamGame) => {
    setState((prev) => {
      const alreadyExists = Boolean(prev.games[game.id]);
      if (alreadyExists) return prev;
      return {
        ...prev,
        games: { ...prev.games, [game.id]: game },
        poolIds: [game.id, ...prev.poolIds],
      };
    });
    showToast(`"${game.name}" ajouté à ta liste !`, "success");
  };

  // Tier row management
  const handleUpdateTierLabel = (tierId: string, label: string) => {
    setState((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, label } : t)),
    }));
  };

  const handleUpdateTierColor = (tierId: string, color: string) => {
    setState((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, color } : t)),
    }));
  };

  const handleMoveTierRow = (index: number, direction: -1 | 1) => {
    setState((prev) => {
      const nextIdx = index + direction;
      if (nextIdx < 0 || nextIdx >= prev.tiers.length) return prev;
      return { ...prev, tiers: arrayMove(prev.tiers, index, nextIdx) };
    });
  };

  const handleClearTierRow = (tierId: string) => {
    setState((prev) => {
      const target = prev.tiers.find((t) => t.id === tierId);
      if (!target || target.gameIds.length === 0) return prev;
      return {
        ...prev,
        tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, gameIds: [] } : t)),
        poolIds: Array.from(new Set([...target.gameIds, ...prev.poolIds])),
      };
    });
  };

  const handleDeleteTierRow = (tierId: string) => {
    setState((prev) => {
      if (prev.tiers.length <= 1) return prev;
      const target = prev.tiers.find((t) => t.id === tierId);
      const returned = target?.gameIds ?? [];
      return {
        ...prev,
        tiers: prev.tiers.filter((t) => t.id !== tierId),
        poolIds: Array.from(new Set([...returned, ...prev.poolIds])),
      };
    });
  };

  const handleAddTierRow = () => {
    setState((prev) => {
      const color = TIER_COLOR_PALETTE[prev.tiers.length % TIER_COLOR_PALETTE.length];
      const newTier = {
        id: `tier-${Date.now()}`,
        label: `Tier ${prev.tiers.length + 1}`,
        color,
        gameIds: [],
      };
      return { ...prev, tiers: [...prev.tiers, newTier] };
    });
  };

  const handleApplyPreset = (presetIndex: number) => {
    const preset = TIER_PRESETS[presetIndex];
    if (!preset) return;
    setState((prev) => {
      const newTiers = preset.rows.map((row, idx) => ({
        id: `tier-preset-${idx}-${Date.now()}`,
        label: row.label,
        color: row.color,
        gameIds: prev.tiers[idx]?.gameIds ?? [],
      }));
      const overflowIds = prev.tiers.slice(preset.rows.length).flatMap((t) => t.gameIds);
      return {
        ...prev,
        tiers: newTiers,
        poolIds: Array.from(new Set([...overflowIds, ...prev.poolIds])),
      };
    });
    showToast(`Modèle "${preset.name}" appliqué.`, "info");
  };

  // Export handlers
  const handleDownloadPng = async () => {
    if (!boardRef.current) return;
    setExportingPng(true);
    try {
      await downloadTierListPng(boardRef.current, displayState.title);
      showToast("Image PNG téléchargée !", "success");
    } catch {
      showToast("Impossible de générer l'image PNG.", "error");
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyPng = async () => {
    if (!boardRef.current) return;
    setExportingPng(true);
    try {
      const ok = await copyTierListPngToClipboard(boardRef.current);
      if (ok) {
        showToast("Image copiée dans le presse-papiers !", "success");
      } else {
        showToast("Copie d'image non supportée sur ce navigateur — utilise Télécharger PNG.", "info");
      }
    } catch {
      showToast("Impossible de copier l'image dans le presse-papiers.", "error");
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadZip = async () => {
    const allGames = Object.values(displayState.games).filter((g) => !displayState.hiddenIds.includes(g.id));
    if (allGames.length === 0) return;
    setExportingZip(true);
    setZipProgress({ done: 0, total: allGames.length });
    try {
      const count = await downloadCoversZip(allGames, displayState.cardFormat, displayState.title, (done, total) => {
        setZipProgress({ done, total });
      });
      if (count > 0) {
        showToast(`${count} jaquette(s) téléchargée(s) en .ZIP !`, "success");
      } else {
        showToast("Aucune jaquette n'a pu être téléchargée.", "error");
      }
    } catch {
      showToast("Erreur lors de la création de l'archive ZIP.", "error");
    } finally {
      setExportingZip(false);
      setZipProgress(null);
    }
  };

  const handleCloneShared = () => {
    if (!sharedState) return;
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("share");
    window.history.replaceState({}, "", cleanUrl.toString());
    setState(sharedState);
    setSharedState(null);
    showToast("Tier list clonée ! Tu peux maintenant la modifier.", "success");
  };

  const handleExitShared = () => {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("share");
    window.history.replaceState({}, "", cleanUrl.toString());
    setSharedState(null);
  };

  const totalGamesCount = Object.keys(displayState.games).length;
  const placedCount = useMemo(
    () => displayState.tiers.reduce((acc, t) => acc + t.gameIds.length, 0),
    [displayState.tiers]
  );
  const existingAppIds = useMemo(() => {
    const set = new Set<number>();
    for (const g of Object.values(state.games)) {
      if (g.appid) set.add(g.appid);
    }
    return set;
  }, [state.games]);

  const hasReplayData = useMemo(
    () => Object.values(displayState.games).some((g) => typeof g.replayPercent === "number"),
    [displayState.games]
  );

  const shareUrl = useMemo(() => (showShareModal ? buildShareUrl(displayState) : ""), [showShareModal, displayState]);

  const activeDragGame = activeDragId ? state.games[activeDragId] : null;
  const activeDragContainer = activeDragId ? findContainer(activeDragId) ?? "pool" : "pool";

  return (
    <div className="min-h-screen pb-16">
      <Header
        player={displayState.player}
        source={displayState.source}
        year={displayState.year}
        hasGames={totalGamesCount > 0}
        isSharedView={isSharedView}
        exportingPng={exportingPng}
        onOpenConnect={() => setShowConnectModal(true)}
        onDownloadPng={handleDownloadPng}
        onOpenShare={() => setShowShareModal(true)}
        onCloneShared={handleCloneShared}
        onExitShared={handleExitShared}
      />

      <main className="mx-auto max-w-7xl px-4 pt-5">
        {/* Shared view banner */}
        {isSharedView && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-200">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0 text-sky-400" />
              <span>
                Tu consultes une tier list partagée
                {displayState.player?.personaName ? ` par ${displayState.player.personaName}` : ""}. Clique sur{" "}
                <strong>Créer la mienne</strong> pour importer tes propres jeux Steam !
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors cursor-pointer"
            >
              Télécharger en PNG
            </button>
          </div>
        )}

        {/* Warning banner when games loaded with partial info */}
        {!isSharedView && steamWarning && totalGamesCount > 0 && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{steamWarning}</span>
          </div>
        )}

        {/* Initial landing / Connect screen if no games yet */}
        {!isSharedView && totalGamesCount === 0 ? (
          <ConnectPanel
            loading={loadingSteam}
            error={steamError}
            warning={steamWarning}
            defaultYear={state.year}
            onFetchSteam={fetchSteamGames}
            onLoadDemo={handleLoadDemo}
          />
        ) : (
          <div className="space-y-5">
            {/* Customization toolbar */}
            {!isSharedView && (
              <Toolbar
                cardFormat={state.cardFormat}
                cardSize={state.cardSize}
                showTitles={state.showTitles}
                showPlaytime={state.showPlaytime}
                onCardFormatChange={(cardFormat) => setState((prev) => ({ ...prev, cardFormat }))}
                onCardSizeChange={(cardSize) => setState((prev) => ({ ...prev, cardSize }))}
                onToggleTitles={() => setState((prev) => ({ ...prev, showTitles: !prev.showTitles }))}
                onTogglePlaytime={() => setState((prev) => ({ ...prev, showPlaytime: !prev.showPlaytime }))}
                onAddTier={handleAddTierRow}
                onApplyPreset={handleApplyPreset}
              />
            )}

            <DndContext
              sensors={sensors}
              collisionDetection={collisionDetectionStrategy}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              {/* Exportable Tier List Board */}
              <div
                ref={boardRef}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101b] shadow-2xl shadow-black/50"
              >
                {/* Board Header (included in PNG export) */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-gradient-to-r from-[#11192b] via-[#0e1525] to-[#11192b] px-4 py-3.5 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {displayState.player?.avatarUrl && (
                      <img
                        src={displayState.player.avatarUrl}
                        alt={displayState.player.personaName}
                        className="h-9 w-9 shrink-0 rounded-lg border border-white/15 object-cover"
                      />
                    )}
                    {isSharedView ? (
                      <h1 className="font-display truncate text-lg font-bold text-white sm:text-xl">
                        {displayState.title}
                      </h1>
                    ) : (
                      <input
                        type="text"
                        value={state.title}
                        maxLength={80}
                        onChange={(e) => setState((prev) => ({ ...prev, title: e.target.value }))}
                        aria-label="Titre de la tier list"
                        className="font-display w-full min-w-[200px] bg-transparent text-lg font-bold text-white outline-none focus:rounded focus:bg-slate-800/60 focus:px-2 sm:text-xl"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="rounded-md border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 font-medium text-sky-300">
                      {placedCount} classé{placedCount > 1 ? "s" : ""}
                    </span>
                    <span className="font-display hidden text-[11px] font-semibold tracking-wide text-slate-500 sm:inline">
                      SteamTier {displayState.year === "all" ? "" : displayState.year}
                    </span>
                  </div>
                </div>

                {/* Tier Rows */}
                <div>
                  {displayState.tiers.map((tier, index) => (
                    <TierRowComponent
                      key={tier.id}
                      tier={tier}
                      index={index}
                      totalTiers={displayState.tiers.length}
                      gamesMap={displayState.games}
                      allTiers={displayState.tiers}
                      cardFormat={displayState.cardFormat}
                      cardSize={displayState.cardSize}
                      showTitles={displayState.showTitles}
                      showPlaytime={displayState.showPlaytime}
                      readOnly={isSharedView}
                      onUpdateLabel={handleUpdateTierLabel}
                      onUpdateColor={handleUpdateTierColor}
                      onMoveRow={handleMoveTierRow}
                      onClearRow={handleClearTierRow}
                      onDeleteRow={handleDeleteTierRow}
                      onMoveGame={handleMoveGame}
                    />
                  ))}
                </div>
              </div>

              {/* Unranked Games Pool */}
              {!isSharedView && (
                <GamePool
                  poolIds={state.poolIds}
                  hiddenIds={state.hiddenIds}
                  gamesMap={state.games}
                  tiers={state.tiers}
                  cardFormat={state.cardFormat}
                  cardSize={state.cardSize}
                  showTitles={state.showTitles}
                  showPlaytime={state.showPlaytime}
                  hasReplayData={hasReplayData}
                  placedCount={placedCount}
                  onMoveGame={handleMoveGame}
                  onHideGame={handleHideGame}
                  onRestoreHidden={handleRestoreHidden}
                  onResetBoard={handleResetBoard}
                  onOpenAddModal={() => setShowAddModal(true)}
                />
              )}

              {/* Drag Overlay */}
              <DragOverlay dropAnimation={null}>
                {activeDragGame ? (
                  <GameCard
                    game={activeDragGame}
                    containerId={activeDragContainer}
                    format={state.cardFormat}
                    size={state.cardSize}
                    showTitle={state.showTitles}
                    showPlaytime={state.showPlaytime}
                    isOverlay
                  />
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        )}
      </main>

      {/* Switch Steam account modal */}
      {showConnectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setShowConnectModal(false)}
        >
          <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <ConnectPanel
              compact
              loading={loadingSteam}
              error={steamError}
              warning={steamWarning}
              defaultYear={state.year}
              onFetchSteam={fetchSteamGames}
              onLoadDemo={handleLoadDemo}
              onClose={() => setShowConnectModal(false)}
            />
          </div>
        </div>
      )}

      {/* Add game modal */}
      {showAddModal && (
        <AddGameModal
          existingAppIds={existingAppIds}
          onAddGame={handleAddGame}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {/* Share / Export modal */}
      {showShareModal && (
        <ShareModal
          shareUrl={shareUrl}
          placedCount={placedCount}
          totalGamesCount={totalGamesCount - displayState.hiddenIds.length}
          exportingPng={exportingPng}
          exportingZip={exportingZip}
          zipProgress={zipProgress}
          onDownloadPng={handleDownloadPng}
          onCopyPng={handleCopyPng}
          onDownloadZip={handleDownloadZip}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-2.5 text-xs font-medium text-slate-100 shadow-2xl backdrop-blur-md">
          {toast.type === "error" ? (
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          ) : toast.type === "info" ? (
            <Info className="h-4 w-4 text-sky-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

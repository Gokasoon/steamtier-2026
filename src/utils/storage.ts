import type { CardFormat, TierListState, TierRow } from "../types";

export const STORAGE_KEY = "steam_tierlist_2026_v1";

export const TIER_COLOR_PALETTE = [
  "#ef4444", // Red (S)
  "#f97316", // Orange (A)
  "#f59e0b", // Amber (B)
  "#eab308", // Yellow
  "#84cc16", // Lime (C)
  "#22c55e", // Green
  "#14b8a6", // Teal
  "#06b6d4", // Cyan (D)
  "#3b82f6", // Blue
  "#6366f1", // Indigo
  "#a855f7", // Purple
  "#ec4899", // Pink
  "#64748b", // Slate (F)
];

export const DEFAULT_TIERS: TierRow[] = [
  { id: "tier-s", label: "S", color: "#ef4444", gameIds: [] },
  { id: "tier-a", label: "A", color: "#f97316", gameIds: [] },
  { id: "tier-b", label: "B", color: "#eab308", gameIds: [] },
  { id: "tier-c", label: "C", color: "#22c55e", gameIds: [] },
  { id: "tier-d", label: "D", color: "#06b6d4", gameIds: [] },
  { id: "tier-f", label: "F", color: "#64748b", gameIds: [] },
];

export const TIER_PRESETS: Array<{ name: string; rows: Array<{ label: string; color: string }> }> = [
  {
    name: "Classique (S → F)",
    rows: [
      { label: "S", color: "#ef4444" },
      { label: "A", color: "#f97316" },
      { label: "B", color: "#eab308" },
      { label: "C", color: "#22c55e" },
      { label: "D", color: "#06b6d4" },
      { label: "F", color: "#64748b" },
    ],
  },
  {
    name: "Rétrospective 2026",
    rows: [
      { label: "GOTY", color: "#ef4444" },
      { label: "Banger", color: "#f97316" },
      { label: "Très bon", color: "#eab308" },
      { label: "Sympa", color: "#22c55e" },
      { label: "Bof", color: "#06b6d4" },
      { label: "Drop", color: "#64748b" },
    ],
  },
  {
    name: "Compact (S → D)",
    rows: [
      { label: "S", color: "#ef4444" },
      { label: "A", color: "#f97316" },
      { label: "B", color: "#eab308" },
      { label: "C", color: "#22c55e" },
      { label: "D", color: "#3b82f6" },
    ],
  },
];

export function createInitialState(): TierListState {
  return {
    title: "Ma Tier List Steam 2026",
    year: "2026",
    player: null,
    source: "empty",
    games: {},
    tiers: DEFAULT_TIERS.map((t) => ({ ...t, gameIds: [] })),
    poolIds: [],
    hiddenIds: [],
    cardFormat: "portrait",
    cardSize: "md",
    showTitles: true,
    showPlaytime: true,
  };
}

export function loadSavedState(): TierListState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TierListState>;
    if (!parsed || !Array.isArray(parsed.tiers) || !parsed.games) return null;
    return {
      ...createInitialState(),
      ...parsed,
    };
  } catch {
    return null;
  }
}

export function saveState(state: TierListState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getGameImageUrl(
  appid: number | undefined,
  format: CardFormat,
  customImage?: string,
  libraryAsset?: string,
  headerAsset?: string
): string | null {
  if (customImage) return customImage;
  if (!appid) return null;
  const type = format === "landscape" ? "header" : "library";
  const assetPath = format === "landscape" ? headerAsset : libraryAsset;
  const pathQuery = assetPath ? `&path=${encodeURIComponent(assetPath)}` : "";
  return `/api/steam/image?appid=${appid}&type=${type}${pathQuery}`;
}

export function formatPlaytime(minutes: number): string {
  if (!minutes || minutes <= 0) return "0 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  if (hours < 10) return `${hours.toFixed(1).replace(".0", "")} h`;
  return `${Math.round(hours)} h`;
}

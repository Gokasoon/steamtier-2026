export interface SteamGame {
  id: string;
  appid?: number;
  name: string;
  playtimeForever: number; // minutes
  playtime2Weeks?: number;
  lastPlayed?: number; // unix timestamp in seconds
  replayPercent?: number; // 0-100
  replaySessions?: number;
  newThisYear?: boolean;
  libraryAsset?: string;
  headerAsset?: string;
  customImage?: string;
  source?: "steam" | "manual" | "demo";
}

export interface SteamPlayer {
  steamId: string;
  personaName: string;
  avatarUrl: string;
  profileUrl: string;
  isPublic: boolean;
  isDemo?: boolean;
}

export interface TierRow {
  id: string;
  label: string;
  color: string;
  gameIds: string[];
}

export type CardFormat = "portrait" | "square" | "landscape";
export type CardSize = "sm" | "md" | "lg";
export type SortOption = "playtime" | "recent" | "replay" | "name";
export type DataSource = "replay" | "replay+owned" | "owned" | "demo" | "empty";

export interface TierListState {
  title: string;
  year: string;
  player: SteamPlayer | null;
  source: DataSource;
  games: Record<string, SteamGame>;
  tiers: TierRow[];
  poolIds: string[];
  hiddenIds: string[];
  cardFormat: CardFormat;
  cardSize: CardSize;
  showTitles: boolean;
  showPlaytime: boolean;
}

export interface SteamGamesApiResponse {
  player: SteamPlayer;
  year: number | "all";
  source: Exclude<DataSource, "demo">;
  games: Array<{
    appid: number;
    name: string;
    playtimeForever: number;
    playtime2Weeks?: number;
    lastPlayed?: number;
    replayPercent?: number;
    replaySessions?: number;
    newThisYear?: boolean;
    libraryAsset?: string;
    headerAsset?: string;
  }>;
  totalOwnedCount: number;
  warning?: string;
  error?: string;
  message?: string;
}

export interface SteamSearchResult {
  appid: number;
  name: string;
  tinyImage?: string;
}

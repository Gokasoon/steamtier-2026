import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import type { CardFormat, CardSize, SteamGame, TierListState, TierRow } from "../types";

interface SharedPayloadV1 {
  v: 1;
  t: string;
  y: string;
  p?: string;
  f: CardFormat;
  s: CardSize;
  st: boolean;
  sp: boolean;
  // [label, color, [appid, name, playtimeMinutes, replayPercent?][]]
  r: Array<[string, string, Array<[number, string, number, number?]>]>;
}

export function encodeShareState(state: TierListState): string {
  const payload: SharedPayloadV1 = {
    v: 1,
    t: state.title.slice(0, 80),
    y: state.year,
    p: state.player?.personaName?.slice(0, 40),
    f: state.cardFormat,
    s: state.cardSize,
    st: state.showTitles,
    sp: state.showPlaytime,
    r: state.tiers.map((tier) => [
      tier.label.slice(0, 24),
      tier.color,
      tier.gameIds
        .map((id) => state.games[id])
        .filter((g): g is SteamGame => Boolean(g))
        .map((g) => {
          const entry: [number, string, number, number?] = [
            g.appid ?? 0,
            g.name.slice(0, 60),
            Math.round(g.playtimeForever || 0),
          ];
          if (typeof g.replayPercent === "number") {
            entry.push(Math.round(g.replayPercent * 10) / 10);
          }
          return entry;
        }),
    ]),
  };

  const json = JSON.stringify(payload);
  return compressToEncodedURIComponent(json);
}

export function buildShareUrl(state: TierListState): string {
  const encoded = encodeShareState(state);
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("share", encoded);
  return url.toString();
}

export function decodeShareState(encoded: string): TierListState | null {
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const payload = JSON.parse(json) as SharedPayloadV1;
    if (!payload || payload.v !== 1 || !Array.isArray(payload.r)) return null;

    const games: Record<string, SteamGame> = {};
    const tiers: TierRow[] = payload.r.map((row, rowIdx) => {
      const [label, color, items] = row;
      const gameIds: string[] = [];

      for (let i = 0; i < items.length; i++) {
        const [appid, name, playtimeForever, replayPercent] = items[i];
        const id = appid > 0 ? `steam-${appid}` : `shared-${rowIdx}-${i}`;
        if (!games[id]) {
          games[id] = {
            id,
            appid: appid > 0 ? appid : undefined,
            name,
            playtimeForever,
            replayPercent,
            source: appid > 0 ? "steam" : "manual",
          };
        }
        gameIds.push(id);
      }

      return {
        id: `tier-shared-${rowIdx}`,
        label,
        color,
        gameIds,
      };
    });

    return {
      title: payload.t || "Tier List Steam 2026",
      year: payload.y || "2026",
      player: payload.p
        ? {
            steamId: "",
            personaName: payload.p,
            avatarUrl: "",
            profileUrl: "",
            isPublic: true,
          }
        : null,
      source: "owned",
      games,
      tiers,
      poolIds: [],
      hiddenIds: [],
      cardFormat: payload.f || "portrait",
      cardSize: payload.s || "md",
      showTitles: payload.st ?? true,
      showPlaytime: payload.sp ?? true,
    };
  } catch {
    return null;
  }
}

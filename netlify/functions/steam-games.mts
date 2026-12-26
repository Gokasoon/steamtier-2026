import type { Config } from "@netlify/functions";

interface OwnedGameRaw {
  appid: number;
  name?: string;
  playtime_forever?: number;
  playtime_2weeks?: number;
  rtime_last_played?: number;
}

interface ReplayGameRaw {
  appid: number;
  rank?: number;
  stats?: {
    total_playtime_percentagex100?: number;
    relative_playtime_percentagex100?: number;
    total_sessions?: number;
    new_this_year?: boolean;
  };
  new_this_year?: boolean;
}

interface StoreBrowseItem {
  appid: number;
  name?: string;
  assets?: {
    library_capsule?: string;
    library_capsule_2x?: string;
    header?: string;
    main_capsule?: string;
    hero_capsule?: string;
  };
}

interface NormalizedGame {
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
}

function parseSteamInput(raw: string): { type: "steamid"; value: string } | { type: "vanity"; value: string } | null {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;

  if (/^\d{17}$/.test(trimmed)) {
    return { type: "steamid", value: trimmed };
  }

  const profileMatch = trimmed.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profileMatch) {
    return { type: "steamid", value: profileMatch[1] };
  }

  const vanityUrlMatch = trimmed.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  if (vanityUrlMatch) {
    return { type: "vanity", value: decodeURIComponent(vanityUrlMatch[1]) };
  }

  if (/^[a-zA-Z0-9_-]{2,64}$/.test(trimmed)) {
    return { type: "vanity", value: trimmed };
  }

  return null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchStoreBrowseBatch(appids: number[]): Promise<Map<number, StoreBrowseItem>> {
  const map = new Map<number, StoreBrowseItem>();
  if (appids.length === 0) return map;

  const chunkSize = 50;
  const chunks: number[][] = [];
  for (let i = 0; i < appids.length; i += chunkSize) {
    chunks.push(appids.slice(i, i + chunkSize));
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      const inputJson = JSON.stringify({
        ids: chunk.map((appid) => ({ appid })),
        context: { language: "french", country_code: "FR" },
        data_request: { include_assets: true },
      });
      const data = await fetchJsonWithTimeout<{
        response?: { store_items?: StoreBrowseItem[] };
      }>(
        `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(inputJson)}`,
        7000
      );

      for (const item of data?.response?.store_items ?? []) {
        if (item.appid) {
          map.set(item.appid, item);
        }
      }
    })
  );

  return map;
}

export default async (req: Request) => {
  const apiKey = Netlify.env.get("STEAM_API_KEY");
  if (!apiKey) {
    return Response.json(
      {
        error: "missing_api_key",
        message:
          "La variable d'environnement STEAM_API_KEY n'est pas configurée sur le serveur. Ajoute ta clé Steam Web API dans .env (en local) ou dans les variables d'environnement Netlify.",
      },
      { status: 503 }
    );
  }

  const url = new URL(req.url);
  const input = url.searchParams.get("input") ?? "";
  const yearParam = url.searchParams.get("year") ?? "2026";
  const isAllYears = yearParam === "all";
  const year = isAllYears ? null : Number.parseInt(yearParam, 10);

  if (!isAllYears && (!year || year < 2010 || year > 2030)) {
    return Response.json({ error: "invalid_year", message: "Année invalide." }, { status: 400 });
  }

  const parsed = parseSteamInput(input);
  if (!parsed) {
    return Response.json(
      {
        error: "invalid_input",
        message: "Format invalide. Entre un lien de profil Steam, un pseudo (URL personnalisée) ou un SteamID64 à 17 chiffres.",
      },
      { status: 400 }
    );
  }

  let steamId = parsed.value;
  if (parsed.type === "vanity") {
    const resolveData = await fetchJsonWithTimeout<{ response?: { success?: number; steamid?: string } }>(
      `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(parsed.value)}`
    );
    if (resolveData?.response?.success !== 1 || !resolveData.response.steamid) {
      return Response.json(
        {
          error: "profile_not_found",
          message: `Impossible de trouver le profil Steam "${parsed.value}". Vérifie l'orthographe ou colle directement l'URL complète de ton profil Steam.`,
        },
        { status: 404 }
      );
    }
    steamId = resolveData.response.steamid;
  }

  const [summaryData, ownedData, replayData] = await Promise.all([
    fetchJsonWithTimeout<{
      response?: {
        players?: Array<{
          steamid: string;
          personaname: string;
          avatarfull: string;
          profileurl: string;
          communityvisibilitystate: number;
        }>;
      };
    }>(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(apiKey)}&steamids=${steamId}`),
    fetchJsonWithTimeout<{
      response?: {
        game_count?: number;
        games?: OwnedGameRaw[];
      };
    }>(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1&format=json`
    ),
    !isAllYears && year
      ? fetchJsonWithTimeout<{
          response?: {
            stats?: {
              playtime_stats?: {
                games?: ReplayGameRaw[];
                game_summary?: Array<{ appid: number; name?: string }>;
              };
            };
          };
        }>(`https://api.steampowered.com/ISaleFeatureService/GetUserYearInReview/v1/?steamid=${steamId}&year=${year}`, 6000)
      : Promise.resolve(null),
  ]);

  const rawPlayer = summaryData?.response?.players?.[0];
  if (!rawPlayer) {
    return Response.json(
      {
        error: "profile_not_found",
        message: "Profil Steam introuvable pour cet identifiant.",
      },
      { status: 404 }
    );
  }

  const avatarHashMatch = rawPlayer.avatarfull?.match(/([a-f0-9]{40}_full\.jpg)$/i);
  const player = {
    steamId: rawPlayer.steamid,
    personaName: rawPlayer.personaname,
    avatarUrl: avatarHashMatch ? `/api/steam/image?avatar=${avatarHashMatch[1]}` : rawPlayer.avatarfull,
    profileUrl: rawPlayer.profileurl,
    isPublic: rawPlayer.communityvisibilitystate === 3,
  };

  const ownedGames = ownedData?.response?.games ?? [];
  const ownedMap = new Map<number, OwnedGameRaw>();
  for (const g of ownedGames) {
    ownedMap.set(g.appid, g);
  }

  const replayGames = replayData?.response?.stats?.playtime_stats?.games ?? [];
  const replaySummaryMap = new Map<number, string>();
  for (const item of replayData?.response?.stats?.playtime_stats?.game_summary ?? []) {
    if (item.name) replaySummaryMap.set(item.appid, item.name);
  }

  let games: NormalizedGame[] = [];
  let source: "replay" | "replay+owned" | "owned" | "empty" = "empty";
  let warning: string | undefined;

  if (!isAllYears && year && replayGames.length > 0) {
    const seen = new Set<number>();
    for (const rg of replayGames) {
      if (seen.has(rg.appid)) continue;
      seen.add(rg.appid);
      const owned = ownedMap.get(rg.appid);
      const pctRaw = rg.stats?.relative_playtime_percentagex100 ?? rg.stats?.total_playtime_percentagex100;
      games.push({
        appid: rg.appid,
        name: owned?.name || replaySummaryMap.get(rg.appid) || `Jeu #${rg.appid}`,
        playtimeForever: owned?.playtime_forever ?? 0,
        playtime2Weeks: owned?.playtime_2weeks,
        lastPlayed: owned?.rtime_last_played,
        replayPercent: typeof pctRaw === "number" ? Math.round(pctRaw) / 100 : undefined,
        replaySessions: rg.stats?.total_sessions,
        newThisYear: rg.stats?.new_this_year ?? rg.new_this_year,
      });
    }

    const yearStart = Math.floor(Date.UTC(year, 0, 1) / 1000);
    const yearEnd = Math.floor(Date.UTC(year + 1, 0, 1) / 1000);
    for (const og of ownedGames) {
      if (seen.has(og.appid)) continue;
      if (og.rtime_last_played && og.rtime_last_played >= yearStart && og.rtime_last_played < yearEnd && (og.playtime_forever ?? 0) > 0) {
        seen.add(og.appid);
        games.push({
          appid: og.appid,
          name: og.name || `Jeu #${og.appid}`,
          playtimeForever: og.playtime_forever ?? 0,
          playtime2Weeks: og.playtime_2weeks,
          lastPlayed: og.rtime_last_played,
        });
      }
    }

    source = ownedGames.length > 0 ? "replay+owned" : "replay";
  } else if (ownedGames.length > 0) {
    if (isAllYears) {
      games = ownedGames
        .filter((g) => (g.playtime_forever ?? 0) > 0)
        .sort((a, b) => (b.playtime_forever ?? 0) - (a.playtime_forever ?? 0))
        .slice(0, 150)
        .map((g) => ({
          appid: g.appid,
          name: g.name || `Jeu #${g.appid}`,
          playtimeForever: g.playtime_forever ?? 0,
          playtime2Weeks: g.playtime_2weeks,
          lastPlayed: g.rtime_last_played,
        }));
      source = "owned";
    } else if (year) {
      const yearStart = Math.floor(Date.UTC(year, 0, 1) / 1000);
      const yearEnd = Math.floor(Date.UTC(year + 1, 0, 1) / 1000);

      games = ownedGames
        .filter((g) => {
          const lp = g.rtime_last_played ?? 0;
          return lp >= yearStart && lp < yearEnd && (g.playtime_forever ?? 0) > 0;
        })
        .map((g) => ({
          appid: g.appid,
          name: g.name || `Jeu #${g.appid}`,
          playtimeForever: g.playtime_forever ?? 0,
          playtime2Weeks: g.playtime_2weeks,
          lastPlayed: g.rtime_last_played,
        }));

      source = games.length > 0 ? "owned" : "empty";
      if (games.length === 0) {
        warning = `Aucun jeu trouvé avec une dernière session enregistrée en ${year}. Vérifie que ta Rétrospective Steam ${year} ou tes "Détails des jeux" sont publics, ou bascule sur "Toute la bibliothèque".`;
      }
    }
  } else {
    source = "empty";
    warning =
      "Impossible de lire ta bibliothèque Steam. Va dans tes paramètres de confidentialité Steam et passe « Détails des jeux » sur Public (et décoche « Toujours garder mon temps de jeu total privé »), ou rends ta Rétrospective Steam 2026 publique.";
  }

  // Enrich with modern hashed Steam CDN cover paths (+ missing names) in batch
  if (games.length > 0) {
    const storeMap = await fetchStoreBrowseBatch(games.map((g) => g.appid));
    games = games.map((g) => {
      const storeItem = storeMap.get(g.appid);
      if (!storeItem) return g;
      const assets = storeItem.assets;
      return {
        ...g,
        name: g.name.startsWith("Jeu #") && storeItem.name ? storeItem.name : g.name,
        libraryAsset: assets?.library_capsule || assets?.library_capsule_2x || assets?.header || assets?.main_capsule,
        headerAsset: assets?.header || assets?.main_capsule || assets?.hero_capsule || assets?.library_capsule,
      };
    });
  }

  games.sort((a, b) => {
    if (a.replayPercent !== undefined && b.replayPercent !== undefined) {
      return b.replayPercent - a.replayPercent;
    }
    return (b.playtimeForever ?? 0) - (a.playtimeForever ?? 0);
  });

  return Response.json(
    {
      player,
      year: isAllYears ? "all" : year,
      source,
      games,
      totalOwnedCount: ownedGames.length,
      warning,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=120",
      },
    }
  );
};

export const config: Config = {
  path: "/api/steam/games",
  method: ["GET"],
};

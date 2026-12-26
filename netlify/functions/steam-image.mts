import type { Config } from "@netlify/functions";

interface StoreItemAssets {
  asset_url_format?: string;
  library_capsule?: string;
  library_capsule_2x?: string;
  header?: string;
  header_2x?: string;
  main_capsule?: string;
  hero_capsule?: string;
  small_capsule?: string;
}

function isValidAssetPath(p: string): boolean {
  if (!p || p.includes("..") || p.startsWith("/")) return false;
  return /^(?:[a-f0-9]{40}\/)?[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(p);
}

async function fetchImageResponse(candidateUrl: string): Promise<Response | null> {
  try {
    const res = await fetch(candidateUrl);
    if (res.ok && res.body) {
      return new Response(res.body, {
        status: 200,
        headers: {
          "Content-Type": res.headers.get("content-type") || "image/jpeg",
          "Cache-Control": "public, max-age=86400",
          "Netlify-CDN-Cache-Control": "public, s-maxage=2592000, durable",
        },
      });
    }
  } catch {
    // Try next candidate
  }
  return null;
}

async function resolveStoreAssets(appid: number): Promise<StoreItemAssets | null> {
  const inputJson = JSON.stringify({
    ids: [{ appid }],
    context: { language: "french", country_code: "FR" },
    data_request: { include_assets: true },
  });

  try {
    const res = await fetch(
      `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(inputJson)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      response?: {
        store_items?: Array<{ assets?: StoreItemAssets }>;
      };
    };
    return data.response?.store_items?.[0]?.assets ?? null;
  } catch {
    return null;
  }
}

async function resolveAppDetailsHeader(appid: number): Promise<string | null> {
  try {
    const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`);
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, { success?: boolean; data?: { header_image?: string } }>;
    const headerImage = data[String(appid)]?.data?.header_image;
    if (headerImage && /^https:\/\/[a-z0-9.-]+\.steamstatic\.com\//i.test(headerImage)) {
      return headerImage;
    }
  } catch {
    // Ignore
  }
  return null;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const avatar = url.searchParams.get("avatar");

  if (avatar) {
    if (!/^[a-f0-9]{40}(_full|_medium)?\.jpg$/i.test(avatar)) {
      return new Response("Invalid avatar parameter", { status: 400 });
    }
    const avatarRes = await fetchImageResponse(`https://avatars.steamstatic.com/${avatar}`);
    return avatarRes ?? new Response("Not found", { status: 404 });
  }

  const appid = url.searchParams.get("appid") ?? "";
  const type = url.searchParams.get("type") ?? "library";
  const assetPath = url.searchParams.get("path") ?? "";

  if (!/^\d{1,10}$/.test(appid)) {
    return new Response("Invalid appid", { status: 400 });
  }

  // 1. Fast path: exact hashed asset path supplied by steam-games batch lookup
  if (assetPath && isValidAssetPath(assetPath)) {
    const fastUrls = [
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/${assetPath}`,
      `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/${assetPath}`,
    ];
    for (const candidate of fastUrls) {
      const hit = await fetchImageResponse(candidate);
      if (hit) return hit;
    }
  }

  // 2. Primary flat CDN candidates matching the requested aspect ratio
  const primaryFlat =
    type === "header"
      ? [`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`]
      : type === "capsule"
        ? [`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/capsule_616x353.jpg`]
        : [
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900.jpg`,
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_capsule.jpg`,
          ];

  for (const candidate of primaryFlat) {
    const hit = await fetchImageResponse(candidate);
    if (hit) return hit;
  }

  // 3. Modern Steam CDN (2024-2026+): resolve content-hashed asset paths via IStoreBrowseService
  const assets = await resolveStoreAssets(Number(appid));
  if (assets?.asset_url_format) {
    const orderedFilenames =
      type === "header"
        ? [assets.header, assets.main_capsule, assets.hero_capsule, assets.library_capsule, assets.small_capsule]
        : type === "capsule"
          ? [assets.main_capsule, assets.header, assets.hero_capsule, assets.library_capsule]
          : [assets.library_capsule, assets.library_capsule_2x, assets.header, assets.main_capsule, assets.hero_capsule];

    for (const filename of orderedFilenames) {
      if (!filename) continue;
      const resolvedPath = assets.asset_url_format.replace("${FILENAME}", filename);
      const hit = await fetchImageResponse(`https://shared.fastly.steamstatic.com/store_item_assets/${resolvedPath}`);
      if (hit) return hit;
    }
  }

  // 4. Legacy fallbacks (older games without vertical library capsule or delisted/playtest apps)
  const fallbackFlat = [
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
    `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`,
    `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`,
  ];
  for (const candidate of fallbackFlat) {
    const hit = await fetchImageResponse(candidate);
    if (hit) return hit;
  }

  const appDetailsHeader = await resolveAppDetailsHeader(Number(appid));
  if (appDetailsHeader) {
    const hit = await fetchImageResponse(appDetailsHeader);
    if (hit) return hit;
  }

  return new Response("Image not found", { status: 404 });
};

export const config: Config = {
  path: "/api/steam/image",
  method: ["GET"],
};

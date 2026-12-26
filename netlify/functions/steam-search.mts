import type { Config } from "@netlify/functions";

export default async (req: Request) => {
  const url = new URL(req.url);
  const query = (url.searchParams.get("q") ?? "").trim();

  if (query.length < 2) {
    return Response.json({ results: [] });
  }

  try {
    const res = await fetch(
      `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=french&cc=FR`
    );

    if (!res.ok) {
      return Response.json({ results: [], error: "search_failed" }, { status: 502 });
    }

    const data = (await res.json()) as {
      items?: Array<{
        id: number;
        name: string;
        tiny_image?: string;
      }>;
    };

    const results = (data.items ?? []).slice(0, 12).map((item) => ({
      appid: item.id,
      name: item.name,
      tinyImage: item.tiny_image,
    }));

    return Response.json(
      { results },
      {
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      }
    );
  } catch {
    return Response.json({ results: [], error: "network_error" }, { status: 502 });
  }
};

export const config: Config = {
  path: "/api/steam/search",
  method: ["GET"],
};

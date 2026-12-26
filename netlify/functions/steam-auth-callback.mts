import type { Config } from "@netlify/functions";

function getOrigin(req: Request): string {
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
  return `${proto}://${host}`;
}

export default async (req: Request) => {
  const reqUrl = new URL(req.url);
  const origin = getOrigin(req);

  const mode = reqUrl.searchParams.get("openid.mode");
  if (mode === "cancel") {
    return Response.redirect(`${origin}/?auth_error=cancelled`, 302);
  }

  const verifyParams = new URLSearchParams();
  reqUrl.searchParams.forEach((value, key) => {
    if (key.startsWith("openid.")) {
      verifyParams.set(key, value);
    }
  });
  verifyParams.set("openid.mode", "check_authentication");

  try {
    const verifyRes = await fetch("https://steamcommunity.com/openid/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: verifyParams.toString(),
    });

    const bodyText = await verifyRes.text();
    if (!verifyRes.ok || !bodyText.includes("is_valid:true")) {
      return Response.redirect(`${origin}/?auth_error=invalid`, 302);
    }

    const claimedId = reqUrl.searchParams.get("openid.claimed_id") ?? "";
    const match = claimedId.match(/^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/);
    if (!match) {
      return Response.redirect(`${origin}/?auth_error=no_steamid`, 302);
    }

    const steamId = match[1];
    return Response.redirect(`${origin}/?steamid=${steamId}&auth=ok`, 302);
  } catch {
    return Response.redirect(`${origin}/?auth_error=network`, 302);
  }
};

export const config: Config = {
  path: "/api/auth/steam/callback",
  method: ["GET"],
};

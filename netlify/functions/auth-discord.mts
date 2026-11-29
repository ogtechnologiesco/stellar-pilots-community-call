import { authorizeUrl } from "../../src/server/discord";
import { randomToken, safeReturn, shortCookie } from "../../src/server/session";

export default async (req: Request) => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) {
    return new Response("DISCORD_CLIENT_ID not configured", { status: 500 });
  }
  const url = new URL(req.url);
  const secure = url.protocol === "https:";
  const returnTo = safeReturn(url.searchParams.get("return"), url.origin);
  const state = randomToken();
  const redirectUri = `${url.origin}/api/auth/callback`;

  const headers = new Headers({
    location: authorizeUrl(clientId, redirectUri, state),
  });
  headers.append("set-cookie", shortCookie("pcc_oauth_state", state, secure));
  headers.append(
    "set-cookie",
    shortCookie("pcc_return", encodeURIComponent(returnTo), secure),
  );
  return new Response(null, { status: 302, headers });
};

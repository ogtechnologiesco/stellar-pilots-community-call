import {
  exchangeCode,
  fetchUser,
  hasRole,
  inGuild,
} from "../../src/server/discord";
import {
  safeReturn,
  sessionCookie,
  signSession,
} from "../../src/server/session";

export default async (req: Request) => {
  const url = new URL(req.url);
  const secure = url.protocol === "https:";
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = req.headers.get("cookie") ?? "";
  const stateCookie = cookie.match(/pcc_oauth_state=([^;]+)/)?.[1];
  const returnTo = safeReturn(
    decodeURIComponent(cookie.match(/pcc_return=([^;]+)/)?.[1] ?? "/"),
    url.origin,
  );

  if (!code || !state || !stateCookie || state !== stateCookie) {
    return new Response("Invalid OAuth state", { status: 400 });
  }

  const clientId = process.env.DISCORD_CLIENT_ID!;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET!;
  const guildId = process.env.DISCORD_GUILD_ID;
  const roleId = process.env.DISCORD_ROLE_ID;

  try {
    const { access_token } = await exchangeCode(
      code,
      clientId,
      clientSecret,
      `${url.origin}/api/auth/callback`,
    );
    const user = await fetchUser(access_token);
    const member = guildId ? await inGuild(access_token, guildId) : true;
    const pilot =
      guildId && roleId ? await hasRole(access_token, guildId, roleId) : undefined;

    const token = signSession({
      sub: user.id,
      u: user.username,
      g: user.global_name,
      av: user.avatar,
      m: member,
      r: pilot,
    });

    const headers = new Headers({ location: returnTo });
    headers.append("set-cookie", sessionCookie(token, secure));
    headers.append("set-cookie", "pcc_oauth_state=; Path=/; Max-Age=0");
    headers.append("set-cookie", "pcc_return=; Path=/; Max-Age=0");
    return new Response(null, { status: 302, headers });
  } catch (err) {
    console.error(err);
    return new Response("Discord login failed", { status: 500 });
  }
};

const API = "https://discord.com/api";

export function authorizeUrl(
  clientId: string,
  redirectUri: string,
  state: string,
) {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify guilds guilds.members.read",
    state,
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

export async function exchangeCode(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string,
) {
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) throw new Error(`token exchange failed: ${res.status}`);
  return (await res.json()) as { access_token: string };
}

const authed = (token: string) => ({
  headers: { authorization: `Bearer ${token}` },
});

export async function fetchUser(token: string) {
  const res = await fetch(`${API}/users/@me`, authed(token));
  if (!res.ok) throw new Error(`@me failed: ${res.status}`);
  return (await res.json()) as {
    id: string;
    username: string;
    global_name?: string;
    avatar?: string;
  };
}

export async function inGuild(token: string, guildId: string) {
  const res = await fetch(`${API}/users/@me/guilds`, authed(token));
  if (!res.ok) return false;
  const guilds = (await res.json()) as { id: string }[];
  return guilds.some((g) => g.id === guildId);
}

export async function hasRole(token: string, guildId: string, roleId: string) {
  const res = await fetch(
    `${API}/users/@me/guilds/${guildId}/member`,
    authed(token),
  );
  if (!res.ok) return false;
  const member = (await res.json()) as { roles: string[] };
  return member.roles.includes(roleId);
}

export interface DiscordUser {
  id: string;
  username: string;
  global_name?: string;
  avatar?: string;
  member: boolean;
  pilot?: boolean;
}

export async function getSessionUser(): Promise<DiscordUser | null> {
  try {
    const res = await fetch("/api/auth/me");
    if (!res.ok) return null;
    return (await res.json()).user;
  } catch {
    return null;
  }
}

export function loginHref() {
  return `/api/auth/discord?return=${encodeURIComponent(location.pathname)}`;
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  location.reload();
}

export function avatarUrl(u: DiscordUser) {
  return u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`
    : "https://cdn.discordapp.com/embed/avatars/0.png";
}

const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function authChipHtml(u: DiscordUser) {
  const name = escHtml(u.global_name || u.username);
  const badge =
    u.pilot === true
      ? '<span class="auth-chip__badge auth-chip__badge--pilot">PILOT</span>'
      : u.member
        ? '<span class="auth-chip__badge">MEMBER</span>'
        : "";
  return `
    <span class="auth-chip">
      <img src="${avatarUrl(u)}" alt="" width="20" height="20" />
      <span class="auth-chip__name">${name}</span>
      ${badge}
      <button class="auth-chip__logout" type="button" data-logout>log out</button>
    </span>`;
}

export function loginBtnHtml() {
  return `<a class="chip chip--discord" href="${loginHref()}">Login with Discord</a>`;
}

export function initNavAuth() {
  const slot = document.getElementById("nav-auth");
  if (!slot) return;
  getSessionUser().then((u) => {
    slot.innerHTML = u
      ? authChipHtml(u)
      : `<a class="chip chip--discord" href="${loginHref()}">Login</a>`;
  });
}

document.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("[data-logout]")) logout();
});

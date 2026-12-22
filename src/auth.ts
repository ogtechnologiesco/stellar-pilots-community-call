export interface SessionUser {
  id: string;
  username: string; // on-chain handle or short address
  pilot?: boolean;
  stroopies?: number | null; // token id; null = checked, none; undefined = not checked
  address?: string; // stellar address
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const res = await fetch("/api/auth/me");
    if (!res.ok) return null;
    return (await res.json()).user;
  } catch {
    return null;
  }
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  location.reload();
}

const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function authChipHtml(u: SessionUser) {
  const badge =
    u.pilot === true
      ? `<span class="auth-chip__badge auth-chip__badge--pilot" title="Pilot verified on-chain${
          u.stroopies != null ? ` · Stroopies token #${u.stroopies}` : ""
        }">PILOT</span>`
      : "";
  const avatar =
    u.stroopies != null
      ? `<img src="/api/stroopy?id=${u.stroopies}" alt="" width="20" height="20" />`
      : "";
  return `
    <span class="auth-chip">
      <button class="auth-chip__toggle" type="button" aria-haspopup="true" aria-expanded="false">
        ${avatar}
        <span class="auth-chip__name">${escHtml(u.username)}</span>
        ${badge}
        <span class="auth-chip__caret" aria-hidden="true">▾</span>
      </button>
      <span class="auth-chip__menu" role="menu">
        <a class="auth-chip__item" href="/profile/" role="menuitem">Profile</a>
        <button class="auth-chip__item auth-chip__logout" type="button" data-logout role="menuitem">Log out</button>
      </span>
    </span>`;
}

const walletBtn = (cls: string) =>
  `<button class="${cls}" type="button" data-wallet-login>Sign in with Wallet</button>`;

export function initNavAuth() {
  const slot = document.getElementById("nav-auth");
  if (!slot) return;
  getSessionUser().then((u) => {
    slot.innerHTML = u ? authChipHtml(u) : walletBtn("btn btn--pixel btn--sm");
  });
}

// Right after wallet sign-in reloads the page, pop a staged
// "verifying membership" card revealing each check's real result.
export function initVerifyModal() {
  if (!document.cookie.includes("pcc_just_logged_in=1")) return;
  document.cookie = "pcc_just_logged_in=; Path=/; Max-Age=0";
  getSessionUser().then((u) => {
    if (!u) return;

    const rows: { text: string; kind: string }[] = [
      {
        text: `Wallet signature — ${escHtml(u.address ?? u.username)}`,
        kind: "ok",
      },
    ];
    if (u.stroopies !== undefined) {
      rows.push(
        u.stroopies != null
          ? { text: `Stroopies membership — token #${u.stroopies}`, kind: "ok" }
          : { text: "Stroopies membership — none found", kind: "fail" },
        u.pilot === true
          ? { text: "Effective role — PILOT", kind: "gold" }
          : { text: "Effective role — not Pilot", kind: "fail" },
      );
    } else {
      rows.push({ text: "Logged in", kind: "ok" });
    }

    const overlay = document.createElement("div");
    overlay.className = "verify";
    overlay.innerHTML = `
      <div class="verify__card" role="status">
        <p class="verify__title">VERIFYING MEMBERSHIP</p>
        ${rows
          .map(
            (r, i) =>
              `<p class="verify__row verify__row--${r.kind}" style="transition-delay:${i * 0.35 + 0.15}s">${r.text}</p>`,
          )
          .join("")}
        <p class="verify__hint">click anywhere to continue</p>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("verify--show"));
    const close = () => {
      overlay.classList.remove("verify--show");
      overlay.addEventListener("transitionend", () => overlay.remove(), {
        once: true,
      });
    };
    overlay.addEventListener("click", close);
  });
}

function walletError(msg: string) {
  const slot = document.getElementById("gate-error");
  if (slot) {
    slot.textContent = msg;
    return;
  }
  const el = document.createElement("div");
  el.className = "verify verify--show";
  el.innerHTML = `<div class="verify__card" role="alert"><p class="verify__row verify__row--fail" style="opacity:1;transform:none">${escHtml(msg)}</p></div>`;
  el.addEventListener("click", () => el.remove());
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

// Auth chip dropdown — toggle on click, close on outside click / Escape.
document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const toggle = t.closest(".auth-chip__toggle");
  if (toggle) {
    const chip = toggle.closest(".auth-chip");
    const open = chip?.classList.toggle("auth-chip--open");
    toggle.setAttribute("aria-expanded", String(!!open));
    return;
  }
  if (!t.closest(".auth-chip")) {
    document.querySelectorAll(".auth-chip--open").forEach((c) => {
      c.classList.remove("auth-chip--open");
      c
        .querySelector(".auth-chip__toggle")
        ?.setAttribute("aria-expanded", "false");
    });
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".auth-chip--open").forEach((c) => {
    c.classList.remove("auth-chip--open");
    c
      .querySelector(".auth-chip__toggle")
      ?.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("click", async (e) => {
  const el = e.target as HTMLElement;
  if (el.closest("[data-logout]")) {
    logout();
    return;
  }
  const btn = el.closest("[data-wallet-login]");
  if (btn) {
    btn.setAttribute("disabled", "");
    const { loginWithWallet } = await import("./wallet");
    const err = await loginWithWallet();
    btn.removeAttribute("disabled");
    if (err) walletError(err);
  }
});

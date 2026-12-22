// Profile page — on-chain membership card + reminder email (profiles
// collection via /api/profile). Gated to Pilots like the survey.

import { initMobileNav, initThemeToggle } from "./theme";
import {
  authChipHtml,
  getSessionUser,
  initNavAuth,
  initVerifyModal,
} from "./auth";

initThemeToggle();
initMobileNav();
initNavAuth();
initVerifyModal();

const nav = document.getElementById("nav")!;
window.addEventListener(
  "scroll",
  () => nav.classList.toggle("nav--scrolled", window.scrollY > 40),
  { passive: true },
);

const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

getSessionUser().then((u) => {
  if (!u || u.pilot === false) {
    if (u?.pilot === false) {
      const body = document.querySelector("#login-gate .section__body");
      if (body) {
        body.textContent =
          "Your membership doesn't have the Pilot role — check stroopies.org for your status.";
      }
    }
    document.documentElement.dataset.auth = "denied";
    return;
  }
  document.documentElement.dataset.auth = "ok";

  document.getElementById("profile-who")!.innerHTML = authChipHtml(u);
  document.getElementById("profile-meta")!.innerHTML = `
    <span>Handle</span><b>${escHtml(u.username)}</b>
    <span>Wallet</span><b class="profile__addr">${escHtml(u.address ?? "—")}</b>
    <span>Stroopies</span><b>${u.stroopies != null ? `token #${u.stroopies}` : "—"}</b>
    <span>Role</span><b>PILOT</b>
  `;

  initEmailForm();
});

function initEmailForm() {
  const emailInput = document.getElementById("f-email") as HTMLInputElement;
  const status = document.getElementById("profile-status")!;
  const form = document.getElementById("profile-form") as HTMLFormElement;
  const saveBtn = document.getElementById("profile-save")!;

  fetch("/api/profile")
    .then((r) => (r.ok ? r.json() : null))
    .then((p) => {
      if (p?.email) emailInput.value = p.email;
    })
    .catch(() => {});

  form.addEventListener("submit", async () => {
    status.textContent = "Saving…";
    saveBtn.setAttribute("disabled", "");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emailInput.value.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      status.textContent = emailInput.value.trim()
        ? "Saved — we'll email you before each call."
        : "Saved — reminders turned off.";
    } catch (err) {
      status.textContent = `Couldn't save (${
        err instanceof Error ? err.message : "error"
      }) — try again.`;
    } finally {
      saveBtn.removeAttribute("disabled");
    }
  });
}

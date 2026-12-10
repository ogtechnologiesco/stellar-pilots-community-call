// Calendar page — upcoming calls for signed-in Pilots, each linked to its
// agenda (or minutes, once past) in the repo's docs/ folder. Kickoff Thu
// Dec 17 2026 in the ⬥｜verified panel voice channel.

import { initMobileNav, initThemeToggle } from "./theme";
import { getSessionUser, initNavAuth, initVerifyModal } from "./auth";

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

const DOCS =
  "https://github.com/ogtechnologiesco/stellar-pilots-community-call/blob/main/docs";

const MEETINGS = [{ iso: "2026-12-17T14:00:00Z", tag: "kickoff" }];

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
  renderMeetings();
});

function renderMeetings() {
  const grid = document.getElementById("cal-grid");
  if (!grid) return;

  const now = Date.now();
  const nextIdx = MEETINGS.findIndex((m) => new Date(m.iso).getTime() > now);

  grid.innerHTML = MEETINGS.map((m, i) => {
    const d = new Date(m.iso);
    const past = d.getTime() <= now;
    const isNext = i === nextIdx;
    const cls = `cal__item${past ? " cal__item--past" : ""}${
      isNext ? " cal__item--next" : ""
    }`;
    const dow = d
      .toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })
      .toUpperCase();
    const date = d.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const local = d.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
    const doc = past
      ? `<a href="${DOCS}/minutes/${m.iso.slice(0, 10)}.md" target="_blank" rel="noopener">minutes →</a>`
      : `<a href="${DOCS}/agendas/${m.iso.slice(0, 10)}.md" target="_blank" rel="noopener">agenda →</a>`;
    return `<article class="${cls}">
      <p class="cal__tag">${isNext ? "next · " : ""}${m.tag}</p>
      <p class="cal__dow">${dow}</p>
      <p class="cal__date">${date}</p>
      <p class="cal__time">14:00 UTC</p>
      <p class="cal__local">your time:<br />${local}</p>
      <p class="cal__doc">${doc}</p>
    </article>`;
  }).join("");
}

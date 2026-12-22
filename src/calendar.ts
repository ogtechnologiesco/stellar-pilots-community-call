// Calendar page — upcoming calls for signed-in Pilots, each linked to its
// agenda (or minutes, once past) in the repo's docs/ folder. Kickoff Mon
// Dec 21 2026 in the ⬥｜verified panel voice channel.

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
const DISCORD_URL =
  "https://discord.com/channels/897514728459468821/1144254446629572629";
const DURATION_MIN = 45;

const MEETINGS = [{ iso: "2026-12-21T14:00:00Z", tag: "kickoff" }];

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

/* ---------- Add to calendar (.ics download + Google link) ---------- */

const icsStamp = (d: Date) =>
  d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const TITLE = "Stellar Pilots Community Call";
const LOCATION = "⬥｜verified panel voice channel — Stellar Dev Discord";

function googleUrl(m: { iso: string; tag: string }) {
  const start = new Date(m.iso);
  const end = new Date(start.getTime() + DURATION_MIN * 60_000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${TITLE} — ${m.tag}`,
    dates: `${icsStamp(start)}/${icsStamp(end)}`,
    details: `Open floor community call for SCF Pilots. Voice: ${LOCATION}\n${DISCORD_URL}`,
    location: LOCATION,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function downloadIcs(m: { iso: string; tag: string }) {
  const start = new Date(m.iso);
  const end = new Date(start.getTime() + DURATION_MIN * 60_000);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//pilots-community-call//EN",
    "BEGIN:VEVENT",
    `UID:${m.iso}@pilots-community-call`,
    `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${TITLE} — ${m.tag}`,
    `DESCRIPTION:Open floor community call for SCF Pilots. Voice: ${LOCATION}\\n${DISCORD_URL}`,
    `LOCATION:${LOCATION}`,
    `URL:${DISCORD_URL}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `pilots-call-${m.iso.slice(0, 10)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Meetings grid ---------- */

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
      <p class="cal__add">
        <a href="#" data-ics="${m.iso}">+ .ics</a>
        <a href="${googleUrl(m)}" target="_blank" rel="noopener">+ Google ↗</a>
      </p>
    </article>`;
  }).join("");

  grid.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>("[data-ics]");
    if (!a) return;
    e.preventDefault();
    const m = MEETINGS.find((x) => x.iso === a.dataset.ics);
    if (m) downloadIcs(m);
  });
}

// Planned calls — injected only for signed-in users. Kickoff Thu Dec 17
// 2026, then the same biweekly Thursday slot (14:00 UTC) through Jan–Feb
// 2027 in the ⬥｜verified panel voice channel.

import { getSessionUser } from "./auth";

const MEETINGS = [
  { iso: "2026-12-17T14:00:00Z", tag: "kickoff" },
  { iso: "2027-01-14T14:00:00Z", tag: "biweekly" },
  { iso: "2027-01-28T14:00:00Z", tag: "biweekly" },
  { iso: "2027-02-11T14:00:00Z", tag: "biweekly" },
  { iso: "2027-02-25T14:00:00Z", tag: "biweekly" },
];

export function initCalendar() {
  getSessionUser().then((u) => {
    if (!u) return;
    const join = document.getElementById("join");
    if (!join) return;

    const now = Date.now();
    const nextIdx = MEETINGS.findIndex(
      (m) => new Date(m.iso).getTime() > now,
    );

    const section = document.createElement("section");
    section.className = "section reveal";
    section.id = "calendar";
    section.innerHTML = `
      <p class="section__eyebrow">// Calendar</p>
      <h2 class="section__title">Upcoming calls.</h2>
      <p class="section__body">
        Thursdays at <strong>14:00 UTC</strong> in the
        <a
          href="https://discord.com/channels/897514728459468821/1144254446629572629"
          target="_blank"
          rel="noopener"
          ><strong>⬥｜verified panel</strong> voice channel</a
        >
        on the Stellar Dev Discord — your local time shown beneath each date.
      </p>
      <div class="cal">
        ${MEETINGS.map((m, i) => {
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
          return `<article class="${cls}">
            <p class="cal__tag">${isNext ? "next · " : ""}${m.tag}</p>
            <p class="cal__dow">${dow}</p>
            <p class="cal__date">${date}</p>
            <p class="cal__time">14:00 UTC</p>
            <p class="cal__local">your time:<br />${local}</p>
          </article>`;
        }).join("")}
      </div>`;
    join.before(section);
    requestAnimationFrame(() => section.classList.add("revealed"));

    document
      .getElementById("nav-links")
      ?.querySelector('a[href="#join"]')
      ?.insertAdjacentHTML(
        "beforebegin",
        '<a href="#calendar">Calendar</a>',
      );
  });
}

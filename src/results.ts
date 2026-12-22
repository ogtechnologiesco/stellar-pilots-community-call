import { initMobileNav, initThemeToggle } from "./theme";
import { getSessionUser, initVerifyModal, initNavAuth } from "./auth";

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

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = 24;
const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface ResponseDoc {
  _id: string;
  timezone: string;
  availability: string[];
  cadence: string;
  duration: string;
  format: string;
  topics: string;
  facilitate: string;
  createdAt: string;
}

interface ScheduleDoc {
  _id: string;
  timezone: string;
  dates: string[];
  cadence: string;
  topics: string;
  facilitate: string;
  createdAt: string;
}

/* ---------- Key gate ---------- */

const gate = document.getElementById("gate")!;
const content = document.getElementById("content")!;
const gateError = document.getElementById("gate-error")!;

// The session cookie is the only credential — try loading right away.
load();

/* ---------- Timezone helpers ---------- */

interface ZonedParts {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
}

function partsInTz(instant: number, tz: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const hour = get("hour") % 24; // en-US can emit 24 for midnight
  return { y: get("year"), mo: get("month"), d: get("day"), h: hour, mi: get("minute") };
}

// Find the UTC instant at which `tz` reads y-mo-d h:00
function zonedToUtc(y: number, mo: number, d: number, h: number, tz: string) {
  const target = Date.UTC(y, mo - 1, d, h);
  let t = target;
  for (let i = 0; i < 3; i++) {
    const p = partsInTz(t, tz);
    const actual = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
    const diff = target - actual;
    if (diff === 0) break;
    t += diff;
  }
  return t;
}

// Monday-based weekday index (Mon=0..Sun=6) of a calendar date
const weekdayIdx = (y: number, mo: number, d: number) =>
  (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7;

/* ---------- Data ---------- */

let docs: ResponseDoc[] = [];
let docs2: ScheduleDoc[] = [];
let displayTz = viewerTz;

async function load() {
  gateError.textContent = "";
  try {
    const [res1, res2] = await Promise.all([
      fetch("/api/responses"),
      fetch("/api/schedule"),
    ]);
    if (res1.status === 401 || res2.status === 401) {
      gate.hidden = false;
      const u = await getSessionUser();
      gateError.textContent = u?.pilot === false
        ? "Your wallet isn't linked to a Pilot membership — check stroopies.org."
        : "";
      return;
    }
    if (!res1.ok) throw new Error(`HTTP ${res1.status}`);
    docs = await res1.json();
    docs2 = res2.ok ? await res2.json() : [];
    gate.hidden = true;
    content.hidden = false;
    render();
  } catch {
    gateError.textContent = "Couldn’t reach the server — try again.";
    gate.hidden = false;
  }
}

/* ---------- Heatmap ---------- */

const heatGrid = document.getElementById("heat-grid")!;

function buildHeat(list: ResponseDoc[]) {
  // cell key "d-h" (in displayTz) -> pilots available
  const heat = new Map<string, number>();

  for (const doc of list) {
    const tz = doc.timezone || "UTC";
    const base = partsInTz(+new Date(doc.createdAt), tz);
    const baseWd = weekdayIdx(base.y, base.mo, base.d);

    for (const slot of doc.availability ?? []) {
      const [d, h] = slot.split("-").map(Number);
      if (Number.isNaN(d) || Number.isNaN(h)) continue;

      const targetDay = new Date(Date.UTC(base.y, base.mo - 1, base.d + (d - baseWd)));
      const instant = zonedToUtc(
        targetDay.getUTCFullYear(),
        targetDay.getUTCMonth() + 1,
        targetDay.getUTCDate(),
        h,
        tz,
      );

      const v = partsInTz(instant, displayTz);
      const vKey = `${weekdayIdx(v.y, v.mo, v.d)}-${v.h}`;
      heat.set(vKey, (heat.get(vKey) ?? 0) + 1);
    }
  }
  return heat;
}

function paintHeat(el: HTMLElement, heat: Map<string, number>, total: number) {
  const max = Math.max(1, ...heat.values());
  el.innerHTML = "";

  el.appendChild(document.createElement("div"));
  for (const day of DAYS) {
    const head = document.createElement("div");
    head.className = "avail__head";
    head.textContent = day;
    el.appendChild(head);
  }

  for (let h = 0; h < HOURS; h++) {
    const label = document.createElement("div");
    label.className = "avail__label";
    label.textContent = `${String(h).padStart(2, "0")}:00`;
    el.appendChild(label);

    for (let d = 0; d < DAYS.length; d++) {
      const cell = document.createElement("div");
      cell.className = "cell cell--heat";
      const n = heat.get(`${d}-${h}`) ?? 0;
      if (n) {
        cell.style.setProperty("--p", String(Math.round((n / max) * 100)));
        cell.title = `${n}/${total} pilots`;
      }
      el.appendChild(cell);
    }
  }
}

function renderHeat() {
  const heat = buildHeat(docs);
  paintHeat(heatGrid, heat, docs.length);

  document.getElementById("heat-tz-label")!.textContent =
    `Times shown in ${displayTz}`;

  renderBest(heat);
}

const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function renderBest(heat: Map<string, number>) {
  const top = [...heat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const el = document.getElementById("best-slots")!;
  if (!top.length) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = top
    .map(([slot, n], i) => {
      const [d, h] = slot.split("-").map(Number);
      const medal = ["①", "②", "③"][i];
      return `<span class="best__slot">${medal} ${DAY_FULL[d]} ${String(h).padStart(2, "0")}:00–${String(h + 1).padStart(2, "0")}:00 · ${n}/${docs.length} pilots</span>`;
    })
    .join("");
}

/* ---------- Response list ---------- */

function renderList() {
  const list = document.getElementById("resp-list")!;
  list.innerHTML = "";
  docs.forEach((doc, i) => {
    const card = document.createElement("a");
    card.className = "resp resp--link";
    card.href = `/results/${doc._id}/`;
    const date = new Date(doc.createdAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
    card.innerHTML = `
      <div class="resp__head">
        <span class="resp__handle">Pilot response #${docs.length - i}</span>
        <span class="resp__meta">${esc(doc.timezone || "—")} · ${date}</span>
      </div>
      <div class="resp__grid">
        <span>Cadence</span><b>${esc(doc.cadence)}</b>
        <span>Duration</span><b>${esc(doc.duration)}</b>
        <span>Format</span><b>${esc(doc.format)}</b>
        <span>Facilitate</span><b>${esc(doc.facilitate)}</b>
        ${doc.topics ? `<span>Topics</span><b>${esc(doc.topics)}</b>` : ""}
      </div>
      <p class="resp__open">open →</p>
    `;
    list.appendChild(card);
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/* ---------- Round 2: next-call dates & cadence ---------- */

const CADENCE_ORDER = ["every two weeks", "every three weeks", "monthly"];

function renderTally(
  el: HTMLElement,
  votes: Map<string, number>,
  total: number,
  order?: string[],
) {
  const entries = [...votes.entries()].sort((a, b) => {
    if (order) {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    }
    return b[1] - a[1];
  });
  const max = Math.max(1, ...votes.values());
  el.innerHTML = entries
    .map(
      ([label, n]) => `<div class="tally__row">
        <span class="tally__label">${esc(label)}</span>
        <span class="tally__bar"><i style="width:${Math.round((n / max) * 100)}%"></i></span>
        <span class="tally__n">${n}/${total}</span>
      </div>`,
    )
    .join("");
}

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });

function renderSchedule() {
  document.getElementById("schedule-count")!.textContent =
    `${docs2.length} response${docs2.length === 1 ? "" : "s"}`;

  const dateVotes = new Map<string, number>();
  const cadenceVotes = new Map<string, number>();
  for (const doc of docs2) {
    for (const iso of doc.dates ?? []) {
      dateVotes.set(iso, (dateVotes.get(iso) ?? 0) + 1);
    }
    if (doc.cadence) {
      cadenceVotes.set(doc.cadence, (cadenceVotes.get(doc.cadence) ?? 0) + 1);
    }
  }

  const dateTally = new Map(
    [...dateVotes.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([iso, n]) => [dateLabel(iso), n] as [string, number]),
  );

  renderTally(document.getElementById("tally-dates")!, dateTally, docs2.length);
  renderTally(
    document.getElementById("tally-cadence")!,
    cadenceVotes,
    docs2.length,
    CADENCE_ORDER,
  );

  const list = document.getElementById("resp2-list")!;
  list.innerHTML = "";
  docs2.forEach((doc, i) => {
    const card = document.createElement("a");
    card.className = "resp resp--link";
    card.href = `/results/${doc._id}/`;
    const date = new Date(doc.createdAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
    const picked = (doc.dates ?? [])
      .slice()
      .sort()
      .map(dateLabel)
      .join(", ");
    card.innerHTML = `
      <div class="resp__head">
        <span class="resp__handle">Pilot response #${docs2.length - i}</span>
        <span class="resp__meta">${esc(doc.timezone || "—")} · ${date}</span>
      </div>
      <div class="resp__grid">
        <span>Dates</span><b>${esc(picked || "—")}</b>
        <span>Cadence</span><b>${esc(doc.cadence)}</b>
        <span>Facilitate</span><b>${esc(doc.facilitate)}</b>
        ${doc.topics ? `<span>Topics</span><b>${esc(doc.topics)}</b>` : ""}
      </div>
      <p class="resp__open">open →</p>
    `;
    list.appendChild(card);
  });
}

/* ---------- Per-response detail page (/results/<id>/) ---------- */

const routeSlug = () => {
  const m = location.pathname.match(/^\/results\/([^/]+?)\/?$/);
  return m ? decodeURIComponent(m[1]) : null;
};

const indexView = document.getElementById("index-view")!;
const detailView = document.getElementById("detail-view")!;

const localTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

function renderDetail(slug: string) {
  const i1 = docs.findIndex((d) => d._id === slug);
  const i2 = docs2.findIndex((d) => d._id === slug);

  if (i1 < 0 && i2 < 0) {
    document.title = "Results · Stellar Pilots Community Call";
    detailView.innerHTML = `<p class="field__hint">Response not found — see
      <a href="/results/">all results</a>.</p>`;
    return;
  }

  const submitted = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });

  if (i1 >= 0) {
    const doc = docs[i1];
    document.title = `Pilot response #${docs.length - i1} · Results`;
    detailView.innerHTML = `<article class="doc">
      <header class="doc__head">
        <div>
          <p class="doc__meta">Round 1 · kickoff scheduling</p>
          <h3 class="doc__title">Pilot response #${docs.length - i1}</h3>
        </div>
        <span class="doc__meta">${esc(doc.timezone || "—")} · ${submitted(doc.createdAt)}</span>
      </header>
      <div class="doc__body">
        <div class="resp__grid">
          <span>Cadence</span><b>${esc(doc.cadence)}</b>
          <span>Duration</span><b>${esc(doc.duration)}</b>
          <span>Format</span><b>${esc(doc.format)}</b>
          <span>Facilitate</span><b>${esc(doc.facilitate)}</b>
          ${doc.topics ? `<span>Topics</span><b>${esc(doc.topics)}</b>` : ""}
        </div>
        <p class="field__hint detail__heat-hint">Their painted hours — times in ${displayTz}:</p>
        <div class="avail" id="detail-heat"></div>
      </div>
      <p class="doc__back"><a href="/results/">← all results</a></p>
    </article>`;
    paintHeat(
      document.getElementById("detail-heat")!,
      buildHeat([doc]),
      1,
    );
    return;
  }

  const doc = docs2[i2];
  document.title = `Pilot response #${docs2.length - i2} · Results`;
  const picked = (doc.dates ?? [])
    .slice()
    .sort()
    .map((iso) => `<li>${esc(dateLabel(iso))} · ${esc(localTime(iso))} your time</li>`)
    .join("");
  detailView.innerHTML = `<article class="doc">
    <header class="doc__head">
      <div>
        <p class="doc__meta">Round 2 · next calls</p>
        <h3 class="doc__title">Pilot response #${docs2.length - i2}</h3>
      </div>
      <span class="doc__meta">${esc(doc.timezone || "—")} · ${submitted(doc.createdAt)}</span>
    </header>
    <div class="doc__body">
      <div class="resp__grid">
        <span>Cadence</span><b>${esc(doc.cadence)}</b>
        <span>Facilitate</span><b>${esc(doc.facilitate)}</b>
        ${doc.topics ? `<span>Topics</span><b>${esc(doc.topics)}</b>` : ""}
      </div>
      <p class="field__hint detail__heat-hint">Dates they can make (all 14:00 UTC):</p>
      <ul class="detail__dates">${picked || "<li>none selected</li>"}</ul>
    </div>
    <p class="doc__back"><a href="/results/">← all results</a></p>
  </article>`;
}

/* ---------- Render + controls ---------- */

function render() {
  const slug = routeSlug();
  if (slug) {
    indexView.hidden = true;
    detailView.hidden = false;
    renderDetail(slug);
    return;
  }
  indexView.hidden = false;
  detailView.hidden = true;

  document.getElementById("results-count")!.textContent =
    `${docs.length} response${docs.length === 1 ? "" : "s"}`;
  document.getElementById("tz-local")!.textContent = `Your timezone (${viewerTz})`;
  document
    .querySelectorAll<HTMLButtonElement>(".grid-controls .chip")
    .forEach((c) => c.classList.remove("chip--active"));
  const active = displayTz === "UTC" ? "tz-utc" : "tz-local";
  document.getElementById(active)!.classList.add("chip--active");

  renderHeat();
  renderList();
  renderSchedule();
}

document.getElementById("tz-local")!.addEventListener("click", () => {
  displayTz = viewerTz;
  render();
});
document.getElementById("tz-utc")!.addEventListener("click", () => {
  displayTz = "UTC";
  render();
});
document.getElementById("refresh")!.addEventListener("click", load);

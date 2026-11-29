import { initMobileNav, initThemeToggle } from "./theme";
import { getSessionUser, initNavAuth } from "./auth";

initThemeToggle();
initMobileNav();
initNavAuth();
initNavAuth();

const nav = document.getElementById("nav")!;
window.addEventListener(
  "scroll",
  () => nav.classList.toggle("nav--scrolled", window.scrollY > 40),
  { passive: true },
);

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = 24;
const KEY_STORE = "pcc-results-key";
const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface ResponseDoc {
  handle: string;
  timezone: string;
  availability: string[];
  cadence: string;
  duration: string;
  format: string;
  topics: string;
  facilitate: string;
  summary: string;
  createdAt: string;
}

/* ---------- Key gate ---------- */

const gate = document.getElementById("gate")!;
const content = document.getElementById("content")!;
const keyInput = document.getElementById("key-input") as HTMLInputElement;
const gateError = document.getElementById("gate-error")!;

let key =
  new URLSearchParams(location.search).get("key") ??
  location.hash.match(/key=([^&]+)/)?.[1] ??
  localStorage.getItem(KEY_STORE) ??
  "";

document.getElementById("key-submit")!.addEventListener("click", () => {
  key = keyInput.value.trim();
  load();
});

if (key) localStorage.setItem(KEY_STORE, key);
// Always try loading — a Discord session cookie may authorize on its own.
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
let displayTz = viewerTz;

async function load() {
  gateError.textContent = "";
  try {
    const res = await fetch("/api/responses", {
      headers: { "x-results-key": key },
    });
    if (res.status === 401) {
      gate.hidden = false;
      const u = await getSessionUser();
      gateError.textContent =
        u?.pilot === false
          ? "Your account doesn't have the Pilot role in the Stellar Dev Discord."
          : key
            ? "Wrong key — try again."
            : "";
      localStorage.removeItem(KEY_STORE);
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    docs = await res.json();
    localStorage.setItem(KEY_STORE, key);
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

function buildHeat() {
  // cell key "d-h" (in displayTz) -> handles available
  const heat = new Map<string, string[]>();

  for (const doc of docs) {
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
      const handles = heat.get(vKey) ?? [];
      handles.push(doc.handle || "anonymous");
      heat.set(vKey, handles);
    }
  }
  return heat;
}

function renderHeat() {
  const heat = buildHeat();
  const max = Math.max(1, ...[...heat.values()].map((v) => v.length));
  heatGrid.innerHTML = "";

  heatGrid.appendChild(document.createElement("div"));
  for (const day of DAYS) {
    const head = document.createElement("div");
    head.className = "avail__head";
    head.textContent = day;
    heatGrid.appendChild(head);
  }

  for (let h = 0; h < HOURS; h++) {
    const label = document.createElement("div");
    label.className = "avail__label";
    label.textContent = `${String(h).padStart(2, "0")}:00`;
    heatGrid.appendChild(label);

    for (let d = 0; d < DAYS.length; d++) {
      const cell = document.createElement("div");
      cell.className = "cell cell--heat";
      const handles = heat.get(`${d}-${h}`);
      if (handles?.length) {
        const pct = Math.round((handles.length / max) * 100);
        cell.style.setProperty("--p", String(pct));
        cell.title = `${handles.length}/${docs.length} pilots`;
      }
      heatGrid.appendChild(cell);
    }
  }

  document.getElementById("heat-tz-label")!.textContent =
    `Times shown in ${displayTz}`;

  renderBest(heat);
}

const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function renderBest(heat: Map<string, string[]>) {
  const top = [...heat.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3);
  const el = document.getElementById("best-slots")!;
  if (!top.length) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = top
    .map(([slot, handles], i) => {
      const [d, h] = slot.split("-").map(Number);
      const medal = ["①", "②", "③"][i];
      return `<span class="best__slot">${medal} ${DAY_FULL[d]} ${String(h).padStart(2, "0")}:00–${String(h + 1).padStart(2, "0")}:00 · ${handles.length}/${docs.length} pilots</span>`;
    })
    .join("");
}

/* ---------- Response list ---------- */

function renderList() {
  const list = document.getElementById("resp-list")!;
  list.innerHTML = "";
  docs.forEach((doc, i) => {
    const card = document.createElement("article");
    card.className = "resp";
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
    `;
    list.appendChild(card);
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/* ---------- Render + controls ---------- */

function render() {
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

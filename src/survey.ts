import { initMobileNav, initThemeToggle } from "./theme";
import {
  authChipHtml,
  getSessionUser,
  initVerifyModal,
  initNavAuth,
  type SessionUser,
} from "./auth";

initThemeToggle();
initMobileNav();
initNavAuth();
initVerifyModal();

/* ---------- Auth ---------- */

let me: SessionUser | null = null;
const authSlot = document.getElementById("auth-slot")!;
getSessionUser().then((u) => {
  me = u;
  if (!me || me.pilot === false) {
    if (me?.pilot === false) {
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
  authSlot.innerHTML = authChipHtml(me);
  const nameInput = document.getElementById("f-name") as HTMLInputElement;
  nameInput.value = me.username;
  nameInput.readOnly = true;
});

const nav = document.getElementById("nav")!;
window.addEventListener(
  "scroll",
  () => nav.classList.toggle("nav--scrolled", window.scrollY > 40),
  { passive: true },
);

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = 24;
const STORE_KEY = "pcc-availability";
const FORM_KEY = "pcc-survey-fields";

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
document.getElementById("tz-hint")!.textContent =
  `— times in your timezone (${tz})`;

/* ---------- Availability grid ---------- */

let selected = new Set<string>(
  JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]"),
);

const grid = document.getElementById("avail-grid")!;
const countEl = document.getElementById("avail-count")!;
const cells = new Map<string, HTMLElement>();

// header row: empty corner + day names
grid.appendChild(document.createElement("div"));
for (const day of DAYS) {
  const head = document.createElement("div");
  head.className = "avail__head";
  head.textContent = day;
  grid.appendChild(head);
}

for (let h = 0; h < HOURS; h++) {
  const label = document.createElement("div");
  label.className = "avail__label";
  label.textContent = `${String(h).padStart(2, "0")}:00`;
  grid.appendChild(label);

  for (let d = 0; d < DAYS.length; d++) {
    const key = `${d}-${h}`;
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.key = key;
    cell.setAttribute("role", "gridcell");
    if (selected.has(key)) cell.classList.add("cell--on");
    cells.set(key, cell);
    grid.appendChild(cell);
  }
}

function updateCount() {
  const n = selected.size;
  countEl.textContent = `${n} hour${n === 1 ? "" : "s"} selected`;
  localStorage.setItem(STORE_KEY, JSON.stringify([...selected]));
}
updateCount();

/* drag-to-paint */
let painting = false;
let paintOn = true;

function apply(key: string, on: boolean) {
  if (on === selected.has(key)) return;
  if (on) selected.add(key);
  else selected.delete(key);
  cells.get(key)!.classList.toggle("cell--on", on);
  updateCount();
}

grid.addEventListener("pointerdown", (e) => {
  const cell = (e.target as HTMLElement).closest<HTMLElement>(".cell");
  if (!cell) return;
  e.preventDefault();
  painting = true;
  paintOn = !selected.has(cell.dataset.key!);
  apply(cell.dataset.key!, paintOn);
});

grid.addEventListener("pointerover", (e) => {
  if (!painting) return;
  const cell = (e.target as HTMLElement).closest<HTMLElement>(".cell");
  if (cell) apply(cell.dataset.key!, paintOn);
});

window.addEventListener("pointerup", () => (painting = false));

/* presets */
const PRESETS: Record<string, string[]> = {
  "weekday-evenings": range(0, 5, 17, 22),
  "weekday-mornings": range(0, 5, 9, 12),
  "weekend-days": range(5, 7, 9, 18),
  clear: [],
};

function range(dStart: number, dEnd: number, hStart: number, hEnd: number) {
  const out: string[] = [];
  for (let d = dStart; d < dEnd; d++)
    for (let h = hStart; h < hEnd; h++) out.push(`${d}-${h}`);
  return out;
}

document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = btn.dataset.preset!;
    if (preset === "clear") {
      selected.clear();
      cells.forEach((c) => c.classList.remove("cell--on"));
    } else {
      for (const key of PRESETS[preset]) {
        selected.add(key);
        cells.get(key)!.classList.add("cell--on");
      }
    }
    updateCount();
  });
});

/* ---------- Form field persistence ---------- */

const form = document.getElementById("survey-form") as HTMLFormElement;
const savedFields: Record<string, string> = JSON.parse(
  localStorage.getItem(FORM_KEY) ?? "{}",
);

form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
  "input[type='text'], textarea, input[type='radio']",
).forEach((el) => {
  const saved = savedFields[el.name];
  if (saved !== undefined) {
    if (el instanceof HTMLInputElement && el.type === "radio") {
      el.checked = el.value === saved;
    } else {
      el.value = saved;
    }
  }
});

form.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement;
  if (!el.name) return;
  if (el instanceof HTMLInputElement && el.type === "radio" && !el.checked) return;
  savedFields[el.name] = el.value;
  localStorage.setItem(FORM_KEY, JSON.stringify(savedFields));
});

/* ---------- Serialization + copy ---------- */

function dayRanges(d: number): string[] {
  const hours = [...selected]
    .filter((k) => Number(k.split("-")[0]) === d)
    .map((k) => Number(k.split("-")[1]))
    .sort((a, b) => a - b);

  const ranges: string[] = [];
  let start = -1;
  let prev = -1;
  for (const h of hours) {
    if (h !== prev + 1 && start >= 0) {
      ranges.push(`${pad(start)}:00–${pad(prev + 1)}:00`);
      start = h;
    }
    if (start < 0) start = h;
    prev = h;
  }
  if (start >= 0) ranges.push(`${pad(start)}:00–${pad(prev + 1)}:00`);
  return ranges;
}

const pad = (n: number) => String(n).padStart(2, "0");

function radioValue(name: string): string {
  const el = form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`);
  return el?.value ?? "—";
}

function buildPayload() {
  const handle = (
    document.getElementById("f-name") as HTMLInputElement
  ).value.trim();
  const topics = (
    document.getElementById("f-topics") as HTMLTextAreaElement
  ).value.trim();

  const availability = [...selected].sort();

  const availLines = DAYS.map((day, d) => {
    const r = dayRanges(d);
    return r.length ? `  ${day}: ${r.join(", ")}` : null;
  }).filter(Boolean);

  const summary = [
    "PILOTS COMMUNITY CALL — AVAILABILITY",
    `Handle: ${handle || "—"}`,
    `Timezone: ${tz}`,
    "Availability (local):",
    ...(availLines.length ? availLines : ["  (none selected)"]),
    `Cadence: ${radioValue("cadence")}`,
    `Duration: ${radioValue("duration")}`,
    `Format: ${radioValue("format")}`,
    `Topics: ${topics || "—"}`,
    `Facilitate/notes: ${radioValue("facilitate")}`,
  ].join("\n");

  return {
    handle,
    timezone: tz,
    availability,
    cadence: radioValue("cadence"),
    duration: radioValue("duration"),
    format: radioValue("format"),
    topics,
    facilitate: radioValue("facilitate"),
    summary,
  };
}

const submitBtn = document.getElementById("submit-response")!;
const copyBtn = document.getElementById("copy-response")!;
const statusEl = document.getElementById("copy-status")!;
const outputWrap = document.getElementById("output-wrap")!;
const outputEl = document.getElementById("output") as HTMLTextAreaElement;

function showSummary(text: string) {
  outputEl.value = text;
  outputWrap.hidden = false;
  outputEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

submitBtn.addEventListener("click", async () => {
  const payload = buildPayload();
  statusEl.textContent = "Submitting…";
  submitBtn.setAttribute("disabled", "");

  try {
    const res = await fetch("/api/responses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      if (res.status === 401)
        throw new Error("session expired — sign in again with your wallet, then resubmit");
      if (res.status === 403)
        throw new Error("your wallet isn’t linked to a Pilot membership — check stroopies.org");
      throw new Error(`server error (${res.status})`);
    }
    statusEl.textContent = "Submitted — see you on the call. ✦";
    showSummary(payload.summary);
  } catch (err) {
    const reason = err instanceof Error && err.message && !/fetch|network/i.test(err.message)
      ? err.message
      : "network failure — check your connection";
    statusEl.textContent = `Couldn’t submit (${reason}). Copy your response below and paste it in #pilots-only.`;
    showSummary(payload.summary);
  } finally {
    submitBtn.removeAttribute("disabled");
  }
});

copyBtn.addEventListener("click", async () => {
  const { summary } = buildPayload();
  showSummary(summary);

  try {
    await navigator.clipboard.writeText(summary);
    statusEl.textContent = "Copied — paste it in #pilots-only.";
  } catch {
    outputEl.select();
    statusEl.textContent =
      "Clipboard blocked — the response is selected below, press ⌘C.";
  }
});

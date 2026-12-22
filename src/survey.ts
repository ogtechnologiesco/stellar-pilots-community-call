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

const FORM_KEY = "pcc-schedule-fields";
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

/* ---------- Candidate next-call dates ---------- */

// Edit this list to change the offered slots — all 14:00 UTC, Mon + Thu
// over two weeks starting the week of Jan 18, 2027.
const CANDIDATE_DATES = [
  "2027-01-18T14:00:00Z",
  "2027-01-21T14:00:00Z",
  "2027-01-25T14:00:00Z",
  "2027-01-28T14:00:00Z",
];

const datesGrid = document.getElementById("dates-grid")!;

function dateLabel(iso: string) {
  const d = new Date(iso);
  const utc = d.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const local = d.toLocaleString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return `${utc} · ${local} your time`;
}

datesGrid.innerHTML = CANDIDATE_DATES.map(
  (iso, i) => `
  <label class="opt opt--date">
    <input type="checkbox" name="date-${i}" value="${iso}" />
    <span>${dateLabel(iso)}</span>
  </label>`,
).join("");

function checkedDates(): string[] {
  return [
    ...datesGrid.querySelectorAll<HTMLInputElement>("input:checked"),
  ].map((el) => el.value);
}

/* ---------- Form field persistence ---------- */

const form = document.getElementById("survey-form") as HTMLFormElement;
const savedFields: Record<string, string> = JSON.parse(
  localStorage.getItem(FORM_KEY) ?? "{}",
);

form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
  "input[type='text'], textarea, input[type='radio'], input[type='checkbox']",
).forEach((el) => {
  const saved = savedFields[el.name];
  if (saved !== undefined) {
    if (el instanceof HTMLInputElement && el.type !== "text") {
      el.checked = el.value === saved;
    } else {
      el.value = saved;
    }
  }
});

form.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement;
  if (!el.name) return;
  if (el instanceof HTMLInputElement) {
    if (el.type === "radio" && !el.checked) return;
    if (el.type === "checkbox") {
      savedFields[el.name] = el.checked ? el.value : "";
      localStorage.setItem(FORM_KEY, JSON.stringify(savedFields));
      return;
    }
  }
  savedFields[el.name] = el.value;
  localStorage.setItem(FORM_KEY, JSON.stringify(savedFields));
});

/* ---------- Serialization + copy ---------- */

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

  const dates = checkedDates();
  const dateLines = dates.map(
    (iso) => `  ${new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })} 14:00 UTC`,
  );

  const summary = [
    "PILOTS COMMUNITY CALL — NEXT CALLS",
    `Handle: ${handle || "—"}`,
    `Timezone: ${tz}`,
    "Dates I can make (14:00 UTC):",
    ...(dateLines.length ? dateLines : ["  (none selected)"]),
    `Cadence: ${radioValue("cadence")}`,
    `Topics: ${topics || "—"}`,
    `Facilitate/notes: ${radioValue("facilitate")}`,
  ].join("\n");

  return {
    handle,
    timezone: tz,
    dates,
    cadence: radioValue("cadence"),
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
    const res = await fetch("/api/schedule", {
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

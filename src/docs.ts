// Shared docs rendering — lists docs/<dir> from GitHub (contents API),
// fetches each file via raw.githubusercontent.com, renders with marked.
// Used by /agenda/ (docs/agendas) and /minutes/ (docs/minutes); each doc
// gets its own page at <base>/<slug>/ via a Netlify rewrite.

import { marked } from "marked";

const REPO = "ogtechnologiesco/stellar-pilots-community-call";
const API = `https://api.github.com/repos/${REPO}/contents/docs`;

export interface GhFile {
  name: string;
  type: string;
  download_url: string;
  html_url: string;
}

const escHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function listDocs(dir: string): Promise<GhFile[]> {
  const res = await fetch(`${API}/${dir}?ref=main`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const files: GhFile[] = await res.json();
  return files
    .filter(
      (f) => f.type === "file" && f.name.endsWith(".md") && f.name !== "README.md",
    )
    .sort((a, b) => b.name.localeCompare(a.name)); // newest first
}

// First date-looking fragment in the filename, pretty-printed (UTC)
export function docDate(name: string): string | null {
  const m = name.match(/(\d{4}-\d{2}-\d{2})/);
  if (!m) return null;
  const d = new Date(`${m[1]}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString("en-US", {
        timeZone: "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

function firstHeading(md: string): string | null {
  // When a doc opens with two consecutive headings (e.g. an org title then
  // the real doc title), join them — a bare "Stellar Pilots Call" alone is
  // too generic to tell documents apart.
  const pair = md.match(/^#{1,2}\s+(.+?)\s*\r?\n#{1,2}\s+(.+?)\s*$/m);
  if (pair) return `${pair[1].trim()} — ${pair[2].trim()}`;
  return md.match(/^#{1,2}\s+(.+)$/m)?.[1]?.trim() ?? null;
}

async function docHtml(f: GhFile) {
  const md = await (await fetch(f.download_url)).text();
  return { md, html: await marked.parse(md) };
}

function fail(el: HTMLElement, dir: string) {
  el.innerHTML = `<p class="field__hint">Couldn't load from GitHub — try the
    <a href="https://github.com/${REPO}/tree/main/docs/${dir}" target="_blank" rel="noopener">docs/${dir} folder</a>
    directly.</p>`;
}

// Index page: a card per doc linking to its own page at <base><slug>/
export async function renderIndex(
  el: HTMLElement,
  dir: string,
  base: string,
  emptyMsg: string,
) {
  try {
    const files = await listDocs(dir);
    if (!files.length) {
      el.innerHTML = `<p class="field__hint">${emptyMsg}</p>`;
      return;
    }
    const cards = await Promise.all(
      files.map(async (f) => {
        const { md } = await docHtml(f);
        const slug = f.name.replace(/\.md$/, "");
        return `<a class="doc-card" href="${base}${slug}/">
          <span class="doc-card__date">${docDate(f.name) ?? slug}</span>
          <span class="doc-card__title">${escHtml(firstHeading(md) ?? slug)}</span>
          <span class="doc-card__open">open →</span>
        </a>`;
      }),
    );
    el.innerHTML = cards.join("");
  } catch {
    fail(el, dir);
  }
}

// Detail page: one rendered doc. `slug` is the filename stem — or just its
// trailing date, since minutes files carry a prefix.
export async function renderDetail(
  el: HTMLElement,
  dir: string,
  slug: string,
  back: { href: string; label: string },
) {
  try {
    const files = await listDocs(dir);
    const f =
      files.find((x) => x.name === `${slug}.md`) ??
      files.find((x) => x.name.endsWith(`${slug}.md`));
    if (!f) {
      el.innerHTML = `<p class="field__hint">Nothing at docs/${dir}/${slug}.md — see
        <a href="${back.href}">${back.label}</a>.</p>`;
      return;
    }
    const { md, html } = await docHtml(f);
    const title = firstHeading(md) ?? docDate(f.name) ?? slug;
    document.title = `${title} — Pilots Community Call`;
    el.innerHTML = `<article class="doc">
      <header class="doc__head">
        <div>
          <p class="doc__meta">${dir} · ${docDate(f.name) ?? slug}</p>
          <h3 class="doc__title">${escHtml(title)}</h3>
        </div>
        <a class="doc__gh" href="${f.html_url}" target="_blank" rel="noopener">on GitHub ↗</a>
      </header>
      <div class="doc__body">${html}</div>
      <p class="doc__back"><a href="${back.href}">← ${back.label}</a></p>
    </article>`;
  } catch {
    fail(el, dir);
  }
}

// /agenda/ or /agenda/<slug>/ → index | detail (null = index)
export function routeSlug(base: string): string | null {
  const m = location.pathname.match(new RegExp(`^${base}([^/]+?)/?$`));
  return m ? decodeURIComponent(m[1]) : null;
}

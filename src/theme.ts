// Dev only: the plain Vite server has no /api — bounce to `netlify dev` (:8888).
if (import.meta.env.DEV && location.port && location.port !== "8888") {
  location.port = "8888";
}

export type Theme = "dark" | "light";

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function onThemeChange(cb: (theme: Theme) => void) {
  document.addEventListener("themechange", (e) =>
    cb((e as CustomEvent<Theme>).detail),
  );
}

export function initThemeToggle() {
  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const next: Theme = currentTheme() === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    document.dispatchEvent(new CustomEvent<Theme>("themechange", { detail: next }));
  });
}

export function initMobileNav() {
  const btn = document.getElementById("nav-toggle");
  const links = document.getElementById("nav-links");
  if (!btn || !links) return;
  btn.addEventListener("click", () => {
    const open = links.classList.toggle("nav__links--open");
    btn.setAttribute("aria-expanded", String(open));
  });
  links.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).tagName === "A") {
      links.classList.remove("nav__links--open");
      btn.setAttribute("aria-expanded", "false");
    }
  });
}

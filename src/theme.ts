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

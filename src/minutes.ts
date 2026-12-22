import { initMobileNav, initThemeToggle } from "./theme";
import { initNavAuth, initVerifyModal } from "./auth";
import { renderIndex, renderDetail, routeSlug } from "./docs";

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

const root = document.getElementById("doc-root")!;
const slug = routeSlug("/minutes/");
if (slug) {
  renderDetail(root, "minutes", slug, {
    href: "/minutes/",
    label: "all minutes",
  });
} else {
  renderIndex(
    root,
    "minutes",
    "/minutes/",
    "No minutes yet — they'll show up here once committed to docs/minutes.",
  );
}

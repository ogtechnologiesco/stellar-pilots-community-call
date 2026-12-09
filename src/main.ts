import {
  currentTheme,
  initMobileNav,
  initThemeToggle,
  onThemeChange,
} from "./theme";
import { initNavAuth, initVerifyModal } from "./auth";
import { initCalendar } from "./calendar";

initThemeToggle();
initMobileNav();
initNavAuth();
initVerifyModal();
initCalendar();

/* ---------- Pixel starfield ---------- */

interface Star {
  x: number;
  y: number;
  size: number;
  layer: number; // parallax depth 0..1
  phase: number; // twinkle offset
  speed: number;
  color: string;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const SCALE = 4; // render at 1/4 res, upscale for chunky pixels

const PALETTES = {
  dark: {
    sky: "#030014",
    stars: ["#eae8ff", "#ffd24d", "#4de8ff", "#7d5cff", "#ffffff"],
    meteor: "#ffd24d",
    tail: "#eae8ff",
  },
  light: {
    sky: "#f4f2ff",
    stars: ["#7d5cff", "#4b2fd6", "#d99e00", "#0e86b8", "#c9befc"],
    meteor: "#5a3ee0",
    tail: "#b9aef5",
  },
} as const;

let palette = PALETTES[currentTheme()];
onThemeChange((t) => {
  palette = PALETTES[t];
  seedStars();
});

const canvas = document.getElementById("starfield") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

let w = 0;
let h = 0;
let stars: Star[] = [];
let meteors: Meteor[] = [];
let mouseX = 0.5;
let mouseY = 0.5;
let scrollY = 0;

function resize() {
  w = Math.ceil(window.innerWidth / SCALE);
  h = Math.ceil(window.innerHeight / SCALE);
  canvas.width = w;
  canvas.height = h;
  seedStars();
}

function seedStars() {
  const count = Math.floor((w * h) / 90);
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    size: Math.random() < 0.85 ? 1 : 2,
    layer: Math.random(),
    phase: Math.random() * Math.PI * 2,
    speed: 0.3 + Math.random() * 1.4,
    color: palette.stars[Math.floor(Math.random() * palette.stars.length)],
  }));
}

function spawnMeteor(x?: number, y?: number) {
  const angle = Math.PI * 0.25 + (Math.random() - 0.5) * 0.4;
  const speed = 1.6 + Math.random() * 1.6;
  meteors.push({
    x: x ?? Math.random() * w * 0.8,
    y: y ?? Math.random() * h * 0.4,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 0,
    maxLife: 60 + Math.random() * 40,
  });
}

let t = 0;
function frame() {
  t += 0.016;
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, w, h);

  const parallaxX = (mouseX - 0.5) * 6;
  const parallaxY = (mouseY - 0.5) * 4 + scrollY * 0.02;

  for (const s of stars) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.color;
    const px = Math.floor(s.x - parallaxX * s.layer) % w;
    const py = Math.floor(s.y - parallaxY * s.layer) % h;
    ctx.fillRect((px + w) % w, (py + h) % h, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.x += m.vx;
    m.y += m.vy;
    m.life++;
    const fade = 1 - m.life / m.maxLife;
    ctx.globalAlpha = Math.max(0, fade);
    ctx.fillStyle = palette.meteor;
    ctx.fillRect(Math.floor(m.x), Math.floor(m.y), 2, 2);
    ctx.fillStyle = palette.tail;
    ctx.fillRect(Math.floor(m.x - m.vx * 2), Math.floor(m.y - m.vy * 2), 1, 1);
    ctx.fillRect(Math.floor(m.x - m.vx * 4), Math.floor(m.y - m.vy * 4), 1, 1);
    if (m.life > m.maxLife || m.y > h || m.x > w) meteors.splice(i, 1);
  }
  ctx.globalAlpha = 1;

  if (Math.random() < 0.004) spawnMeteor();
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
window.addEventListener("mousemove", (e) => {
  mouseX = e.clientX / window.innerWidth;
  mouseY = e.clientY / window.innerHeight;
});
window.addEventListener(
  "scroll",
  () => {
    scrollY = window.scrollY;
  },
  { passive: true },
);

// Click anywhere in the hero to launch a shooting star
document.querySelector<HTMLElement>(".hero")?.addEventListener("click", (e) => {
  spawnMeteor(e.clientX / SCALE, e.clientY / SCALE);
});

requestAnimationFrame(frame);

/* ---------- Nav scrolled state ---------- */

const nav = document.getElementById("nav")!;
window.addEventListener(
  "scroll",
  () => {
    nav.classList.toggle("nav--scrolled", window.scrollY > 40);
  },
  { passive: true },
);

/* ---------- Ticker: duplicate content for a seamless loop ---------- */

const track = document.getElementById("ticker-track");
if (track) track.innerHTML += track.innerHTML;

/* ---------- Scroll reveal ---------- */

const io = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        io.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.15 },
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- FAQ: one open at a time ---------- */

const faqItems = document.querySelectorAll<HTMLDetailsElement>(".faq__item");
faqItems.forEach((item) => {
  item.addEventListener("toggle", () => {
    if (item.open) {
      faqItems.forEach((other) => {
        if (other !== item) other.open = false;
      });
    }
  });
});

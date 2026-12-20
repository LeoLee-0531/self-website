// Lights each section once, as the visitor arrives. Everything is visible
// without this script: it only hides what is still below the window.

import { inView, scroll, spring, stagger } from "motion";
import { animate } from "motion/mini";

const EASE = [0.16, 1, 0.3, 1] as const;

const all = (selector: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll<HTMLElement>(selector));

const isBelow = (element: Element) => element.getBoundingClientRect().top > window.innerHeight;

/** Hands the elements back to the stylesheet, so hover states work again. */
const release = (elements: HTMLElement[]) => elements.forEach((element) => element.removeAttribute("style"));

// Headings rise from a cut edge, like the name in the footer. The lines are looked
// up on arrival, because language-swap.ts may have replaced them by then.
function headings() {
  for (const title of all(".section-header .title").filter(isBelow)) {
    title.style.opacity = "0";
    inView(
      title,
      () => {
        const lines = all(".line > span", title);
        for (const line of lines) line.style.transform = "translateY(110%)";
        release([title]);
        animate(
          lines,
          { transform: ["translateY(110%)", "translateY(0%)"] },
          { duration: 0.8, ease: EASE, delay: stagger(0.08) },
        ).then(() => release(lines));
      },
      { margin: "0px 0px -15% 0px" },
    );
  }
}

// The tools drop onto the board one after another, starting beside the figure:
// each tile falls from above into its place, whole, and settles with a small bounce.
function tools() {
  const card = document.querySelector<HTMLElement>("[data-hero-desk]");
  if (!card || !isBelow(card)) return;

  const corner = card.getBoundingClientRect();
  const tiles = all(".skill-icon.active", card)
    .filter((tile) => tile.offsetParent) // one grid per screen size
    .map((tile) => {
      const box = tile.getBoundingClientRect();
      return { tile, distance: Math.hypot(corner.right - box.right, box.top - corner.top) };
    });
  const nearest = Math.min(...tiles.map(({ distance }) => distance));
  const farthest = Math.max(...tiles.map(({ distance }) => distance));

  // Up, on the turned board, is to the right and back, as when a tile is hovered.
  const above = "translate(56px, -56px)";

  // A tile under the pointer would light up before it has landed.
  card.style.pointerEvents = "none";
  // Each tile lands on top of the ones that fell before it.
  tiles.sort((a, b) => a.distance - b.distance);
  tiles.forEach(({ tile }, order) => {
    tile.style.transition = "none";
    tile.style.opacity = "0";
    tile.style.transform = above;
    tile.style.zIndex = String(order + 1);
  });
  inView(
    card,
    () => {
      const lit = tiles.map(({ tile, distance }) => {
        const delay = 0.7 * ((distance - nearest) / (farthest - nearest || 1));
        const fall = animate(tile, { transform: [above, "none"] }, { type: spring, bounce: 0.3, duration: 0.6, delay });
        const appear = animate(tile, { opacity: [0, 1] }, { duration: 0.25, delay, ease: "easeOut" });
        return Promise.all([fall, appear]).then(() => {
          // Only what was set here: the tile keeps its place on the grid. The
          // landed place is written down and taken away while transitions are
          // still off, and they come back only after that: WebKit starts a
          // transition from the inline value under the animation (in the
          // air), so removing all at once dropped each tile a second time.
          tile.style.transform = "none";
          tile.style.opacity = "1";
          tile.getBoundingClientRect();
          for (const property of ["opacity", "transform", "z-index"]) tile.style.removeProperty(property);
          tile.getBoundingClientRect();
          tile.style.removeProperty("transition");
        });
      });
      Promise.all(lit).then(() => release([card]));
    },
    { amount: 0.5 },
  );
}

// The introduction lights up at reading pace, word by word. Chinese has no spaces
// between words, so there it goes character by character.
function introduction() {
  const text = document.querySelector<HTMLElement>(".introduction");
  if (!text || !isBelow(text)) return;

  text.style.opacity = "0.2";
  inView(
    text,
    () => {
      const original = text.textContent ?? "";
      const words = (original.match(/\s+|\p{Script=Han}|[^\s\p{Script=Han}]+/gu) ?? []).map((part) => {
        if (!part.trim()) return part;
        const word = document.createElement("span");
        word.textContent = part;
        word.style.opacity = "0.2";
        return word;
      });
      text.replaceChildren(...words);
      release([text]);
      const spans = all("span", text);
      animate(spans, { opacity: [0.2, 1] }, { duration: 0.4, delay: stagger(0.9 / spans.length), ease: "easeOut" }).then(
        () => {
          // Unless the language changed in the meantime.
          if (spans[0]?.isConnected) text.textContent = original;
        },
      );
    },
    { margin: "0px 0px -25% 0px" },
  );
}

// The wall of screens fades in while it slides along its own rows, from the
// window's right edge into place. It starts once a quarter of it is on screen:
// tied to anything larger, the part in view was over within a frame.
function wall() {
  const view = document.querySelector<HTMLElement>("[data-wall]");
  const plane = view?.querySelector<HTMLElement>(".plane");
  if (!view || !plane || !isBelow(view)) return;

  view.style.opacity = "0";
  inView(
    view,
    () => {
      animate(view, { opacity: [0, 1] }, { duration: 0.45, ease: "easeOut" }).then(() => release([view]));
      // The direction of a row, as .plane in Projects.astro is turned. Its own
      // property, because project-wall.ts moves the wall through `transform`.
      // Softer than EASE, which would be most of the way before the wall shows.
      animate(
        plane,
        { translate: ["14rem -5.2rem", "0rem 0rem"] },
        { duration: 0.9, ease: [0.33, 1, 0.68, 1] },
      ).then(() => plane.style.removeProperty("translate"));
    },
    { amount: 0.25 },
  );
}

// The line grows with the scroll, from one place to the next. Each place then
// arrives in turn: the logo sets down on the line, the dates slide in towards
// it, the card rises and its tags follow. Places that arrive together take turns.
function journey() {
  let next = 0; // when the next place may start, in ms
  let arrived: { order: number; start: (wait: number) => void }[] = [];
  // Places seen in the same frame start from the top down, whatever order the
  // browser reports them in.
  const queue = (order: number, start: (wait: number) => void) => {
    if (!arrived.length)
      requestAnimationFrame(() => {
        for (const place of arrived.sort((a, b) => a.order - b.order)) {
          const now = performance.now();
          place.start(Math.max(0, next - now) / 1000);
          next = Math.max(now, next) + 180;
        }
        arrived = [];
      });
    arrived.push({ order, start });
  };

  all(".timeline .entry").forEach((entry, order) => {
    const track = entry.querySelector<HTMLElement>(".track");
    if (!track) return;
    scroll((progress: number) => track.style.setProperty("--line", progress.toFixed(3)), {
      target: entry,
      offset: ["start 0.8", "end 0.8"],
    });

    if (!isBelow(entry)) return;
    const logo = entry.querySelector<HTMLElement>(".logo");
    const period = entry.querySelector<HTMLElement>(".period");
    const card = entry.querySelector<HTMLElement>(".card");
    const tags = all(".tags li", entry);
    const parts = [logo, period, card, ...tags].filter((part): part is HTMLElement => !!part);
    for (const part of parts) part.style.opacity = "0";
    inView(
      entry,
      () =>
        queue(order, (wait) => {
          const rise = (from: string) => ({ opacity: [0, 1], transform: [from, "none"] });
          const moves = [
            logo && animate(logo, rise("scale(0.6)"), { type: spring, bounce: 0.4, duration: 0.6, delay: wait }),
            period && animate(period, rise("translateX(-24px)"), { duration: 0.7, delay: wait + 0.1, ease: EASE }),
            card && animate(card, rise("translateY(32px)"), { duration: 0.8, delay: wait + 0.15, ease: EASE }),
            tags.length &&
              animate(tags, rise("translateY(8px)"), {
                duration: 0.5,
                delay: stagger(0.06, { startDelay: wait + 0.45 }),
                ease: EASE,
              }),
          ];
          Promise.all(moves).then(() => release(parts));
        }),
      { margin: "0px 0px -20% 0px" },
    );
  });

  // The shapes behind drift slower than the page, which sets them further back.
  const section = document.querySelector<HTMLElement>(".experience");
  for (const [shape, travel] of [[".experience .circle", 120], [".experience .triangle", -80]] as const) {
    const element = document.querySelector<HTMLElement>(shape);
    if (!element || !section) continue;
    const turn = element.classList.contains("triangle") ? " rotate(-12deg)" : "";
    scroll(
      (progress: number) => {
        element.style.transform = `translateY(${((progress - 0.5) * travel).toFixed(1)}px)${turn}`;
      },
      { target: section, offset: ["start end", "end start"] },
    );
  }
}

headings();
tools();
introduction();
wall();
journey();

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
          // Only what was set here: the tile keeps its place on the grid.
          for (const property of ["transition", "opacity", "transform", "z-index"]) tile.style.removeProperty(property);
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

// The project grid unrolls as one sheet.
function projects() {
  const grid = document.querySelector<HTMLElement>(".project-grid");
  const description = document.querySelector<HTMLElement>(".projects .description");
  if (!grid?.parentElement || !description || !isBelow(grid)) return;

  grid.style.clipPath = "inset(0 0 100% 0)";
  // A visitor who comes back up from the end meets the grid before the description.
  inView(grid.parentElement, () => {
    if (description.getBoundingClientRect().bottom < 0) release([grid]);
    return () => {}; // keeps watching for the next arrival
  });
  inView(
    description,
    () => {
      animate(
        grid,
        { clipPath: ["inset(0 0 100% 0)", "inset(0 0 0% 0)"] },
        { duration: 1, delay: 0.1, ease: EASE },
      ).then(() => release([grid]));
    },
    { margin: "0px 0px -15% 0px" },
  );
}

// The line grows with the scroll, from one place to the next. The logos stay
// whole: the visitor may stop anywhere.
function journey() {
  for (const entry of all(".timeline .entry")) {
    const track = entry.querySelector<HTMLElement>(".track");
    if (!track) continue;
    scroll((progress: number) => track.style.setProperty("--line", progress.toFixed(3)), {
      target: entry,
      offset: ["start 0.8", "end 0.8"],
    });
  }
}

headings();
tools();
introduction();
projects();
journey();

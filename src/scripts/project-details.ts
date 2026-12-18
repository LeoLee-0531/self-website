// Opens a project's dialog from its row in the list or its button (Projects.astro). The panel
// slides in from the right, or up from below on phones, and slides back out
// when it closes: by its button, Escape, or a click beside it.

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const OPEN = 520;
const CLOSE = 260;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const phone = window.matchMedia("(max-width: 768px)");

const dialogs = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[data-project]"));
let closing = false;

/** Where the panel waits out of sight. */
function away() {
  return phone.matches ? "translateY(100%)" : "translateX(100%)";
}

function panelOf(dialog: HTMLDialogElement) {
  return dialog.querySelector<HTMLElement>(".details-panel")!;
}

// Keeps the page still behind a dialog, without a jump where scrollbars take room.
function lockPage() {
  const root = document.documentElement;
  root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`;
  root.style.overflow = "hidden";
}

function unlockPage() {
  const root = document.documentElement;
  root.style.removeProperty("overflow");
  root.style.removeProperty("padding-right");
}

function open(dialog: HTMLDialogElement) {
  if (dialog.open) return;
  lockPage();
  dialog.showModal();
  dialog.querySelector<HTMLElement>(".details-body")?.scrollTo(0, 0);

  const panel = panelOf(dialog);
  if (reducedMotion.matches) {
    panel.animate({ opacity: [0, 1] }, { duration: 200, easing: "ease-out" });
  } else {
    panel.animate({ transform: [away(), "none"] }, { duration: OPEN, easing: EASE });
  }
}

async function close(dialog: HTMLDialogElement) {
  if (!dialog.open || closing) return;
  closing = true;
  dialog.setAttribute("data-leaving", "");
  const panel = panelOf(dialog);
  const leaving = reducedMotion.matches
    ? panel.animate({ opacity: [1, 0] }, { duration: 160, easing: "ease-out", fill: "forwards" })
    : panel.animate(
        { transform: ["none", away()] },
        { duration: CLOSE, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" },
      );
  await leaving.finished.catch(() => {});

  dialog.close();
  dialog.removeAttribute("data-leaving");
  for (const animation of panel.getAnimations()) animation.cancel();
  unlockPage();
  closing = false;
}

for (const button of document.querySelectorAll<HTMLElement>("[data-open-project]")) {
  const dialog = dialogs.find((d) => d.dataset.project === button.dataset.openProject);
  if (dialog) button.addEventListener("click", () => open(dialog));
}

for (const dialog of dialogs) {
  dialog.addEventListener("click", (event) => {
    const target = event.target as Element;
    // The dialog itself is only hit beside the panel.
    if (target === dialog || target.closest("[data-close]")) close(dialog);
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close(dialog);
  });
}

// ---- a picture at full size ------------------------------------------------
// The second lead project's pictures open here, straight from the page.

const zoom = document.querySelector<HTMLDialogElement>("[data-zoom-viewer]");
const zoomShot = zoom?.querySelector<HTMLImageElement>("img");

if (zoom && zoomShot) {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-zoom]")) {
    button.addEventListener("click", () => {
      const small = button.querySelector("img");
      // The picture in the panel stands in until the large one has arrived.
      zoomShot.style.backgroundImage = small ? `url("${small.currentSrc}")` : "";
      zoomShot.style.backgroundSize = "cover";
      zoomShot.width = Number(button.dataset.width);
      zoomShot.height = Number(button.dataset.height);
      zoomShot.src = button.dataset.zoom!;
      zoomShot.alt = small?.alt ?? "";
      lockPage();
      zoom.showModal();
      const from = small?.getBoundingClientRect();
      const to = zoomShot.getBoundingClientRect();
      if (from && !reducedMotion.matches) {
        const x = from.left + from.width / 2 - (to.left + to.width / 2);
        const y = from.top + from.height / 2 - (to.top + to.height / 2);
        zoomShot.animate(
          { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, "none"] },
          { duration: 420, easing: EASE },
        );
      }
    });
  }
  zoom.addEventListener("click", () => zoom.close());
  zoom.addEventListener("close", unlockPage);
}

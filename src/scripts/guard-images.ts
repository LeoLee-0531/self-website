// Makes the pictures harder to save: no right-click menu, no dragging them out,
// no long-press menu on phones. Screenshots and the browser's tools still get
// them, so this only stops casual saving. Covers every image and canvas (the 3D
// figure, the falling pieces); the long-press menu is turned off in Layout.astro.

const isPicture = (target: EventTarget | null) =>
  target instanceof Element && target.closest("img, picture, canvas, svg image") !== null;

for (const type of ["contextmenu", "dragstart"]) {
  document.addEventListener(type, (event) => {
    if (isPicture(event.target)) event.preventDefault();
  });
}

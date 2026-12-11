// Keeps "#section" out of the address bar. The links stay real anchors, so they
// still work without JavaScript and when opened in a new tab.

const stripHash = () => {
  if (location.href.includes("#")) {
    history.replaceState(history.state, "", location.pathname + location.search);
  }
};

document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link) return;
  const id = link.hash.slice(1);
  const target = id === "top" ? document.body : document.getElementById(id);
  if (!target) return;

  event.preventDefault();
  if (id === "top") window.scrollTo({ top: 0 });
  else target.scrollIntoView();

  // Like a real jump, the next Tab press continues from the new place.
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
});

// A link shared with a "#section" still opens there; clean it once the page has arrived.
if (document.readyState === "complete") stripHash();
else window.addEventListener("load", stripHash, { once: true });
window.addEventListener("hashchange", stripHash);

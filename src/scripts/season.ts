/**
 * Christmas touches (the Hero's Santa hat and the falling snow) show only in
 * December, by the visitor's own clock, so nothing has to be taken down later.
 *
 * To preview in the dev server at any time of year, add ?season=christmas to
 * the address; ?season=none shows the ordinary site in December. The switch
 * is left out of the built site.
 */
export const isChristmas = (date = new Date()) => {
  if (import.meta.env.DEV) {
    const preview = new URLSearchParams(location.search).get("season");
    if (preview === "christmas") return true;
    if (preview === "none") return false;
  }
  return date.getMonth() === 11;
};

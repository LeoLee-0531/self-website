---
version: 1
slug: "src-components-herosection-astro"
primary_target: "src/components/HeroSection.astro"
related_targets: []
---

# Surface brief: Home hero

Scope: the first section of `/` (HeroSection). Visitor mode: Experience inside a portfolio, with one Persuade job: get recruiters to the work.

Audience and job: recruiters and hiring managers skimming in seconds; identity and role must read before any 3D loads. Action: "View my work" (temporarily links to GitHub until a projects section exists).

Constraints: use the approved stone-to-night world recorded in PRODUCT.md; avatar SVG retired; content and links must work without WebGL; honour prefers-reduced-motion.

Built: the bust model is live; the poster is a render of the same model and shares its camera, so regenerate the poster whenever the model, lights or `POSTER_FIGURE` change. The owner wants a plain loading screen and nothing of the Hero visible before the 3D figure is ready (`LoadingScreen.astro`); the poster is only the fallback without 3D.

## Direction contract

THESIS: The developer is the hero object. The owner's figurine stands centred and large, with the name set across its chest; it refuses the text-left, picture-right split and the avatar-in-a-circle.

OWN-WORLD: A warm stone studio field with light grain that darkens into near-black. Cream type only; the green hoodie is the one strong colour; apricot appears only on interaction. Young Serif for names and headings, Outfit for the rest. No glow behind the figure, no coloured shadows, no accent-coloured words.

STORY: The visitor meets Leo face to face, reads name and role at once, sees the craft in the interaction, then follows the scroll down into the dark where the work sits.

FIRST VIEWPORT: Head in the upper half, hoodie in the lower half, with greeting, name, role, "View my work" and social links centred across it. Same composition on phones.

FORM: Replacement of the earlier cyan split layout; direction pinned by the owner from a reference site and a three-colour comparison (stone chosen over clay and ochre).

SIGNATURE: The eyes lock onto the cursor and the head turns on the neck while the body stays still. On scroll there is no close-up (the owner rejected it): the room darkens, the figure moves right and ends up standing behind the Tech Stack card while its heading scrolls in on the left, so the two sections are one continuous scene. No scroll distance without content.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

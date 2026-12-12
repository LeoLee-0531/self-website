# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Recruiters and hiring managers evaluating You-Cheng Li (Leo) for a full-stack developer role. They usually arrive from a résumé, LinkedIn or a job application, scan quickly, and need to judge capability from real work rather than claims.

## Product Purpose

A personal portfolio site for You-Cheng Li, Full-Stack Developer. Success means the visitor goes on to look at the projects (project write-ups, GitHub or live demos). Contact and the résumé are supporting paths, not the main goal.

The owner said on 2026-12-11 that the site is first of all an introduction to themself: copy speaks to any visitor and does not mention hiring or recruiting.

## Positioning

The site itself is evidence of the owner's craft: a full-stack developer who also cares about front-end detail, design and interaction. Its distinctive asset is a stylised 3D bust of the owner (animated-film look, centre-parted wavy black hair, thin rounded-hexagon metal glasses, full lips, green hoodie with apricot cord tips), rendered in real time from `src/assets/models/avatar.glb`; `public/assets/hero/figure-poster.webp` is a still of the same model.

## Operating Context

- Visitors are often busy reviewers on desktop, and sometimes on a phone after opening a link from LinkedIn or email.
- Existing outbound links: GitHub (`leolee-0531`), Instagram (`leolee0531`), LinkedIn (`you-cheng-li`).

## Capabilities and Constraints

- Static Astro site (`astro` 6, Tailwind 4, Sass), deployed as a static build.
- Current sections: Hero, then Tech Stack (skill icons from Simple Icons), then About (introduction and education in `src/data/about.ts`), then Projects (`src/data/projects.ts`: Medical Learning System is the one finished project and leads, beside an isometric wall of its desktop screens (`src/assets/projects/medical-learning-system/`, taken from a local copy with sample data, with the client's name and logo and the hospitals' names replaced); the wall holds all 36 screens and is larger than its window, so it slides when the pointer nears an edge or when it is dragged; a screen lifts under the pointer and opens at full size in a viewer (`src/scripts/project-wall.ts`); the other three are unfinished, so they are listed as prototypes and experiments without repository links), then Experience (`src/data/experience.ts`, text supplied by the owner in the Figma design), then a footer that thanks visitors and invites them to say hello (links and the pending contact email live in `src/data/contact.ts`).
- The site is in English (`/`) and Traditional Chinese (`/zh/`). Both texts sit side by side in the data files and components and are read through `src/i18n.ts`; visitors switch with a link in the Hero and one in the footer, which changes the text in place (`src/scripts/language-swap.ts`); there is no automatic redirect. The name stays "You-Cheng, Li" on the Chinese page too (owner's choice). Chinese text uses Noto Serif TC for headings and Noto Sans TC for the rest.
- Live at https://leo-lee.dev, served by Cloudflare Workers as static files (`wrangler.jsonc`). To publish: `pnpm build`, then `npx wrangler deploy`.

## Brand Commitments

- Name as displayed: "You-Cheng, Li"; role line "Full-Stack Developer".
- The character is the owner's likeness and identity mark. The Hero runs a real-time 3D chest-up bust of it (`src/assets/models/avatar.glb`), with film-style skin, hair and fabric, separate eyes that follow the cursor, and metal glasses. Face approved by the owner on 2026-12-11.
- Visual direction approved by the owner on 2026-12-10, replacing the light cyan theme: a warm stone field (`#94897b` to `#b9ac9b`) with light grain that darkens into near-black (`#171a17`), cream type (`#f5efe4`), and apricot (`#f0b98a`) for interaction only. Names and headings in Young Serif, everything else in Outfit.
- The owner wants a composed, refined first impression and rejects layouts that look AI-generated, cold or too plain. Their reference for atmosphere is https://about.senbuzy.com/ (centred character, type across the chest, descent into dark). Take its principles, not its stickers, lettering or colours.

## Evidence on Hand

The owner confirmed these exist, but none are in the repository yet (paths to be added when provided):

- work history (companies, titles, years) that can be published;
- a résumé PDF for download;
- a public contact email (on 2026-12-11 the owner asked to keep it off the site for now, because it may change).

Do not fabricate projects, employers, metrics, testimonials or contact details; use placeholders that are clearly marked until real content arrives.

## Product Principles

1. Projects are the destination: every section should make it easier to reach real work.
2. Show, don't claim: craft is demonstrated by the site itself, not by adjectives.
3. Respect a reviewer's time: identity and role are readable within seconds, even before heavy assets load.
4. Delight never blocks content: interactive or 3D elements enhance the page but are never required to read it or navigate.

# Museu da Lourinha - Frontend

Museum website built with Next.js, React, and Strapi CMS.

## Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5 (strict mode)
- **Styling**: Tailwind CSS 4
- **i18n**: next-intl (locales: `pt` default, `en`)
- **Data**: GraphQL via graphql-request, Strapi CMS backend
- **Package manager**: npm

## Project Structure

```
src/
  app/[locale]/        # Locale-scoped pages (App Router)
  components/          # React components
  i18n/                # next-intl config (routing, navigation, request)
  lib/                 # Utilities (Strapi GraphQL client)
messages/              # Translation JSON files (en.json, pt.json)
```

## Commands

```bash
npm run dev      # Start dev server
npm run build    # Production build
npm run lint     # ESLint
```

## Redesign (branch `redesign/prototipo`)

The approved static prototype (repo `museu-lourinha-oficial/museu-lourinha`) is being ported here **1:1** — same markup, class names, CSS and motion. Never reinterpret the design.

- `src/styles/prototype.css` is the prototype's CSS, copied unchanged and wrapped in `@layer components` (Tailwind utilities override it; Turbopack dev ignores `@import … layer()`, hence the wrapper in the file). Tailwind's preflight is intentionally **not** loaded.
- Fonts: next/font self-hosts Dosis/Barlow under their real family names, so the prototype's `--display`/`--text` stacks are used as-is. Don't point them at `var(--font-dosis)` — its generated "Dosis Fallback" changes glyph widths (e.g. →).
- Search: own index, no external service (`src/lib/search`, `/api/pesquisa`, `/[locale]/pesquisa`). The `SearchBar` opens from the prototype's search button (`.srch`); the mobile menu has a search field. Static page text comes from `messages/*.json` (section map in `PAGES`) and the research JSON; team, projects, publications and visits come from the DB. Cache 5 min, tag `search`.
- Never run `next build` while `next dev` is running in the same folder — it corrupts `.next`.
- Prototype pages live as components in `src/components/site/` (header, footer, motion, status) and `src/components/{page}/`.
- Navigation structure: `src/data/navigation.ts`; texts in `messages/*.json` under `Site` and `HomePage`.
- Motion uses GSAP 3.12.5 + ScrollTrigger + Lenis 1.1.13 (`src/lib/motion.ts`, `SiteMotion.tsx`), disabled with `prefers-reduced-motion`.
- Every ported page renders `<PageMotion />` as its **last** element, so the scroll animations start only after that page has hydrated (otherwise GSAP's inline styles cause hydration mismatches).
- Inner pages are built from `PageHero`, `SubNav`, `NextPage` (in `src/components/site/`); `Lightbox` opens any `[data-zoom]` element.
- Where the English prototype lacks a PT block (e.g. the school form), the block renders only if its message key exists (`t.has`). Don't translate new texts without flagging them for the Museum.
- Images and PDFs from the prototype are in `public/img/` and `public/ficheiros/`.

## Path Alias

`@/*` maps to `./src/*`

## Conventions

- Use `"use client"` directive only when components need browser APIs or React hooks
- Translations go in `messages/{locale}.json`; access via `useTranslations()` from next-intl
- GraphQL queries to Strapi use the client in `src/lib/strapi.ts`
- Shared Strapi types live in `src/types/strapi.ts`
- Fonts: Dosis (`--font-dosis`) for headings, Barlow (`--font-barlow`) for body
- All URLs are locale-prefixed (`/pt/...`, `/en/...`)
- Environment variable: `NEXT_PUBLIC_STRAPI_URL` (default: `http://localhost:1337`)

## Pull Requests

PRs must follow this format:

**Title:** `[TICKET-123] Short description of what was done`

**Body:**
```
## Description
What was done in this PR.

## Motivation
Why this change was needed -- the problem it solves or the goal it achieves.

## Files Changed
- `path/to/file.tsx` -- what changed and why
- `path/to/other.ts` -- what changed and why

## Test Plan
- [ ] How to verify this works
```

Always include the ticket number in the title. The description explains **what**, the motivation explains **why**, and the file list gives reviewers a guided tour of the changes.

## Documentation

The project manual at `docs/claude-code-guide.md` is written for high school interns. It is automatically updated before every PR via a hook. You can also trigger it manually with `@docs`. When documenting, write in Portuguese, explain technical terms simply, and always explain **why** a decision was made, not just what was done.

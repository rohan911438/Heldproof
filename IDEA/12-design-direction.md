# 12 — Design Direction

**Decided 2026-11-28.** Based on the inspiration list the user shared, plus a survey of those galleries.

## Inspiration sources (saved for later)
| Site | Use it for |
|---|---|
| http://landdding.com | Top-notch landing pages (SaaS category). Look at "Proof — agent-first document editor" |
| http://godly.website | Award-winning websites |
| http://recent.design | Interface studies: outcome cards, nav indicators, onboarding |
| http://footer.design | Footers (filter: Dark, Grid, Large Type). Baseten is a good B2B reference |
| http://backgrounds.supply | Mesh/aurora gradients, grain and grid pattern generators |
| http://60fps.design | Mobile UI animations (client portal on phones) |
| http://iconly.design | Icons |
| http://fontinlogo.com | Fonts behind brands (for the wordmark) |
| http://wonderlist.design | 127 full Figma designs |
| http://motionin.design | One prompt, one website |
| http://modulify.ai | AI site builder |
| http://on.design | Design community |

## The Heldproof look: "precise, calm, evidence-grade"
Heldproof is proof software, so it should feel like a ledger: exact, trustworthy and quiet, with one confident accent for "verified".

| Element | Choice |
|---|---|
| **Fonts** | **Geist** for UI and headings (tight tracking on big headlines); **Geist Mono** for timestamps, IDs, amounts and audit entries, which signals "evidence" |
| **Ground** | Warm off-white (`#FAFAF7`-ish) in light mode; deep ink (`#0B0D0C`) in dark mode |
| **Text** | Ink black / soft white; muted greys for secondary |
| **Accent** | **Ledger green** (deep emerald), reserved for *verified* and primary actions. Nothing else is green |
| **Status colours** | booked = grey, held = blue, verified = green, no-show / not-qualified = amber, disputed / cancelled = red |
| **Borders and shadows** | 1px hairline borders instead of heavy shadows; radius 6–8px |
| **Backgrounds** | Faint grid or hairline rules plus very light grain; **one** soft mesh/aurora gradient, only behind the landing hero. No gradients in app content |
| **Hero (landing)** | Large tight headline with the proof claim, one sub-line, and a real product screenshot of the ledger with verified checkmarks. No 3D or stock art |
| **Sections** | Bento grid for the 3 pillars (ledger, client portal, evidence-backed invoices); horizontal timeline for "booked → held → verified → invoiced"; real data as trust (counts, timestamps) |
| **Motion** | Subtle: scroll reveals, number count-ups, hover on ledger rows, a satisfying check animation on verify. Respect reduced-motion |
| **Footer** | Dark, grid-based, large "Heldproof" wordmark, compact link set |
| **App** | Linear/Attio-style density: left sidebar, crisp tables, mono numerals, calm empty states |
| **Client portal** | The agency's brand colour replaces the accent; same calm layout; mobile-first |

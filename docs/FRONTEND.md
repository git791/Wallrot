# Wallrot frontend design

Theme: **Paper and red pencil.** The product reads walls, so the interface looks like a well-kept noticeboard and an editor's desk. Warm and light. No neon, no robot imagery, no dark theme.

The judging criteria do not score visual design directly. Design helps "presentation" and "potential impact", so effects live on the landing page and at key moments, and the working screens stay plain.

## 1. Styles considered (2026)

| Style | Decision | Where or why |
| --- | --- | --- |
| Tactile realism (grain, paper, pins) | **Use** | The core look |
| Scrollytelling | **Use** | Landing page only |
| Editorial serif, kinetic type | **Use, lightly** | Hero headline: a red-pencil strike and rewrite |
| Spatial 3D hero | **Use once** | The pinned wall |
| Micro-interactions | **Use** | Every approve, pin and stamp |
| Barely-there UI | **Use** | Capture and review screens |
| Nature-inspired warm neutrals | **Use** | Palette |
| Bento grid | Partly | Register summary only |
| Anti-grid brutalism, neobrutalism | Skip | Harsh for safety information |
| Glassmorphism, neumorphism | Skip | Weak contrast |
| Claymorphism, dopamine maximalism | Skip | Toy-like for compliance work |

Trend reading: [Bubble, web design trends 2026](https://bubble.io/blog/web-design-trends/), [Hashtag Coders on trends versus principles](https://hashtagcoders.lk/blogs/ui-ux-design-trends-2026).

## 2. Colour

Tokens are in `frontend/tokens.css`. Contrast ratios were computed with the WCAG formula.

| Token | Hex | Use | On paper | On linen |
| --- | --- | --- | --- | --- |
| paper | `#FBF7F0` | page | | |
| card | `#FFFFFF` | notices, panels | | |
| linen | `#F1E9DC` | wall, wells | | |
| ink | `#12283A` | text, primary button | 14.1 | 12.5 |
| ink-soft | `#4A5B68` | secondary text | 6.6 | 5.8 |
| red-pencil | `#A63D22` | outdated, brand accent | 5.9 | 5.3 |
| moss | `#2F6B4F` | current | 5.9 | 5.2 |
| ochre | `#7D5200` | warnings | 6.4 | 5.7 |
| slate | `#59616B` | unverifiable | 5.9 | 5.2 |
| highlight | `#FFDFA8` | marker behind ink text | ink on it: 11.8 | |
| sky | `#CFE3F7` | evidence cards | ink on it: 11.5 | |

The navy ink and pale sky sit close to Nebius's blue ([brand colours](https://brandfetch.com/nebiusgroup.com)) without copying its lime. Do not use the Nebius logo without permission.

Status is never colour alone: **Outdated** has a struck circle and the word, **Current** a tick and the word, **Unverifiable** a question mark and the word.

## 3. Type

| Role | Font | Licence |
| --- | --- | --- |
| Headlines | Fraunces (variable) | OFL |
| Body and UI | Atkinson Hyperlegible Next, designed for legibility | OFL |
| Quotes, numbers, sources | IBM Plex Mono | OFL |

Install: `npm i @fontsource-variable/fraunces @fontsource-variable/atkinson-hyperlegible-next @fontsource/ibm-plex-mono`. Self-host; load two weights of each at most.

## 4. Story: "The poster by the canteen door"

Meera is a fictional school administrator. The page follows one notice on her wall.

| Chapter | Scroll moment | Motion |
| --- | --- | --- |
| 1. A wall you stop seeing | 3D hero: four pinned posters | Gentle float, tilt follows pointer |
| 2. One of these has changed | A poster lifts off the wall | Tied to scroll progress |
| 3. Meera films it | Phone frame passes over the wall | Soft viewfinder corners settle on each notice |
| 4. Here is what the source says | Quote slides in beside the poster | Highlighter sweeps the exact words |
| 5. She decides | "Approve" button | Red-pencil strike draws, stamp lands |
| 6. A wall that is checked | All posters back, with dates | Pins drop one by one |
| 7. Try your own wall | Upload and sample button | None; calm |

Headline: **"Your walls are still saying it."** Sub-line: "Film a corridor. Wallrot checks every notice against official sources."

## 5. Screens

| Screen | Content | Key interaction |
| --- | --- | --- |
| Landing | Story above | "Try the sample wall" with no signup |
| Capture | Drop zone, camera button, country picker | Filming tips: slow, straight on, no faces |
| Scanning | Frames strip and notices pinning to a board | Driven by server events, so progress is real |
| Review wall | Photo with boxes, list sorted outdated first | Selecting either highlights both |
| Finding | Printed claim and official quote side by side, link, date | Approve, dismiss, open source |
| Replacement | Printable A4 | Print button |
| Register | Table of checks and re-check dates | Filter, export |

States to design: empty, no notices found, blurry (ask for a close-up), no official source, failed, busy (429).

## 6. The 3D hero

`frontend/Hero.tsx` (React Three Fiber) type-checks against current packages. It has not been rendered or performance-tested yet.

```tsx
const progress = useRef(0);            // 0..1 from scroll position
const Hero = lazy(() => import("./Hero"));
<Suspense fallback={<img src="/hero-still.webp" alt="Posters pinned to a wall" />}>
  <Hero progress={progress} />
</Suspense>
```

One 3D scene only. Show the still image instead when motion is reduced, WebGL is missing or the device is low-powered. Pause rendering when the hero is off screen.

## 7. Animation and effects

| Effect | Tool | Duration | Meaning |
| --- | --- | --- | --- |
| Card tilt and lift on hover | CSS perspective | 120 ms | It can be opened |
| Notice pins to board | Motion layout animation | 320 ms | Found |
| Highlighter sweep | CSS background-size | 700 ms | This exact text is the evidence |
| Red-pencil strike | SVG stroke-dashoffset | 700 ms | Superseded |
| Stamp | scale and slight rotate | 320 ms | Filed |
| Page to detail | View Transitions API | 320 ms | Same object, closer |
| Paper grain | static tiled texture | none | Material |

No sound, no autoplay video, no scroll-jacking: native scrolling always works.

## 8. Accessibility and performance targets

- WCAG 2.2 AA; full keyboard use; visible 2px ink focus ring; 44px touch targets.
- Box overlays have a matching text list for screen readers.
- Live region announces new findings.
- Largest contentful paint under 2.5 s on a mid-range phone; 3D chunk lazy-loaded.

## 9. Stack

React 19, Vite, Tailwind CSS 4 (mapped to the tokens), Motion, React Three Fiber and drei, Lenis optional. Build with the API served from the same origin.

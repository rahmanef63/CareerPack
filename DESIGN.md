# CareerPack: design direction

## What this is

A career toolkit for Indonesian job-seekers: CV builder, application tracker, skill
roadmaps, mock interviews, and a document checklist, all in one account. The reader is
often applying to their first serious job, sometimes with a slow connection, and the
work has real consequences. The interface has to feel like a competent colleague's
desk, not a launch page.

## Direction

Paper, not chrome. The product holds a person's career history and their hope of a
better job, so the surface stays quiet and lets the content carry the weight: white
ground, warm-stone neutrals rather than cool grey, hairline rules, and one blue that
marks the next action. Fraunces appears only where the product speaks in its own voice
(marketing headings, section openers); everything a user types or reads back to
themselves is Inter, because a CV must look like a document, not a brand.

Indonesian is the default language, and every layout has to hold Indonesian strings,
which run roughly 20 percent longer than the English they were designed against. That
is a layout constraint, not a translation detail.

## Palette

Values are the OKLCH components in `frontend/shared/styles/index.css`, copied there from
the `modern-minimal` theme preset. Ratios are computed: OKLCH to sRGB, then WCAG
relative luminance.

Light (`:root`, `index.css:21-60`):

| token | value | sRGB | use | contrast |
| --- | --- | --- | --- | --- |
| `--background` | `1.00 0 0` | `#ffffff` | page ground | |
| `--foreground` | `0.32 0 0` | `#333333` | body text | 12.63:1 |
| `--muted-foreground` | `0.52 0.02 70` | `#71675d` | secondary text | 5.53:1 |
| `--muted` | `0.97 0.01 80` | warm stone | inset blocks | |
| `--primary` | `0.56 0.19 259.81` | `#266ee1` | the next action | white on it: 4.77:1 |
| `--destructive` | `0.64 0.21 25.33` | | destructive fill | |
| `--destructive-foreground` | `0.20 0 0` | near black | text on that fill | 4.87:1 |

Dark (`.dark`, `index.css:178-215`):

| token | value | sRGB | use | contrast |
| --- | --- | --- | --- | --- |
| `--background` | `0.20 0 0` | `#161616` | page ground | |
| `--foreground` | `0.92 0 0` | `#e4e4e4` | body text | 14.23:1 |
| `--muted-foreground` | `0.72 0 0` | `#a4a4a4` | secondary text | 7.26:1 |
| `--primary` | `0.56 0.19 259.81` | `#266ee1` | the next action | white on it: 4.77:1 |

Note the deliberate asymmetry: `--primary` is the same value in both themes and white
on it is 4.77:1, while the earlier `L 0.62` variant measured 3.73:1 and failed. The fill
was darkened rather than the foreground changed, and the comment at `index.css:186-201`
records why. Do not "fix" the dark primary by brightening it.

`index.css:262` records a second instance of the same 3.73:1 failure on a brand gradient
stop. Both are fixed in the token, not at the call site.

## Type

- Body and UI: **Inter**, `--font-inter`, `display: swap` (`app/layout.tsx:55`). Chosen
   because the product's primary artifact is a CV, and a CV is read in the reader's
  own interface font expectations: neutral, high x-height, no personality competing
  with the person's name at the top of the page.
- Display: **Fraunces** variable serif, `--font-display` (`app/layout.tsx:61`), with
  SOFT and opsz axes. Used only for marketing headings and section openers. The warm
  stone neutrals in the palette were chosen to pair with it (`index.css:36-38`).
- Alternative families ship loaded but `preload: false` (Montserrat, Poppins, DM Sans,
  Outfit) and are swapped in by the theme-preset slice. They are a user choice, not a
  design decision.
- Scale: body 14px in dense app surfaces, 16px for prose. The floor is 12px, used for
  metadata and table captions. Nothing below 12px.

## Dial

```
ENERGY  2   /* a working tool with one warm display face at the edges */
RHYTHM  2   /* consistent app shell; the marketing route and empty states break it */
MOTION  1   /* state transitions and focus only; no reveals, no parallax */
```

This is a daily-use tool. Motion here would be a tax paid on every visit, so MOTION is
1 by choice, not by omission.

## Motion

Only two things move: transitions on interactive state (`transition-colors`,
`transition-transform` on hover and press) and the dialog/drawer open-close from the
shadcn primitive. There is no scroll reveal, no auto-advancing carousel, no ambient
animation. Every transition is short enough (150-200ms) that a user who has asked for
reduced motion loses nothing, and no animation carries information that colour or
position does not already carry.

## Allowed

- A hairline rule as the only separator between regions. No card shadows for structure.
- One blue, used only on the primary action and the active nav item.
- Fraunces for the marketing route and empty-state headlines only. Never inside the app
  shell or in anything a user's CV renders into.
- Dense tabular data with `text-xs` metadata, because the tracker is read as a table.
- Emoji only where the user chose one (portfolio entries, journal rows).

## Forbidden

- A statistic, testimonial, or logo that is not a real row. `frontend/shared/data/demoUser.ts`
  exists and must stay labelled as demo wherever it renders.
- A second accent colour. `--brand-from` / `--brand-to` gradients exist for the marketing
  hero only and are not a licence to gradient a card.
- Em dash in shipped copy. Use a comma, a colon, or parentheses.
- Text below 12px.
- A motion that is the only signal for a state change.
- Brightening `--primary` back toward `L 0.62`: it fails contrast, and the comment at
  `index.css:186` says so.

## Where it lives

- `frontend/shared/styles/index.css`: the full token set, both themes, status colours.
- `frontend/tailwind.config.ts`: the `career-50..900` scale and the font-family mapping.
- `frontend/app/layout.tsx`: font loading and which families preload.
- `frontend/slices/<slice>/config.ts`: per-slice copy and constants.

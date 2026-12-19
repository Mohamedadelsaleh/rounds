# Rounds — design decisions

Standing rule from Mohamed (17 Dec 2026): every project gets its own typeface, its own palette, type scale, effects and
motion. Logic, data and infrastructure may be shared; the design may not. No project reuses the last one's font or the
accent we keep defaulting to.

## Typeface

- **Barlow** — UI and body. A grotesque drawn from Californian highway signage: tight, slightly squared, built to be read
  at a glance from a distance. Chosen for an app read outdoors, at arm's length, in sunlight, often with one hand.
- **Barlow Semi Condensed** — dense rows: site lists, checklist items, inspection history.
- **JetBrains Mono** — data only: scores, timestamps, item keys, inspection ids. Never body copy.
- Arabic companion, decided at v8 with the RTL pass: **Readex Pro**, because Barlow has no Arabic and the web track's
  Arabic pair (IBM Plex Sans Arabic / Cairo) is already in use there.

Why not the web track's faces: the web archetypes use Public Sans, Geist and Geist Mono, Newsreader, DM Sans, Figtree,
IBM Plex Sans, Archivo, Instrument Sans, with Source Serif 4, Fraunces, Bricolage Grotesque and Space Grotesk as display
faces. Rounds shares none of them. An earlier draft of this file proposed Space Grotesk with IBM Plex Mono; Space Grotesk
is already a web display face, so it was dropped.

Type scale: 12 / 14 / 16 / 20 / 28 / 34. Nothing smaller than 12 on a phone, nothing decorative.

## Palette

Light-first, because the primary use is outdoors in daylight. A dark companion ships with it. The switch is a button
containing a sun/moon icon, top right, level with the tabs: a real control that visibly switches the mode and whose icon
shows the mode it is in. Not a bare icon, and not a label without the icon.

| Token | Light | Dark | Job |
| --- | --- | --- | --- |
| ground | #F2F5F3 | #0E1513 | 60% of the screen |
| surface | #FFFFFF | #16201D | cards, sheets |
| raised | #E7ECE9 | #1E2A26 | pressed, selected |
| line | #CBD5D0 | #2A3733 | borders, dividers |
| text | #101917 | #E9EFEC | body and headings |
| muted | #55635E | #9AAAA3 | secondary text |
| accent | #FFC400 | #FFC400 | the one action on the screen |
| ink on accent | #101917 | #101917 | label inside the accent |
| pass | #1B7F4B | #3DD68C | checklist result |
| fail | #C2352B | #FF6B5E | checklist result |
| warn | #B26B00 | #F5C451 | sync and outbox states |

Measured, not eyeballed: text on ground 16.3:1, muted on ground 5.74:1, label on accent 11.2:1, accent on dark ground
11.58:1, pass 4.57:1, fail 4.98:1. All clear WCAG 2.2 AA for their use.

Why hi-vis yellow: it is the colour of the domain itself, vests and barrier tape, and it is absent from the web
palettes, which are brass, indigo, ink, raspberry, blue, olive, violet and crimson, with coral #FF5A3C retired to the
studio accent. Yellow carries only as a filled shape with ink on it, never as text, never twice on a screen. Pass and
fail are status, not accent, so a green tick can never be confused with the action.

## Motion

120 to 220 ms, shorter than the web standard because a phone interaction is closer to the hand. Transform and opacity
only. A spring is reserved for the checklist sheet and the tab switch. Reduce-motion is honoured.

## States, and the no-frozen-screen rule

Any screen that switches content responds on the tap: the new screen paints immediately with a skeleton shaped like the
content that is coming, and only shows a spinner when there is genuinely nothing to shape. Nobody taps twice because
nothing happened.

Every screen designs five states before it is built: loading, empty, error, offline, and the happy path. On a phone these
are half the screens a reviewer sees.

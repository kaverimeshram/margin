---
version: alpha
name: Margin
description: A public agent statement for an autonomous Hedera agent that buys risk data from five x402 sellers and resells one composed brief. Ground is a sage-tinted off white, chrome is ink, the single data hue is Wise lime and it marks only the margin, the gap between what the brief cost and what it sold for. Base system chosen from the local library: wise (money-transparency voice, heavy figures, lime on ink), applied through the achromatic-ledger app style (tight radii, no colour in chrome, tabular figures).
base-system: wise
app-style: achromatic-ledger

colors:
  ground: "#f1f3ef"
  surface: "#ffffff"
  raised: "#e8ebe6"
  border: "#dde1da"
  rule: "#eceee9"
  control: "#cfd4cb"
  ink: "#0e0f0c"
  muted: "#5c5f5a"
  margin: "#9fe870"
  margin-deep: "#163300"
  margin-pale: "#e2f6d5"
  buy-bg: "#e2f6d5"
  buy-ink: "#054d28"
  caution-bg: "#fff3cc"
  caution-ink: "#7a5200"
  avoid-bg: "#fde8e8"
  avoid-ink: "#a72027"
  negative: "#a72027"
  segment-1: "#0e0f0c"
  segment-2: "#3b3d39"
  segment-3: "#6b6e68"
  segment-4: "#989b94"
  segment-5: "#c2c6bd"

typography:
  display:
    fontFamily: Schibsted Grotesk
    fontSize: 40px
    fontWeight: 900
    lineHeight: 1
    letterSpacing: -0.035em
  title:
    fontFamily: Schibsted Grotesk
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  section:
    fontFamily: Schibsted Grotesk
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Schibsted Grotesk
    fontSize: 32px
    fontWeight: 900
    lineHeight: 1
    letterSpacing: -0.035em
  figure:
    fontFamily: Schibsted Grotesk
    fontSize: 28px
    fontWeight: 900
    lineHeight: 1
    letterSpacing: -0.03em
    fontFeature: tabular-nums
  body:
    fontFamily: Schibsted Grotesk
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  figure-sm:
    fontFamily: Schibsted Grotesk
    fontSize: 20px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: -0.02em
  label:
    fontFamily: Schibsted Grotesk
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
  small:
    fontFamily: Schibsted Grotesk
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
  id:
    fontFamily: DM Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4

rounded:
  card: 8px
  control: 6px
  chip: 4px
  segment: 2px
  pill: 999px

spacing:
  unit: 4px
  gap: 12px
  pad: 24px
  gutter: 32px
  row: 44px
  control: 36px
  rail: 248px

motion:
  ease: cubic-bezier(0.2, 0, 0, 1)
  fast: 120ms
  base: 220ms
  spread: 900ms
---

# Margin design system

## Art direction

Margin is a statement, not a dashboard. A buyer, a judge or the agent's operator opens it to answer one question: what did the latest brief cost to make, what did it sell for, and what is left. Everything is set the way a settlement statement is set: ink figures in tabular columns, receipts one click away, one hue reserved for the spread. The sage ground is the product's world (a ledger, cash in a drawer), the lime is the only colour that means money earned.

Two sentences: heavy tightly tracked Schibsted Grotesk figures on a sage ground, white 8px cards, ink everywhere except the spread. Every supplier call carries its price and its HashScan receipt, so the cost basis is something you can audit rather than something you are told.

## Typefaces (two, each with a job)

- **Schibsted Grotesk** (400, 500, 700, 900) for everything readable. 900 at -0.035em for money figures and the one display line; 700 for titles; 400 and 500 for text. Substitute for Wise Sans (proprietary). Never Inter, Roboto, Arial or system fonts.
- **DM Mono** (400) for ids only: account ids, topic ids, transaction ids, UAID, curl commands. Never for prose or figures.

Loading: Google Fonts, `Schibsted+Grotesk:wght@400;500;700;900` and `DM+Mono:wght@400;500`, `display=swap`, preconnect. Tabular figures (`font-variant-numeric: tabular-nums`) on every figure, table and anything that updates.

## Colour: 70 / 20 / 10

- 70% sage ground and white surfaces.
- 20% ink: text, the primary button, the five supplier segments (a ramp from ink to pale grey, never a rainbow).
- 10% or less: lime `{colors.margin}`, used only on the margin of a brief (the gap in the spread bar and the margin figure's field). Semantic pills (BUY green tint, CAUTION amber tint, AVOID red tint) sit inside rows only, as pale tint with dark ink of the same hue.
- Lime never carries text on its own: text on lime is `{colors.margin-deep}` or `{colors.ink}` (9.45:1 and 13.05:1).
- Contrast: ink on ground 17.22:1, muted on ground 5.81:1, buy-ink on buy-bg 8.76:1, caution-ink on caution-bg 6.24:1, avoid-ink on avoid-bg 6.21:1.

## Spacing, radius, elevation

4px base. One gap value (12px) between cards, 24px card padding, 32px page gutter, 44px table row height, 36px control height. Cards 8px radius, controls 6px, pills fully round. No shadow at rest, no glow, no gradient. Separation is a tone step (white on sage) plus a 1px `{colors.border}` line.

## Type scale

display 40/900 (the margin figure of the latest brief only; 32 on phones), title 24/700, figure 28-30/900, figure-sm 20/900, section 16/700, body 14/400, label 13/500 for every caption and secondary line, small 12/500 for ids and axis ticks only. Nothing under 12px. Sentence case everywhere, no tracked capitals.

## Components

- **Rail** (248px, on the ground, no border): mark, scope (network badge, topic id with copy and HashScan), nav on a 34px pitch, status (mode, quote, freshness), agent ids at the bottom. Folds to a 48px top bar and a sheet under 860px.
- **Balance strip**: one white card split by 1px dividers into equal cells, label over figure. Zero is grey.
- **Spread bar**: the signature element. One horizontal bar per brief: five ink-ramp segments sized by the price each supplier was paid, then the lime gap up to the sale price. A tick marks the sale price. Hovering a segment highlights its row in the cost basis table.
- **Call row**: item name, BUY, CAUTION or AVOID pill, one line of why.
- **Tables**: 12px grey sentence-case headers, 1px row rules, right-aligned tabular figures, no zebra, no header band, row hover tone step. IDs truncated middle with a copy button.
- **Buttons**: primary is ink fill, white text, 6px radius, 36px. Secondary is raised grey. Ghost is text with underline on hover. Every button has hover, active, focus-visible and disabled states.
- **Receipt link**: "HashScan" text link with an outward arrow, always opens the transaction.
- **States**: loading prints the topic being read; empty prints a zero and one line in the card's own frame; error prints the failing call and retries on the poll.

## Motion

One orchestrated motion, and it carries the argument: when a brief loads, the five supplier segments extend left to right in the order they were paid (about 140ms apart), then the sale tick lands and the lime gap fills to it. That is the margin forming. New ledger lines enter with a 1.2s tone fade. Transform and opacity only, ease `{motion.ease}`. `prefers-reduced-motion` removes the travel and keeps the final state.

## Structure stolen from

Settlement and fee-breakdown screens (cost against price per unit), payout and balance statements with a divided balance strip, and event-log tapes with an explorer link on each line. See design-research/REFS.md for the measured references.

## Refusal list

No Inter, Roboto, Arial, system-ui as a face. No purple, violet or blue-to-pink. No gradients. No three equal feature cards. No icons in tinted squares. No sparklines on KPIs. No rainbow charts. No emoji. No lorem, no invented stats, testimonials or logos. No hero banner, no greeting. No `transition: all`. No animation without a reduced-motion fallback. No horizontal scroll at 375px. No tracked uppercase labels. No em dashes in copy.

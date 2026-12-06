# Margin

Autonomous agent on Hedera that buys risk data from x402 sellers and resells one composed brief. Static dashboard in web/ (plain HTML, CSS, JS) reading /api/ledger and /api/health. API, chain and agent code under api/ and src/ belong to another engineer.

## Visual rules

- Always read @DESIGN.md before generating any UI.
- Do not invent colours, fonts, radii, or spacing outside DESIGN.md. Add new tokens to DESIGN.md first, in its existing format, with a computed contrast ratio if the token carries text.
- Use semantic tokens (`{colors.margin}`, `{rounded.card}`, etc.), never raw hex, in components. In CSS that means the custom properties declared from DESIGN.md in web/style.css.
- Before any UI file edit: `.uicraft-read.json` must exist; run `uicraft contract` and paste it into any child agent prompt.
- Gates: `uicraft gate --cwd web`, `impeccable detect web`, and `node ~/.agents/skills/design-taste-frontend/scripts/inspect.mjs --app <url>` must exit 0 before a commit that touches web/.
- Every figure on screen comes from /api/ledger or /api/health. No invented stats, testimonials or logos.
- Public copy is present tense, no em dashes, no prize amounts.

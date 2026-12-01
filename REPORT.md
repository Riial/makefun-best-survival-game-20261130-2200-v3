# WHITEOUT v3 — build report

v3 changes exactly two things over v2. Art, recipes, threats, structure
and the win condition are identical.

## Change 1 — impact juice (game-feel tiers)

New module `game/src/juice.js` (DOM-free): trauma screen shake
(shake = trauma², decay 1.2/s on real time, max offset 12×8 px, roll
0.02 rad), hit-stop on a real-time deadline where only the newest call
restores (medium 0.05 s, large 0.12 s, time scale 0.05), arctic
particle bursts (snow/ember/impact/hurt palettes), player knockback
(wolf bite 240 px/s, bear 420 px/s, ~0.09 s half-life). One
`feedback(tier, x, y, palette)` dispatcher fires every event:
spear hit + wolf bite = medium (trauma 0.38, 9 particles); bear charge
impact, snow-wall block, bear driven off = large (trauma 0.85,
28 particles); gather/craft = pickup (8 particles); signal lit and
rescue = celebrate (36 particles). Shake wraps only the world layers —
the HUD never moves. **V** cycles shake strength 100/60/30/0%.

Headless contract (`node tools/juice-test.mjs`): hits at t=0 and
t=0.033 s — time scale held 0.05 at t=0.06, restored to exactly 1.0 at
t=0.087 s; trauma 0.85 → 0 in 0.708 s (bound 0.833 s), max offset
(7.94, 5.40) px inside the trauma² bound, rest offset exactly 0;
28 large-tier particles spawned and culled clean.

## Change 2 — hunger pacing (survival-crafting)

Drain 0.19/+0.05/+0.04 → **0.30 base, +0.08 moving, +0.06 gathering**.
Simulated against the 140 s day: idle full→warning(<25) 250 s
(1.79 days), →empty 333 s (2.38 days); moving full→warning 197 s
(1.41 days), →empty 263 s (1.88 days). Cooked meal +55 ≈ 1.03 days of
moving activity; raw food +28 ≈ 0.53 days. Warnings (<25/<30) and the
1.7 HP/s starvation attrition are unchanged; warmth is untouched
(clear night settles at 24; blizzard without coat: warmth 0 at 36 s,
dead at 76 s; with coat warmth floors at 3).

Step-7 checks: all 12 recipes reachable from gatherable resources, no
recipe needs its own output; failed craft leaves inventory untouched,
success deducts exactly; depleted nodes regrow +2 at dawn, capped.

## Verification

- `node tools/juice-test.mjs` — all checks pass (above).
- `node tools/test.mjs` — logic tests pass (gather, craft, wolves,
  WIN, 3× LOSE, objectives, determinism).
- `node tools/browser-test.mjs` — real keyboard play-test pass,
  0 console errors.
- Screenshots: 4 shots ×3 renders byte-identical, 0 console errors.
- `node main.ts` — pre-flight pass (4 screenshots, 38 game files /
  5,177,072 bytes), dossier written.
- Kit check: competition_open, snapshot, license_osi, entrypoint pass;
  transcripts_present pending the top-level bundle (by design).
- Design audit: canvas HUD (NA by CSS audit), audit-js PASS.
- Judge eval (CoArena gemini-3-8-flash, Gemini direct 503): cover and
  storm shots both **GOOD**; HUD completeness 8/8 both frames; noted
  defects are v2-inherited label overlaps, not v3 regressions.

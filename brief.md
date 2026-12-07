# Lume

> **See your light before you buy it.**
> A fictional lighting brand. One screen: a minimal, quiet room with one lamp, and a colour-temperature control that relights the room from candlelight (1 800 K) to blue sky (10 000 K).

*Lume is fictional, a design concept by Eide Studio.*

## The look
A Japandi room at night: a round paper-shade lamp on a ceramic base, a pale oak sideboard, a vase with a dry branch, a linen chair, limewash walls. The lamp is the only light. The controls sit on the floor of the photo: a large Kelvin readout with the name and use of the light ("Warm white: soft and golden. Living rooms, bedrooms, the end of the day."), the hex colour and mired value, a blackbody-gradient slider with presets, a dimmer and a power switch. *Familjen Grotesk* and *Martian Mono*.

## How the relight works
The photo is lit by one neutral lamp only, so every pixel is surface colour × lamp colour. `main.js`:
1. Converts the photo to linear light and removes its own colour cast. This is grey-world, weighted by brightness, so the lamp-lit surfaces decide it.
2. Multiplies by the blackbody colour of the chosen temperature (Tanner Helland's fit, linearised and normalised to equal luminance), then applies the dimmer (`dim^1.6`).
3. Rolls off highlights per channel and goes back to sRGB with a dither.
"Light off" fades to a trace of cool night from the window. The slider is linear in mired (1e6/K), which is how the eye spaces colour temperature; preset jumps glide in mired space.

## v2 (2026-11-26): lumen and watt, in Norwegian
For Norwegian shoppers, so they can read a bulb box and understand LED:
- The copy is Norwegian, with packaging terms: varmhvit, kaldhvit, dagslys, ekstra varmhvit. The header no longer has a cart; the light switch sits top right.
- The dimmer is replaced by **brightness in lumen**: the five standard steps, 250 / 470 / 806 / 1055 / 1521 lm. Each one is labelled with the glødepære it replaces (25 / 40 / 60 / 75 / 100 W). Exposure is `(lm/806)^.8`, because the photo is exposed for a "60 W" (806 lm) bulb.
- **"Slik står det på pakken"** card: lumen, K and name, LED watt (2.5 / 4.5 / 7.5 / 9.5 / 13 W, typical 100–117 lm/W), the equivalent glødepære, yearly cost for LED and glødepære (3 h a day, 1.50 kr/kWh), the EU energy class on the 2021 A–G scale (from lm/W: E or F for normal LED), and the line "Lumen er hvor mye lys pæra gir. Watt er hvor mye strøm den bruker." On phones the card collapses to one line ("806 lm · 7,5 W LED · som 60 W") and opens on tap.
- Phones: the photo zooms in slightly and lifts the lamp into the top third, above the controls. Landscape phones do the same with the wide photo.

## v3 (2026-11-26): explained, interactively
The room is still the first screen; the page now scrolls into a paper-coloured explainer (`explain.js`, plain DOM):
- **Tallene på pakken**: three cards, one per number, each with one control.
  - *Lumen = hvor mye lys*: a slider over the five steps. A bulb glows bigger and brighter, with "Som en gammel 60 W pære…".
  - *Kelvin = hvilken farge*: a slider on a blackbody track. A swatch changes colour, with the shop name and use.
  - *Watt = hvor mye strøm*: an LED / glødepære toggle for the same 806 lm. A meter goes from 7,5 to 60 W and shows the yearly cost.
- **Watt før og nå**: why watt used to mean light (glødepærer turned almost all their power into heat), and a converter. "Hvilken pære pleide du å kjøpe? 25 / 40 / 60 / 75 / 100 W" shows the old bulb and the LED to look for side by side: lumen, watt, kr/year and lifetime (1 000 vs 15 000 h). "Prøv denne i rommet" sets the room's lumen slider and scrolls up.
- **Huskeregel**: Lumen = hvor mye lys (kjøp etter denne), Kelvin = hvilken farge, Watt = hvor mye strøm (lavt er bra).
- The header links go to the sections and turn solid over the paper. On phones they collapse to "Hva betyr tallene?".

## v4 (2026-11-30): calmer, plainer, sturdier
- "Hva betyr lumen, kelvin og watt?" sits in its own band under the controls (the panel is lifted to 104 px from the bottom, 84 px on short screens).
- Copy rewritten in plain Norwegian: "gammel pære" instead of "glødepære" in the UI, "Lysfarge" instead of "Fargetemperatur", shorter use cases, and "kelvin" lowercase in running text.
- Facts checked: the fine print now says LED is energy class E or F (75 W and 100 W equivalents are E), not just F; 25 W equivalents are no longer called reading lamps.
- Semantics: the hero is inside `<main>`, plus a skip link, a nav list, real `<label for>` on the sliders, a canvas with `role="img"` and a description, the energy scale with `role="img"` and a live label, the package card as `<h2><button>` with honest `aria-expanded` (it only folds on phones), no `aria-live` on the readout while dragging.
- Responsive: 761–1100 px puts the package card in its own column beside the readout and sliders (the panel overlapped the header at 1024×768). The first and last kelvin labels are aligned with the ends of the track. The open package card on phones scrolls inside itself. Landscape phones get the "Hva betyr tallene?" link.

## Live
- **https://lume-eide.vercel.app**: Vercel project `lume`, team `eidevisuals`. Deploy with `npx vercel deploy --prod --scope eidevisuals` from this folder.
- In the portfolio as `work/lume.jpg`, captured with headless Chrome `--screenshot` (`--use-gl=angle --use-angle=metal`, 2x, `--virtual-time-budget=9000`). The portfolio's `shoot.mjs` times out on this page.

## Build (v1, 2026-11-25)
Static site in `public/`, no build step. `npx http-server public -p 4630 -c-1` → http://localhost:4630
- `room-wide.jpg` and `room-tall.jpg`: Higgsfield `gpt_image_2_6`, upscaled to 2K. The tall one was made with the wide one as a reference. They are cover-fitted around a focus point (the lamp and the vase).
- Keyboard: the sliders are real range inputs with `aria-valuetext`; `L` toggles the light.
- Checked at 1440×900, 375×812 and 812×375.

# Lume

**See your light before you buy it.**
A bulb guide for a fictional lighting brand: one quiet room, relit live as you change the colour temperature and the brightness.

**Live:** https://lume-eide.vercel.app · **Case study:** https://jonaseide.com/case/lume/

## What it does
- A Japandi room at night with one lamp, relit in real time from candlelight (1,800 K) to blue sky (10,000 K) and from 250 to 1,521 lumens.
- Beside it, the bulb box as the shop shows it, so you learn to read the label you will actually see.
- Three interactive cards explain lumen, Kelvin and watt by doing, and a converter turns an old 60 W bulb into the LED to look for.

## How it is built
- Plain HTML, CSS and JavaScript, no framework and no build step.
- The photo is lit by one neutral lamp only, so every pixel is surface colour × lamp colour. `main.js` relights it by multiplying with the blackbody colour of the chosen temperature.
- Facts and numbers are checked against real bulb packaging.

The design notes are in [`brief.md`](brief.md).

## Run it
```bash
npx http-server public -c-1
```

---
Lume is fictional, a design concept by [Jonas Eide](https://jonaseide.com).

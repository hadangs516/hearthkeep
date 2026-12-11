# Hearthkeep

**An offline-first winter emergency console for a household.**
Built for [Hackstead: Winterfest](https://hackstead.devpost.com/) — theme: *Winter Emergency Services*.

Winter emergencies remove exactly what most apps depend on: power, signal, and the ability to read a screen quickly with cold hands. Hearthkeep is a single-page app that installs to a phone home screen, keeps every byte of its state on the device, and keeps working in aeroplane mode with the heating already off.

Live app: **https://hadangs516.github.io/hearthkeep/**
Sample console, no setup questions: **https://hadangs516.github.io/hearthkeep/?sample=1**
Demo video (3:25, unlisted): **https://youtu.be/oJifafrBwcM**

---

## What it does

| Screen | What it is |
| --- | --- |
| **Console** | Readiness score (0–100) for this household, the three highest-value actions left, and a live **freeze forecast**: with the heat off, when does the indoor temperature reach 16 °C, 10 °C and 0 °C? A strip converts that into clock times — layers on, vulnerable people out, drip the taps, pipes at risk. |
| **Readiness** | A 38-item audit in seven weighted categories (heat 25, health 20, water 15, power 15, food 10, comms 8, documents 7): 30 items always shown, 8 that appear only when the household needs them. An infant adds bottle warming and the 16 °C sleep rule, a generator adds the CO rule, a well adds the no-mains flushing plan. |
| **Kit** | Quantities **computed** from the household rather than copied from a generic list: 4 L water × person × 3 days, 9 no-cook meals × person (3 a day for 3 days), 7 days of prescriptions, batteries per flashlight. Printable. |
| **Playbook** | Two timed response scripts — heat outage and power outage — with a clock that keeps running while the tab is closed, and a "why" line under every step so the instruction can be judged, not just obeyed. |
| **Block** | A block-relay sheet: the two or three neighbours who would be in danger, their flags (over 70, lives alone, medical device), check-in state, and a call script. |
| **About** | The model, its assumptions, and what the app deliberately does not do. |

## The two things it actually computes

**1. Readiness.** Weighted audit, not a checklist percentage. Heat and health are 45 of the 100 points because a burst pipe and a cold elderly person are what a cold snap is made of; paperwork is 7.

**2. Freeze forecast.** A lumped-capacitance cooling model of the building envelope:

```
T(t) = T_out + (T_in − T_out) · e^(−t / τ)
hours to reach T_target = τ · ln((T_in − T_out) / (T_target − T_out))
```

`τ` is the only tuned parameter and comes from the building type: 10 h for a cabin or single room, 22 h for an older house, 40 h for a recently insulated detached house, 90 h for an apartment with heated neighbours. The app reports the time to 16 °C (layers), 10 °C (vulnerable people out) and 0 °C (pipes). Everything else — the clock times, the drip-tap moment, the alerts — falls out of that curve.

Assumptions are stated in the UI: one zone, no solar gain, no internal heat. Real houses cool unevenly and a windy house cools faster, so the numbers are an order of magnitude, not a schedule.

## Why offline is the design, not a feature

- No account, no server, no analytics, no third-party request — the whole app is five files.
- A service worker precaches every file on first load, so a reload with the network cut still renders the full console (this is asserted in the test suite).
- State lives in `localStorage`; there is no sync to fail.
- Total payload under ~60 KB: it opens instantly on a cold phone with a low battery.

## Stack

Vanilla HTML, CSS and JavaScript. No framework, no build step, no dependencies. The readiness dial and the cooling chart are hand-written SVG. `manifest.webmanifest` + `sw.js` make it installable and offline. Tested with Playwright/Chromium.

```
index.html            app shell
css/app.css           one stylesheet, dark console theme
js/data.js            audit model, kit rules, playbooks (all content)
js/engine.js          cooling model + weighted scoring
js/app.js             state, views, rendering
sw.js                 offline cache
tests/smoke.py        end-to-end test: setup, scoring, slider, audit, clock, kit, persistence, offline reload
tests/shots.py        screenshot capture for QA and the demo video
```

Run locally:

```bash
python3 -m http.server 8080    # then open http://localhost:8080
python3 tests/smoke.py         # needs Playwright + Chromium
```

## What I wrote myself, and what tools did

Design, product decisions, content (audit items, playbook steps, model choice) and the code were produced in an AI-assisted pair-programming loop with an AI coding agent, under my direction: I specified the product, chose the physics model and the weights, reviewed every screen, ran the tests, and changed what did not work. No third-party code, no template, no library was copied in; every line in this repository was written for this project during the hackathon. The demo video's narration is synthesized speech (`edge-tts`, the Microsoft neural voice `en-US-AndrewNeural`), scripted by me and generated; the screen it shows is a real recorded browser session.

## What I would do next

1. **Wind and humidity** in the cooling model: a wind factor on `τ` is the single biggest accuracy gain, and it is one multiplier.
2. **Two-zone mode**: apartment blocks where the neighbours also lose heat behave very differently from the model's 90-hour apartment.
3. **A shareable status code**: a household could export a compact code (heat / water / needs help) that a block captain can read offline and carry by hand to a shelter — no server involved.
4. **Localisation of the playbook numbers**: emergency lines, utility fault numbers and the CO rules differ per country, and they belong in a per-locale data file rather than in prose.

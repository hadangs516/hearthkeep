## Inspiration

A cold snap is not one emergency — it is a sequence. The power goes first, then the heat, then the mobile network. And the night it matters most is exactly the night every app stops working, because the app lives on a server and the server needs the thing that just went out.

I wanted to build the opposite: a console for the household that has already lost power. It had to answer one question fast, with cold hands and no signal — what do I do tonight, and by when? Weather apps answer "how cold is it". Nobody answers "when will my pipes freeze, and at what time do I need to drip the taps".

## What it does

Hearthkeep is a single-page winter emergency console. You answer four questions about the household once, and then:

- **Readiness score (0–100).** A weighted audit across heat, health, water, power, food, comms and documents. Heat and health carry 45 of the 100 points, because a burst pipe and a cold elderly person are what a cold snap is actually made of. Conditional items appear with the household: an infant adds bottle warming without power, a generator adds the carbon-monoxide rule, a well adds the no-mains flushing plan.
- **Freeze forecast.** It runs a cooling model on the building itself and converts it into clock times: layers on, vulnerable people out, drip the taps, room air at 0 °C. At −12 °C in an older house with the heat off, room air reaches 0 °C in about 21.6 hours — and the app says the time, not just the number. The model is room air, so pipes inside outside walls can freeze sooner, and the app says that too.
- **Timed playbooks.** Heat outage and power outage, nine steps each, with a clock that keeps running while the tab is closed, and a "why" line under every step so the instruction can be judged instead of obeyed.
- **A counted kit.** Quantities computed from the household: 4 L of water per person per day for three days, 9 no-cook meals per person (3 a day for 3 days), 7 days of prescriptions, batteries per flashlight.
- **Block relay.** The two or three neighbours who would be in danger, what makes them vulnerable, whether they have been checked on, and a call script.

All of it installs to a home screen and keeps working in aeroplane mode.

## How I built it

Vanilla HTML, CSS and JavaScript. No framework, no build step, no dependencies, no third-party request — about 60 KB in total, so it opens instantly on a cold phone with a low battery.

- `js/engine.js` holds the two things worth testing: the cooling model, `T(t) = T_out + (T_in − T_out)·e^(−t/τ)`, with `τ` set by building type (10 h cabin → 90 h apartment with heated neighbours), and the weighted readiness score.
- `js/data.js` holds the content — the 38-item audit (30 always on, 8 conditional), the two playbooks, the kit rules — so the model stays separate from the prose.
- `js/app.js` is state and rendering: a tiny store in `localStorage`, one render function per screen, hand-written SVG for the dial and the cooling curve.
- `sw.js` precaches every file on first load. That is what makes "offline" true rather than decorative.
- `tests/smoke.py` drives a real Chromium: first-run setup, the score changing when an item is ticked, the forecast changing with outdoor temperature, the playbook clock, kit quantities for the household, persistence across reload, and a reload with the network cut.

## Challenges

- **Making the model honest.** A lumped-capacitance model is easy to write and easy to oversell. I put the assumptions on screen — one zone, no solar gain, no internal heat — and the About page says where it is wrong (wind, uneven cooling) and what that means for the decision.
- **Offline means offline.** No web fonts, no CDN, no icon library. Every visual is CSS or inline SVG, and every number the app displays is either computed locally or typed in by the user.
- **Deciding what not to show.** My first draft had a weather forecast, a CO calculator and a shelter map. Each one either needed a network or pretended to a precision I could not defend, so they were cut. A console that overstates its certainty in an emergency is worse than no console.
- **Writing steps people will follow at 3 a.m.** Every instruction had to be one action, in order, with a reason attached.

## Accomplishments I am proud of

- The freeze forecast: turning "it will get cold" into "drip the taps from 09:38, the pipes are at risk at 05:38" — a decision instead of a warning.
- An offline claim that is tested, not asserted: the suite reloads the page with the network disabled and asserts the full console still renders.
- Side-by-side views for two people in the same house: the console for the person making decisions, the printed playbook for the person who has to act.

## What I learned

- A model is only useful if its assumptions are visible. The most valuable sentence on the page turned out to be the one admitting what the model ignores.
- Offline-first is a design constraint, not a feature: it removes fonts, analytics, map tiles and half the ideas, and what is left is faster and clearer.
- Test the thing you claim. The offline reload test found real bugs that clicking around never would.

## What is next

1. A wind factor on τ — the single biggest accuracy gain, and it is one multiplier.
2. Two-zone mode for apartment blocks where the neighbours also lose heat.
3. A shareable household status code (heat / water / needs help) that a block captain can read offline and carry by hand — still no server.
4. Per-country playbook data (emergency lines, utility fault numbers, CO guidance) instead of prose.

## What I used tools for

Built with an AI coding assistant (Claude, through the Pickle assistant) in a pair-programming loop, under my direction: I set the product, chose the cooling model and the weights, wrote and edited the audit items and playbook steps, ran every test, rejected two design revisions and cut three features. No third-party code, template or library is included; every line was written for this project during the hackathon. The demo video's narration is synthesized speech (`edge-tts`, the Microsoft neural voice `en-US-AndrewNeural`), scripted by me and generated; the screen it shows is a real recorded browser session.

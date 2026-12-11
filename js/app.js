/* Hearthkeep — app shell, state and views. No framework, no network. */

const STORE_KEY = "hearthkeep.v1";

const DEFAULT_STATE = {
  profile: null,
  checked: {},
  sim: { outdoor: -12, indoor: 20 },
  outage: { scenario: "heat", startedAt: null, done: {} },
  block: [],
  view: "console"
};

let S = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return Object.assign(structuredClone(DEFAULT_STATE), JSON.parse(raw));
  } catch (e) {
    return structuredClone(DEFAULT_STATE);
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {}
}

/* ---------- helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2200);
}

function hhmm(date) {
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const days = Math.round((midnight(date) - midnight(new Date())) / 86400000);
  if (days <= 0) return time;
  return days === 1 ? `${time} tomorrow` : `${time} +${days}d`;
}

function peopleCount(p) {
  return Math.max(1, p.adults + p.children + p.elderly);
}

function tauFor(p) {
  return (SHELL_TAU[p.shell] || SHELL_TAU.old).tau;
}

/* ---------- shared fragments ---------- */
function dial(pct) {
  const r = 56, c = 2 * Math.PI * r;
  const off = c * (1 - pct / 100);
  const colour = pct >= 75 ? "var(--ok)" : pct >= 50 ? "var(--amber)" : "var(--danger)";
  return `<svg class="dial" viewBox="0 0 132 132" role="img" aria-label="Readiness ${pct} out of 100">
    <circle class="dial-track" cx="66" cy="66" r="${r}"/>
    <circle class="dial-fill" cx="66" cy="66" r="${r}" style="stroke:${colour}"
      stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 66 66)"/>
    <text class="dial-num" x="66" y="68" text-anchor="middle">${pct}</text>
    <text class="dial-cap" x="66" y="88" text-anchor="middle">of 100</text>
  </svg>`;
}

function failList() {
  const p = S.profile, out = [];
  for (const cat of AUDIT) {
    for (const item of cat.items) {
      if (!ENGINE.applies(item, p)) continue;
      if (!S.checked[item.id]) out.push({ item, cat });
    }
  }
  return out.sort((a, b) => b.cat.weight * b.item.w - a.cat.weight * a.item.w);
}

/* ---------- console ---------- */
function renderConsole() {
  const p = S.profile;
  const s = ENGINE.score(p, S.checked);
  const out = S.sim.outdoor, t0 = S.sim.indoor, tau = tauFor(p);
  const cool = ENGINE.cooling({ outdoor: out, indoor: t0, tau });
  const now = new Date();
  const freezeAt = new Date(now.getTime() + Math.min(cool.freeze, 72) * 3600 * 1000);
  // Below −5 °C the playbook says to set the drip at the 3-hour mark; show the same hour here.
  const dripHours = ENGINE.hoursTo(5, t0, out, tau);
  const dripH = out <= -5 ? Math.min(3, dripHours) : dripHours;
  const dripAt = new Date(now.getTime() + Math.min(dripH, 72) * 3600 * 1000);
  const at = (h) => new Date(now.getTime() + Math.min(isFinite(h) ? h : 72, 72) * 3600 * 1000);

  const fails = failList().slice(0, 3);
  // Infants are stored as a separate count but drink like anyone else.
  const waterPeople = peopleCount(p) + (p.infants || 0);
  const waterNeed = waterPeople * 12;
  const alerts = [];

  if (cool.freeze < 96) {
    const sev = cool.freeze < 24 ? "bad" : "";
    alerts.push(`<li class="alert ${sev}"><span>❄</span><span><b>Pipes at risk in ${ENGINE.fmtHours(cool.freeze)}</b> — if the heat stays off at ${out} °C, room air in this ${SHELL_TAU[p.shell].label} reaches 0 °C around <b>${hhmm(freezeAt)}</b>. Pipes inside outside walls can freeze sooner.</span></li>`);
  }
  if (!S.checked.w1) {
    alerts.push(`<li class="alert"><span>💧</span><span><b>Water is short.</b> This household needs ${waterNeed} L stored (4 L × ${waterPeople} people × 3 days).</span></li>`);
  }
  if (p.heating === "electric" && !p.generator) {
    alerts.push(`<li class="alert"><span>⚡</span><span><b>Electric heat, no backup.</b> A grid outage here also means no heat, so name a warm place to go before you need it.</span></li>`);
  }
  if (p.elderly && !S.checked.m4) {
    alerts.push(`<li class="alert"><span>👵</span><span><b>Someone over 70 lives here.</b> Name the person who checks on them every day of a cold snap.</span></li>`);
  }
  if (!alerts.length) {
    alerts.push(`<li class="alert ok"><span>✓</span><span><b>No open warnings.</b> The household has water, heat reserve and a freeze plan for the next 96 hours.</span></li>`);
  }

  const view = $("#view-console");
  view.innerHTML = `
    <div class="hero">
      <div class="card hero-main">
        <span class="kicker">Household status</span>
        <div class="score-wrap">
          ${dial(s.pct)}
          <div style="flex:1;min-width:190px">
            <div class="verdict">${s.pct >= 75 ? "Ready for a cold snap" : s.pct >= 50 ? "Half ready — one night of work left" : "Not ready for a cold snap"}</div>
            <div class="muted small">${peopleCount(p)} people · ${SHELL_TAU[p.shell].label} · ${({ gas: "gas boiler", oil: "oil furnace", electric: "electric heat", wood: "wood stove", district: "district heat" })[p.heating]}</div>
            <div class="row" style="margin-top:10px">
              ${s.weakest ? `<span class="pill ${s.weakest.ratio < .5 ? "bad" : "warn"}">Weakest: ${s.weakest.label} · ${Math.round(s.weakest.ratio * 100)}%</span>` : ""}
              <span class="pill">${Object.values(S.checked).filter(Boolean).length} checks done</span>
            </div>
          </div>
        </div>
        <ul class="alert-list">${alerts.join("")}</ul>
        <div class="row" style="margin-top:14px">
          <button class="ghost small" data-go="audit">Open readiness audit</button>
          <button class="ghost small" data-go="playbook">Start the playbook</button>
        </div>
      </div>

      <div class="card">
        <span class="kicker">Freeze model</span>
        <h2>If the heat stopped now</h2>
        <p class="muted small">First-order cooling of this building envelope: T(t) = T<sub>out</sub> + (T<sub>in</sub> − T<sub>out</sub>)·e<sup>−t/τ</sup>, τ = ${tau} h.</p>
        <div class="sim-controls">
          <div class="slider-row"><span>Outdoor</span><input id="slOut" type="range" min="-35" max="5" step="1" value="${out}" /><span class="num">${out} °C</span></div>
          <div class="slider-row"><span>Indoor now</span><input id="slIn" type="range" min="12" max="24" step="1" value="${t0}" /><span class="num">${t0} °C</span></div>
        </div>
        <div class="grid grid-3" style="margin-top:14px">
          <div><div class="big-time">${ENGINE.fmtHours(cool.comfort)}<small>to 16 °C</small></div></div>
          <div><div class="big-time">${ENGINE.fmtHours(cool.cold)}<small>to 10 °C</small></div></div>
          <div><div class="big-time" style="color:var(--danger)">${ENGINE.fmtHours(cool.freeze)}<small>room air at 0 °C</small></div></div>
        </div>
        <svg class="chart" id="coolChart" viewBox="0 0 420 150" preserveAspectRatio="none" role="img" aria-label="Indoor temperature over 48 hours with heat off"></svg>
        <div class="plan-strip">
          <div><span>Layers on</span><b>${hhmm(at(cool.comfort))}</b></div>
          <div><span>Vulnerable out</span><b>${hhmm(at(cool.cold))}</b></div>
          <div><span>Drip taps</span><b>${hhmm(dripAt)}</b></div>
          <div class="risk"><span>Pipes at risk</span><b>${hhmm(freezeAt)}</b></div>
        </div>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:14px">
      <div class="card">
        <span class="kicker">Next three actions</span>
        <h2>Most readiness for the least effort</h2>
        ${fails.length ? `<ul class="alert-list" style="margin-top:10px">${fails.map(({ item, cat }) => `<li class="alert"><span>▸</span><span><b>${esc(item.text)}</b><br><span class="muted small">${esc(cat.label)} — ${esc(item.why)}</span></span></li>`).join("")}</ul>` : `<p class="muted" style="margin-top:10px">Every applicable check is done. Re-run the audit after the first cold night, when the weak points show up.</p>`}
      </div>
      <div class="card">
        <span class="kicker">72-hour kit</span>
        <h2>What this household needs</h2>
        <table>
          <tr><td>Drinking water</td><td class="num">${waterNeed} L</td></tr>
          <tr><td>No-cook meals</td><td class="num">${peopleCount(p) * 9}</td></tr>
          <tr><td>Prescriptions</td><td class="num">7 days</td></tr>
          <tr><td>Power bank</td><td class="num">20,000 mAh</td></tr>
        </table>
        <button class="ghost small" data-go="kit" style="margin-top:12px">Open the full kit</button>
      </div>
    </div>
    <footer class="foot">
      <span>Model assumptions: single-zone house, no solar gain, no internal heat. Real houses cool unevenly — treat the numbers as an order of magnitude, not a schedule.</span>
      <span>Data stays on this device.</span>
    </footer>
  `;

  drawChart(cool, out, t0);
  $("#slOut").addEventListener("input", (e) => { S.sim.outdoor = Number(e.target.value); save(); renderConsole(); });
  $("#slIn").addEventListener("input", (e) => { S.sim.indoor = Number(e.target.value); save(); renderConsole(); });
}

function drawChart(cool, tout, t0) {
  const svg = $("#coolChart");
  const W = 420, H = 150, padL = 34, padR = 8, padT = 10, padB = 22;
  const spanH = 48;
  const yMin = Math.min(tout, -5) - 2, yMax = Math.max(t0, 22);
  const x = (h) => padL + (h / spanH) * (W - padL - padR);
  const y = (t) => padT + (1 - (t - yMin) / (yMax - yMin)) * (H - padT - padB);

  let pts = [];
  for (let i = 0; i <= 96; i++) {
    const hrs = (i / 96) * spanH;
    pts.push(`${x(hrs).toFixed(1)},${y(ENGINE.indoorAt(hrs, t0, tout, cool.tau)).toFixed(1)}`);
  }
  const gridLines = [-20, -10, 0, 10, 20].filter((t) => t >= yMin && t <= yMax);
  svg.innerHTML = `
    ${gridLines.map((t) => `<line class="axis" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" opacity="0.5"/>
      <text class="tick" x="2" y="${y(t) + 3}">${t}°</text>`).join("")}
    <line class="threshold" x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}"/>
    <text class="label" x="${W - padR - 74}" y="${y(0) - 4}">room air 0 °C</text>
    <polyline class="curve" points="${pts.join(" ")}"/>
    <text class="tick" x="${padL}" y="${H - 6}">now</text>
    <text class="tick" x="${x(24)}" y="${H - 6}">24 h</text>
    <text class="tick" x="${x(48) - 12}" y="${H - 6}">48 h</text>
  `;
}

/* ---------- audit ---------- */
function renderAudit() {
  const p = S.profile;
  const s = ENGINE.score(p, S.checked);
  const cats = AUDIT.map((cat) => {
    const items = cat.items.filter((i) => ENGINE.applies(i, p));
    if (!items.length) return "";
    let cw = 0, ce = 0;
    items.forEach((i) => { cw += i.w; if (S.checked[i.id]) ce += i.w; });
    const ratio = cw ? ce / cw : 0;
    return `<section class="cat">
      <div class="cat-head"><h3>${esc(cat.label)}</h3><span class="cat-score">${items.filter((i) => S.checked[i.id]).length}/${items.length} · ${Math.round(ratio * 100)}%</span></div>
      <div class="bar"><i style="width:${Math.round(ratio * 100)}%"></i></div>
      ${items.map((i) => `<label class="check ${S.checked[i.id] ? "done" : ""}">
        <input type="checkbox" data-check="${i.id}" ${S.checked[i.id] ? "checked" : ""}/>
        <span class="txt"><span>${esc(i.text)}</span><span class="why">${esc(i.why)}</span></span>
      </label>`).join("")}
    </section>`;
  }).join("");

  $("#view-audit").innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <div>
        <span class="kicker">Readiness audit</span>
        <h1>${s.pct} of 100</h1>
        <p class="muted small" style="margin:4px 0 0">Weighted by what actually hurts in a cold snap: heat and health count most, paperwork least.</p>
      </div>
      <div class="row">
        <button class="ghost small" id="resetAudit">Clear all</button>
        <button class="primary small" data-go="kit">Shopping list</button>
      </div>
    </div>
    <div class="card">${cats}</div>
  `;
  $$("#view-audit [data-check]").forEach((el) => {
    el.addEventListener("change", (e) => {
      S.checked[e.target.dataset.check] = e.target.checked;
      save();
      renderAudit();
    });
  });
  $("#resetAudit").onclick = () => { S.checked = {}; save(); renderAudit(); toast("Audit cleared"); };
}

/* ---------- kit ---------- */
function renderKit() {
  const p = S.profile;
  const people = peopleCount(p);
  const drinkers = people + (p.infants || 0);
  const rows = [
    ["Drinking water", `${drinkers * 12} L`, `4 L × ${drinkers} people × 3 days`],
    ["Water for sterilising", `${p.infants ? p.infants * 3 : 0} L`, "1 L × infant × 3 days (0 if no infant)"],
    ["No-cook food", `${people * 9} meals`, `3 meals × 3 days × ${people} people`],
    ["Pet food", p.pets ? "3 days" : "—", "pets counted separately from people"],
    ["Prescriptions", "7 days", "minimum buffer, not 3"],
    ["Power bank", "20,000 mAh", "≈ 4 full phone charges"],
    ["Flashlights", `${Math.max(2, people)}`, "one per person plus one spare"],
    ["AA batteries", `${Math.max(2, people) * 4} cells`, "4 per flashlight"],
    ["Cash", "3 days of small notes", "terminals fail with the grid"],
    ["Ice packs", "4", "for moving fridge food into a cooler"],
    ["Blankets / sleeping bags", `${people} + 1`, "one per person, one spare"],
    ["Rock salt or grit", "5 kg", "enough for the path and steps"]
  ];
  $("#view-kit").innerHTML = `
    <div class="row spread no-print" style="margin-bottom:14px">
      <div><span class="kicker">72-hour kit</span><h1>Quantities for ${people} ${people === 1 ? "person" : "people"}</h1>
      <p class="muted small" style="margin:4px 0 0">Counted from the household profile, not from a generic list.</p></div>
      <button class="primary small" id="printKit">Print / save as PDF</button>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>Item</th><th>Quantity</th><th>How it is counted</th></tr></thead>
        <tbody>${rows.map(([a, b, c]) => `<tr><td>${a}</td><td class="num">${b}</td><td class="muted small">${c}</td></tr>`).join("")}</tbody>
      </table>
    </div>
    <div class="card">
      <h3>Where to keep it</h3>
      <p class="muted small">Water and food in the coldest room you can still reach without power. Flashlights on every bed. Documents in a sealed bag by the door. The kit should be reachable in the dark, in one trip.</p>
      <p class="muted small" style="margin:0">Print this page and tape it inside a cupboard door: a list in a drawer is not a kit.</p>
    </div>
    <footer class="foot">Quantities follow the 3-day rule used by civil-defence guidance: 4 L water and 2,000–2,500 kcal per person per day.</footer>
  `;
  $("#printKit").onclick = () => window.print();
}

/* ---------- playbook ---------- */
function elapsedMinutes() {
  if (!S.outage.startedAt) return null;
  return (Date.now() - S.outage.startedAt) / 60000;
}

function renderPlaybook() {
  const sc = PLAYBOOKS[S.outage.scenario];
  const mins = elapsedMinutes();
  const doneKey = S.outage.scenario;
  const done = S.outage.done[doneKey] || {};
  const activeIdx = sc.steps.findIndex((s, i) => !done[i]);

  const clock = mins === null ? "not started" :
    `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(Math.floor(mins % 60)).padStart(2, "0")}`;

  const steps = sc.steps.map((s, i) => {
    const state = done[i] ? "past" : i === activeIdx ? "active" : "";
    return `<li class="step ${state}">
      <span class="when">${s.at === 0 ? "0 min" : s.at < 60 ? `${s.at} min` : `${(s.at / 60).toFixed(s.at % 60 ? 1 : 0)} h`}</span>
      <span class="node"></span>
      <div class="body">
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.detail)}</p>
        <div class="why">Why: ${esc(s.why)}</div>
        <label class="donebox"><input type="checkbox" data-step="${i}" ${done[i] ? "checked" : ""}/> done</label>
      </div>
    </li>`;
  }).join("");

  $("#view-playbook").innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <div><span class="kicker">Response playbook</span><h1>What to do, in order</h1></div>
      <button class="ghost small" id="printBook">Print this playbook</button>
    </div>
    <div class="scenario-tabs">
      ${Object.entries(PLAYBOOKS).map(([k, v]) => `<button data-scn="${k}" aria-pressed="${k === S.outage.scenario}">${v.label}</button>`).join("")}
    </div>
    <div class="card">
      <p class="muted">${esc(sc.intro)}</p>
      <div class="clock-strip">
        <div>
          <div class="small muted" style="letter-spacing:.12em;text-transform:uppercase">Time since it started</div>
          <div class="clock-read">${clock}</div>
        </div>
        <div class="row">
          <button class="primary small" id="clockStart">${S.outage.startedAt ? "Restart clock" : "Start clock"}</button>
          <button class="ghost small" id="clockReset">Reset</button>
        </div>
      </div>
      <ol class="timeline">${steps}</ol>
    </div>
    <footer class="foot"><span>Steps follow the order used by utility and civil-defence outage guidance. The clock keeps running while this tab is closed.</span></footer>
  `;

  $$("#view-playbook [data-scn]").forEach((b) => b.onclick = () => { S.outage.scenario = b.dataset.scn; save(); renderPlaybook(); });
  $$("#view-playbook [data-step]").forEach((el) => el.addEventListener("change", (e) => {
    const key = S.outage.scenario;
    S.outage.done[key] = S.outage.done[key] || {};
    S.outage.done[key][e.target.dataset.step] = e.target.checked;
    save(); renderPlaybook();
  }));
  $("#clockStart").onclick = () => { S.outage.startedAt = Date.now(); save(); renderPlaybook(); toast("Clock started"); };
  $("#clockReset").onclick = () => { S.outage.startedAt = null; save(); renderPlaybook(); };
  $("#printBook").onclick = () => window.print();

  if (S.outage.startedAt) {
    clearInterval(renderPlaybook._t);
    renderPlaybook._t = setInterval(() => {
      if (location.hash !== "#playbook") return;
      const el = $("#view-playbook .clock-read");
      if (!el) return;
      const m = elapsedMinutes();
      el.textContent = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
    }, 1000);
  }
}

/* ---------- block ---------- */
const TAGS = ["over 70", "lives alone", "infant", "medical device", "no car"];

function renderBlock() {
  const rows = S.block.map((n, i) => `
    <div class="neighbour">
      <div>
        <input type="text" data-name="${i}" value="${esc(n.name)}" placeholder="Name or door number" />
        <div class="row" style="margin-top:6px">
          ${TAGS.map((t) => `<label class="tag ${n.tags.includes(t) ? "hot" : ""}" style="cursor:pointer">
            <input type="checkbox" data-tag="${i}" data-tagval="${t}" ${n.tags.includes(t) ? "checked" : ""} style="width:12px;height:12px;margin-right:4px;vertical-align:-1px"/>${t}</label>`).join("")}
        </div>
      </div>
      <div class="row">
        <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-call="${i}" ${n.checked ? "checked" : ""}/> checked in</label>
        <button class="ghost small" data-del="${i}">✕</button>
      </div>
    </div>`).join("");

  const unsafe = S.block.filter((n) => n.checked === false && n.tags.some((t) => ["over 70", "lives alone", "medical device"].includes(t)));

  $("#view-block").innerHTML = `
    <div class="row spread" style="margin-bottom:14px">
      <div><span class="kicker">Block relay</span><h1>Who to knock on</h1>
      <p class="muted small" style="margin:4px 0 0">A cold snap kills the people nobody called. Keep this list short and real.</p></div>
      <div class="row"><button class="ghost small" id="addNeighbour">+ Add</button><button class="primary small" id="printBlock">Print sheet</button></div>
    </div>
    <div class="card">${S.block.length ? rows : `<p class="muted">No one on the list yet. Start with the two nearest doors and the person you would worry about.</p>`}</div>
    ${unsafe.length ? `<div class="card"><h3>Priority before sunset</h3><ul class="alert-list">${unsafe.map((n) => `<li class="alert bad"><span>⚠</span><span><b>${esc(n.name || "Unnamed")}</b> — ${esc(n.tags.join(", "))}. Not checked in yet.</span></li>`).join("")}</ul></div>` : ""}
    <div class="card">
      <h3>The call script</h3>
      <p class="muted small" style="margin-bottom:0">"It's going to be below freezing tonight. Do you have heat and water? I'll come by at seven either way." Ask about heat, water, food and medicine — then say when you will come back.</p>
    </div>
  `;

  $("#addNeighbour").onclick = () => { S.block.push({ name: "", tags: [], checked: false }); save(); renderBlock(); };
  $$("#view-block [data-del]").forEach((b) => b.onclick = () => { S.block.splice(Number(b.dataset.del), 1); save(); renderBlock(); });
  $$("#view-block [data-name]").forEach((el) => el.addEventListener("change", (e) => { S.block[Number(e.target.dataset.name)].name = e.target.value; save(); }));
  $$("#view-block [data-call]").forEach((el) => el.addEventListener("change", (e) => { S.block[Number(e.target.dataset.call)].checked = e.target.checked; save(); renderBlock(); }));
  $$("#view-block [data-tag]").forEach((el) => el.addEventListener("change", (e) => {
    const n = S.block[Number(e.target.dataset.tag)];
    const t = e.target.dataset.tagval;
    n.tags = e.target.checked ? [...new Set([...n.tags, t])] : n.tags.filter((x) => x !== t);
    save(); renderBlock();
  }));
  $("#printBlock").onclick = () => window.print();
}

/* ---------- about ---------- */
function renderAbout() {
  $("#view-about").innerHTML = `
    <span class="kicker">About</span>
    <h1>An emergency console that assumes the emergency</h1>
    <p class="muted" style="max-width:70ch">Winter emergencies take out the things apps normally depend on: power, signal, and the ability to open a page quickly with cold hands. Hearthkeep is a single-page app that installs to a phone home screen, stores everything locally, and keeps working with the phone in aeroplane mode. No account, no server, no analytics.</p>

    <div class="grid grid-2" style="margin-top:14px">
      <div class="card">
        <h3>What it actually computes</h3>
        <p class="small muted">Readiness is a weighted audit: heat and health account for 45 of the 100 points, because a burst pipe and a cold elderly person are what a cold snap is actually made of.</p>
        <p class="small muted">The freeze forecast is a lumped-capacitance cooling model, T(t) = T<sub>out</sub> + (T<sub>in</sub> − T<sub>out</sub>)·e<sup>−t/τ</sup>. τ comes from the building type (10 h for a cabin, 90 h for an apartment with heated neighbours) and is the only tuned parameter. It answers "when do the pipes hit zero", which is the decision a household actually has to make.</p>
        <p class="small muted" style="margin:0">The kit is arithmetic on the household: 4 L of water per person per day for three days, 3 no-cook meals per person per day, 7 days of prescriptions.</p>
      </div>
      <div class="card">
        <h3>What it deliberately is not</h3>
        <p class="small muted">It is not a weather app: forecasts need a network, and the point is the night the network is down. It does not give medical advice. It does not pretend to know your utility's phone number — you write your own emergency numbers on paper.</p>
        <p class="small muted" style="margin:0">The cooling model assumes one zone, no solar gain and no internal heat. Real houses cool unevenly, and a house that sits in wind cools faster than the model says. Treat the numbers as an order of magnitude and leave early rather than precisely.</p>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <h3>Built with</h3>
      <p class="small muted">Vanilla HTML, CSS and JavaScript — no framework, no build step, no dependencies, so the whole app is a few dozen kilobytes and opens instantly on a cold phone. The dial and the cooling chart are hand-written SVG. A service worker caches every file on first load, which is what makes the offline claim true rather than decorative. Built for Hackstead: Winterfest 2026.</p>
      <div class="row" style="margin-top:8px">
        <button class="ghost small" id="rerunSetup">Change household profile</button>
        <button class="ghost small" id="wipe">Erase all local data</button>
      </div>
    </div>
  `;
  $("#rerunSetup").onclick = () => { openSetup(); };
  $("#wipe").onclick = () => {
    if (!confirm("Erase the household profile and every check on this device?")) return;
    localStorage.removeItem(STORE_KEY); S = load(); renderAll(); openSetup(); toast("Local data erased");
  };
}

/* ---------- setup ---------- */
function openSetup() {
  const m = $("#setup");
  m.hidden = false;
  const p = S.profile;
  if (p) {
    $('input[name=adults]', m).value = p.adults;
    $('input[name=children]', m).value = p.children;
    $('input[name=infants]', m).value = p.infants;
    $('input[name=elderly]', m).value = p.elderly;
    $$('.choice-grid', m).forEach((g) => {
      $$('.choice', g).forEach((b) => b.setAttribute("aria-pressed", String(p[g.dataset.field] === b.dataset.value)));
    });
    ["medical", "car", "pets", "well", "generator"].forEach((k) => { $(`input[name=${k}]`, m).checked = Boolean(p[k]); });
  }
  $$(".choice-grid").forEach((g) => {
    if (g._wired) return;
    g._wired = true;
    $$(".choice", g).forEach((b) => b.addEventListener("click", () => {
      $$(".choice", g).forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
    }));
  });
}

function readSetup(demo = false) {
  const m = $("#setup");
  const num = (n) => Math.max(0, Number($(`input[name=${n}]`, m).value) || 0);
  const pick = (field, fallback) => {
    const pressed = $(`.choice-grid[data-field=${field}] .choice[aria-pressed=true]`, m);
    return pressed ? pressed.dataset.value : fallback;
  };
  if (demo) {
    return { adults: 2, children: 1, infants: 0, elderly: 1, heating: "gas", shell: "old", medical: false, car: true, pets: true, well: false, generator: false };
  }
  return {
    adults: num("adults"), children: num("children"), infants: num("infants"), elderly: num("elderly"),
    heating: pick("heating", "gas"), shell: pick("shell", "old"),
    medical: $("input[name=medical]", m)?.checked || false,
    car: $("input[name=car]", m)?.checked || false,
    pets: $("input[name=pets]", m)?.checked || false,
    well: $("input[name=well]", m)?.checked || false,
    generator: $("input[name=generator]", m)?.checked || false
  };
}

/* ---------- routing ---------- */
function renderAll() {
  if (!S.profile) { openSetup(); return; }
  const v = ["console", "audit", "kit", "playbook", "block", "about"].includes(S.view) ? S.view : "console";
  $$(".view").forEach((el) => el.classList.add("hidden"));
  $(`#view-${v}`).classList.remove("hidden");
  $$(".tab").forEach((t) => t.setAttribute("aria-current", t.dataset.view === v ? "page" : "false"));
  if (v === "console") renderConsole();
  if (v === "audit") renderAudit();
  if (v === "kit") renderKit();
  if (v === "playbook") renderPlaybook();
  if (v === "block") renderBlock();
  if (v === "about") renderAbout();
}

function go(v) {
  S.view = v; save();
  location.hash = v;
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- boot ---------- */
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]");
  if (g) go(g.dataset.go);
  const tab = e.target.closest(".tab");
  if (tab) go(tab.dataset.view);
});

$("#setupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  S.profile = readSetup(false);
  save();
  $("#setup").hidden = true;
  go("console");
  toast("Console built for this household");
});

$("#setupDemo").addEventListener("click", () => {
  loadSample();
  $("#setup").hidden = true;
  go("console");
  toast("Sample household loaded");
});

/* A realistic starting point for a demo: the checks a careful household already has. */
const SAMPLE_PROFILE = { adults: 2, children: 1, infants: 0, elderly: 1, heating: "gas", shell: "old", medical: false, car: true, pets: true, well: false, generator: false };
const SAMPLE_CHECKS = { h1: true, h2: true, h5: true, p1: true, p2: true, p5: true, f1: true, f2: true, f3: true, m2: true, m5: true, c1: true, c2: true, d3: true };
function loadSample() {
  S.profile = structuredClone(SAMPLE_PROFILE);
  S.checked = { ...SAMPLE_CHECKS };
  S.view = "console";
  save();
}

// service worker + install prompt + network chip
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); deferredPrompt = e; $("#installBtn").classList.remove("hidden");
});
$("#installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null; $("#installBtn").classList.add("hidden");
});
function netChip() {
  const on = navigator.onLine;
  const chip = $("#netChip");
  chip.className = "chip " + (on ? "chip-ok" : "chip-warn");
  $("#netText").textContent = on ? "Offline ready" : "Offline — still working";
  $("#brandSub").textContent = on ? "household winter console" : "running without a network";
}
window.addEventListener("online", netChip);
window.addEventListener("offline", netChip);
netChip();

(function boot() {
  if (location.hash) S.view = location.hash.slice(1) || "console";
  // ?sample=1 opens the sample household straight away — the link on the Devpost page.
  const sample = new URLSearchParams(location.search).get("sample");
  if (sample === "1" && !S.profile) loadSample();
  renderAll();
  if (!S.profile) openSetup();
})();

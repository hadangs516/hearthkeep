/* Hearthkeep — static knowledge: audit model, kit rules, response playbooks.
   Everything here ships with the app so it works with no signal. */

const AUDIT = [
  {
    id: "heat", label: "Heat & pipes", weight: 25,
    items: [
      { id: "h1", w: 3, text: "Boiler or furnace serviced in the last 12 months", why: "Most winter failures are a burner or pump that was already failing in autumn." },
      { id: "h2", w: 3, text: "Fuel or power reserve for 3 days (tank above 30%, or a plan for electric heat)", why: "Deliveries stop in ice storms and roads close before the tank runs dry." },
      { id: "h3", w: 2, text: "A heat source that is safe to run indoors", why: "A room rated for a wood stove or a heat pump is fine. A barbecue, kerosene heater in a sealed room, or generator is not." },
      { id: "h4", w: 2, text: "Space heaters have tip-over shut-off and sit on hard floors, 1 m from fabric", why: "Heater fires are the second wave of damage after an outage." },
      { id: "h5", w: 2, text: "Someone knows how to relight the pilot or reset the boiler", why: "A locked-out boiler is often the whole emergency." },
      { id: "h6", w: 3, text: "Exposed pipes (garage, crawlspace, exterior wall) are insulated", why: "A burst pipe costs more than every other winter risk combined." },
      { id: "h7", w: 3, text: "Main water shut-off found, and the valve actually turns", why: "You have minutes, not hours, once a pipe splits." },
      { id: "h8", w: 2, text: "A thermometer in the coldest room, readable without power", why: "The freeze decision depends on a number, not on how cold you feel." }
    ]
  },
  {
    id: "water", label: "Water", weight: 15,
    items: [
      { id: "w1", w: 4, text: "Stored drinking water for 3 days", why: "4 litres per person per day covers drinking and basic hygiene.", auto: "water" },
      { id: "w2", w: 2, text: "Containers are food-grade and rotated every 6 months", why: "Water stored in old milk jugs is not safe water." },
      { id: "w3", w: 3, text: "We know whether to drip taps or drain the system", why: "Dripping keeps moving water from freezing; draining is for when you leave." },
      { id: "w4", w: 2, text: "A way to make water safe (filter, or unscented bleach with a dropper)", why: "Melting snow is not drinking water without treatment." },
      { id: "w5", w: 2, text: "A bucket and a way to flush a toilet without mains pressure", why: "Sanitation fails first and is felt fastest.", condition: "well" }
    ]
  },
  {
    id: "food", label: "Food", weight: 10,
    items: [
      { id: "f1", w: 4, text: "3 days of food that needs no cooking", why: "Electric stoves die with the grid; gas hobs may still light." },
      { id: "f2", w: 2, text: "Manual can opener", why: "The one opener everyone forgets is the electric one." },
      { id: "f3", w: 2, text: "Cooler and ice packs to move fridge food if power fails", why: "A closed fridge holds 4 hours; a full freezer about 48." },
      { id: "f4", w: 3, text: "Formula, bottles and a no-power way to warm them", why: "Infants cannot wait for the kettle to work.", condition: "infant" },
      { id: "f5", w: 2, text: "3 days of pet food and a spare water bowl", why: "Pets are part of the count when you plan water.", condition: "pets" }
    ]
  },
  {
    id: "power", label: "Power & light", weight: 15,
    items: [
      { id: "p1", w: 3, text: "Working flashlight within reach of every bed", why: "Candles cause the fires that make an outage deadly." },
      { id: "p2", w: 3, text: "A charged power bank (20,000 mAh or more)", why: "One full bank keeps two phones alive for three days." },
      { id: "p3", w: 2, text: "Battery or hand-crank radio for official alerts", why: "When the network drops, broadcast radio still works." },
      { id: "p4", w: 3, text: "Generator stored outside, run 6 m from doors and windows", why: "Carbon monoxide kills people in the room above the garage.", condition: "generator" },
      { id: "p5", w: 4, text: "Carbon monoxide alarm on every level with a bedroom", why: "Boilers, stoves and generators all produce it, and it is odourless." },
      { id: "p6", w: 2, text: "Spare batteries in the sizes the flashlights use", why: "A drawer of the wrong batteries is not a plan." }
    ]
  },
  {
    id: "health", label: "Health", weight: 20,
    items: [
      { id: "m1", w: 4, text: "7 days of prescriptions at home", why: "Pharmacies close and roads ice over exactly when refills are due." },
      { id: "m2", w: 2, text: "First-aid kit and a working thermometer", why: "Fever and hypothermia are decided by a number." },
      { id: "m3", w: 4, text: "Backup power or a relocation plan for medical equipment", why: "A device with a 4-hour battery needs a destination, not a hope.", condition: "medical" },
      { id: "m4", w: 3, text: "A named person who checks on the household's oldest member daily", why: "Isolation is the strongest predictor of harm in a cold snap.", condition: "elderly" },
      { id: "m5", w: 2, text: "Warm layers, hats and blankets for every person, kept together", why: "Layering buys hours of safe time without heat." },
      { id: "m6", w: 2, text: "We know the signs of hypothermia and frostbite", why: "Confusion is a symptom, so the person affected will not notice." },
      { id: "m7", w: 3, text: "Infants sleep in a room that stays above 16 °C, with a plan if it drops", why: "Small bodies lose heat fast and cannot say so.", condition: "infant" }
    ]
  },
  {
    id: "comms", label: "Comms", weight: 8,
    items: [
      { id: "c1", w: 3, text: "Emergency numbers written on paper, not only in a phone", why: "A dead phone is the first casualty of an outage." },
      { id: "c2", w: 2, text: "An out-of-area contact and a meeting point agreed with everyone", why: "Local networks jam; long-distance lines often still work." },
      { id: "c3", w: 2, text: "Neighbours' numbers, and at least one neighbour who has ours", why: "The nearest help is 30 m away." }
    ]
  },
  {
    id: "docs", label: "Documents & travel", weight: 7,
    items: [
      { id: "d1", w: 3, text: "Copies of IDs, insurance and prescriptions in a waterproof bag", why: "Claims and hospital visits both need paperwork you cannot fetch." },
      { id: "d2", w: 3, text: "Winter tyres or chains, scraper, blanket and jump cables in the car", why: "Being stranded is the most common way people meet winter.", condition: "car" },
      { id: "d3", w: 2, text: "Cash in small bills", why: "Card terminals fail with the power; cash does not." },
      { id: "d4", w: 2, text: "Shovel and grit or sand by the door", why: "A cleared path is what lets help reach you." }
    ]
  }
];

/* Household water is counted, not guessed: 4 L per person per day for 3 days,
   plus 1 L per pet per day, plus 1 L per infant for sterilising. */
const KIT_RULES = [
  { id: "water", label: "Drinking water", unit: "L", per: "4 L × person × 3 days", fn: h => (h.adults + h.children + h.elderly + (h.infants || 0)) * 12, note: "Infant counts as a person; add 1 L for sterilising." },
  { id: "food", label: "No-cook food", unit: "kWh-free meals", per: "3 meals × 3 days × person", fn: h => (h.adults + h.children + h.elderly) * 9, note: "Infants: formula for 3 days instead." },
  { id: "batteries", label: "AA batteries", unit: "cells", per: "4 per flashlight", fn: h => 4 * Math.max(2, h.adults) },
  { id: "cash", label: "Cash", unit: "local", per: "3 days of small expenses", fn: () => 3, fmt: () => "3 days' worth in small notes" },
  { id: "petfood", label: "Pet food", unit: "days", per: "3 days", fn: h => (h.pets ? 3 : 0) },
  { id: "ice", label: "Ice packs", unit: "packs", per: "1 per 10 L of fridge space", fn: () => 4 }
];

const PLAYBOOKS = {
  heat: {
    label: "Heat outage",
    intro: "The boiler or district heat has stopped. Work down the list in order — the first hour is about stopping damage, not staying warm.",
    steps: [
      { at: 0, title: "Check whether it is only you", detail: "Ask a neighbour, or look at the utility's outage map on a phone. If the whole building or street is out, skip to the shut-off step and call the utility's emergency line.", why: "If it is only your house, it is usually the boiler, and it can often be reset in a minute." },
      { at: 5, title: "Reset the boiler once", detail: "Find the reset button or the low-pressure fault code. Press reset once and listen for the pump. If it locks out again, stop — do not keep resetting.", why: "Repeated resets flood the combustion chamber with fuel." },
      { at: 15, title: "Close off the rooms you are not using", detail: "Shut doors to bedrooms, bathrooms and the garage. Roll a towel along the bottom of exterior doors. Pick one room to live in.", why: "Heating one small room with bodies, blankets and sunlight adds hours before pipes are at risk." },
      { at: 20, title: "Check the vulnerable first", detail: "Call or knock on anyone over 70, anyone living alone, and anyone with a baby or a medical device. Do it in person if you can.", why: "Hypothermia in the home starts with confusion, so the people at risk stop calling for help — and they need to hear from you before the night deepens." },
      { at: 30, title: "Locate the main water shut-off", detail: "Find it now, before you need it. Turn the valve a quarter turn and back so you know it moves.", why: "If a pipe splits at 3 a.m., you have minutes to stop the flow." },
      { at: 60, title: "Charge everything and fill containers", detail: "Charge phones and power banks, fill the bathtub and any large pots if the water is still running. Note the indoor temperature in your coldest room.", why: "Water pressure can drop when the utility loses power, and you cannot count on it coming back." },
      { at: 180, title: "Set the drip", detail: "If the forecast stays below −5 °C, open the taps on exterior walls to a pencil-lead stream. Open cabinet doors under sinks on outside walls.", why: "Moving water freezes far more slowly than still water, and warm room air reaches the pipes." },
      { at: 360, title: "Re-read the temperature", detail: "If the coldest room is below 12 °C and falling, move to the next step of your plan: a warm room at a neighbour's, a shelter, or a hotel.", why: "You want to leave on your own terms, in daylight, not at 2 a.m. with a frozen car." },
      { at: 720, title: "Decide: ride it out or winterise", detail: "Staying? Keep one room above 10 °C, keep taps dripping, and keep people off the floor. Going? Shut the main water valve, open the lowest tap, and drain the system before you leave.", why: "An empty pipe cannot burst, and a burst pipe is the expensive part of an outage." }
    ]
  },
  power: {
    label: "Power outage",
    intro: "The grid is down. The house is still warm — the job is to keep it that way and keep the fridge, the phones and the air safe.",
    steps: [
      { at: 0, title: "Check the breaker, then report it", detail: "Look for a tripped main breaker. If the street is dark too, report the outage on the utility's line and note the time.", why: "Reporting starts the clock on the repair, and the time matters if you later need to claim." },
      { at: 10, title: "Turn off appliances you want back on later", detail: "Switch off the stove, the oven and the boiler at the wall. Leave one lamp on so you know when power returns.", why: "A surge when power returns can trip everything again, or start a fire on a hot plate left on." },
      { at: 15, title: "Keep the fridge and freezer shut", detail: "Write the time on a note. A closed fridge holds temperature for about 4 hours, a full freezer about 48.", why: "Every opening costs about 20 minutes of safe storage." },
      { at: 30, title: "Light with flashlights, not candles", detail: "Put one flashlight per room and a headlamp by the door. Candles are how outages turn into house fires.", why: "Open flame plus a draught plus sleepy people is the classic winter fire." },
      { at: 120, title: "Warm one room, not the house", detail: "Close doors, hang blankets over doorways, gather everyone in one room. Put rugs down: cold comes up through the floor.", why: "Concentrating people and heat in one space is far more effective than heating the whole house." },
      { at: 240, title: "Move food before it turns", detail: "If the outage will pass 4 hours, move meat and dairy together into the coldest spot or a cooler with ice packs. Do not open the freezer to check.", why: "Grouping food keeps the cold mass together and buys a full extra day." },
      { at: 720, title: "Ration the power banks", detail: "Airplane mode, low-power mode, one phone on at a time. Keep one bank untouched as the emergency reserve.", why: "The phone is your link to help; the bank is the phone's fuel." },
      { at: 1440, title: "If you run a generator, move it out", detail: "Outside only, at least 6 m from doors and windows, never in a garage or on a balcony. Check the CO alarm works.", why: "Carbon monoxide is odourless and spreads back into the house through the smallest opening." }
    ]
  }
};

const SHELL_TAU = {
  apartment: { tau: 90, label: "apartment with neighbours on both sides" },
  detached: { tau: 40, label: "detached house, recently insulated" },
  old: { tau: 22, label: "older house with thin walls" },
  cabin: { tau: 10, label: "cabin, mobile home or single room" }
};

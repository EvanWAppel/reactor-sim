// Everything the page says and every scripted run, kept apart from the physics (models.js) and drawings (plants.js).
// A script step is { t: sim seconds, say, do(s, L, log, F), over: { lever: value }, sec } where over ramps levers across sec.
const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
const deg = x => Math.round(x).toLocaleString('en') + ' °C';
const num = (x, d = 0) => (+x).toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });
const signed = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(Math.abs(x) < 10 ? 2 : 0);
const act = (id, n) => (s, L, log, F) => M[id].acts[n](s, L, log, F);
const at0 = (h, m) => (h - 14) * 3600 + (m - 30) * 60; // Fukushima clock, from 14:30
const H = 3600;

const R = {};

/* ================= Three Mile Island ================= */
const tmiScript = [
  { t: 2, say: 'Three Mile Island Unit 2 is running at 97% power, a little before 4 a.m. Water under high pressure carries heat from the core to the steam generators.' },
  { t: 37, do: act('tmi', 'loseFeed'), say: 'The feedwater pumps trip. The steam generators lose their water supply, so heat stops leaving the reactor. The emergency pumps start, but valves left closed after a test block them.' },
  { t: 80, say: 'The reactor has shut itself down, as designed. The relief valve was told to close and has stuck open. The panel light only reports the command, so it shows the valve as shut.' },
  { t: 320, do: (s, L) => { if (L.hpi) L.hpi = 9; }, say: 'Emergency cooling came on by itself. The operators see the pressurizer filling, fear it will go completely full, and cut the emergency water to a trickle.' },
  { t: 500, do: (s, L) => { L.feed = 12; }, say: 'Someone finds the closed emergency feedwater valves and opens them. The steam generators recover, but the reactor is still losing water through the relief valve.' },
  { t: 3000, say: 'Alarms are sounding by the hundred. The pressurizer still reads full. It reads full because steam elsewhere is pushing water into it.' },
  { t: 6000, do: (s, L) => { L.pumps = 0; }, say: 'The coolant pumps are shaking as they push steam and water together. The operators switch them off to save them. Steam and water separate, and the core starts to dry out.' },
  { t: 7600, say: 'The core is uncovered. Temperature readings have gone off the top of the scale, and people doubt the readings.' },
  { t: 142 * 60, do: (s, L) => { L.block = 0; }, say: '6:22 a.m. A fresh pair of eyes suspects the relief valve and closes the backup valve below it. The leak stops after more than two hours.' },
  { t: 200 * 60, do: (s, L) => { L.hpi = 100; }, say: 'Emergency water goes back to full flow and covers the core. In 1979 stable cooling took until that evening.' },
];
R.tmi = {
  tab: 'Three Mile Island', kind: 'Pressurized water reactor', year: '1979', place: 'Pennsylvania, USA', slug: 'three-mile-island', end: 225 * 60,
  title: 'The valve that said it was shut',
  replay: 'Replay 28 March 1979', script: tmiScript,
  key: { t: 318, label: 'Take over at 04:05', ask: 'Your turn. Emergency cooling is running. The panel says the relief valve is shut and the pressurizer is nearly full. Pressure keeps falling. What do you do with the emergency water, and do you trust that light?' },
  levers: [
    { k: 'rods', label: 'Control rods withdrawn', min: 0, max: 100, unit: '%', hint: 'Out makes more power, in makes less' },
    { k: 'pumps', label: 'Reactor coolant pumps', min: 0, max: 100, unit: '%', hint: 'Move heat from the core to the steam generators' },
    { k: 'feed', label: 'Feedwater to steam generators', min: 0, max: 100, unit: '%', hint: 'Takes the heat out of the reactor building' },
    { k: 'hpi', label: 'Emergency core cooling', min: 0, max: 100, unit: '%', hint: 'Pumps cold water straight into the reactor' },
    { k: 'block', label: 'Backup valve below the relief valve', on: 'Open', off: 'Closed', toggle: 1 },
  ],
  acts: [['loseFeed', 'Fail the feedwater pumps'], ['scram', 'Trip the reactor']],
  fixes: [
    ['autoblock', 'Backup valve closes itself', 'If pressure keeps falling after the relief valve should have shut'],
    ['interlock', 'Emergency cooling cannot be cut early', 'Locked on while the water is close to boiling'],
  ],
  gauges: s => [
    ['Relief valve', s.porv && s.stuck !== 2 ? 'Open' : 'Shut', s.porv ? (s.leak > 0 ? 'Open, losing water' : 'Open, but backup valve is shut') : 'Shut', s.stuck === 2 && s.leak > 0],
    ['Water', `Pressurizer ${pct(s.lvl / 100)} full`, `Reactor holds ${pct(Math.min(s.M, 1))} of its water`, s.lvl > 75 && s.M < 0.9],
    ['Core covered', 'No gauge for this', pct(s.cov), s.cov < 0.97],
    ['Hottest fuel', s.Tf > 1000 && s.trip ? 'Off the scale, doubted' : 'Normal', deg(s.Tf), s.Tf > 1000 && s.trip > 0],
    ['Pressure', `${num(s.p)} bar`, `${num(s.p)} bar`, false],
  ],
  trends: [
    { label: 'Water in the reactor', f: s => s.M * 100, min: 0, max: 110, fmt: v => num(v) + '%' },
    { label: 'Pressure', f: s => s.p, min: 0, max: 180, fmt: v => num(v) + ' bar' },
    { label: 'Fuel temperature', f: s => s.Tf, min: 0, max: 2800, fmt: deg, mark: 1200, markLabel: 'cladding fails' },
  ],
  balance: { title: 'Water in, water out', rows: (s, L) => {
    const i = L.hpi / 100 * 0.0165 * 230, o = s.leak * 60 * 230;
    return [['Emergency cooling', i / 4.2, `+${num(i, 1)} t/min`], ['Leak', -o / 4.2, `−${num(o, 1)} t/min`], ['Heat made', Math.min(1, s.made * (s.trip ? 20 : 1)), pct(s.made, 1)], ['Heat carried off', -Math.min(1, s.gone * (s.trip ? 20 : 1)), pct(s.gone, 1)]];
  }, note: 'Heat is a share of full power. After a trip the heat bars are drawn 20 times longer so you can see them.' },
  tries: [
    { label: 'Leave emergency cooling alone', say: 'The same stuck valve, but nobody cuts the emergency water. It pours in faster than the valve lets it out, and the core stays covered.', script: tmiScript.slice(1, 3), more: [{ t: 500, do: (s, L) => { L.feed = 12; } }] },
    { label: 'Close the backup valve after 20 minutes', say: 'At the Davis-Besse plant 18 months earlier the crew met the same fault and caught it in about 20 minutes.', script: tmiScript.slice(1, 5), more: [{ t: 1240, do: (s, L) => { L.block = 0; L.hpi = 60; }, say: 'The backup valve is closed and the water is topped up. The plant recovers with an intact core.' }] },
    { label: 'Slow the coolant pumps at full power', say: 'With less flow the water leaves hotter. Hotter water is a poorer moderator, so power falls by itself. This feedback is what makes the design stable.', script: [{ t: 20, over: { pumps: 55 }, sec: 40 }] },
  ],
  path: ['Fuel heats water', 'Pressure stops it boiling', 'Steam generators make steam in a second loop', 'Turbine makes electricity', 'Cooling tower rejects the rest'],
  works: [
    ['Two separate loops', 'Water in the first loop is held near 155 bar, so it stays liquid above 300 °C. It heats a second loop through metal tubes. Water that has touched the core never reaches the turbine.'],
    ['It steadies itself', 'The same water slows the neutrons that keep the reaction going. If it gets hotter or boils, fewer neutrons are slowed and power drops.'],
    ['It never fully switches off', 'After shutdown, radioactive decay still makes about 6% of full power at first and about 1% after a couple of hours. Cooling has to continue for days.'],
  ],
  chain: [
    ['Before', 'org', 'A nearly identical stuck valve had been caught at Davis-Besse 18 months earlier. The warning did not reach this crew.'],
    ['Before', 'people', 'Emergency feedwater valves were left closed, probably after a test two days earlier.'],
    ['04:00', 'design', 'The relief valve sticks open. Its light shows what the valve was told to do, not what it did.'],
    ['Minutes later', 'people', 'Emergency cooling is throttled, because training stressed never letting the pressurizer fill.'],
    ['For 2 hours', 'design', 'No instrument shows the water level in the core, and hundreds of alarms arrive with no order of importance.'],
    ['06:22', 'people', 'The backup valve is closed. At least 45% of the core has melted or will melt.'],
  ],
  cost: 'The containment held. The NRC puts the average dose to nearby residents at about 1 millirem and found no detectable health effects. The reactor was lost.',
  lesson: 'Show the state of the thing, not the command you sent it.',
  lessonText: 'The operators made reasonable choices from false information. A status light wired to the command is the same mistake as a program that prints "saved" before checking the disk. After 1979 plants gained direct valve position and water level readings, better training simulators and a body for sharing near misses.',
};

/* ================= Chernobyl ================= */
const cheScript = [
  { t: 2, say: 'It is the night of 25 April 1986. Chernobyl Unit 4 is at half power for a turbine test. The grid controller has just let the delayed shutdown resume, and a night shift is about to inherit the test.' },
  { t: 90, do: (s, L) => { L.target = 700; }, say: 'Power comes down toward 700 megawatts, the level planned for the test. Xenon, a fission product that absorbs neutrons, starts to build up because less of it is being burned away.' },
  { t: 4680, do: (s, L) => { L.target = 30; }, say: 'During a change of control mode power falls to 30 megawatts. Whether that was operator error or a faulty regulator is still disputed.' },
  { t: 5350, do: (s, L) => { L.target = 200; }, say: 'The crew decides to go on. To fight the xenon they pull out nearly all the control rods. Power crawls back to 200 megawatts, far below plan and in the range where this reactor is unstable.' },
  { t: 6780, over: { pumps: 115 }, sec: 240, say: 'Two more coolant pumps start, for the test. Extra water means less steam. In this reactor less steam means less power, so more rods come out to compensate.' },
  { t: 7600, say: 'Fewer than 15 rods are left in the core. The rules set 15 as the minimum, but the control room has no live display of it and nobody was told why it matters.' },
  { t: 7984, do: act('rbmk', 'test'), say: '01:23:04. The test begins. Pumps powered by the coasting turbine slow down. Water flow drops and steam begins to form.' },
  { t: 8020, do: act('rbmk', 'scram'), say: '01:23:40. The shutdown button is pressed. Every rod drives in, each with a graphite tip that goes first.' },
];
R.rbmk = {
  tab: 'Chernobyl', kind: 'RBMK graphite reactor', year: '1986', place: 'Soviet Ukraine', slug: 'chernobyl', end: 8060,
  title: 'The shutdown button that added power',
  replay: 'Replay 26 April 1986', script: cheScript,
  key: { t: 7980, label: 'Take over at 01:23', ask: 'Your turn. Power is steady at 200 megawatts and almost every rod is out. You can start the test, press AZ-5, push rods back in with the slider, or walk away from the test and wait. Try to shut down without a surge.' },
  levers: [
    { k: 'target', label: 'Power the regulator aims for', min: 0, max: 3200, step: 10, unit: ' MW', hint: 'The regulator moves rods to reach it' },
    { k: 'rods', label: 'Rods left in the core', min: 0, max: 90, unit: '', hint: 'Moving this yourself switches the regulator off' },
    { k: 'pumps', label: 'Coolant pumps', min: 20, max: 120, unit: '%', hint: 'Less flow means more steam in the channels' },
    { k: 'auto', label: 'Automatic power regulator', on: 'On', off: 'Off', toggle: 1 },
  ],
  acts: [['test', 'Start the turbine test'], ['scram', 'Press AZ-5']],
  fixes: [
    ['tips', 'Redesigned control rods', 'No water below the tips, and 12 seconds to insert instead of 18'],
    ['lowvoid', 'Less reactivity from steam', 'Higher enrichment and extra absorbers in the core'],
    ['interlock', 'Early automatic shutdown', 'Trips before too few rods are left. Our simplification of the stricter rod limits'],
  ],
  gauges: (s, L) => [
    ['Power', `${num(s.n * 3200)} MW`, `${num(s.n * 3200)} MW`, false],
    ['Rods left in the core', 'Not on the panel', `${num(L.rods)}, minimum 15`, L.rods < 15],
    ['Xenon', 'Not shown', `${pct(s.X)} of full-power level`, s.X > 0.93 && s.n < 0.2],
    ['Steam in the channels', 'Not shown', pct(s.v), s.n < 0.15 && s.v > 0.05],
    ['Effect of pressing AZ-5', 'Assumed to be safe', M.tipRisk(s, L) ? 'Adds power for seconds' : 'Cuts power at once', M.tipRisk(s, L)],
  ],
  trends: [
    { label: 'Power, each step is 10 times', f: s => Math.max(s.n * 3200, 1), min: 1, max: 1e6, log: 1, fmt: v => num(v) + ' MW', mark: 3200, markLabel: 'full power' },
    { label: 'Rods left in the core', f: (s, L) => L.rods, min: 0, max: 60, fmt: v => num(v), mark: 15, markLabel: 'minimum' },
    { label: 'Xenon', f: s => s.X * 100, min: 60, max: 130, fmt: v => num(v) + '%' },
  ],
  balance: { title: 'What pushes power up or down', rows: s => [['Rods', s.r.rods], ['Xenon', s.r.xenon], ['Steam', s.r.steam], ['Fuel temperature', s.r.heat], ['Graphite tips', s.r.tip], ['Total', s.rho]].map(([a, v]) => [a, Math.max(-1, Math.min(1, (v || 0) / 6)), signed(v || 0)]),
    note: 'Measured against the reactor at steady full power. The total sits at zero when power is steady. Above +1 the chain reaction runs away faster than any machine can respond.' },
  tries: [
    { label: 'Press AZ-5 at normal power', say: 'With plenty of rods already part-way in, the tips do not matter and the shutdown works. The flaw stays hidden in ordinary use.', script: [{ t: 300, do: act('rbmk', 'scram') }] },
    { label: 'Run the test at 700 MW, as planned', say: 'At the planned power more rods stay in the core. The same test and the same button end quietly.', script: [cheScript[1], { t: 2400, over: { pumps: 95 }, sec: 200 }, { t: 3000, do: act('rbmk', 'test'), say: 'The test starts at the planned power.' }, { t: 3036, do: act('rbmk', 'scram'), say: 'AZ-5 is pressed, as the plan required.' }] },
    { label: 'Put rods back before shutting down', say: 'From the last calm minute, power is brought down by feeding rods in gradually instead of all together.', script: [...cheScript.slice(1, 5), { t: 7900, do: (s, L) => { L.auto = 0; }, over: { rods: 34 }, sec: 160, say: 'Rods go in a few at a time. Power fades, and the core gets its brakes back.' }, { t: 8110, do: act('rbmk', 'scram'), say: 'AZ-5 is now safe to press.' }], end: 8140 },
  ],
  path: ['Fuel sits in 1,600 or so separate tubes', 'Water boils inside each tube', 'Drums separate the steam', 'Turbine makes electricity', 'Pumps return the water'],
  works: [
    ['Graphite does the slowing', 'A huge block of graphite slows the neutrons. The water only cools, and it also absorbs some neutrons. Fuel can be swapped while the reactor runs.'],
    ['Steam works the wrong way', 'When water turns to steam it stops absorbing neutrons but the graphite keeps slowing them, so power rises. At high power the hot fuel cancels this out. At low power it does not.'],
    ['Rods are both throttle and brake', 'Rods part-way into the core can stop a surge quickly. Rods that are fully out need many seconds to do anything useful, so a minimum number must always stay in.'],
  ],
  chain: [
    ['1983', 'org', 'Tests at the Ignalina plant show that rods entering from fully out can add power. The finding circulates, but no limits are imposed.'],
    ['25 April', 'org', 'The grid asks for a delay, so a crew that had not prepared for the test inherits it.'],
    ['00:28', 'people', 'Power falls to about 30 MW. The crew raises it instead of stopping the test.'],
    ['01:00', 'people', 'Rods come out past the permitted limit, without a live display to show it.'],
    ['01:23:04', 'design', 'Pumps slow, water boils, and steam adds power.'],
    ['01:23:40', 'design', 'The emergency shutdown itself adds power at the bottom of the core. The reactor explodes within seconds.'],
  ],
  cost: 'Two workers died that night and 28 more died of radiation sickness within months. Towns were evacuated and fallout crossed Europe. Estimates of later cancer deaths vary widely.',
  lesson: 'The emergency stop must be safe in every state, above all the worst one.',
  lessonText: 'The first Soviet account blamed the operators. The 1992 IAEA review, INSAG-7, moved much of the weight to the design and to a system that knew about the flaw and did not tell the people running it. If a hazard is known, the people exposed to it need to know too.',
};
M.tipRisk = (s, L) => !s.scram && !F_.tips && L.rods < 22 && !F_.lowvoid;

/* ================= Fukushima ================= */
const fukScript = [
  { t: 5, say: 'Fukushima Daiichi Unit 1, the afternoon of 11 March 2011. Water boils in the core and the steam drives the turbine directly.' },
  { t: at0(14, 46), do: act('bwr', 'quake'), say: '14:46. The earthquake cuts the power lines. The reactor shuts down and the diesel generators start. So far everything works.' },
  { t: at0(14, 52), do: (s, L) => { L.ic = 1; }, say: 'The isolation condenser starts. It is a tank of water that cools the reactor with no pumps at all.' },
  { t: at0(15, 3), do: (s, L) => { L.ic = 0; }, say: 'It cools faster than the rules allow, so operators switch it off and on by hand. At the wrong moment it happens to be off.' },
  { t: at0(15, 37), do: act('bwr', 'wave'), say: 'About 50 minutes after the quake a wave of around 14 metres arrives. The site was designed for 5.7. Generators, switchgear and batteries flood, and the control room goes dark.' },
  { t: at0(18, 20), say: 'The operators cannot see the water level and cannot tell whether the condenser is working. Managers offsite believe that it is.' },
  { t: at0(21, 30), say: 'A gauge brought back to life with car batteries says the core is still covered. It is wrong. The fuel is bare and heating.' },
  { t: at0(29, 50), do: (s, L) => { L.inject = 40; }, say: 'Before dawn, fire engines begin pumping in fresh water. By now the core has melted through the vessel.' },
  { t: at0(38, 30), do: (s, L) => { L.vent = 1; }, say: 'Workers finally open the vent by hand, in the dark and in high radiation. Pressure drops, but hydrogen reaches the building.' },
  { t: at0(43, 4), do: (s, L) => { L.inject = 100; }, say: 'Seawater goes in. The plant manager keeps it flowing in spite of an order to stop.' },
];
R.bwr = {
  tab: 'Fukushima', kind: 'Boiling water reactor', year: '2011', place: 'Ōkuma, Japan', slug: 'fukushima', end: at0(44, 0), day: ['11 Mar', '12 Mar', '13 Mar'],
  title: 'Every backup in the same basement',
  replay: 'Replay 11 March 2011', script: fukScript,
  key: { t: at0(15, 42), label: 'Take over at 15:42', ask: 'Your turn. The lights are out and nothing electric works. Fire engines can add water, but only when the reactor pressure is low. The relief valve lowers pressure and also loses water. You have about two hours before the fuel is bare.' },
  levers: [
    { k: 'rods', label: 'Control rods withdrawn', min: 0, max: 100, unit: '%', hint: 'They enter from below in this design' },
    { k: 'recirc', label: 'Recirculation pumps', min: 0, max: 100, unit: '%', hint: 'More flow sweeps out steam and raises power' },
    { k: 'ic', label: 'Passive cooling (isolation condenser)', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'relief', label: 'Reactor relief valve', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'inject', label: 'Fire engine water', min: 0, max: 100, unit: '%', hint: 'Works only below about 9 bar' },
    { k: 'vent', label: 'Containment vent', on: 'Open', off: 'Closed', toggle: 1 },
    { k: 'wave', label: 'Tsunami height', min: 0, max: 20, step: 0.5, unit: ' m', hint: 'Set it before the wave arrives' },
    { k: 'wall', label: 'Sea defence height', min: 5.7, max: 20, step: 0.1, unit: ' m', hint: 'The buildings stand 10 m above the sea' },
  ],
  acts: [['quake', 'Earthquake'], ['wave', 'Tsunami'], ['scram', 'Shut down']],
  fixes: [
    ['high', 'Generators and batteries on high ground', 'Backups that one flood cannot reach'],
    ['failopen', 'Passive cooling opens when power is lost', 'It failed closed in 2011'],
    ['vent', 'Filtered vent and hydrogen removal', 'Lets pressure out without filling the building with gas'],
  ],
  gauges: (s, L) => {
    const dark = !s.dc, late = dark && s.t - s.tw > 5.5 * H;
    return [
      ['Water above the fuel', dark ? (late ? 'Covered' : 'No reading') : pct(Math.max(0, (s.L - 0.5) * 2)), s.L >= 0.5 ? `Covered, ${pct(Math.min(1, (s.L - 0.5) * 2))} of normal` : `${pct(1 - s.L * 2)} of the fuel is bare`, dark && s.L < 0.5],
      ['Passive cooling', dark ? 'Lamps out' : L.ic ? 'Open' : 'Closed', L.ic ? (s.icw > 0.01 ? 'Open and working' : 'Open but dry') : 'Closed', dark && !L.ic],
      ['Reactor pressure', dark ? 'No reading' : `${num(s.p)} bar`, `${num(s.p)} bar`, dark],
      ['Containment pressure', dark && !late ? 'No reading' : `${num(s.pc, 1)} bar`, `${num(s.pc, 1)} bar, designed for 5`, s.pc > 5.3],
      ['Hydrogen in the building', 'Not measured', s.boom ? 'Exploded' : s.bh2 > 0.02 ? `${pct(Math.min(1, s.bh2))} of the way to exploding` : 'None', s.bh2 > 0.02],
    ];
  },
  trends: [
    { label: 'Water level', f: s => s.L * 100, min: 0, max: 110, fmt: v => num(v) + '%', mark: 50, markLabel: 'top of fuel' },
    { label: 'Containment pressure', f: s => s.pc, min: 0, max: 10, fmt: v => num(v, 1) + ' bar', mark: 5.3, markLabel: 'design limit' },
    { label: 'Fuel temperature', f: s => s.Tf, min: 0, max: 2800, fmt: deg, mark: 1200, markLabel: 'cladding fails' },
  ],
  balance: { title: 'Heat made, heat carried off', rows: s => { const k = s.trip ? 40 : 1; return [['Heat made', Math.min(1, s.made * k), pct(s.made, s.trip ? 2 : 0)], ['Heat carried off', -Math.min(1, s.gone * k), pct(s.gone, s.trip ? 2 : 0)]]; },
    note: 'A share of full power. After shutdown the bars are drawn 40 times longer. One percent of this reactor is still about 14 megawatts.' },
  tries: [
    { label: 'Build a 15 m sea defence', say: 'The same quake and the same wave, with a higher wall. The generators keep running and the plant cools down.', set: { wall: 15 }, script: fukScript.slice(1, 5) },
    { label: 'Release pressure and add water at once', say: 'With the relief valve open and fire engines ready within half an hour, the core stays covered. In 2011 nobody was prepared to do this so quickly.', script: [...fukScript.slice(1, 5), { t: at0(16, 10), do: (s, L) => { L.relief = 1; L.inject = 100; }, say: 'The relief valve is opened and the fire engines start. The level dips, then recovers.' }, { t: at0(20, 0), do: (s, L) => { L.vent = 1; }, say: 'With the fuel intact, venting early releases mostly clean steam.' }] },
    { label: 'Slow the recirculation pumps', say: 'Less flow lets more steam build up in the core. Here steam lowers power, the opposite of Chernobyl.', script: [{ t: 200, over: { recirc: 30 }, sec: 300 }] },
  ],
  path: ['Fuel boils water', 'Steam goes straight to the turbine', 'Seawater condenses it', 'Pumps return the water', 'Backup power runs the pumps if the grid fails'],
  works: [
    ['One loop', 'There are no steam generators. Water boils in the core at about 70 bar and the steam spins the turbine directly. That is simpler, and it means the turbine side is slightly radioactive in use.'],
    ['Steam lowers power', 'The water slows the neutrons, so more steam means less power. Operators use this: pump speed works as a fine throttle.'],
    ['Cooling needs electricity', 'After shutdown, pumps must run for days. If the grid fails there are diesel generators, and behind them batteries. That defence works only if they do not all fail for the same reason.'],
  ],
  chain: [
    ['2008', 'org', 'An internal estimate gives a possible tsunami above 10 m. No prompt action follows.'],
    ['For decades', 'design', 'Generators, switchgear and batteries sit low in the buildings, so one flood takes them all.'],
    ['15:37', 'design', 'Loss of battery power makes the passive cooling valves close. The logic was written for a pipe break, not a blackout.'],
    ['That evening', 'people', 'Few on site have ever used the isolation condenser in earnest, and offsite managers assume it is running.'],
    ['Overnight', 'org', 'There is no practised plan for losing all power, so water and venting come many hours late.'],
    ['12 March, 15:36', 'design', 'Hydrogen leaks into the building and explodes. This also slows the work on the units next door.'],
  ],
  cost: 'Three reactors melted down and more than 100,000 people were evacuated. No one died of acute radiation sickness, but the evacuation itself cost many lives, mostly among the elderly.',
  lesson: 'Backups that share a weakness are one backup.',
  lessonText: 'The plant had spare generators and spare batteries. It did not have independence between them. Ask of every fallback: what single event takes this out together with the thing it protects? And choose the failure position on purpose, because "fail safe" depends on which failure you imagined.',
};

/* ================= Windscale ================= */
const winScript = [
  { t: 60, say: 'Windscale Pile 1, October 1957. Fans push air through a block of graphite holding the uranium, and the air leaves up a tall chimney. The pile made plutonium for weapons, not electricity.' },
  { t: 2 * H, over: { fans: 0, rods: 3 }, sec: 1200, say: '7 October. The graphite has stored up energy from neutron damage. To release it on purpose the crew stops the fans and warms the pile gently, for the ninth time.' },
  { t: 5.6 * H, do: (s, L) => { L.rods = 0; }, say: 'The release seems to start and then die away in parts of the pile. The instruments show some areas cooling.' },
  { t: 18 * H, do: (s, L) => { L.rods = 6.5; }, say: '8 October. The crew heats the pile a second time. The thermocouples sit where the pile is hottest in normal running, which is not where it is hottest now.' },
  { t: 24 * H, do: (s, L) => { L.rods = 0; }, say: 'The nuclear heating is switched off. Somewhere no instrument can see, fuel has burst and begun to burn.' },
  { t: 59.5 * H, over: { fans: 20 }, sec: 1800, say: '10 October. Temperatures refuse to fall, so the crew does the usual thing and adds cooling air. The air feeds the fire.' },
  { t: 71.5 * H, do: (s, L) => { L.fans = 100; }, say: 'Someone looks into the pile and sees channels glowing red. The fans go to full in the hope of cooling them. It makes things worse.' },
  { t: 88 * H, do: (s, L) => { L.water = 1; }, say: '11 October. Carbon dioxide has failed. The crew turns fire hoses on the core, knowing that water on burning metal might explode. On its own it does not put the fire out.' },
  { t: 89.2 * H, do: (s, L) => { L.damper = 0; L.fans = 0; }, say: 'They shut off all the air. With nothing to breathe, the fire finally dies.' },
];
R.pile = {
  tab: 'Windscale', kind: 'Air-cooled graphite pile', year: '1957', place: 'Cumberland, England', slug: 'windscale', end: 97 * H, day: ['7 Oct', '8 Oct', '9 Oct', '10 Oct', '11 Oct', '12 Oct'],
  title: 'Cooling air that fed the fire',
  replay: 'Replay 7 to 11 October 1957', script: winScript,
  key: { t: 71 * H, label: 'Take over at the fire', ask: 'Your turn. Channels in the middle of the pile are burning. You have fans, dampers and fire hoses. Which of them helps?' },
  levers: [
    { k: 'rods', label: 'Nuclear heating', min: 0, max: 100, step: 0.5, unit: '%', hint: 'Normal running is 100%. An anneal uses about 3%' },
    { k: 'fans', label: 'Cooling fans', min: 0, max: 100, unit: '%', hint: 'Cool the pile, and feed any fire' },
    { k: 'damper', label: 'Air dampers', on: 'Open', off: 'Shut', toggle: 1 },
    { k: 'water', label: 'Fire hoses', on: 'On', off: 'Off', toggle: 1 },
  ],
  acts: [['scram', 'Stop nuclear heating']],
  fixes: [
    ['nofilter', 'Take away the chimney filters', 'They were nearly left out as an expensive afterthought. See what they caught'],
    ['co2', 'Cool with carbon dioxide', 'A sealed gas loop, as in the reactors that came next. Nothing can burn'],
  ],
  gauges: s => [
    ['Pile temperature', deg(s.T), `Hot spot ${deg(s.Th)}`, s.Th - s.T > 60],
    ['Stored energy', 'Not measured', `${pct((s.W + s.Wh) / 2)} left`, s.W > 0.05 && s.rel > 0.05],
    ['Fire', s.fire > 0.22 ? 'Seen by eye' : 'No sign', s.lit ? `${pct(Math.min(1, s.fire * 0.12 + 0.002), 1)} of channels` : s.out ? 'Out' : 'None', !!s.lit && s.fire <= 0.22],
    ['Chimney radiation', s.fire > 0.1 ? 'Rising' : 'Normal', s.rad < 0.001 ? 'Nothing escaping' : `${num(s.rad * 440)} TBq of iodine and ${F_.nofilter ? 'all' : '5%'} of the dust released`, s.fire > 0.1],
  ],
  trends: [
    { label: 'What the instruments say', f: s => s.T, min: 0, max: 1500, fmt: deg },
    { label: 'The hottest channel', f: s => s.Th, min: 0, max: 1500, fmt: deg, mark: 415, markLabel: 'fuel starts to burn' },
    { label: 'Size of the fire', f: s => s.fire * 100, min: 0, max: 100, fmt: v => num(v) + '%' },
  ],
  balance: { title: 'Heat in, heat out', rows: s => { const k = Math.max(s.made, s.gone, 40); return [['Heating', s.made / k, `${num(s.made)} °C/h`], ['Cooling', -s.gone / k, `${num(s.gone)} °C/h`]]; },
    note: 'How fast the whole block would warm up or cool down from each effect alone.' },
  tries: [
    { label: 'Anneal once, gently, then stop', say: 'Warm the pile until the release starts, then let it finish by itself. The energy goes and nothing burns.', script: [winScript[1], { t: 8 * H, do: (s, L) => { L.rods = 0; }, say: 'Heating stops while the release carries itself along.' }, { t: 30 * H, over: { fans: 100 }, sec: 1800, say: 'The stored energy is gone, so the fans can cool the pile safely.' }], end: 40 * H },
    { label: 'Shut the air off at first sight of fire', say: 'The dampers close as soon as the glow is seen, instead of turning the fans up. The release is a small part of what it was.', script: [...winScript.slice(1, 6), { t: 71.5 * H, do: (s, L) => { L.fans = 0; L.damper = 0; L.water = 1; }, say: 'Fans off, dampers shut, hoses on.' }] },
    { label: 'Fight it with more air', say: 'Fans at full from the first sign of trouble. Every extra breath of air makes more heat than it carries away.', script: [...winScript.slice(1, 5), { t: 34 * H, do: (s, L) => { L.fans = 100; }, say: 'Fans to full.' }] },
  ],
  path: ['Fans push in outside air', 'Air passes the fuel in open channels', 'Chimney carries the hot air away', 'Filters catch dust at the top', 'Fuel is pushed out the back for its plutonium'],
  works: [
    ['Simple and open', 'Uranium cartridges lie in horizontal channels through graphite. Air passes over them once and goes back outside. There is no sealed loop between the fuel and the sky.'],
    ['Graphite stores energy', 'Neutrons knock carbon atoms out of place. The strained graphite holds that energy until it is warmed, and then lets it go as heat. This is called Wigner energy, and it was barely understood when the piles were built.'],
    ['Annealing drains it', 'Every so often the pile is warmed on purpose so the energy leaves in a controlled way. The procedure was improvised on a machine that was never designed for it.'],
  ],
  chain: [
    ['Before', 'org', 'Pressure for bomb material brings hotter running, trimmed cartridge fins and flammable new loads. Staff warnings are set aside.'],
    ['Before', 'design', 'Air cools the core directly, so any fire is supplied with oxygen and open to the chimney.'],
    ['8 October', 'design', 'Thermocouples sit in positions chosen for normal running and miss the hot spot.'],
    ['8 October', 'people', 'A second nuclear heating is applied, in the words of the inquiry, "too soon and too rapidly".'],
    ['10 October', 'people', 'More air is added to bring the temperature down. It does the opposite.'],
    ['In time', 'design', 'Filters that John Cockcroft had insisted on, mocked as a folly, trap about 95% of the radioactive dust.'],
  ],
  cost: 'About 740 TBq of iodine-131 escaped, and milk from about 500 square kilometres was poured away. A 1988 official estimate was about 100 eventual fatal cancers. Blame first fell on staff, and the design background was kept quiet.',
  lesson: 'Check that your usual fix still helps outside the usual conditions.',
  lessonText: 'Air was the cure for a hot pile every day until the pile caught fire. Then the same lever did harm. The filters teach the other half: a safeguard added against an unlikely event looked wasteful until the one week it was needed.',
};

/* ================= SL-1 ================= */
const slScript = [
  { t: 0.5, say: 'SL-1, a small Army reactor in Idaho, on the evening of 3 January 1961. It has been shut down for the holidays. Three men are reconnecting the control rod drives by hand.' },
  { t: 12, over: { rod: 4 }, sec: 3, say: 'The job needs the centre rod lifted about 4 inches. The reactor stays firmly off at that height.' },
  { t: 26, do: act('sl1', 'yank'), say: 'At 9:01 p.m. the rod comes up about 20 inches. Why is not known. Rods in this reactor had been sticking for weeks.' },
];
R.sl1 = {
  tab: 'SL-1', kind: 'Small boiling water reactor', year: '1961', place: 'Idaho, USA', slug: 'sl-1', end: 27.8,
  title: 'One rod, lifted by hand',
  replay: 'Replay 3 January 1961', script: slScript,
  key: { t: 16, label: 'Take over the rod', ask: 'Your turn. The rod is raised 4 inches for the job. Lift it slowly and find where the chain reaction starts. Then try the same height quickly.' },
  normal: { rod: 17.25 },
  levers: [
    { k: 'rod', label: 'Centre rod height', min: 0, max: 24, step: 0.05, unit: ' in', hint: 'The job needs 4 inches. It became critical near 17' },
    { k: 'speed', label: 'Lifting speed', min: 0.5, max: 90, step: 0.5, unit: ' in/s', hint: 'A motor drive is slow. An arm is not' },
    { k: 'boron', label: 'Boron strips remaining', min: 80, max: 100, unit: '%', hint: 'They absorb neutrons. In SL-1 they were flaking off' },
  ],
  acts: [['yank', 'Pull the rod 20 inches'], ['scram', 'Drop the rod']],
  fixes: [
    ['share', 'No single rod is enough', 'The one stuck rod rule: the reactor stays off with any one rod fully out'],
    ['stop', 'A mechanical stop at 5 inches', 'The rod cannot be lifted further by hand'],
  ],
  gauges: s => [
    ['Rod height', s.normal ? `${num(s.z, 1)} in` : 'Judged by hand and eye', `${num(s.z, 1)} in`, !s.normal && s.z > 5],
    ['Power', s.n > 1e-3 ? fmtW(s.n) : 'Too low to notice', fmtW(s.n), false],
    ['Distance to critical', 'Not shown', s.rho < 0 ? `${signed(s.rho)} dollars` : s.rho > 1 ? 'Far beyond' : 'Critical', s.rho > 0 && s.n < 1e-3],
    ['Heat in the core', 'Not shown', `${num(s.E, 1)} MJ`, s.E > 30],
  ],
  trends: [
    { label: 'Rod height', f: s => s.z, min: 0, max: 24, fmt: v => num(v, 1) + ' in', mark: 16.7, markLabel: 'critical' },
    { label: 'Power, each step is 10 times', f: s => Math.max(s.n * 1e6, 1e-5), min: 1e-5, max: 1e11, log: 1, fmt: v => fmtW(v / 1e6), mark: 3e6, markLabel: 'design power' },
    { label: 'Heat in the core', f: s => s.E, min: 0, max: 140, fmt: v => num(v) + ' MJ' },
  ],
  balance: { title: 'What pushes power up or down', rows: s => [['Rod', s.ext || -10], ['Heat and steam', s.fb || 0], ['Total', s.rho]].map(([a, v]) => [a, Math.max(-1, Math.min(1, v / 5)), signed(v)]),
    note: 'In dollars, the unit reactor physicists use. Zero is steady. One dollar is prompt critical, where power multiplies in thousandths of a second.' },
  tries: [
    { label: 'Lift it to 17.2 inches, slowly', say: 'The reactor goes critical and power climbs for a minute or so. Then heat and steam bubbles hold it near its design power. This is how it was meant to run.', script: [{ t: 1, do: (s, L) => { L.speed = 1; L.rod = 17.2; } }], prime: 0.02, end: 130 },
    { label: 'Lift it to 20 inches at motor speed', say: 'The same height, reached slowly. The reactor is still wrecked, but the burst is a fraction of the size.', script: [{ t: 1, do: (s, L) => { L.speed = 2; L.rod = 20; } }], end: 14 },
    { label: 'Pull it with the shared-rod design', say: 'With the work spread over several rods, the same mistake does nothing.', fix: ['share'], script: [{ t: 2, do: act('sl1', 'yank') }], end: 6 },
  ],
  path: ['Rods rise to start the reaction', 'Fuel boils water around it', 'Steam drives a small turbine', 'Waste heat warms the base', 'Water flows back by itself'],
  works: [
    ['Built to be simple', 'It was meant to be flown to Arctic radar stations and run by a tiny crew. It made about 3 MW of heat, for 200 kW of electricity and some heating.'],
    ['It steadies itself, within limits', 'Heat and bubbles reduce the reaction, so a small excess settles down. A large excess outruns that feedback, because the heat has to be made before it can help.'],
    ['Prompt critical is a cliff', 'Most chain reactions wait on a few slow, delayed neutrons, which gives people and machines time to act. Past one dollar the reaction no longer waits for them.'],
  ],
  chain: [
    ['1950s', 'design', 'One centre rod holds enough reactivity to start the reactor by itself.'],
    ['From 1959', 'design', 'Boron strips warp and flake away, which eats into the safety margin.'],
    ['Late 1960', 'org', 'Rods stick more and more often: 13% of movements in the final weeks. The reactor is kept in service.'],
    ['Maintenance', 'design', 'Reassembly needs people to lift that rod by hand, with no stop to limit it.'],
    ['Maintenance', 'org', 'The written procedure does not say what happens if the rod goes too far.'],
    ['21:01', 'people', 'The rod is pulled about 20 inches. The burst reaches about 20 GW in 4 milliseconds.'],
  ],
  cost: 'John Byrnes, Richard Legg and Richard McKinley were killed. It is still the only fatal reactor accident in the United States.',
  lesson: 'If one slip can be fatal, the design has already failed.',
  lessonText: 'People have argued for decades about why the rod was pulled. For a designer the answer hardly matters. A hand should never have been able to do it. The rule that followed says a reactor must stay shut down even with its most powerful rod stuck fully out.',
};
function fmtW(mw) { const w = mw * 1e6; for (const [k, u] of [[1e9, 'GW'], [1e6, 'MW'], [1e3, 'kW'], [1, 'W'], [1e-3, 'mW']]) if (w >= k) return num(w / k, w / k < 10 ? 1 : 0) + ' ' + u; return 'Almost nothing'; }

// The pattern table at the foot of the page
const PATTERNS = [
  ['The display lied or was silent', 'A light showed the command, not the valve', 'Rod margin was not on the panel', 'A revived gauge read "covered"', 'Thermocouples missed the hot spot', 'Nothing warned how close 20 inches was'],
  ['The safety action did harm', 'Shutting pumps off dried the core', 'Shutdown rods added power', 'Valves closed the last cooling path', 'Cooling air fed the fire', 'Routine reassembly needed the dangerous lift'],
  ['Someone already knew', 'Davis-Besse, 18 months earlier', 'Ignalina, 1983', 'Tsunami estimate, 2008', 'Staff warnings about hotter running', 'Rods sticking for weeks'],
  ['One cause beat several layers', 'A stuck valve plus a false reading', 'Low power weakened every safeguard', 'One wave took all the power', 'Air was coolant and oxidizer', 'One rod held the whole margin'],
  ['Pressure to carry on', 'Protecting pumps and pressurizer', 'A delayed test and a waiting grid', 'Reluctance to act on a costly estimate', 'Deadlines for bomb material', 'A crew restarting after the holidays'],
];
const PRINCIPLES = [
  ['Report reality', 'Measure the outcome. Mark what is unknown as unknown, not as fine.'],
  ['Test the brake in the worst state', 'Emergency actions get used when everything else is already wrong.'],
  ['Make backups fail for different reasons', 'Separate them by place, power source and method.'],
  ['Remove the fatal slip', 'If a tired person can do it by accident, change the machine before the manual.'],
  ['Move bad news quickly', 'In all five cases the hazard had shown itself before. Reward the person who reports it.'],
  ['Look past "operator error"', 'Ask why the action made sense at the time. That is where the design work is.'],
];
const SOURCES = [
  ['US NRC, Three Mile Island backgrounder', 'https://www.nrc.gov/reading-rm/doc-collections/fact-sheets/3mile-isle.html'],
  ['World Nuclear Association, Three Mile Island', 'https://world-nuclear.org/information-library/safety-and-security/safety-of-plants/three-mile-island-accident'],
  ['IAEA, INSAG-7 on Chernobyl', 'https://pub.iaea.org/MTCD/publications/PDF/Pub913e_web.pdf'],
  ['World Nuclear Association, Chernobyl sequence of events', 'https://world-nuclear.org/information-library/appendices/chernobyl-accident-appendix-1-sequence-of-events'],
  ['World Nuclear Association, RBMK reactors', 'https://world-nuclear.org/information-library/appendices/rbmk-reactors'],
  ['US National Academies, Fukushima lessons learned', 'https://www.nationalacademies.org/read/18294/chapter/14'],
  ['Wikipedia, Fukushima timeline', 'https://en.wikipedia.org/wiki/Timeline_of_the_Fukushima_nuclear_accidents'],
  ['Wikipedia, Windscale fire', 'https://en.wikipedia.org/wiki/Windscale_fire'],
  ['Wikipedia, SL-1', 'https://en.wikipedia.org/wiki/SL-1'],
  ['What is Nuclear, the SL-1 disaster', 'https://whatisnuclear.com/safety-minutes/sl1-disaster.html'],
];
var F_ = {}; // design fixes switched on for the reactor in view
if (typeof module !== 'undefined') module.exports = { R, PATTERNS, PRINCIPLES };

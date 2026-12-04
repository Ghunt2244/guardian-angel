// Guardian Angel: tilted (isometric-style) thermal view, 2D canvas.
const TAU = Math.PI * 2;
const ROADS = [-840, -420, 0, 420, 840];
const HALF = 1000;
const BLK = { bld: 1, cont: 1, fence: 1, cover: 1, silo: 1, tower: 1, wall: 1, tent: 1, mast: 1 };
const GC = 20, GN = 100;
const ORBIT_R = 1500;
const ORBIT_PERIOD = 170;
const ELEV = 52 * Math.PI / 180; // camera elevation above the ground plane (90 = straight down)
const K = Math.sin(ELEV); // ground squash
const HZ = Math.cos(ELEV); // height scale

function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function h32(a, b) {
    let x = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
}

const WEAPONS = [
    { id: 'g25', label: '25MM', mag: 220, reload: 2.2, rate: 0.085, spread: 26, speed: 3200, dmg: 9, radius: 15, kind: 'gun' },
    { id: 'g40', label: '40MM', mag: 28, reload: 3.0, rate: 0.5, spread: 13, speed: 1700, dmg: 42, radius: 38, kind: 'gun' },
    { id: 'h105', label: '105MM', mag: 6, reload: 6.0, rate: 2.2, spread: 6, speed: 900, dmg: 150, radius: 100, kind: 'gun' },
    { id: 'hell', label: 'HELLFIRE', mag: 6, regen: 12, rate: 0.9, spread: 0, speed: 560, dmg: 170, radius: 58, kind: 'missile' },
    { id: 'pred', label: 'PREDATOR', mag: 2, regen: 30, rate: 1.8, spread: 0, speed: 430, dmg: 420, radius: 150, kind: 'missile' },
    { id: 'laser', label: 'LASER', mag: 3, regen: 18, rate: 1.2, spread: 0, speed: 520, dmg: 260, radius: 85, kind: 'missile' },
    { id: 'rkt', label: 'ROCKET', mag: 12, regen: 4, rate: 0.45, spread: 12, speed: 300, dmg: 75, radius: 36, kind: 'missile', straight: 1 },
    { id: 'mg50', label: 'MINIGUN', mag: 400, reload: 3, rate: 0.04, spread: 34, speed: 3200, dmg: 5, radius: 10, kind: 'gun', small: 1, snd: 'g25' },
    { id: 'flak', label: 'FLAK', mag: 36, reload: 3, rate: 0.3, spread: 22, speed: 1800, dmg: 24, radius: 62, kind: 'gun', snd: 'g40' },
    { id: 'shot', label: 'SCATTER', mag: 18, reload: 2.5, rate: 0.8, spread: 45, speed: 2200, dmg: 9, radius: 14, pellets: 9, kind: 'gun', small: 1, snd: 'g40' },
    { id: 'rail', label: 'RAILGUN', mag: 8, reload: 4, rate: 1.3, spread: 0, speed: 7000, dmg: 240, radius: 24, kind: 'gun', snd: 'h105' },
    { id: 'burst', label: 'BURST', mag: 36, reload: 3, rate: 0.7, spread: 14, speed: 2000, dmg: 34, radius: 30, pellets: 3, stagger: 0.07, kind: 'gun', snd: 'g40' },
    { id: 'snip', label: 'SNIPER', mag: 10, reload: 3.2, rate: 0.9, spread: 0, speed: 5000, dmg: 130, radius: 18, kind: 'gun', snd: 'g40' },
    { id: 'auto', label: 'AUTOCANNON', mag: 90, reload: 3, rate: 0.13, spread: 20, speed: 2600, dmg: 17, radius: 24, kind: 'gun', snd: 'g25' },
    { id: 'h155', label: '155MM', mag: 4, reload: 8, rate: 3.2, spread: 4, speed: 700, dmg: 320, radius: 160, kind: 'gun', snd: 'h105' },
    { id: 'nap', label: 'NAPALM', mag: 6, reload: 6, rate: 1.4, spread: 10, speed: 900, dmg: 55, radius: 70, fire: 1, kind: 'gun', snd: 'h105' },
    { id: 'carpet', label: 'CARPET', mag: 3, reload: 7, rate: 1.8, spread: 0, speed: 800, dmg: 85, radius: 52, pellets: 7, line: 42, stagger: 0.12, kind: 'gun', snd: 'h105' },
    { id: 'clus', label: 'CLUSTER', mag: 5, reload: 5, rate: 1.2, spread: 12, speed: 1000, dmg: 60, radius: 40, bomblets: 6, kind: 'gun', snd: 'h105' },
    { id: 'mort', label: 'MORTAR', mag: 12, reload: 4, rate: 0.9, spread: 60, speed: 800, dmg: 70, radius: 48, pellets: 3, stagger: 0.15, kind: 'gun', snd: 'g40' },
    { id: 'swarm', label: 'SWARM', mag: 3, regen: 10, rate: 1.4, spread: 70, speed: 380, dmg: 55, radius: 30, sv: 6, turn: 2.5, ts: 0.6, kind: 'missile' },
    { id: 'sting', label: 'STINGER', mag: 8, regen: 8, rate: 0.5, spread: 0, speed: 820, dmg: 115, radius: 42, lock: 1, turn: 4.5, straight: 1, ts: 0.7, kind: 'missile' },
    { id: 'bunker', label: 'BUSTER', mag: 2, regen: 26, rate: 2, spread: 0, speed: 380, dmg: 400, radius: 70, straight: 1, ts: 1.2, kind: 'missile' },
    { id: 'thermo', label: 'THERMOBARIC', mag: 1, regen: 40, rate: 2.5, spread: 0, speed: 340, dmg: 280, radius: 200, straight: 1, ts: 1.3, kind: 'missile' },
    { id: 'chain', label: 'ARC ROCKET', mag: 5, regen: 14, rate: 0.9, spread: 10, speed: 420, dmg: 90, radius: 40, arc: 4, straight: 1, kind: 'missile' },
    { id: 'orb', label: 'ORBITAL', mag: 1, regen: 55, rate: 3, spread: 0, speed: 0, dmg: 520, radius: 120, delay: 1.4, kind: 'missile' },
    { id: 'mirv', label: 'MIRV', mag: 2, regen: 22, rate: 1.6, spread: 0, speed: 480, dmg: 110, radius: 45, mirv: 5, turn: 1.3, kind: 'missile' },
    { id: 'drone', label: 'DRONE', mag: 4, regen: 14, rate: 0.8, spread: 0, speed: 450, dmg: 150, radius: 52, lock: 1, turn: 6, straight: 1, ts: 0.5, kind: 'missile' },
];
const BOMBLET = { id: 'bomblet', radius: 30, dmg: 45, kind: 'x' };
const BOLT = { id: 'bolt', radius: 24, dmg: 50, kind: 'x' };

const WSHOP = {
    g25: { name: '25mm Cannon', blurb: 'Fast stream, great vs infantry.', cost: 0, lvl: 1, up: 150, idx: 0 },
    g40: { name: '40mm Cannon', blurb: 'Medium shells, small blast.', cost: 0, lvl: 1, up: 200, idx: 1 },
    rkt: { name: 'Small Rocket', blurb: 'Slow unguided rocket, small blast.', cost: 0, lvl: 1, up: 200, idx: 6 },
    h105: { name: '105mm Howitzer', blurb: 'Heavy shell, big blast.', cost: 600, lvl: 2, up: 400, idx: 2 },
    hell: { name: 'Hellfire Missile', blurb: 'Locks on and curves in.', cost: 1500, lvl: 4, up: 500, idx: 3 },
    pred: { name: 'Predator Missile', blurb: 'Huge area blast.', cost: 2500, lvl: 6, up: 700, idx: 4 },
    laser: { name: 'Laser-Guided Missile', blurb: 'Follows your crosshair.', cost: 3500, lvl: 8, up: 800, idx: 5 },
    mg50: { name: 'Minigun', blurb: 'Huge rate of fire, tiny rounds.', cost: 400, lvl: 2, up: 70, idx: 7 },
    shot: { name: 'Scatter Gun', blurb: 'Nine pellets per shot, wide cone.', cost: 500, lvl: 2, up: 80, idx: 9 },
    auto: { name: 'Autocannon', blurb: 'Rapid mid-size shells.', cost: 700, lvl: 3, up: 120, idx: 13 },
    burst: { name: 'Burst Cannon', blurb: 'Three shells per trigger pull.', cost: 800, lvl: 3, up: 130, idx: 11 },
    flak: { name: 'Flak Cannon', blurb: 'Wide airburst blast, great vs groups.', cost: 900, lvl: 3, up: 150, idx: 8 },
    snip: { name: 'Sniper Cannon', blurb: 'Perfectly accurate, hits hard.', cost: 900, lvl: 4, up: 150, idx: 12 },
    mort: { name: 'Mortar Salvo', blurb: 'Three lobbed shells across an area.', cost: 1000, lvl: 4, up: 170, idx: 18 },
    sting: { name: 'Seeker Dart', blurb: 'Fast homing missile, auto-locks.', cost: 1400, lvl: 4, up: 230, idx: 20 },
    nap: { name: 'Napalm Canister', blurb: 'Leaves a burning pool.', cost: 1600, lvl: 5, up: 270, idx: 15 },
    clus: { name: 'Cluster Bomb', blurb: 'Splits into six bomblets.', cost: 1800, lvl: 5, up: 300, idx: 17 },
    swarm: { name: 'Swarm Missiles', blurb: 'Six small missiles in one volley.', cost: 2000, lvl: 5, up: 330, idx: 19 },
    drone: { name: 'Attack Drone', blurb: 'Homing kamikaze drone.', cost: 2200, lvl: 6, up: 360, idx: 26 },
    carpet: { name: 'Carpet Bomb', blurb: 'A line of seven bombs.', cost: 2600, lvl: 6, up: 430, idx: 16 },
    bunker: { name: 'Bunker Buster', blurb: 'Huge damage, flattens buildings.', cost: 2600, lvl: 7, up: 430, idx: 21 },
    rail: { name: 'Railgun', blurb: 'Instant, devastating single shot.', cost: 3000, lvl: 7, up: 500, idx: 10 },
    chain: { name: 'Arc Rocket', blurb: 'Lightning jumps to nearby enemies.', cost: 3200, lvl: 7, up: 530, idx: 23 },
    mirv: { name: 'MIRV Missile', blurb: 'Splits into five warheads.', cost: 3600, lvl: 8, up: 600, idx: 25 },
    h155: { name: '155mm Siege Gun', blurb: 'Enormous blast, very slow.', cost: 3800, lvl: 9, up: 630, idx: 14 },
    thermo: { name: 'Thermobaric', blurb: 'One giant blast, slow recharge.', cost: 4200, lvl: 9, up: 700, idx: 22 },
    orb: { name: 'Orbital Strike', blurb: 'Delayed beam from orbit.', cost: 6000, lvl: 10, up: 1000, idx: 24 },
};
const UPSHOP = [
    { id: 'hull', name: 'Hull Plating', desc: '+25 starting hull per level', max: 5, cost: 200 },
    { id: 'basea', name: 'Base Armor', desc: '+60 base health per level', max: 5, cost: 200 },
    { id: 'ammo', name: 'Ammo Reserves', desc: '+10% ammo on every weapon per level', max: 5, cost: 300 },
    { id: 'reload', name: 'Quick Hands', desc: '6% faster reload and resupply per level', max: 5, cost: 300 },
    { id: 'salv', name: 'Salvage', desc: '+10% credits per level', max: 5, cost: 400 },
    { id: 'xpb', name: 'Training', desc: '+10% XP per level', max: 5, cost: 400 },
    { id: 'vet', name: 'Veteran Start', desc: 'Start each run with a random upgrade', max: 3, cost: 800 },
    { id: 'slots', name: 'Loadout Slot', desc: 'Carry one more weapon into a run', max: 3, cost: 1500 },
];
const REWARD = { sol: [6, 4], truck: [25, 15], jeep: [30, 18], apc: [40, 25], tank: [70, 40], aa: [15, 10], heli: [60, 35], boss: [400, 200] };
const xpNeed = (l) => 400 * l + 100 * l * l;
const SMOOTH = [['OFF', 60], ['LOW', 16], ['MEDIUM', 9], ['HIGH', 5.5], ['HEAVY', 3.5]];
const SENS = [['LOW', 0.75], ['NORMAL', 1], ['HIGH', 1.3], ['MAX', 1.7]];
const MISSIONS = [
    { id: 'k1', key: 'sol', goal: 60, rew: 300, txt: 'Eliminate 60 soldiers' },
    { id: 'k2', key: 'sol', goal: 150, rew: 700, txt: 'Eliminate 150 soldiers' },
    { id: 'v1', key: 'veh', goal: 8, rew: 400, txt: 'Destroy 8 vehicles' },
    { id: 'v2', key: 'veh', goal: 20, rew: 800, txt: 'Destroy 20 vehicles' },
    { id: 'w1', key: 'wave', goal: 5, rew: 350, txt: 'Reach wave 5 in one run' },
    { id: 'w2', key: 'wave', goal: 8, rew: 800, txt: 'Reach wave 8 in one run' },
    { id: 's1', key: 'saved', goal: 8, rew: 450, txt: 'Rescue 8 soldiers in Escort Squad' },
    { id: 'a1', key: 'aa', goal: 6, rew: 350, txt: 'Destroy 6 missile launchers' },
    { id: 'r1', key: 'runs', goal: 3, rew: 300, txt: 'Play 3 runs' },
];
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const SAVEKEY = 'ac130rl-save-v1';
const defMeta = () => ({ credits: 0, xp: 0, level: 1, owned: ['g25', 'g40', 'rkt'], wl: {}, up: {}, loadout: ['g25', 'g40', 'rkt'], best: 0, runs: 0, tk: 0, bc: 0, hk: 0, bk: 0, sv: 0, ach: {} });

const SPEC = {
    sol: { hp: 20, speed: 34, turn: 7, arrive: 16, score: 100, size: 6 },
    jeep: { hp: 55, speed: 98, turn: 3.2, arrive: 34, score: 300, size: 12 },
    truck: { hp: 110, speed: 58, turn: 2.4, arrive: 38, score: 400, size: 16 },
    apc: { hp: 230, speed: 44, turn: 2.0, arrive: 40, score: 700, size: 20 },
    tank: { hp: 480, speed: 36, turn: 1.8, arrive: 42, score: 900, size: 22, shoot: [6, 9, 7, 11, 0.6] },
    boss: { hp: 1600, speed: 26, turn: 1.4, arrive: 46, score: 4000, size: 34, shoot: [3.2, 4.2, 8, 12, 0.6] },
    aa: { hp: 25, speed: 0, turn: 0, arrive: 0, score: 450, size: 12, shoot: [4, 7, 6, 10, 0.4] },
    heli: { hp: 95, speed: 74, turn: 1.7, arrive: 0, score: 1100, size: 20, shoot: [5, 8, 6, 9, 0.5] },
};

// ---------- medals ----------
const MEDALS = [
    { id: 'k50', name: 'First Blood', txt: 'Destroy 50 enemies in total', f: (M) => M.tk, goal: 50, rew: 60 },
    { id: 'k500', name: 'Night Shift', txt: 'Destroy 500 enemies in total', f: (M) => M.tk, goal: 500, rew: 250 },
    { id: 'k2500', name: 'Guardian Angel', txt: 'Destroy 2500 enemies in total', f: (M) => M.tk, goal: 2500, rew: 900 },
    { id: 'w5', name: 'Hold The Line', txt: 'Reach wave 5', f: (M) => M.best, goal: 5, rew: 120 },
    { id: 'w10', name: 'Long Watch', txt: 'Reach wave 10', f: (M) => M.best, goal: 10, rew: 400 },
    { id: 'w20', name: 'Unbroken', txt: 'Reach wave 20', f: (M) => M.best, goal: 20, rew: 1200 },
    { id: 'c8', name: 'Chain Reaction', txt: 'Reach a x8 combo', f: (M) => M.bc, goal: 8, rew: 150 },
    { id: 'c20', name: 'Rolling Thunder', txt: 'Reach a x20 combo', f: (M) => M.bc, goal: 20, rew: 500 },
    { id: 'h5', name: 'Rotor Wash', txt: 'Shoot down 5 attack helicopters', f: (M) => M.hk, goal: 5, rew: 200 },
    { id: 'b3', name: 'Giant Killer', txt: 'Destroy 3 armored bosses', f: (M) => M.bk, goal: 3, rew: 350 },
    { id: 's10', name: 'Bring Them Home', txt: 'Extract 10 soldiers', f: (M) => M.sv, goal: 10, rew: 250 },
    { id: 'r10', name: 'Regular', txt: 'Play 10 runs', f: (M) => M.runs, goal: 10, rew: 150 },
];

// ---------- perks ----------
const PERKS = [
    { id: 'dmg', name: 'Hot Barrels', desc: 'All weapons hit 20% harder.', w: 3, max: 6, apply: (P) => { P.dmg *= 1.2; } },
    { id: 'rate', name: 'Rapid Feed', desc: 'Weapons fire 20% faster.', w: 3, max: 4, apply: (P) => { P.rate *= 0.8; } },
    { id: 'rad', name: 'Wide Burst', desc: 'Blasts are 20% bigger.', w: 3, max: 4, apply: (P) => { P.radius *= 1.2; } },
    { id: 'rel', name: 'Quick Reload', desc: 'Reloads take 30% less time.', w: 3, max: 3, apply: (P) => { P.reload *= 0.7; } },
    { id: 'mag', name: 'Extended Mags', desc: 'Cannons hold 40% more rounds.', w: 3, max: 3, apply: (P) => { P.mag *= 1.4; } },
    { id: 'rack', name: 'Missile Rack', desc: '+2 Hellfire, +1 Predator, faster resupply.', w: 3, max: 4, apply: (P) => { P.hellCap += 2; P.predCap += 1; P.mrRegen *= 0.75; } },
    { id: 'hull', name: 'Reinforced Hull', desc: '+40 max hull and repair 40.', w: 3, max: 4, apply: (P, S) => { P.hullMax += 40; S.health = Math.min(P.hullMax, S.health + 40); } },
    { id: 'armor', name: 'Armor Plating', desc: 'Take 20% less damage.', w: 2, max: 3, apply: (P) => { P.armor += 0.2; } },
    { id: 'aim', name: 'Steady Orbit', desc: 'Tighter shot spread, 25% less.', w: 3, max: 3, apply: (P) => { P.spread *= 0.75; } },
    { id: 'eagle', name: 'Eagle Eye', desc: '15% chance of double damage.', w: 2, max: 3, apply: (P) => { P.crit += 0.15; } },
    { id: 'scav', name: 'Scavenger', desc: 'Kills repair 0.7% hull and speed up missiles.', w: 2, max: 3, apply: (P) => { P.scav += 1; } },
    { id: 'tracer', name: 'Tracer Rounds', desc: 'Long glowing tracers on every shot, +15% damage.', w: 2, max: 1, apply: (P) => { P.tracer = 1; P.dmg *= 1.15; } },
    { id: 'lock', name: 'Multi-Lock', desc: 'Each Hellfire fires one more missile at a new target.', w: 1, max: 2, apply: (P) => { P.salvo += 1; } },
    { id: 'cluster', name: 'Cluster Shells', desc: 'The 105mm splits into four more blasts.', w: 1, max: 1, apply: (P) => { P.cluster = 1; } },
    { id: 'fire', name: 'Incendiary Rounds', desc: 'Big blasts leave fire that burns for 5 seconds.', w: 1, max: 1, apply: (P) => { P.incend = 1; } },
    { id: 'chain', name: 'Chain Reaction', desc: 'Kills explode and hurt nearby enemies.', w: 1, max: 3, apply: (P) => { P.chain += 1; } },
    { id: 'base', name: 'Hardened Base', desc: 'Objective gets +120 health and repairs 120.', w: 3, max: 4, apply: (P, S) => { S.base.max += 120; S.base.hp = Math.min(S.base.max, S.base.hp + 120); } },
    { id: 'repair', name: 'Field Repair', desc: 'Repair 40% of your hull now.', w: 2, max: 99, apply: (P, S) => { S.health = Math.min(P.hullMax, S.health + P.hullMax * 0.4); } },
];
const defaultP = () => ({ dmg: 1, rate: 1, radius: 1, reload: 1, mag: 1, hullMax: 200, armor: 0, chain: 0, salvo: 1, cluster: 0, incend: 0, scav: 0, crit: 0, hellCap: 6, predCap: 2, mrRegen: 1, spread: 1, tracer: 0 });

// ---------- world ----------
function genWorld(seed, theme) {
    const rnd = mulberry(seed);
    const SZ = HALF * 2;
    const c = document.createElement('canvas');
    c.width = SZ; c.height = SZ;
    const g = c.getContext('2d');
    const X = (v) => v + HALF;
    const gt = 26 + Math.floor(rnd() * 16); g.fillStyle = `rgb(${gt},${gt},${gt})`; g.fillRect(0, 0, SZ, SZ);
    for (let i = 0; i < 240; i++) {
        const x = rnd() * SZ, y = rnd() * SZ, r = 40 + rnd() * 140;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const v = rnd() < 0.5 ? 255 : 0;
        gr.addColorStop(0, `rgba(${v},${v},${v},0.05)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 8000; i++) {
        const v = 20 + Math.floor(rnd() * 40);
        g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(rnd() * SZ, rnd() * SZ, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    g.fillStyle = '#121212';
    for (const r of ROADS) { g.fillRect(X(r) - 35, 0, 70, SZ); g.fillRect(0, X(r) - 35, SZ, 70); }
    g.strokeStyle = 'rgba(200,200,200,0.75)'; g.lineWidth = 2;
    for (const r of ROADS) for (const off of [-33, 33]) {
        g.beginPath(); g.moveTo(X(r) + off, 0); g.lineTo(X(r) + off, SZ); g.stroke();
        g.beginPath(); g.moveTo(0, X(r) + off); g.lineTo(SZ, X(r) + off); g.stroke();
    }
    g.strokeStyle = 'rgba(150,150,150,0.55)'; g.setLineDash([22, 18]);
    for (const r of ROADS) {
        g.beginPath(); g.moveTo(X(r), 0); g.lineTo(X(r), SZ); g.stroke();
        g.beginPath(); g.moveTo(0, X(r)); g.lineTo(SZ, X(r)); g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = '#101010';
    for (const a of ROADS) for (const b of ROADS) g.fillRect(X(a) - 35, X(b) - 35, 70, 70);

    const objs = [];
    const BL = { bld: 1, cont: 1, fence: 1, cover: 1, silo: 1, tower: 1, wall: 1, tent: 1, mast: 1 };
    const box = (x, y, w, l, h, tone, kind = 'bld') => {
        const hp = kind === 'bld' ? Math.max(30, w * l / 40) : kind === 'cont' ? 25 : kind === 'fence' ? 16 : kind === 'cover' ? 30 : kind === 'wall' ? 70 : kind === 'silo' ? 60 : kind === 'tower' ? 50 : kind === 'tent' ? 14 : kind === 'mast' ? 12 : 18;
        const o = { k: 'box', kind, x, y, w, l, h, tone, hp, max: hp, dead: false, seed: rnd(), floors: kind === 'bld' ? Math.max(2, Math.round(h / 9)) : 0 };
        objs.push(o); return o;
    };
    const tree = (x, y, r) => objs.push({ k: 'tree', x, y, r, h: 12 + r });
    const sand = (x, y, len, vert) => { const n = Math.max(1, Math.round(len / 9)); for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 9; box(x + (vert ? 0 : t), y + (vert ? t : 0), 9, 9, 4, 118, 'cover'); } };
    const tower = (x, y) => box(x, y, 12, 12, 38, 120, 'tower');
    const barrels = (x, y, n) => { for (let i = 0; i < n; i++) box(x + (i % 3) * 7, y + Math.floor(i / 3) * 7, 5, 5, 6, 90 + rnd() * 60, 'cover'); };
    // painted ground detail
    const pad = (x, y, w, l, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(X(x - w / 2), X(y - l / 2), w, l); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.strokeRect(X(x - w / 2), X(y - l / 2), w, l); };
    const line = (x1, y1, x2, y2, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); g.moveTo(X(x1), X(y1)); g.lineTo(X(x2), X(y2)); g.stroke(); g.setLineDash([]); };
    const helipad = (x, y, r) => {
        g.fillStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.arc(X(x), X(y), r, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(235,235,235,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(X(x), X(y), r - 3, 0, TAU); g.stroke();
        g.lineWidth = 5; g.beginPath(); g.moveTo(X(x) - r * 0.35, X(y) - r * 0.45); g.lineTo(X(x) - r * 0.35, X(y) + r * 0.45); g.moveTo(X(x) + r * 0.35, X(y) - r * 0.45); g.lineTo(X(x) + r * 0.35, X(y) + r * 0.45); g.moveTo(X(x) - r * 0.35, X(y)); g.lineTo(X(x) + r * 0.35, X(y)); g.stroke();
    };
    const hazard = (x, y, w, l) => { g.save(); g.beginPath(); g.rect(X(x), X(y), w, l); g.clip(); g.strokeStyle = 'rgba(230,230,230,0.5)'; g.lineWidth = 4; for (let k = -l; k < w + l; k += 10) { g.beginPath(); g.moveTo(X(x) + k, X(y) + l); g.lineTo(X(x) + k + l, X(y)); g.stroke(); } g.restore(); };
    const types = ['hangar', 'hangar', 'barracks', 'barracks', 'motor', 'storage', 'storage', 'command', 'fuel', 'fuel', 'training', 'green', 'radar', 'bunker', 'airstrip', 'bunker'];
    const bias = [['hangar', 'hangar', 'hangar', 'hangar'], ['barracks', 'barracks', 'barracks', 'training'], ['storage', 'storage', 'motor', 'fuel', 'fuel'], ['command', 'green', 'hangar', 'fuel']][(theme || 0) % 4];
    bias.forEach((t, k) => { types[k] = t; });
    for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
    let ti = 0;
    for (let bi = 0; bi < 4; bi++) for (let bj = 0; bj < 4; bj++) {
        const x0 = ROADS[bi] + 45, y0 = ROADS[bj] + 45;
        const type = types[ti++];
        const cxv = X(x0), cyv = X(y0);
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(cxv - 6, cyv - 6, 342, 342);
        g.strokeStyle = 'rgba(150,150,150,0.55)'; g.lineWidth = 1.5; g.setLineDash([3, 5]); g.strokeRect(cxv - 6, cyv - 6, 342, 342); g.setLineDash([]);
        for (let side = 0; side < 4; side++) for (let t = 0; t < 330; t += 58) {
            if (rnd() < 0.35) continue;
            const len = 34 + rnd() * 16;
            if (side === 0) box(x0 + t + len / 2, y0 - 6, len, 3, 8, 112, 'fence');
            else if (side === 1) box(x0 + t + len / 2, y0 + 336, len, 3, 8, 112, 'fence');
            else if (side === 2) box(x0 - 6, y0 + t + len / 2, 3, len, 8, 112, 'fence');
            else box(x0 + 336, y0 + t + len / 2, 3, len, 8, 112, 'fence');
        }
        const R = (a, b) => a + rnd() * (b - a);
        for (let k = 0; k < 3; k++) barrels(x0 + R(10, 300), y0 + R(10, 300), 2 + Math.floor(rnd() * 4));
        if (type === 'hangar') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.08);
            for (let k = 0; k < 5; k++) line(x0 + 10, y0 + 100 + k * 56, x0 + 320, y0 + 100 + k * 56, 'rgba(235,235,235,0.3)', 2, [14, 10]);
            line(x0 + 160, y0 + 8, x0 + 160, y0 + 322, 'rgba(255,235,120,0.35)', 3);
            box(x0 + 95, y0 + 44, 170, 70, 40, 98); box(x0 + 255, y0 + 44, 110, 70, 30, 88);
            hazard(x0 + 20, y0 + 84, 150, 8);
            for (let k = 0; k < 3; k++) if (rnd() < 0.9) objs.push({ k: 'jet', x: x0 + 70 + k * 85 + R(-10, 10), y: y0 + 160 + R(-6, 6), rot: R(-0.15, 0.15) + (rnd() < 0.5 ? 0 : Math.PI), s: 1.2, hp: 130, max: 130, dead: false });
            for (let k = 0; k < 3; k++) if (rnd() < 0.8) objs.push({ k: 'jet', x: x0 + 80 + k * 85 + R(-10, 10), y: y0 + 255 + R(-6, 6), rot: R(-0.15, 0.15), s: 1.2, hp: 130, max: 130, dead: false });
            box(x0 + 300, y0 + 160, 20, 9, 7, 110, 'car'); box(x0 + 300, y0 + 205, 20, 9, 7, 140, 'car'); tower(x0 + 318, y0 + 318);
        } else if (type === 'barracks') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.05);
            for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
                const bx = x0 + 14 + k * 80 + 30, by = y0 + 28 + r * 120;
                box(bx, by, 60, 30, 22 + rnd() * 4, 88 + rnd() * 24);
                g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(X(bx) - 4, X(by) + 18, 8, 8);
                line(bx - 28, by + 24, bx + 28, by + 24, 'rgba(230,230,230,0.25)', 2);
            }
            pad(x0 + 165, y0 + 148, 280, 38, 0.1);
            for (let k = 0; k < 7; k++) line(x0 + 30 + k * 40, y0 + 132, x0 + 30 + k * 40, y0 + 164, 'rgba(235,235,235,0.3)', 1.5);
            box(x0 + 165, y0 + 148, 3, 3, 52, 160, 'mast');
            sand(x0 + 50, y0 + 285, 54, false); sand(x0 + 280, y0 + 285, 54, false);
            box(x0 + 165, y0 + 285, 70, 26, 18, 96);
            tree(x0 + 30, y0 + 315, 9); tree(x0 + 305, y0 + 315, 10);
        } else if (type === 'motor') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.07);
            box(x0 + 110, y0 + 36, 200, 56, 24, 92); box(x0 + 285, y0 + 36, 60, 56, 18, 84);
            for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const px = x0 + 26 + k * 40, py = y0 + 110 + r * 52; g.strokeStyle = 'rgba(220,220,220,0.3)'; g.lineWidth = 1; g.strokeRect(X(px) - 17, X(py) - 9, 34, 18); if (rnd() < 0.78) box(px, py, 28 + rnd() * 6, 13, 8, 70 + rnd() * 110, 'car'); }
            box(x0 + 50, y0 + 285, 44, 44, 30, 100, 'silo'); box(x0 + 108, y0 + 285, 44, 44, 30, 106, 'silo');
            barrels(x0 + 200, y0 + 270, 6); tower(x0 + 318, y0 + 18);
        } else if (type === 'storage') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.06);
            box(x0 + 100, y0 + 50, 180, 70, 28, 94);
            for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) if (rnd() < 0.82) box(x0 + 22 + k * 52 + 21, y0 + 140 + r * 54 + 8, 40 + rnd() * 4, 16, rnd() < 0.4 ? 20 : 10, 70 + rnd() * 80, 'cont');
            for (let k = 0; k < 6; k++) box(x0 + 40 + rnd() * 260, y0 + 308, 12, 12, 8, 100 + rnd() * 50, 'cover');
            box(x0 + 290, y0 + 70, 70, 40, 18, 90);
        } else if (type === 'command') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.1);
            box(x0 + 165, y0 + 90, 130, 70, 44, 104); box(x0 + 70, y0 + 100, 56, 44, 30, 92); box(x0 + 260, y0 + 100, 56, 44, 30, 92);
            box(x0 + 40, y0 + 30, 3, 3, 80, 170, 'mast'); box(x0 + 290, y0 + 30, 3, 3, 70, 170, 'mast'); box(x0 + 165, y0 + 24, 3, 3, 96, 190, 'mast');
            helipad(x0 + 165, y0 + 245, 52);
            sand(x0 + 85, y0 + 175, 70, false); sand(x0 + 245, y0 + 175, 70, false);
            tower(x0 + 14, y0 + 316); tower(x0 + 316, y0 + 316);
            for (let k = 0; k < 4; k++) box(x0 + 30 + k * 12, y0 + 160, 18, 9, 7, 100 + rnd() * 80, 'car');
        } else if (type === 'fuel') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.05);
            g.strokeStyle = 'rgba(200,200,200,0.4)'; g.lineWidth = 2; g.strokeRect(cxv + 12, cyv + 12, 306, 220);
            for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) box(x0 + 60 + k * 105, y0 + 70 + r * 90, 62, 62, 32, 96 + rnd() * 20, 'silo');
            line(x0 + 10, y0 + 125, x0 + 320, y0 + 125, 'rgba(230,230,230,0.35)', 3);
            box(x0 + 60, y0 + 280, 90, 36, 14, 90); for (let k = 0; k < 4; k++) box(x0 + 200 + k * 28, y0 + 285, 24, 11, 9, 140 + rnd() * 40, 'car');
            hazard(x0 + 180, y0 + 262, 130, 6);
        } else if (type === 'training') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.04);
            for (let k = 0; k < 5; k++) box(x0 + 40 + k * 56, y0 + 40, 40, 22, 10, 90 + rnd() * 30, 'tent');
            for (let k = 0; k < 6; k++) sand(x0 + 30 + k * 55, y0 + 130 + (k % 2) * 36, 36, false);
            g.strokeStyle = 'rgba(230,230,230,0.35)'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(cxv + 14, cyv + 220); for (let k = 1; k <= 8; k++) g.lineTo(cxv + 14 + k * 37, cyv + 220 + (k % 2 ? -26 : 26)); g.stroke(); g.setLineDash([]);
            for (let k = 0; k < 6; k++) box(x0 + 30 + k * 52, y0 + 300, 6, 3, 8, 150, 'cover');
            box(x0 + 285, y0 + 255, 60, 34, 16, 90); tower(x0 + 316, y0 + 316);
        } else if (type === 'radar') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.08);
            box(x0 + 165, y0 + 52, 120, 50, 26, 100); box(x0 + 40, y0 + 52, 40, 40, 16, 92);
            for (let k = 0; k < 4; k++) { const sx = x0 + 52 + k * 76, sy = y0 + 160; g.strokeStyle = 'rgba(230,230,230,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(X(sx), X(sy), 30, 0, TAU); g.stroke(); box(sx, sy, 34, 34, 12, 112, 'silo'); box(sx, sy, 3, 3, 52 + k * 6, 190, 'mast'); }
            box(x0 + 165, y0 + 262, 16, 16, 100, 175, 'mast'); box(x0 + 165, y0 + 262, 40, 40, 10, 100, 'silo');
            for (let k = 0; k < 3; k++) box(x0 + 40 + k * 26, y0 + 300, 22, 10, 9, 90 + rnd() * 50, 'cont');
            hazard(x0 + 220, y0 + 290, 90, 6); tower(x0 + 318, y0 + 18); tower(x0 + 14, y0 + 316);
        } else if (type === 'bunker') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.06);
            box(x0 + 165, y0 + 150, 130, 74, 14, 88, 'wall');
            for (const [bx, by] of [[50, 50], [280, 50], [50, 280], [280, 280]]) { box(x0 + bx, y0 + by, 56, 34, 12, 90, 'wall'); sand(x0 + bx, y0 + by + (by < 150 ? 26 : -26), 60, false); }
            line(x0 + 20, y0 + 235, x0 + 310, y0 + 235, 'rgba(0,0,0,0.5)', 6); line(x0 + 20, y0 + 235, x0 + 310, y0 + 235, 'rgba(230,230,230,0.25)', 1.5, [8, 6]);
            sand(x0 + 100, y0 + 90, 70, false); sand(x0 + 230, y0 + 90, 70, false);
            barrels(x0 + 150, y0 + 262, 6); tower(x0 + 165, y0 + 16);
        } else if (type === 'airstrip') {
            pad(x0 + 165, y0 + 165, 322, 322, 0.06); pad(x0 + 165, y0 + 215, 330, 46, 0.16);
            line(x0 + 4, y0 + 215, x0 + 326, y0 + 215, 'rgba(235,235,235,0.55)', 3, [26, 18]); line(x0 + 4, y0 + 193, x0 + 326, y0 + 193, 'rgba(235,235,235,0.35)', 2); line(x0 + 4, y0 + 237, x0 + 326, y0 + 237, 'rgba(235,235,235,0.35)', 2);
            box(x0 + 90, y0 + 46, 150, 56, 32, 96); box(x0 + 280, y0 + 46, 16, 16, 60, 140, 'tower');
            for (let k = 0; k < 4; k++) objs.push({ k: 'jet', x: x0 + 40 + k * 80 + R(-8, 8), y: y0 + 120 + R(-6, 6), rot: R(-0.15, 0.15), s: 1.2, hp: 130, max: 130, dead: false });
            for (let k = 0; k < 2; k++) box(x0 + 270, y0 + 110 + k * 24, 20, 9, 7, 110 + rnd() * 60, 'car');
            hazard(x0 + 20, y0 + 296, 140, 6); barrels(x0 + 240, y0 + 292, 6);
        } else {
            g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(cxv, cyv, 330, 330);
            g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.ellipse(cxv + 230, cyv + 100, 70, 38, 0.3, 0, TAU); g.fill();
            for (let k = 0; k < 30; k++) tree(x0 + 15 + rnd() * 300, y0 + 15 + rnd() * 300, 7 + rnd() * 8);
            box(x0 + 100, y0 + 200, 70, 44, 24, 90);
        }
    }
    // perimeter wall with gates, towers, guard posts
    const WL = 935;
    for (let s = 0; s < 4; s++) {
        for (let i = 0; i < 4; i++) {
            const a = ROADS[i] + 52, b = ROADS[i + 1] - 52, mid = (a + b) / 2, len = b - a;
            if (s === 0) box(mid, -WL, len, 6, 16, 112, 'wall'); else if (s === 1) box(mid, WL, len, 6, 16, 112, 'wall');
            else if (s === 2) box(-WL, mid, 6, len, 16, 112, 'wall'); else box(WL, mid, 6, len, 16, 112, 'wall');
        }
        for (let i = 0; i < 5; i++) for (const sg of [-1, 1]) {
            const p = ROADS[i] + sg * 62;
            if (s === 0) { tower(p, -WL); sand(p + sg * 16, -WL + 20, 24, false); } else if (s === 1) { tower(p, WL); sand(p + sg * 16, WL - 20, 24, false); }
            else if (s === 2) { tower(-WL, p); sand(-WL + 20, p + sg * 16, 24, true); } else { tower(WL, p); sand(WL - 20, p + sg * 16, 24, true); }
        }
    }
    g.strokeStyle = 'rgba(230,230,230,0.55)'; g.lineWidth = 3; g.strokeRect(X(-WL), X(-WL), WL * 2, WL * 2);
    for (const r of ROADS) { hazard(r - 40, -WL - 8, 80, 16); hazard(r - 40, WL - 8, 80, 16); hazard(-WL - 8, r - 40, 16, 80); hazard(WL - 8, r - 40, 16, 80); }
    for (let k = 0; k < 220; k++) { const px = (rnd() * 2 - 1) * 990, py = (rnd() * 2 - 1) * 990; g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(X(px), X(py), 8 + rnd() * 24, 5 + rnd() * 14, rnd() * 3, 0, TAU); g.fill(); }
    for (let k = 0; k < 40; k++) tree((rnd() * 2 - 1) * 990, (rnd() < 0.5 ? -1 : 1) * (940 + rnd() * 52), 8 + rnd() * 8);
    for (let k = 12; k > 0; k--) { const a = k * TAU / 12 + 0.26; box(Math.cos(a) * 74, Math.sin(a) * 74, 14, 14, 8, 118, 'cover'); }
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(X(0), X(0), 90, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(240,240,240,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(X(0), X(0), 86, 0, TAU); g.stroke();
    for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (o.kind !== 'cover' && Math.hypot(o.x, o.y) < 100) objs.splice(i, 1); else if (o.kind === 'cover' && Math.hypot(o.x, o.y) < 60) objs.splice(i, 1); }
    return { base: c, objs };
}


function makeSprites() {
    const mk = (size, stops) => {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        for (const [o, col] of stops) gr.addColorStop(o, col);
        g.fillStyle = gr; g.fillRect(0, 0, size, size);
        return c;
    };
    const glow = mk(64, [[0, 'rgba(255,255,255,0.9)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    const smoke = mk(64, [[0, 'rgba(235,235,235,0.55)'], [0.6, 'rgba(200,200,200,0.28)'], [1, 'rgba(180,180,180,0)']]);
    const dark = mk(64, [[0, 'rgba(10,10,10,0.55)'], [0.7, 'rgba(10,10,10,0.3)'], [1, 'rgba(10,10,10,0)']]);
    const flash = mk(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.9)'], [0.6, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    const scan = document.createElement('canvas'); scan.width = 4; scan.height = 3;
    const sg = scan.getContext('2d'); sg.fillStyle = 'rgba(0,0,0,0.16)'; sg.fillRect(0, 0, 4, 1);
    const grain = document.createElement('canvas'); grain.width = grain.height = 160;
    const gg = grain.getContext('2d'); const id = gg.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    gg.putImageData(id, 0, 0);
    return { glow, smoke, dark, flash, scan, grain };
}

export function startGame(root) {
    root.innerHTML = `
    <canvas class="ag-canvas"></canvas>
    <canvas class="ag-hl"></canvas>
    <div class="ag-ui">
      <div class="ag-zoom"><button type="button" class="ag-btn ag-zoombtn" aria-label="Change zoom">x1.0</button></div>
      <button type="button" class="ag-btn ag-snap" hidden>SQUAD</button>
      <button type="button" class="ag-btn ag-snd" aria-label="Sound on or off">SND</button>
      <button type="button" class="ag-btn ag-vis" aria-label="Vision mode">WHT</button>
      <button type="button" class="ag-btn ag-fs" aria-label="Fullscreen">FULL</button>
      <button type="button" class="ag-btn ag-pause" aria-label="Pause">PAUSE</button>
      <svg width="0" height="0" style="position:absolute"><defs><filter id="agf-blk" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 1 0"/></filter><filter id="agf-red" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0 0.7 1 1 1"/><feFuncG type="table" tableValues="0 0 0.25 0.8 1"/><feFuncB type="table" tableValues="0 0 0 0.2 0.9"/></feComponentTransfer></filter><filter id="agf-day" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.03 0.3 0.62 0.95"/><feFuncG type="table" tableValues="0.05 0.38 0.66 0.93"/><feFuncB type="table" tableValues="0.03 0.2 0.4 0.75"/></feComponentTransfer></filter></defs></svg>
      <div class="ag-weapons"></div>
      <div class="ag-lobby" hidden></div>
      <button type="button" class="ag-fire" aria-label="Fire">FIRE</button>
      <div class="ag-stick"><div class="ag-knob"></div></div>
      <div class="ag-overlay">
        <div class="ag-panel">
          <div class="ag-ptitle"></div>
          <div class="ag-pstats"></div>
          <div class="ag-cards"></div>
          <button type="button" class="ag-go"></button>
          <button type="button" class="ag-go ag-go2"></button>
        </div>
      </div>
    </div>`;
    const cv = root.querySelector('.ag-canvas');
    const ctx = cv.getContext('2d');
    const hl = root.querySelector('.ag-hl'), hctx = hl.getContext('2d');
    const $ = (s) => root.querySelector(s);
    const ui = { fs: $('.ag-fs'), pause: $('.ag-pause'), weapons: $('.ag-weapons'), fire: $('.ag-fire'), stick: $('.ag-stick'), knob: $('.ag-knob'), overlay: $('.ag-overlay'), ptitle: $('.ag-ptitle'), pstats: $('.ag-pstats'), cards: $('.ag-cards'), lobby: $('.ag-lobby'), go: $('.ag-go'), go2: $('.ag-go2'), snap: $('.ag-snap'), zoom: $('.ag-zoombtn'), snd: $('.ag-snd'), vis: $('.ag-vis') };
    const VIS = [['WHT', 'WHITE HOT', ''], ['BLK', 'BLACK HOT', 'url(#agf-blk)'], ['RED', 'RED HOT', 'url(#agf-red)'], ['NVG', 'NIGHT VISION', 'url(#agf-day)'], ['COL', 'THERMAL OFF (COLOR)', '']];
    let visI = 0;
    function setVis(i) { visI = i % VIS.length; cv.style.filter = VIS[visI][2]; S.color = VIS[visI][0] === 'COL'; spr.glow = S.color ? spr.gw : spr.g0; spr.eg = S.color ? spr.gn : spr.g0; ui.vis.textContent = VIS[visI][0]; ui.vis.title = VIS[visI][1]; M.vis = visI; try { saveMeta(); } catch (_) {} }
    ui.vis.onclick = () => { setVis(visI + 1); };
    const spr = makeSprites();
    { spr.g0 = spr.glow; const mk = (tint) => { const c = document.createElement('canvas'); c.width = spr.glow.width; c.height = spr.glow.height; const g = c.getContext('2d'); if (tint) { g.drawImage(spr.glow, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height); } return c; }; spr.gw = mk('rgb(255,150,60)'); spr.gn = mk(null); spr.eg = spr.glow; }
    ui.snap.onclick = () => { const c = squadCentre(); if (c) { S.cam.x = c.x; S.cam.y = c.y; } };
    const scanPat = ctx.createPattern(spr.scan, 'repeat');

    let world = genWorld(1337);
    let outerPat = ctx.createPattern(world.base, 'repeat');
    let bctx = world.base.getContext('2d');
    const blocked = new Uint8Array(GN * GN);
    const cellOf = (v) => clamp(Math.floor((v + HALF) / GC), 0, GN - 1);
    const cellC = (i) => -HALF + (i + 0.5) * GC;
    function rebuildBlocked() {
        blocked.fill(0);
        for (const o of world.objs) {
            if (o.dead || o.k !== 'box' || !BLK[o.kind]) continue;
            const hx = o.w / 2 + 9, hy = o.l / 2 + 9;
            for (let cx = cellOf(o.x - hx); cx <= cellOf(o.x + hx); cx++) for (let cy = cellOf(o.y - hy); cy <= cellOf(o.y + hy); cy++) {
                if (Math.abs(cellC(cx) - o.x) <= hx && Math.abs(cellC(cy) - o.y) <= hy) blocked[cx + cy * GN] = 1;
            }
        }
    }
    function bfs(seeds) {
        const d = new Uint16Array(GN * GN).fill(65535);
        const q = new Int32Array(GN * GN); let qh = 0, qt = 0;
        for (const [sx, sy] of seeds) { const i = sx + sy * GN; if (d[i] === 65535) { d[i] = 0; q[qt++] = i; } }
        while (qh < qt) {
            const i = q[qh++], cx = i % GN, cy = (i / GN) | 0, nd = d[i] + 1;
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
                if (!dx && !dy) continue;
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= GN || ny >= GN) continue;
                const ni = nx + ny * GN;
                if (blocked[ni] || d[ni] <= nd) continue;
                if (dx && dy && (blocked[cx + dx + cy * GN] || blocked[cx + (cy + dy) * GN])) continue;
                d[ni] = nd; q[qt++] = ni;
            }
        }
        return d;
    }
    function stepDir(field, x, y) {
        if (!field) return null;
        const cx = cellOf(x), cy = cellOf(y), i = cx + cy * GN;
        let bd = field[i], best = null;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            if (!dx && !dy) continue;
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= GN || ny >= GN) continue;
            const ni = nx + ny * GN;
            if (blocked[ni] || field[ni] >= bd) continue;
            if (dx && dy && (blocked[cx + dx + cy * GN] || blocked[cx + (cy + dy) * GN])) continue;
            bd = field[ni]; best = [cellC(nx), cellC(ny)];
        }
        return best;
    }
    function nearWall(x, y) { const cx = cellOf(x), cy = cellOf(y); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < GN && ny < GN && blocked[nx + ny * GN]) return true; } return false; }
    function seedsAround(x, y, r) { const out = []; for (let cx = cellOf(x - r); cx <= cellOf(x + r); cx++) for (let cy = cellOf(y - r); cy <= cellOf(y + r); cy++) if (!blocked[cx + cy * GN] && Math.hypot(cellC(cx) - x, cellC(cy) - y) <= r) out.push([cx, cy]); if (!out.length) out.push([cellOf(x), cellOf(y)]); return out; }
    function freeNear(x, y) { for (let r = 0; r < 120; r += GC) for (let k = 0; k < 12; k++) { const a = k * TAU / 12, px = clamp(x + Math.cos(a) * r, -980, 980), py = clamp(y + Math.sin(a) * r, -980, 980); if (!blocked[cellOf(px) + cellOf(py) * GN]) return { x: px, y: py }; } return { x, y }; }
    function refreshFields() { rebuildBlocked(); S.fBase = bfs(seedsAround(0, 0, 108)); if (S.gm === 'escort') S.fLZ = bfs(seedsAround(S.lz.x, S.lz.y, 30)); }

    let W = 800, H = 560, DPR = 1;
    function resize() {
        const r = root.getBoundingClientRect();
        W = Math.max(280, Math.floor(r.width)); H = Math.max(260, Math.floor(r.height));
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR); hl.width = cv.width; hl.height = cv.height;
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(root);

    const S = {
        pend: { x: 0, y: 0 }, sm: { x: 0, y: 0 },
        mode: 'title', wave: 0, t: 0, timeLeft: 0, health: 100, score: 0, kills: 0, runKills: 0, total: 0, best: 0,
        orbit: 0, cam: { x: 0, y: 0 }, zoom: 0.6, zoomTarget: 0.6, zoomIdx: 0, shake: 0,
        ents: [], proj: [], parts: [], bodies: [], wrecks: [], threats: [], fires: [], delayed: [],
        weapon: 0, firing: false, keys: {}, stick: { x: 0, y: 0 }, endT: 0, muted: false, hurt: 0, banner: 0,
        ws: WEAPONS.map((w) => ({ ammo: w.mag, cd: 0, reloadT: 0, regenT: 0 })),
        lastShotSnd: 0, perks: [], P: defaultP(), chainDepth: 0, base: { hp: 600, max: 600 }, spawnQ: [], waveT: 0, baseBoomed: false,
        gm: 'defend', allies: [], lz: { x: 0, y: -900 }, saved: 0, squadN: 0, fT: 0, fBase: null, fLZ: null, fSquad: null, dirty: false, sidc: 0, sq: {}, loadout: [0, 1, 6], rc: 0, rx: 0, earnC: 0, earnX: 0, lvUps: [],
    };
    const rnd = Math.random;
    let M = defMeta(), storeOk = false;
    try { localStorage.setItem(SAVEKEY + '-t', '1'); localStorage.removeItem(SAVEKEY + '-t'); storeOk = true; const t = localStorage.getItem(SAVEKEY); if (t) M = Object.assign(defMeta(), JSON.parse(t)); } catch (_) { storeOk = false; }
    const saveMeta = () => { if (storeOk) { try { localStorage.setItem(SAVEKEY, JSON.stringify(M)); } catch (_) { /* ignore */ } } };
    const saveCode = () => btoa(JSON.stringify(M));
    const wlv = (id) => M.wl[id] || 0, upl = (id) => M.up[id] || 0;
    const slotsOf = () => 3 + upl('slots');
    function dayMissions() {
        const t = todayStr();
        if (!M.dm || M.dm.d !== t) {
            let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
            const r = mulberry(h), pool = MISSIONS.slice(), pick = [];
            while (pick.length < 3) { const i = Math.floor(r() * pool.length); const m = pool[i]; if (pick.some((q) => q.key === m.key)) { pool.splice(i, 1); if (!pool.length) break; continue; } pick.push(m); pool.splice(i, 1); }
            M.dm = { d: t, ids: pick.map((m) => m.id), p: {}, c: [] };
        }
        return M.dm;
    }
    function mprog(key, n, mx) { const dm = dayMissions(); dm.p[key] = mx ? Math.max(dm.p[key] || 0, n) : (dm.p[key] || 0) + n; }
    const P = () => S.P;
    const capOf = (i) => {
        const base = i === 3 ? P().hellCap : i === 4 ? P().predCap : i === 5 ? Math.max(2, Math.round(P().hellCap / 2)) : WEAPONS[i].mag * P().mag;
        return Math.max(1, Math.round(base * (1 + 0.15 * wlv(WEAPONS[i].id)) * (1 + 0.1 * upl('ammo'))));
    };

    // ---------- audio ----------
    let ac = null, master = null, noiseBuf = null;
    function initAudio() {
        if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
        try {
            ac = new (window.AudioContext || window.webkitAudioContext)();
            master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
            noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
            const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        } catch (e) { ac = null; }
    }
    function noise(dur, type, freq, gain, sweepTo) {
        if (!ac || S.muted) return;
        const t = ac.currentTime;
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = 0.6 + Math.random() * 0.5;
        const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
        if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
        const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random() * 0.5, dur + 0.05);
    }
    function thump(freq, dur, gain) {
        if (!ac || S.muted) return;
        const t = ac.currentTime; const o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(30, t + dur);
        const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
    const sfx = {
        g25() { const n = performance.now(); if (n - S.lastShotSnd < 60) return; S.lastShotSnd = n; noise(0.06, 'highpass', 1400, 0.5); thump(120, 0.07, 0.4); },
        g40() { noise(0.12, 'lowpass', 1800, 0.7, 300); thump(90, 0.16, 0.6); },
        h105() { noise(0.5, 'lowpass', 900, 1.0, 120); thump(70, 0.5, 1.0); },
        missile() { noise(0.7, 'bandpass', 600, 0.5, 2400); },
        boom(big, v) { v = v == null ? 1 : v; noise(big ? 1.2 : 0.5, 'lowpass', big ? 700 : 1400, (big ? 1.1 : 0.7) * v, 80); thump(big ? 60 : 90, big ? 0.9 : 0.35, (big ? 1 : 0.6) * v); if (big) { setTimeout(() => { noise(1.4, 'lowpass', 260, 0.5 * v, 50); thump(38, 1.0, 0.5 * v); }, 160); } },
        warn() { thump(520, 0.12, 0.35); setTimeout(() => thump(520, 0.12, 0.35), 160); },
        hit() { noise(0.06, 'bandpass', 3000, 0.3); },
        hurt() { noise(0.3, 'lowpass', 500, 0.7, 100); thump(55, 0.3, 0.8); },
        empty() { noise(0.03, 'highpass', 2500, 0.2); },
        pick() { noise(0.1, 'bandpass', 2000, 0.3); },
    };

    // ---------- projection ----------
    let cr = 1, sr = 0;
    function setView() { cr = Math.cos(S.orbit); sr = Math.sin(S.orbit); }
    const OX = () => W / 2, OY = () => H / 2;
    function proj(x, y, z) {
        const dx = x - S.cam.x, dy = y - S.cam.y;
        const xp = dx * cr + dy * sr, yp = -dx * sr + dy * cr;
        return [OX() + xp * S.zoom, OY() + yp * S.zoom * K - (z || 0) * S.zoom * HZ, yp];
    }

    const AIM = { x: 0, y: 0 }, MS = { x: 0, y: 0, on: false };
    function refreshAim() {
        if (!MS.on || S.mode === 'title') { AIM.x = S.cam.x; AIM.y = S.cam.y; return; }
        const xp = (MS.x - OX()) / S.zoom, yp = (MS.y - OY()) / (S.zoom * K);
        AIM.x = clamp(S.cam.x + xp * cr - yp * sr, -1000, 1000); AIM.y = clamp(S.cam.y + xp * sr + yp * cr, -1000, 1000);
    }

    // ---------- entities ----------
    const nodePos = (n) => ({ x: ROADS[n[0]], y: ROADS[n[1]] });
    function neighbors(n) {
        const out = [];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i = n[0] + dx, j = n[1] + dy;
            if (i >= 0 && i < 5 && j >= 0 && j < 5) out.push([i, j]);
        }
        return out;
    }
    function pickNext(seed, step, from, to) {
        let nb = neighbors(to).filter((n) => !(n[0] === from[0] && n[1] === from[1]));
        if (!nb.length) nb = [from];
        return nb[h32(seed, step) % nb.length];
    }
    function hpScale() { return 1 + 0.07 * (S.wave - 1); }
    const CENTER = { x: 0, y: 0 };
    function edgePoint() {
        const side = Math.floor(rnd() * 4), t = (rnd() * 2 - 1) * 960;
        return side === 0 ? { x: t, y: -975 } : side === 1 ? { x: t, y: 975 } : side === 2 ? { x: -975, y: t } : { x: 975, y: t };
    }
    function makeEnt(kind, x, y, extra) {
        const sp = SPEC[kind];
        const hp = sp.hp * (kind === 'sol' ? 1 + (hpScale() - 1) * 0.5 : hpScale());
        return Object.assign({ kind, x, y, h: Math.atan2(CENTER.y - y, CENTER.x - x), hp, max: hp, dead: false, speed: sp.speed * (0.85 + rnd() * 0.3), phase: rnd() * 6, panic: 0, aimT: 2 + rnd() * 4, state: 'adv', st: 0, lookX: 0, lookY: 0, cover: null, stuck: 0, detour: 0, dside: rnd() < 0.5 ? 1 : -1, lane: 17, seed: 0, step: 0, from: [0, 0], to: [0, 0], dx: 1, dy: 0, arrived: false, atk: 0 }, extra || {});
    }
    function nextToCenter(n, seed, step) {
        if (n[0] === 2 && n[1] === 2) return null;
        const nb = neighbors(n); let md = 99;
        for (const q of nb) md = Math.min(md, Math.abs(q[0] - 2) + Math.abs(q[1] - 2));
        const best = nb.filter((q) => Math.abs(q[0] - 2) + Math.abs(q[1] - 2) === md);
        return best[h32(seed, step) % best.length];
    }
    function spawnEsc(kind, count) {
        const c = squadCentre(); if (!c) return;
        const toLz = Math.atan2(S.lz.y - c.y, S.lz.x - c.x);
        for (let i = 0; i < count; i++) {
            let pos = null;
            for (let tries = 0; tries < 25 && !pos; tries++) {
                const a = toLz + (rnd() - 0.5) * (kind === 'sol' ? 3.4 : 1.2), r = (kind === 'sol' ? 380 : 200) + rnd() * 260;
                const px = clamp(c.x + Math.cos(a) * r, -960, 960), py = clamp(c.y + Math.sin(a) * r, -960, 960);
                if (!blocked[cellOf(px) + cellOf(py) * GN]) pos = { x: px, y: py };
            }
            if (!pos) continue;
            if (kind === 'heli') { const ed = { x: clamp(c.x + (rnd() < 0.5 ? -1 : 1) * 700, -960, 960), y: clamp(c.y + (rnd() - 0.5) * 900, -960, 960) }; S.ents.push(makeEnt('heli', ed.x, ed.y, { aimT: 3 + rnd() * 3, orb: rnd() * TAU, orbDir: rnd() < 0.5 ? 1 : -1, atk: 0 })); break; }
            if (kind !== 'sol') { S.ents.push(makeEnt(kind, pos.x, pos.y, { aimT: 3 + rnd() * 4 })); continue; }
            const sid = ++S.sidc, sv = 1 + (rnd() - 0.5) * 0.16, ang = toLz + Math.PI;
            for (let m = 0; m < count + 2; m++) { const lat = (m - (count + 1) / 2) * 13; const q = freeNear(pos.x + Math.cos(ang + Math.PI / 2) * lat, pos.y + Math.sin(ang + Math.PI / 2) * lat); const e = makeEnt('sol', q.x, q.y, { sid }); e.speed *= sv; S.ents.push(e); }
            break;
        }
    }
    function spawnSquad(kind, count) {
        if (S.gm === 'escort') return spawnEsc(kind, count);
        if (kind === 'sol') {
            const p = edgePoint(), sid = ++S.sidc, sv = 1 + (rnd() - 0.5) * 0.16;
            const inward = Math.atan2(-p.y, -p.x), cx = Math.cos(inward + Math.PI / 2), cy = Math.sin(inward + Math.PI / 2);
            for (let i = 0; i < count; i++) { const lat = (i - (count - 1) / 2) * 13, back = Math.abs(i - (count - 1) / 2) * 7; const q = freeNear(clamp(p.x + cx * lat - Math.cos(inward) * back, -985, 985), clamp(p.y + cy * lat - Math.sin(inward) * back, -985, 985)); const e = makeEnt('sol', q.x, q.y, { sid }); e.speed *= sv / 1; S.ents.push(e); }
        } else if (kind === 'heli') {
            const p = edgePoint(); S.ents.push(makeEnt('heli', p.x, p.y, { aimT: 3 + rnd() * 3, orb: rnd() * TAU, orbDir: rnd() < 0.5 ? 1 : -1, atk: 0 }));
        } else if (kind === 'aa') {
            const a = rnd() * TAU, r = 350 + rnd() * 450;
            S.ents.push(makeEnt('aa', clamp(Math.cos(a) * r, -940, 940), clamp(Math.sin(a) * r, -940, 940), { aimT: 3 + rnd() * 4 }));
        } else {
            const side = Math.floor(rnd() * 4), idx = Math.floor(rnd() * 5);
            const node = side === 0 ? [idx, 0] : side === 1 ? [idx, 4] : side === 2 ? [0, idx] : [4, idx];
            const nodeP = nodePos(node);
            const out = side === 0 ? { x: 0, y: -1 } : side === 1 ? { x: 0, y: 1 } : side === 2 ? { x: -1, y: 0 } : { x: 1, y: 0 };
            S.ents.push(makeEnt(kind, nodeP.x + out.x * 120, nodeP.y + out.y * 120, { seed: Math.floor(rnd() * 1e6), from: node, to: node, dx: -out.x, dy: -out.y }));
        }
    }

    function newRun(gm) {
        S.P = defaultP(); S.perks = []; S.wave = 0; S.score = 0; S.runKills = 0; S.health = 100;
        S.P.hullMax += 25 * upl('hull'); S.P.reload *= Math.pow(0.94, upl('reload')); S.P.mrRegen *= Math.pow(0.94, upl('reload')); S.P.dmg *= 1 + 0.01 * (M.level - 1);
        S.health = S.P.hullMax;
        const bmax = 600 + 60 * upl('basea'); S.base = { hp: bmax, max: bmax }; S.baseBoomed = false;
        S.loadout = M.loadout.map((id) => WSHOP[id].idx).filter((i, k, a) => a.indexOf(i) === k);
        if (!S.loadout.length) S.loadout = [0];
        S.weapon = S.loadout[0]; S.rc = 0; S.rx = 0; S.earnC = 0; S.earnX = 0; S.lvUps = []; M.runs++; mprog('runs', 1);
        world = genWorld(Math.floor(rnd() * 1e9));
        outerPat = ctx.createPattern(world.base, 'repeat'); bctx = world.base.getContext('2d');
        S.gm = gm || S.gm || 'defend'; S.saved = 0; S.allies = [];
        S.fires = []; S.delayed = [];
        refreshFields();
        for (let k = 0; k < upl('vet'); k++) { const pool = PERKS.filter((q) => (S.perks.filter((z) => z.id === q.id).length) < q.max); const q = pool[Math.floor(rnd() * pool.length)]; q.apply(S.P, S); S.perks.push(q); }
        buildWeaponButtons();
        nextWave();
    }
    function nextWave() {
        S.wave++;
        const n = S.wave; mprog('wave', n, true);
        world = genWorld(Math.floor(rnd() * 1e9), Math.floor(rnd() * 4));
        outerPat = ctx.createPattern(world.base, 'repeat'); bctx = world.base.getContext('2d');
        S.dirty = false; refreshFields();
        if ((M.runs || 0) <= 1) { S.toasts = [{ txt: 'DRAG THE MAP TO AIM THE CAMERA', t: 5 }, { txt: 'HOLD FIRE TO SHOOT. TAP A WEAPON TO SWITCH', t: 5 }, { txt: 'PROTECT THE BASE. KILLS BUILD A COMBO', t: 5 }]; } else S.toasts = [];
        S.mode = 'play'; S.kills = 0; S.endT = 0; S.firing = false; S.shake = 0; S.banner = 2.4; S.waveT = 0;
        S.ents = []; S.proj = []; S.parts = []; S.bodies = []; S.wrecks = []; S.threats = []; S.fires = []; S.delayed = []; S.spawnQ = [];
        S.orbit = rnd() * TAU;
        S.ws.forEach((w, i) => { w.ammo = capOf(i); w.cd = 0; w.reloadT = 0; w.regenT = 0; });
        const add = (kind, count, t) => S.spawnQ.push({ kind, count, t });
        if (S.gm === 'escort') {
            const sx = (rnd() - 0.5) * 900, ex = (rnd() - 0.5) * 900;
            const st = freeNear(sx, 905), lz = freeNear(ex, -905);
            S.lz = lz; S.saved = 0; S.fLZ = bfs(seedsAround(lz.x, lz.y, 30));
            S.allies = [];
            S.squadN = Math.min(8, 5 + Math.floor(n / 3));
            for (let i = 0; i < S.squadN; i++) { const q = freeNear(st.x + (i - S.squadN / 2) * 12, st.y + (rnd() - 0.5) * 16); S.allies.push({ ally: true, kind: 'sol', x: q.x, y: q.y, h: -Math.PI / 2, hp: 100, max: 100, speed: 27 + rnd() * 4, phase: rnd() * 6, dead: false, saved: false, fightT: 0, pushT: 0, atk: 0 }); }
            S.cam.x = st.x; S.cam.y = st.y - 60;
            const span = 70;
            let sol = Math.min(60, 11 + 3 * n);
            while (sol > 0) { const cc = Math.min(sol, 3 + Math.floor(rnd() * 3)); add('sol', cc, 2 + rnd() * (span - 10)); sol -= cc; }
            for (let i = 0; i < Math.min(6, 1 + Math.floor(n / 2)); i++) add('aa', 1, 0);
            for (let i = 0; i < Math.min(5, Math.floor(n / 2)); i++) add('tank', 1, 0);
            if (n >= 3) for (let i = 0; i < Math.min(3, Math.floor(n / 3)); i++) add('heli', 1, 6 + rnd() * 40);
            S.fSquad = null; S.fT = 0; S.sidc = 0;
        } else {
        const span = Math.min(30, 8 + n * 2);
        let sol = Math.min(40, 6 + 2 * n);
        while (sol > 0) { const c = Math.min(sol, 4 + Math.floor(rnd() * 3)); add('sol', c, rnd() * span); sol -= c; }
        for (let i = 0; i < Math.min(8, 1 + Math.floor(n / 2)); i++) add('truck', 1, rnd() * span);
        if (n >= 2) for (let i = 0; i < Math.min(6, Math.floor(n / 2)); i++) add('jeep', 1, rnd() * span);
        if (n >= 3) for (let i = 0; i < Math.min(6, Math.floor((n - 1) / 2)); i++) add('apc', 1, rnd() * span);
        if (n >= 2) for (let i = 0; i < Math.min(7, 1 + Math.floor(n / 2)); i++) add('aa', 1, 0);
        if (n >= 4) for (let i = 0; i < Math.min(5, Math.floor((n - 2) / 2)); i++) add('tank', 1, rnd() * span);
        if (n >= 3) for (let i = 0; i < Math.min(4, Math.floor(n / 3)); i++) add('heli', 1, 4 + rnd() * span);
        if (n % 5 === 0) { add('boss', 1, span * 0.5); if (n >= 15) add('boss', 1, span * 0.8); }
        }
        S.total = S.spawnQ.reduce((t, q) => t + q.count, 0);
        if (S.gm !== 'escort') { S.cam.x = 0; S.cam.y = 0; }
        ui.snap.hidden = S.gm !== 'escort'; root.classList.remove('is-lobby'); ui.lobby.hidden = true;
        ui.overlay.hidden = true; ui.overlay.classList.remove('is-on');
        ui.cards.innerHTML = '';
    }
    function hitBase(d) { if (S.mode === 'play' && S.base.hp > 0) S.base.hp = Math.max(0, S.base.hp - d); }
    function alertNear(x, y, radius) {
        for (const e of S.ents) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - x, e.y - y);
            if (d > radius) continue;
            if (e.kind === 'sol' && e.state === 'adv' && rnd() < 0.88) { e.state = 'look'; e.st = 0.3 + rnd() * 0.4; e.lookX = x; e.lookY = y; }
            else if (e.kind !== 'sol' && e.kind !== 'aa') e.panic = Math.max(e.panic, 1.5);
        }
    }
    function findCover(e) {
        const G = gunshipPos();
        let best = null, bd = 9999;
        for (const o of world.objs) {
            if (o.dead || o.k !== 'box' || !BLK[o.kind] || o.kind === 'mast') continue;
            const dx = o.x - e.x, dy = o.y - e.y;
            if (Math.abs(dx) > 260 + o.w / 2 || Math.abs(dy) > 260 + o.l / 2) continue;
            let ux = G.x - o.x, uy = G.y - o.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
            const half = Math.abs(ux) * o.w / 2 + Math.abs(uy) * o.l / 2 + 12;
            const tx = -uy, ty = ux, ext = Math.abs(tx) * o.w / 2 + Math.abs(ty) * o.l / 2;
            const lat = clamp((e.x - o.x) * tx + (e.y - o.y) * ty, -ext, ext);
            const px = o.x - ux * half + tx * lat, py = o.y - uy * half + ty * lat;
            if (Math.abs(px) > 985 || Math.abs(py) > 985 || blocked[cellOf(px) + cellOf(py) * GN]) continue;
            const d = Math.hypot(px - e.x, py - e.y);
            if (d < bd && d < 260) { bd = d; best = { x: px, y: py }; }
        }
        return best;
    }
    function pushOut(e, rad) {
        for (const o of world.objs) {
            if (o.dead || o.k !== 'box' || !BLK[o.kind]) continue;
            const hx = o.w / 2 + rad, hy = o.l / 2 + rad;
            const dx = e.x - o.x, dy = e.y - o.y;
            if (Math.abs(dx) < hx && Math.abs(dy) < hy) {
                const px = hx - Math.abs(dx), py = hy - Math.abs(dy);
                if (px < py) e.x += (dx < 0 ? -px : px); else e.y += (dy < 0 ? -py : py);
            }
        }
    }
    const BASE_DPS = { heli: 9, sol: 2.2, truck: 5, jeep: 4, apc: 8, tank: 14, boss: 40 };
    function squadCentre() {
        let n = 0, x = 0, y = 0;
        for (const a of S.allies) if (!a.dead && !a.saved) { n++; x += a.x; y += a.y; }
        return n ? { x: x / n, y: y / n, n } : null;
    }
    function muzzle(e, size) { addPart({ k: 'flash', x: e.x + Math.cos(e.h) * 5, y: e.y + Math.sin(e.h) * 5, z: 6, vz: 0, vx: 0, vy: 0, life: 0.08, max: 0.08, size: size || 7 }); }
    function moveAlong(e, field, spd, dt, fx, fy) {
        const sp = SPEC.sol;
        let t = stepDir(field, e.x, e.y), tx, ty;
        if (t) { tx = t[0]; ty = t[1]; } else { tx = fx; ty = fy; }
        const want = Math.atan2(ty - e.y, tx - e.x);
        e.h += clamp(angDiff(e.h, want), -sp.turn * dt, sp.turn * dt);
        const ox = e.x, oy = e.y;
        e.x += Math.cos(e.h) * spd * dt; e.y += Math.sin(e.h) * spd * dt;
        pushOut(e, 3);
        e.x = clamp(e.x, -995, 995); e.y = clamp(e.y, -995, 995);
        return Math.hypot(e.x - ox, e.y - oy);
    }
    function updateSoldier(e, dt) {
        const esc = S.gm === 'escort';
        let move = true, spd = e.speed * (e.panic > 0 ? 1.3 : 1), field = null, faceX = null, faceY = null, gx = 0, gy = 0;
        let tgtA = null;
        if (esc) { let bd = 95; for (const a of S.allies) { if (a.dead || a.saved) continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; tgtA = a; } } }
        if (e.state === 'look') { e.st -= dt; move = false; faceX = e.lookX; faceY = e.lookY; if (e.st <= 0) { e.cover = findCover(e); if (e.cover) { e.cfield = bfs([[cellOf(e.cover.x), cellOf(e.cover.y)]]); e.state = 'cover'; e.st = 6; } else e.state = 'adv'; } }
        else if (e.state === 'cover') {
            field = e.cfield; gx = e.cover.x; gy = e.cover.y; spd *= 1.5; e.st -= dt;
            if (Math.hypot(gx - e.x, gy - e.y) < 9 || e.st <= 0) { e.state = 'hold'; e.st = 2.5 + rnd() * 3; e.cfield = null; }
        } else if (e.state === 'hold') { move = false; e.st -= dt; if (e.st <= 0) { e.state = 'adv'; e.cover = null; } if (e.cover && tgtA) { faceX = tgtA.x; faceY = tgtA.y; } }
        else if (esc && tgtA) {
            move = false; faceX = tgtA.x; faceY = tgtA.y; tgtA.hp -= 4.2 * dt;
            e.atk -= dt; if (e.atk <= 0) { e.atk = 0.3 + rnd() * 0.4; muzzle(e); }
        } else if (!esc && Math.hypot(e.x, e.y) < 104) {
            move = false; faceX = 0; faceY = 0; hitBase(BASE_DPS.sol * dt);
            e.atk -= dt; if (e.atk <= 0) { e.atk = 0.35 + rnd() * 0.5; muzzle(e); }
        } else {
            if (esc) { const c = squadCentre(); if (!c) return; field = S.fSquad; gx = c.x; gy = c.y; } else { field = S.fBase; gx = 0; gy = 0; }
            if (field && e.sid && S.sq[e.sid] && S.sq[e.sid].n > 1) { const d = field[cellOf(e.x) + cellOf(e.y) * GN], avg = S.sq[e.sid].sum / S.sq[e.sid].n; if (d < 60000) { if (avg - d > 1.4) spd *= 0.55; else if (d - avg > 1.4) spd *= 1.3; } }
            if (e.state === 'adv' && nearWall(e.x, e.y) && rnd() < dt * (e.sid ? 0.05 : 0.14)) { e.state = 'hold'; e.st = 0.7 + rnd() * 1.3; e.cover = null; }
        }
        if (faceX !== null) { const df = angDiff(e.h, Math.atan2(faceY - e.y, faceX - e.x)); e.h += clamp(df, -12 * dt, 12 * dt); }
        if (!move) return;
        moveAlong(e, field, spd, dt, gx, gy);
    }
    function updateAlly(a, dt) {
        if (a.dead || a.saved) return;
        if (a.hp <= 0) { a.dead = true; S.bodies.push({ x: a.x, y: a.y, h: a.h, t: 0 }); sparks(a.x, a.y, 4, 40); return; }
        a.phase += dt * 8;
        let tgt = null, bd = 150;
        for (const e of S.ents) { if (e.dead || (e.kind !== 'sol' && e.kind !== 'aa')) continue; const d = Math.hypot(e.x - a.x, e.y - a.y); if (d < bd) { bd = d; tgt = e; } }
        if (tgt && a.pushT <= 0) {
            a.fightT += dt;
            a.h += clamp(angDiff(a.h, Math.atan2(tgt.y - a.y, tgt.x - a.x)), -12 * dt, 12 * dt);
            tgt.hp -= 5 * dt; tgt.panic = 1;
            a.atk -= dt; if (a.atk <= 0) { a.atk = 0.25 + rnd() * 0.35; muzzle(a, 6); }
            if (tgt.hp <= 0) kill(tgt);
            if (a.fightT > 8) { a.pushT = 4; a.fightT = 0; }
            return;
        }
        if (a.pushT > 0) a.pushT -= dt; else a.fightT = Math.max(0, a.fightT - dt);
        if (Math.hypot(a.x - S.lz.x, a.y - S.lz.y) < 50) { a.saved = true; S.saved++; M.sv = (M.sv || 0) + 1; checkMedals(); mprog('saved', 1); S.score += 500; S.rc += 60; S.rx += 20; sfx.pick(); return; }
        moveAlong(a, S.fLZ, a.speed, dt, S.lz.x, S.lz.y);
        for (const b of S.allies) { if (b === a || b.dead || b.saved) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < 9 && d > 0.01) { a.x += dx / d * 14 * dt; a.y += dy / d * 14 * dt; } }
    }
    function updateHeli(e, dt) {
        const sp = SPEC[e.kind];
        let tx = 0, ty = 0, tgt = null;
        if (S.gm === 'escort') { const c = squadCentre(); if (c) { tx = c.x; ty = c.y; } let bd = 1e9; for (const a of S.allies) { if (a.dead || a.saved) continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; tgt = a; } } if (tgt) { tx = tgt.x; ty = tgt.y; } }
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
        const R = 120;
        let wantX, wantY;
        if (d > R + 40) { wantX = tx; wantY = ty; e.onSite = false; }
        else { e.onSite = true; e.orb += e.orbDir * dt * 0.45; wantX = tx + Math.cos(e.orb) * R; wantY = ty + Math.sin(e.orb) * R; }
        const want = Math.atan2(wantY - e.y, wantX - e.x);
        e.h += clamp(angDiff(e.h, want), -sp.turn * dt, sp.turn * dt);
        const spd = e.speed * (e.onSite ? 0.55 : 1) * (e.panic > 0 ? 1.2 : 1);
        e.x = clamp(e.x + Math.cos(e.h) * spd * dt, -990, 990); e.y = clamp(e.y + Math.sin(e.h) * spd * dt, -990, 990);
        if (e.onSite) {
            if (tgt) tgt.hp -= BASE_DPS.heli * 0.7 * dt; else if (S.gm !== 'escort') hitBase(BASE_DPS.heli * dt);
            e.atk -= dt; if (e.atk <= 0) { e.atk = 0.12 + rnd() * 0.1; const aa = Math.atan2(ty - e.y, tx - e.x); addPart({ k: 'flash', x: e.x + Math.cos(aa) * 14, y: e.y + Math.sin(aa) * 14, z: 22, vz: 0, vx: 0, vy: 0, life: 0.07, max: 0.07, size: 8 }); }
        }
    }
    function updateVehicle(e, dt) {
        const sp = SPEC[e.kind];
        if (S.gm === 'escort') {
            let tgt = null, bd = 230;
            for (const a of S.allies) { if (a.dead || a.saved) continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; tgt = a; } }
            if (tgt) {
                e.h += clamp(angDiff(e.h, Math.atan2(tgt.y - e.y, tgt.x - e.x)), -sp.turn * dt, sp.turn * dt);
                tgt.hp -= (BASE_DPS[e.kind] || 8) * 0.7 * dt;
                e.atk -= dt; if (e.atk <= 0) { e.atk = 0.5 + rnd() * 0.4; addPart({ k: 'flash', x: e.x + Math.cos(e.h) * 22, y: e.y + Math.sin(e.h) * 22, z: 9, vz: 0, vx: 0, vy: 0, life: 0.1, max: 0.1, size: 13 }); }
            }
            return;
        }
        if (e.arrived || Math.hypot(e.x, e.y) < 98) {
            e.arrived = true; hitBase((BASE_DPS[e.kind] || 6) * dt);
            const df = angDiff(e.h, Math.atan2(-e.y, -e.x)); e.h += clamp(df, -sp.turn * dt, sp.turn * dt);
            e.atk -= dt; if (e.atk <= 0) { e.atk = 0.4 + rnd() * 0.4; addPart({ k: 'flash', x: e.x + Math.cos(e.h) * 18, y: e.y + Math.sin(e.h) * 18, z: 9, vz: 0, vx: 0, vy: 0, life: 0.1, max: 0.1, size: 12 }); }
            return;
        }
        const B = nodePos(e.to);
        const tx = B.x - e.dy * e.lane, ty = B.y + e.dx * e.lane;
        const dd = Math.hypot(tx - e.x, ty - e.y);
        if (dd < sp.arrive) {
            const nx = nextToCenter(e.to, e.seed, e.step++);
            if (!nx) { e.arrived = true; return; }
            const N = nodePos(nx), l = Math.hypot(N.x - B.x, N.y - B.y) || 1;
            e.dx = (N.x - B.x) / l; e.dy = (N.y - B.y) / l; e.from = e.to; e.to = nx;
            return;
        }
        const want = Math.atan2(ty - e.y, tx - e.x), diff = angDiff(e.h, want);
        e.h += clamp(diff, -sp.turn * dt, sp.turn * dt);
        const spd = e.speed * (e.panic > 0 ? 1.25 : 1) * (Math.abs(diff) > 0.7 ? 0.5 : 1);
        e.x += Math.cos(e.h) * spd * dt; e.y += Math.sin(e.h) * spd * dt;
        if (rnd() < dt * 8) addPart({ k: 'dark', x: e.x - Math.cos(e.h) * 16, y: e.y - Math.sin(e.h) * 16, z: 3, vz: 6, vx: 0, vy: 0, life: 0.8, max: 0.8, size: 4, grow: 5 });
    }

    // ---------- effects ----------
    function addPart(p) { if (S.parts.length < 1100) S.parts.push(p); }
    function smokePuff(x, y, size, life, vx = 0, vy = 0, dark = false, z = 3, vz = 12) {
        addPart({ k: dark ? 'dark' : 'smoke', x, y, z, vz, vx, vy, life, max: life, size, grow: size * 1.4 });
    }
    function sparks(x, y, n, sp) {
        for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = sp * (0.3 + rnd()); addPart({ k: 'spark', x, y, z: 4, vz: 30 + rnd() * 90, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + rnd() * 0.5, max: 0.8, size: 1.5 }); }
    }
    function scorch(x, y, r) {
        const px = x + HALF, py = y + HALF;
        for (let i = 0; i < 5; i++) {
            const a = rnd() * TAU, d = rnd() * r * 0.45, rr = r * (0.5 + rnd() * 0.5);
            const gx = px + Math.cos(a) * d, gy = py + Math.sin(a) * d;
            const gr = bctx.createRadialGradient(gx, gy, 0, gx, gy, rr);
            gr.addColorStop(0, 'rgba(8,8,8,0.55)'); gr.addColorStop(0.7, 'rgba(8,8,8,0.25)'); gr.addColorStop(1, 'rgba(8,8,8,0)');
            bctx.fillStyle = gr; bctx.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
            if (world.baseC) { const cc = world.baseC.getContext('2d'), g2 = cc.createRadialGradient(gx, gy, 0, gx, gy, rr); g2.addColorStop(0, 'rgba(10,8,6,0.55)'); g2.addColorStop(1, 'rgba(10,8,6,0)'); cc.fillStyle = g2; cc.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); }
        }
    }
    function boom(x, y, r, strong) {
        addPart({ k: 'flash', x, y, z: 8, vz: 0, vx: 0, vy: 0, life: 0.28, max: 0.28, size: r * 1.2 });
        addPart({ k: 'ring', x, y, z: 0, vz: 0, vx: 0, vy: 0, life: 0.5, max: 0.5, size: r * 1.7 });
        const n = Math.floor(clamp(r / 4, 4, 34));
        for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = rnd() * r * 0.6; smokePuff(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.25 + rnd() * 0.35), 1.4 + rnd() * 2.4, Math.cos(a) * 14, Math.sin(a) * 14, rnd() < 0.35, 4, 10 + rnd() * 30); }
        sparks(x, y, Math.floor(r / 3), r * 5);
        addPart({ k: 'heat', x, y, z: 0, vz: 0, vx: 0, vy: 0, life: 4, max: 4, size: r * 1.1 });
        scorch(x, y, r * 0.8);
        S.shake = Math.max(S.shake, strong ? Math.min(14, r / 9) : Math.min(5, r / 14));
        { const dd = Math.hypot(x - S.cam.x, y - S.cam.y); sfx.boom(r > 70, clamp(1.15 - dd / 1300, 0.22, 1)); }
    }
    function destroyObj(o) {
        S.dirty = true;
        o.dead = true;
        if (o.k === 'box') { o.h = Math.max(2, o.h * 0.14); o.tone = 38; }
        S.score += o.k === 'jet' ? 200 : o.kind === 'bld' ? 60 : 20;
        const r = o.k === 'jet' ? 50 : o.kind === 'bld' ? Math.min(90, 30 + Math.max(o.w, o.l) * 0.25) : 26;
        addPart({ k: 'flash', x: o.x, y: o.y, z: 8, vz: 0, vx: 0, vy: 0, life: 0.3, max: 0.3, size: r });
        for (let i = 0; i < 10; i++) smokePuff(o.x + (rnd() - 0.5) * (o.w || 30), o.y + (rnd() - 0.5) * (o.l || 30), r * 0.4, 2 + rnd() * 3, 0, 0, rnd() < 0.5, 4, 14 + rnd() * 20);
        sparks(o.x, o.y, 8, 120); scorch(o.x, o.y, r);
        S.wrecks.push({ x: o.x, y: o.y, h: 0, t: 0, kind: 'rubble', boomAt: 0, noBox: true });
        sfx.boom(false);
    }
    function applyDamage(x, y, radius, dmg) {
        const Pp = P();
        for (const e of S.ents) {
            if (e.dead) continue;
            const sp = SPEC[e.kind];
            const d = Math.hypot(e.x - x, e.y - y);
            if (d > radius + sp.size * 0.5) continue;
            const f = 1 - 0.7 * clamp(d / (radius + sp.size), 0, 1);
            let dd = dmg * f; if (Pp.crit > 0 && rnd() < Pp.crit) dd *= 2;
            e.hp -= dd; e.panic = 3; S.hitT = 0.22;
            if (e.hp <= 0) kill(e);
        }
        for (const a of S.allies) {
            if (a.dead || a.saved) continue;
            const d = Math.hypot(a.x - x, a.y - y);
            if (d > radius + 4) continue;
            a.hp -= dmg * 0.5 * (1 - 0.7 * clamp(d / (radius + 6), 0, 1));
        }
        if (dmg >= 40) {
            for (const o of world.objs) {
                if (o.dead || o.k === 'tree') continue;
                const reach = radius + (o.k === 'box' ? Math.max(o.w, o.l) * 0.5 : 20);
                if (Math.hypot(o.x - x, o.y - y) > reach) continue;
                o.hp -= dmg * 0.7;
                if (o.hp <= 0) destroyObj(o);
            }
        }
    }
    function checkMedals() {
        if (!M.ach) M.ach = {};
        for (const m of MEDALS) {
            if (M.ach[m.id] || m.f(M) < m.goal) continue;
            M.ach[m.id] = 1; M.credits += m.rew; S.earnC += m.rew; saveMeta();
            (S.toasts = S.toasts || []).push({ txt: 'MEDAL: ' + m.name.toUpperCase() + '  +' + m.rew, t: 4 });
        }
    }
    function kill(e) {
        e.dead = true; S.kills++; S.runKills++; S.score += SPEC[e.kind].score;
        S.killT = 0.6; S.cmb = (S.cmb || 0) + 1; S.cmbT = 3; S.score += Math.min(10, S.cmb) * 10;
        M.tk = (M.tk || 0) + 1; M.bc = Math.max(M.bc || 0, S.cmb); if (e.kind === 'heli') M.hk = (M.hk || 0) + 1; if (e.kind === 'boss') { M.bk = (M.bk || 0) + 1; S.slow = 1.3; } checkMedals();
        mprog(e.kind === 'sol' ? 'sol' : 'veh', 1); if (e.kind === 'aa') mprog('aa', 1);
        { const r = REWARD[e.kind] || [5, 3]; S.rc += r[0]; S.rx += r[1]; }
        if (e.kind === 'sol') alertNear(e.x, e.y, 190);
        const Pp = P();
        if (Pp.scav) { S.health = Math.min(Pp.hullMax, S.health + 0.7 * Pp.scav); S.ws[3].regenT += 2 * Pp.scav; S.ws[4].regenT += 3 * Pp.scav; S.ws[5].regenT += 2 * Pp.scav; }
        if (e.kind === 'sol' || e.kind === 'aa') {
            S.bodies.push({ x: e.x, y: e.y, h: e.h + rnd() - 0.5, t: 0 });
            if (S.bodies.length > 120) S.bodies.shift();
            sparks(e.x, e.y, 4, 40);
        } else {
            S.wrecks.push({ x: e.x, y: e.y, h: e.h, t: 0, kind: e.kind, boomAt: 0.5 });
            boom(e.x, e.y, e.kind === 'boss' ? 110 : e.kind === 'apc' || e.kind === 'tank' ? 70 : 55, e.kind === 'boss');
        }
        if (Pp.chain > 0 && S.chainDepth < 3) {
            S.chainDepth++;
            const r = 28 + 14 * Pp.chain;
            addPart({ k: 'flash', x: e.x, y: e.y, z: 8, vz: 0, vx: 0, vy: 0, life: 0.2, max: 0.2, size: r });
            addPart({ k: 'ring', x: e.x, y: e.y, z: 0, vz: 0, vx: 0, vy: 0, life: 0.4, max: 0.4, size: r * 1.6 });
            applyDamage(e.x, e.y, r, 30 + 20 * Pp.chain);
            S.chainDepth--;
        }
    }
    function impact(w, x, y, wp) {
        const Pp = P();
        const rad = w.radius * Pp.radius, dmg = w.dmg * Pp.dmg * (1 + 0.12 * wlv(w.id));
        alertNear(x, y, rad * 1.4 + 95);
        if (w.id === 'g25' || w.small) { sparks(x, y, 3, 60); smokePuff(x, y, 6, 0.7, 0, 0, true, 2, 8); addPart({ k: 'flash', x, y, z: 4, vz: 0, vx: 0, vy: 0, life: 0.08, max: 0.08, size: 14 }); scorch(x, y, 5); sfx.hit(); }
        else if (w.id === 'g40') { boom(x, y, 34 * Pp.radius, false); }
        else boom(x, y, rad * 0.8, true);
        applyDamage(x, y, rad, dmg);
        if (Pp.incend && w.dmg >= 150) S.fires.push({ x, y, r: rad * 0.6, t: 5 });
        if (w.fire) S.fires.push({ x, y, r: rad * 0.9, t: 7 });
        if (w.bomblets && !wp.sub) for (let i = 0; i < w.bomblets; i++) { const a = rnd() * TAU, d = 20 + rnd() * 70; S.delayed.push({ t: 0.08 + i * 0.07, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, w: BOMBLET }); }
        if (w.mirv && !wp.sub) for (let i = 0; i < w.mirv; i++) { const a = i * TAU / w.mirv + rnd(), d = 60 + rnd() * 60; S.delayed.push({ t: 0.1 + i * 0.08, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, w: { id: 'mirvb', radius: 38, dmg: w.dmg * 0.55, kind: 'x' } }); }
        if (w.arc && !wp.sub) { const near = S.ents.filter((e) => !e.dead && Math.hypot(e.x - x, e.y - y) < 230).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, w.arc); near.forEach((e, i) => S.delayed.push({ t: 0.12 + i * 0.1, x: e.x, y: e.y, w: BOLT })); }
        if ((Pp.cluster && (w.id === 'h105' || w.id === 'h155')) && !wp.sub) {
            for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + rnd(), d = 45 + rnd() * 45; S.delayed.push({ t: 0.12 + i * 0.12, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, sub: true }); }
        }
    }

    // ---------- firing ----------
    function gunshipPos() { return { x: Math.cos(S.orbit) * ORBIT_R, y: Math.sin(S.orbit) * ORBIT_R }; }
    function launch(w, tx, ty, target) {
        const G = gunshipPos(); let ux = G.x - tx, uy = G.y - ty; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        const dist = w.kind === 'missile' ? 800 : 650;
        if (w.kind === 'missile') {
            const sx = tx + ux * dist, sy = ty + uy * dist;
            const hd = Math.atan2(ty - sy, tx - sx) + (rnd() < 0.5 ? -1 : 1) * (w.straight ? 0.05 + rnd() * 0.08 : 0.8 + rnd() * 0.5);
            S.proj.push({ w, x: sx, y: sy, hd, tx, ty, ux: -Math.cos(hd), uy: -Math.sin(hd), target, age: 0, total: dist, z: 520, missile: true, laser: w.id === 'laser', speed: w.speed, turn: w.turn || (w.id === 'laser' ? 2.3 : w.id === 'pred' ? 1.1 : w.id === 'rkt' ? 4 : 1.5), wait: 0 });
            return;
        }
        S.proj.push({ w, x: tx + ux * dist, y: ty + uy * dist, tx, ty, ux, uy, target, age: 0, total: dist, z: 520, sub: false });
    }
    function tryFire() {
        refreshAim();
        if (S.mode !== 'play' || S.health <= 0) return;
        const w = WEAPONS[S.weapon], st = S.ws[S.weapon], Pp = P();
        const lt = clamp((w.kind === 'missile' ? 0.15 : 650 / (w.speed || 3000)), 0, 0.35), LX = AIM.x + (S.cv ? S.cv.x : 0) * lt, LY = AIM.y + (S.cv ? S.cv.y : 0) * lt;
        if (st.cd > 0 || st.reloadT > 0) return;
        if (st.ammo <= 0) { st.cd = 0.3; sfx.empty(); return; }
        st.ammo--; st.cd = w.rate * Pp.rate;
        if (w.kind === 'gun') S.bloom = Math.min(0.8, (S.bloom || 0) + 0.05);
        if (st.ammo <= 0 && w.kind === 'gun') st.reloadT = w.reload * Pp.reload;
        const G = gunshipPos();
        if (w.delay) {
            S.delayed.push({ t: w.delay, x: LX, y: LY, w });
            addPart({ k: 'ring', x: LX, y: LY, z: 0, vz: 0, vx: 0, vy: 0, life: w.delay, max: w.delay, size: w.radius * 1.6 });
            sfx.missile(); S.shake = Math.max(S.shake, 2); return;
        }
        if (w.kind === 'missile') {
            if (w.id === 'laser') { launch(w, LX, LY, null); sfx.missile(); S.shake = Math.max(S.shake, 3); return; }
            const guided = w.lock || w.id === 'hell' || w.id === 'pred';
            if (!guided) {
                const n = w.sv || 1;
                for (let i = 0; i < n; i++) {
                    const a = rnd() * TAU, r = w.spread * Pp.spread * (1 + (S.bloom || 0)) * Math.sqrt(rnd());
                    launch(w, LX + Math.cos(a) * r, LY + Math.sin(a) * r, null);
                    S.proj[S.proj.length - 1].wait = i * 0.07;
                }
                sfx.missile(); S.shake = Math.max(S.shake, 2); return;
            }
            const cands = S.ents.filter((e) => !e.dead && Math.hypot(e.x - LX, e.y - LY) < 90 + (Pp.salvo - 1) * 70)
                .sort((a, b) => Math.hypot(a.x - LX, a.y - LY) - Math.hypot(b.x - LX, b.y - LY));
            const n = w.id === 'hell' ? Pp.salvo : 1;
            for (let i = 0; i < n; i++) {
                const t = cands[i] && Math.hypot(cands[i].x - LX, cands[i].y - LY) < 60 + i * 70 ? cands[i] : null;
                const a = rnd() * TAU, off = i ? 25 : 0;
                launch(w, LX + Math.cos(a) * off, LY + Math.sin(a) * off, t);
            }
            sfx.missile();
        } else {
            const n = w.pellets || 1;
            const gx = G.x - LX, gy = G.y - LY, gl = Math.hypot(gx, gy) || 1, tx = -gy / gl, ty = gx / gl;
            for (let k = 0; k < n; k++) {
                let px, py;
                if (w.line) { const o = (k - (n - 1) / 2) * w.line; px = LX + tx * o; py = LY + ty * o; }
                else { const a = rnd() * TAU, r = w.spread * Pp.spread * (1 + (S.bloom || 0)) * Math.sqrt(rnd()); px = LX + Math.cos(a) * r; py = LY + Math.sin(a) * r; }
                launch(w, px, py, null);
                S.proj[S.proj.length - 1].wait = k * (w.stagger || 0);
            }
            sfx[w.snd || w.id]();
        }
        S.shake = Math.max(S.shake, w.id === 'h105' || w.id === 'h155' ? 6 : w.id === 'g40' ? 2 : w.id === 'g25' || w.id === 'mg50' ? 0.6 : 3);
    }

    // ---------- UI ----------
    function buildWeaponButtons() {
        ui.weapons.innerHTML = '';
        S.loadout.forEach((i, n) => {
            const w = WEAPONS[i];
            const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-wbtn'; b.dataset.i = String(i);
            b.innerHTML = `<span class="ag-wl">${n + 1} ${w.label}</span><span class="ag-wa">0</span>`;
            b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); S.weapon = i; initAudio(); });
            ui.weapons.appendChild(b);
        });
    }
    function refreshWeaponButtons() {
        const bs = ui.weapons.children;
        for (let k = 0; k < bs.length; k++) {
            const i = Number(bs[k].dataset.i), st = S.ws[i];
            bs[k].classList.toggle('is-sel', i === S.weapon);
            bs[k].classList.toggle('is-empty', st.ammo <= 0);
            const el = bs[k].lastChild; const txt = st.reloadT > 0 ? '...' : String(st.ammo);
            if (el.textContent !== txt) el.textContent = txt;
        }
    }
    function showOverlay(title, stats, btn, f, btn2, f2) {
        ui.overlay.hidden = false; ui.overlay.classList.add('is-on');
        ui.ptitle.textContent = title; ui.pstats.innerHTML = stats; ui.cards.innerHTML = '';
        if (btn) { ui.go.hidden = false; ui.go.textContent = btn; ui.go.onclick = () => { initAudio(); f(); }; } else ui.go.hidden = true;
        if (btn2) { ui.go2.hidden = false; ui.go2.textContent = btn2; ui.go2.onclick = () => { initAudio(); f2(); }; } else ui.go2.hidden = true;
    }
    let lobTab = 'play', lobMode = 'defend', confirmReset = false;
    const el = (tag, cls, html) => { const x = document.createElement(tag); if (cls) x.className = cls; if (html !== undefined) x.innerHTML = html; return x; };
    function mini(label, fn, off) { const b = el('button', 'lb-mini' + (off ? ' is-off' : ''), label); b.type = 'button'; if (off) b.disabled = true; else b.onclick = () => { initAudio(); sfx.pick(); fn(); }; return b; }
    const ICON = {
        defend: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 4"/><rect x="22" y="22" width="20" height="20" fill="#fff"/><path d="M4 8 L14 18 M60 8 L50 18 M4 56 L14 46 M60 56 L50 46" stroke="#fff" stroke-width="3"/></svg>',
        escort: '<svg viewBox="0 0 64 64"><circle cx="14" cy="46" r="4" fill="#fff"/><circle cx="26" cy="50" r="4" fill="#fff"/><circle cx="22" cy="38" r="4" fill="#fff"/><path d="M34 40 L54 18" stroke="#fff" stroke-width="3" stroke-dasharray="5 4"/><circle cx="54" cy="16" r="9" fill="none" stroke="#fff" stroke-width="3"/><path d="M50 16h8M54 12v8" stroke="#fff" stroke-width="2"/></svg>',
    };
    function titleScreen() {
        S.mode = 'title'; ui.snap.hidden = true; ui.overlay.hidden = true; ui.overlay.classList.remove('is-on');
        root.classList.add('is-lobby'); ui.lobby.hidden = false; renderLobby();
    }
    function leaveLobby() { root.classList.remove('is-lobby'); ui.lobby.hidden = true; }
    function startRun(gm) { saveMeta(); leaveLobby(); S.zoomTarget = 0.6; newRun(gm); }
    function renderLobby() {
        const need = xpNeed(M.level), L = ui.lobby; L.innerHTML = '';
        L.appendChild(el('div', 'lb-top', `<div class="lb-logo"><b>GUARDIAN ANGEL</b><span>GUNSHIP ROGUELIKE</span></div><div class="lb-prof"><div class="lb-badge">${M.level}</div><div class="lb-pi"><div class="lb-bar"><i style="width:${Math.min(100, M.xp / need * 100)}%"></i></div><small>LEVEL ${M.level}  ${M.xp}/${need} XP</small></div><div class="lb-cr"><em></em>${M.credits}</div></div>`));
        const main = el('div', 'lb-main'), nav = el('div', 'lb-nav'), pane = el('div', 'lb-pane');
        for (const [id, nm] of [['play', 'PLAY'], ['loadout', 'LOADOUT'], ['arm', 'ARMORY'], ['up', 'UPGRADES'], ['daily', 'DAILY'], ['medals', 'MEDALS'], ['save', 'SETUP']]) { const t = el('button', 'lb-nb' + (lobTab === id ? ' is-on' : ''), nm); t.type = 'button'; t.onclick = () => { lobTab = id; renderLobby(); }; nav.appendChild(t); }
        nav.appendChild(el('div', 'lb-ver', 'v3  ' + (storeOk ? 'auto-save on' : 'use SAVE code')));
        const cap = slotsOf();
        if (lobTab === 'play') {
            const modes = el('div', 'lb-modes');
            for (const [id, nm, ds] of [['defend', 'DEFEND THE BASE', 'Hold the centre of a walled compound against assault teams from every side.'], ['escort', 'ESCORT SQUAD', 'Cover a squad of soldiers across hostile ground to the extraction pad.']]) {
                const c = el('button', 'lb-mode' + (lobMode === id ? ' is-on' : ''), `<div class="lb-ico">${ICON[id]}</div><b>${nm}</b><small>${ds}</small>`); c.type = 'button'; c.onclick = () => { lobMode = id; renderLobby(); }; modes.appendChild(c);
            }
            pane.appendChild(modes);
            const strip = el('div', 'lb-strip'); M.loadout.forEach((id) => strip.appendChild(el('div', 'lb-chip', `${WSHOP[id].name}<small>LV ${wlv(id)}</small>`))); pane.appendChild(strip);
            const pl = el('button', 'lb-play', 'DEPLOY'); pl.type = 'button'; pl.onclick = () => { initAudio(); startRun(lobMode); }; pane.appendChild(pl);
            pane.appendChild(mini('VISION: ' + VIS[visI][1], () => { setVis(visI + 1); renderLobby(); }));
            pane.appendChild(el('div', 'lb-stats', `BEST WAVE ${M.best || 0}   RUNS ${M.runs || 0}   SLOTS ${M.loadout.length}/${cap}`));
        } else if (lobTab === 'loadout') {
            pane.appendChild(el('div', 'lb-h', `LOADOUT  ${M.loadout.length}/${cap} SLOTS`));
            const grid = el('div', 'lb-slots');
            for (let i = 0; i < cap; i++) {
                const id = M.loadout[i];
                if (id) { const t = el('button', 'lb-slot is-full', `<small>SLOT ${i + 1}</small><b>${WSHOP[id].name}</b><small>LV ${wlv(id)}  tap to remove</small>`); t.type = 'button'; t.onclick = () => { if (M.loadout.length > 1) { M.loadout.splice(i, 1); saveMeta(); renderLobby(); } }; grid.appendChild(t); }
                else grid.appendChild(el('div', 'lb-slot', `<small>SLOT ${i + 1}</small><b>EMPTY</b>`));
            }
            pane.appendChild(grid);
            pane.appendChild(el('div', 'lb-h', 'OWNED WEAPONS'));
            for (const id of M.owned) if (M.loadout.indexOf(id) < 0) { const r = el('div', 'lb-row', `<span><b>${WSHOP[id].name}</b><small>${WSHOP[id].blurb}</small></span>`); r.appendChild(mini(M.loadout.length >= cap ? 'FULL' : 'EQUIP', () => { M.loadout.push(id); saveMeta(); renderLobby(); }, M.loadout.length >= cap)); pane.appendChild(r); }
            pane.appendChild(el('div', 'lb-small', 'More slots are in Upgrades. Between waves you can also find extra weapons for the run.'));
        } else if (lobTab === 'arm') {
            pane.appendChild(el('div', 'lb-h', 'ARMORY'));
            const ids = Object.keys(WSHOP).sort((a, b) => WSHOP[a].cost - WSHOP[b].cost);
            for (const id of ids) {
                const sh = WSHOP[id], own = M.owned.indexOf(id) >= 0, lv = wlv(id);
                if (own) { const cost = sh.up * (lv + 1); const r = el('div', 'lb-row', `<span><b>${sh.name}</b><small>${sh.blurb} LV ${lv}/5 (+12% damage, +15% ammo each)</small></span>`); r.appendChild(mini(lv >= 5 ? 'MAX' : 'UPGRADE ' + cost, () => { M.credits -= cost; M.wl[id] = lv + 1; saveMeta(); renderLobby(); }, lv >= 5 || M.credits < cost)); pane.appendChild(r); }
                else { const lock = M.level < sh.lvl; const r = el('div', 'lb-row' + (lock ? ' is-lock' : ''), `<span><b>${sh.name}</b><small>${sh.blurb}${lock ? ' Unlocks at level ' + sh.lvl : ''}</small></span>`); r.appendChild(mini(lock ? 'LV ' + sh.lvl : 'BUY ' + sh.cost, () => { M.credits -= sh.cost; M.owned.push(id); saveMeta(); renderLobby(); }, lock || M.credits < sh.cost)); pane.appendChild(r); }
            }
        } else if (lobTab === 'daily') {
            const dm = dayMissions();
            pane.appendChild(el('div', 'lb-h', 'DAILY MISSIONS'));
            pane.appendChild(el('div', 'lb-small', 'Three new missions every day. Progress counts across all runs today.'));
            for (const id of dm.ids) {
                const m = MISSIONS.find((q) => q.id === id), pr = Math.min(m.goal, dm.p[m.key] || 0), done = pr >= m.goal, got = dm.c.indexOf(id) >= 0;
                const r = el('div', 'lb-row', `<span><b>${m.txt}</b><small>${pr} / ${m.goal}   reward ${m.rew} credits</small><div class="lb-bar" style="margin-top:5px"><i style="width:${pr / m.goal * 100}%"></i></div></span>`);
                r.appendChild(mini(got ? 'CLAIMED' : done ? 'CLAIM ' + m.rew : 'IN PROGRESS', () => { dm.c.push(id); M.credits += m.rew; saveMeta(); renderLobby(); }, got || !done));
                pane.appendChild(r);
            }
        } else if (lobTab === 'medals') {
            const got = MEDALS.filter((m) => M.ach && M.ach[m.id]).length;
            pane.appendChild(el('div', 'lb-h', 'MEDALS  ' + got + ' / ' + MEDALS.length));
            pane.appendChild(el('div', 'lb-small', 'Medals pay credits the moment you earn them.'));
            for (const m of MEDALS) {
                const v = Math.min(m.goal, m.f(M) || 0), d = !!(M.ach && M.ach[m.id]);
                pane.appendChild(el('div', 'lb-row' + (d ? '' : ' is-lock'), `<span><b>${d ? '\u2605 ' : ''}${m.name}</b><small>${m.txt}  |  ${d ? 'EARNED' : v + ' / ' + m.goal + '   reward ' + m.rew + ' credits'}</small><div class="lb-bar" style="margin-top:5px"><i style="width:${v / m.goal * 100}%"></i></div></span>`));
            }
        } else if (lobTab === 'up') {
            pane.appendChild(el('div', 'lb-h', 'UPGRADES'));
            for (const u of UPSHOP) { const lv = upl(u.id), cost = u.id === 'slots' ? u.cost * Math.pow(2, lv) : u.cost * (lv + 1); const r = el('div', 'lb-row', `<span><b>${u.name}</b><small>${u.desc}  (${lv}/${u.max})</small></span>`); r.appendChild(mini(lv >= u.max ? 'MAX' : 'BUY ' + cost, () => { M.credits -= cost; M.up[u.id] = lv + 1; saveMeta(); renderLobby(); }, lv >= u.max || M.credits < cost)); pane.appendChild(r); }
        } else {
            pane.appendChild(el('div', 'lb-h', 'CONTROLS'));
            pane.appendChild(el('div', 'lb-small', 'Smoothing makes the crosshair ease toward your finger or stick with a slight lag. Sensitivity scales how far it moves.'));
            const cr2 = el('div', 'lb-row2');
            cr2.appendChild(mini('SMOOTHING: ' + SMOOTH[M.smooth == null ? 2 : M.smooth][0], () => { M.smooth = ((M.smooth == null ? 2 : M.smooth) + 1) % SMOOTH.length; saveMeta(); renderLobby(); }));
            cr2.appendChild(mini('DRAG: ' + (M.drag === 2 ? 'MOVE CROSSHAIR' : 'GRAB MAP'), () => { M.drag = M.drag === 2 ? 1 : 2; saveMeta(); renderLobby(); }));
            cr2.appendChild(mini('SENSITIVITY: ' + SENS[M.sens == null ? 1 : M.sens][0], () => { M.sens = ((M.sens == null ? 1 : M.sens) + 1) % SENS.length; saveMeta(); renderLobby(); }));
            pane.appendChild(cr2);
            pane.appendChild(el('div', 'lb-h', 'SAVE'));
            pane.appendChild(el('div', 'lb-small', storeOk ? 'Progress saves on this device automatically. To move it, copy your save code.' : 'This page cannot store data, so progress only lasts until you leave. Copy your save code and paste it back next time.'));
            const ta = el('textarea', 'lb-ta'); ta.readOnly = true; ta.value = saveCode(); ta.onclick = () => ta.select(); pane.appendChild(ta);
            const ti = el('textarea', 'lb-ta'); ti.placeholder = 'Paste a save code here'; pane.appendChild(ti);
            const row = el('div', 'lb-row2');
            row.appendChild(mini('LOAD CODE', () => { try { const o = JSON.parse(atob(ti.value.trim())); M = Object.assign(defMeta(), o); saveMeta(); renderLobby(); } catch (_) { ti.value = ''; ti.placeholder = 'That code did not work'; } }));
            row.appendChild(mini(confirmReset ? 'TAP AGAIN TO WIPE' : 'RESET ALL', () => { if (confirmReset) { M = defMeta(); saveMeta(); confirmReset = false; renderLobby(); } else { confirmReset = true; renderLobby(); } }));
            pane.appendChild(row);
        }
        main.appendChild(nav); main.appendChild(pane); L.appendChild(main);
    }
    function rollPerks() {
        const counts = {}; S.perks.forEach((p) => { counts[p.id] = (counts[p.id] || 0) + 1; });
        const pool = PERKS.filter((p) => (counts[p.id] || 0) < p.max);
        if (S.loadout.length < Math.min(8, slotsOf() + 2)) for (const id of Object.keys(WSHOP)) {
            const sh = WSHOP[id]; if (S.loadout.indexOf(sh.idx) >= 0) continue;
            pool.push({ id: 'w_' + id, name: 'New weapon: ' + sh.name, desc: sh.blurb + ' Added to your loadout for this run.', w: 0.5, max: 1, apply: () => { S.loadout.push(sh.idx); S.ws[sh.idx].ammo = capOf(sh.idx); buildWeaponButtons(); } });
        }
        const out = [];
        while (out.length < 3 && pool.length) {
            const tot = pool.reduce((s, p) => s + p.w, 0); let r = rnd() * tot, idx = 0;
            for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
            out.push(pool.splice(idx, 1)[0]);
        }
        return out;
    }
    function pickScreen(extra) {
        S.mode = 'pick'; S.firing = false;
        showOverlay((S.gm === 'escort' ? 'MISSION ' : 'WAVE ') + S.wave + ' CLEAR', extra + '<br>Choose an upgrade.', null);
        ui.cards.innerHTML = '';
        for (const p of rollPerks()) {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'ag-card' + (p.w <= 1 ? ' is-rare' : '');
            b.innerHTML = `<span class="ag-cn">${p.name}</span><span class="ag-cd">${p.desc}</span>${p.w <= 1 ? '<span class="ag-ct">RARE</span>' : ''}`;
            b.onclick = () => { initAudio(); sfx.pick(); p.apply(S.P, S); if (p.id !== 'repair') S.perks.push(p); nextWave(); };
            ui.cards.appendChild(b);
        }
    }
    function bank() {
        const c = Math.floor(S.rc * (1 + 0.1 * upl('salv'))), x = Math.floor(S.rx * 0.6 * (1 + 0.1 * upl('xpb')));
        S.rc = 0; S.rx = 0; S.earnC += c; S.earnX += x;
        M.credits += c; M.xp += x;
        while (M.level < 50 && M.xp >= xpNeed(M.level)) { M.xp -= xpNeed(M.level); M.level++; M.credits += 100 * M.level; S.lvUps.push(M.level); }
        saveMeta();
    }
    function endWave() {
        M.best = Math.max(M.best || 0, S.wave); checkMedals();
        S.rc += 80 * S.wave; S.rx += 15 * S.wave; bank();
        const Pp = P();
        S.health = Math.min(Pp.hullMax, S.health + Pp.hullMax * 0.35);
        let bonus;
        if (S.gm === 'escort') { bonus = S.wave * 200 + S.saved * 300; S.score += bonus; pickScreen(`${S.saved} of ${S.squadN} soldiers extracted. Bonus ${bonus}. Score ${S.score}.`); return; }
        bonus = S.wave * 200 + Math.floor(S.base.hp / 4);
        S.score += bonus;
        S.base.hp = Math.min(S.base.max, S.base.hp + S.base.max * 0.4);
        pickScreen('Wave bonus ' + bonus + '. Base repaired. Score ' + S.score + '.');
    }
    function endRun(why) {
        S.mode = 'dead'; S.firing = false; S.best = Math.max(S.best, S.wave); M.best = Math.max(M.best || 0, S.wave); checkMedals(); bank();
        const names = S.perks.map((p) => p.name).join(', ') || 'none';
        const title = why === 'base' ? 'BASE OVERRUN' : why === 'squad' ? 'SQUAD LOST' : 'GUNSHIP DOWN';
        const unit = S.gm === 'escort' ? 'mission' : 'wave';
        showOverlay(title, `Reached ${unit} ${S.wave} (best ${S.best})<br>Kills ${S.runKills}<br><b>Score ${S.score}</b><br>Earned <b>${S.earnC} credits</b> and <b>${S.earnX} XP</b>${S.lvUps.length ? '<br><b>LEVEL UP! Now level ' + M.level + '</b>' : ''}<br><span class="ag-small">Upgrades: ${names}</span>`, 'PLAY AGAIN', () => newRun(S.gm), 'MAIN MENU', titleScreen);
    }

    // ---------- input ----------
    const KEYMAP = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
    let focused = false;
    root.tabIndex = 0;
    root.addEventListener('focus', () => { focused = true; });
    root.addEventListener('blur', () => { focused = false; S.keys = {}; S.firing = false; });
    function onKeyDown(e) {
        if (!focused && !root.matches(':hover')) return;
        if (KEYMAP[e.code]) { S.keys[KEYMAP[e.code]] = true; e.preventDefault(); return; }
        if (e.code === 'Space' || e.code === 'Enter') { S.firing = true; e.preventDefault(); return; }
        if (e.code >= 'Digit1' && e.code <= 'Digit9') { const w = S.loadout[Number(e.code.slice(5)) - 1]; if (w !== undefined) S.weapon = w; return; }
        if (e.code === 'KeyQ') { const n = S.loadout.length, k = Math.max(0, S.loadout.indexOf(S.weapon)); S.weapon = S.loadout[(k + n - 1) % n]; return; }
        if (e.code === 'KeyE') { const n = S.loadout.length, k = Math.max(0, S.loadout.indexOf(S.weapon)); S.weapon = S.loadout[(k + 1) % n]; return; }
        if (e.code === 'KeyZ') { cycleZoom(); return; }
        if (e.code === 'KeyV') { setVis(visI + 1); return; }
        if (e.code === 'KeyF') { toggleFS(); return; }
        if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
        if (e.code === 'Equal' || e.code === 'NumpadAdd') { S.zoomTarget = clamp(S.zoomTarget * 1.2, 0.3, 3); return; }
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') { S.zoomTarget = clamp(S.zoomTarget / 1.2, 0.3, 3); return; }
        if (e.code === 'KeyC') { ui.snap.onclick(); return; }
    }
    function onKeyUp(e) {
        if (KEYMAP[e.code]) S.keys[KEYMAP[e.code]] = false;
        if (e.code === 'Space' || e.code === 'Enter') S.firing = false;
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    function togglePause(v) {
        if (S.mode !== 'play' && !S.paused) return;
        S.paused = v === undefined ? !S.paused : v; S.firing = false; S.keys = {};
        ui.pause.textContent = S.paused ? 'RESUME' : 'PAUSE';
    }
    ui.pause.onclick = () => togglePause();
    document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
    function toggleFS() {
        const real = document.fullscreenElement === root;
        if (real) { try { document.exitFullscreen(); } catch (_) { /* ignore */ } return; }
        if (root.classList.contains('is-fs')) { root.classList.remove('is-fs'); ui.fs.textContent = 'FULL'; return; }
        const done = () => { root.classList.add('is-fs'); ui.fs.textContent = 'EXIT'; };
        try { const p = root.requestFullscreen ? root.requestFullscreen() : null; if (p && p.catch) p.catch(done); else if (!p) done(); } catch (_) { done(); }
    }
    document.addEventListener('fullscreenchange', () => { ui.fs.textContent = document.fullscreenElement === root ? 'EXIT' : (root.classList.contains('is-fs') ? 'EXIT' : 'FULL'); });
    ui.fs.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggleFS(); });
    const ZOOMS = [0.6, 1.0, 1.8, 0.4];
    function cycleZoom() { S.zoomIdx = (S.zoomIdx + 1) % ZOOMS.length; S.zoomTarget = ZOOMS[S.zoomIdx]; }
    ui.zoom.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cycleZoom(); });
    ui.snd.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); initAudio(); S.muted = !S.muted; ui.snd.classList.toggle('is-off', S.muted); });
    ui.fire.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); initAudio(); S.firing = true; try { ui.fire.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } ui.fire.classList.add('is-down'); });
    const fireUp = () => { S.firing = false; ui.fire.classList.remove('is-down'); };
    ui.fire.addEventListener('pointerup', fireUp); ui.fire.addEventListener('pointercancel', fireUp); ui.fire.addEventListener('lostpointercapture', fireUp);

    let stickId = null;
    function stickMove(e) {
        const r = ui.stick.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = e.clientX - cx, dy = e.clientY - cy; const m = r.width / 2 - 6; const l = Math.hypot(dx, dy);
        if (l > m) { dx = dx / l * m; dy = dy / l * m; }
        S.stick.x = dx / m; S.stick.y = dy / m;
        ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    ui.stick.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); stickId = e.pointerId; try { ui.stick.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ } stickMove(e); });
    ui.stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
    const stickEnd = (e) => { if (e.pointerId !== stickId) return; stickId = null; S.stick.x = S.stick.y = 0; ui.knob.style.transform = ''; };
    ui.stick.addEventListener('pointerup', stickEnd); ui.stick.addEventListener('pointercancel', stickEnd);

    let drag = null;
    const ptrs = new Map(); let pinch = null;
    const mpos = (e) => { const r = cv.getBoundingClientRect(); MS.x = clamp(e.clientX - r.left, 0, W); MS.y = clamp(e.clientY - r.top, 0, H); };
    const setMouse = (on) => { if (MS.on !== on) { MS.on = on; root.classList.toggle('is-mouse', on); cv.style.cursor = on ? 'none' : ''; } };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); S.zoomTarget = clamp(S.zoomTarget * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 0.3, 3); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') { setMouse(true); mpos(e); initAudio(); root.focus({ preventScroll: true }); if (S.mode === 'play' && e.button === 0) S.firing = true; return; }
        setMouse(false);
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: S.zoomTarget }; drag = null; return; }
        initAudio(); root.focus({ preventScroll: true });
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    });
    cv.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse') { setMouse(true); mpos(e); return; }
        if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); S.zoomTarget = clamp(pinch.z * d / Math.max(20, pinch.d), 0.3, 3); return; }
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 7) drag.moved = true;
        if (drag.moved && S.mode === 'play') {
            const sn = SENS[M.sens == null ? 1 : M.sens][1], dg = M.drag === 2 ? 1 : -1, xp = dg * dx / S.zoom * sn, yp = dg * dy / (S.zoom * K) * sn;
            S.pend.x += xp * cr - yp * sr; S.pend.y += xp * sr + yp * cr;
        }
    });
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) S.firing = false; });
    cv.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse') return;
        ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.moved && performance.now() - drag.t < 350 && S.mode === 'play') tryFire();
        drag = null;
    });
    cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; drag = null; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); S.zoomTarget = clamp(S.zoomTarget * (e.deltaY < 0 ? 1.1 : 0.91), 0.3, 3); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---------- update ----------
    function shoot(e, cfg) {
        const G = gunshipPos(); const ux = G.x - e.x, uy = G.y - e.y, ul = Math.hypot(ux, uy);
        S.threats.push({ ux: ux / ul, uy: uy / ul, t: 0, e, hit: rnd() < cfg[4], dmg: cfg[2] + Math.floor(rnd() * (cfg[3] - cfg[2] + 1)) });
        addPart({ k: 'flash', x: e.x, y: e.y, z: 10, vz: 0, vx: 0, vy: 0, life: 0.2, max: 0.2, size: 26 });
    }
    function update(dt) {
        S.t += dt;
        S.bloom = Math.max(0, (S.bloom || 0) - dt * 1.1); S.hitT = Math.max(0, (S.hitT || 0) - dt); S.killT = Math.max(0, (S.killT || 0) - dt); if ((S.cmbT = (S.cmbT || 0) - dt) <= 0) S.cmb = 0;
        if (S.mode === 'title') { S.cam.x = Math.sin(S.t * 0.05) * 560; S.cam.y = Math.cos(S.t * 0.037) * 560; S.zoomTarget = 0.62; }
        setView();
        S.orbit += (TAU / ORBIT_PERIOD) * dt;
        S.zoom += (S.zoomTarget - S.zoom) * Math.min(1, dt * 6);
        S.shake = Math.max(0, S.shake - dt * 14);
        S.hurt = Math.max(0, S.hurt - dt * 2);
        { const hm = P().hullMax; S.low = S.mode === 'play' && S.health > 0 && S.health < hm * 0.3; if (S.low) { S.lowT = (S.lowT || 0) - dt; if (S.lowT <= 0) { S.lowT = 1.1; sfx.warn(); } } else S.lowT = 0; }
        S.banner = Math.max(0, S.banner - dt);
        if (S.mode === 'play') {
            let ix = (S.keys.r ? 1 : 0) - (S.keys.l ? 1 : 0) + S.stick.x, iy = (S.keys.d ? 1 : 0) - (S.keys.u ? 1 : 0) + S.stick.y;
            if (MS.on) { const nx = (MS.x - W / 2) / (W / 2), ny = (MS.y - H / 2) / (H / 2), ez = 0.62; const fx = Math.abs(nx) > ez ? Math.sign(nx) * Math.min(1, (Math.abs(nx) - ez) / (1 - ez)) : 0, fy = Math.abs(ny) > ez ? Math.sign(ny) * Math.min(1, (Math.abs(ny) - ez) / (1 - ez)) : 0; ix += fx; iy += fy; }
            const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
            const kk = SMOOTH[M.smooth == null ? 2 : M.smooth][1], fs = 1 - Math.exp(-dt * Math.min(60, kk * 0.8));
            S.sm.x += (ix - S.sm.x) * fs; S.sm.y += (iy - S.sm.y) * fs;
            const sp = 320 / Math.sqrt(S.zoom) * SENS[M.sens == null ? 1 : M.sens][1];
            const xp = S.sm.x * sp * dt, yp = S.sm.y * sp * dt;
            S.cam.x += xp * cr - yp * sr; S.cam.y += xp * sr + yp * cr;
            const fp = 1 - Math.exp(-dt * kk), mx = S.pend.x * fp, my = S.pend.y * fp;
            S.cam.x += mx; S.cam.y += my; S.pend.x -= mx; S.pend.y -= my;
        } else { S.pend.x = S.pend.y = 0; S.sm.x = S.sm.y = 0; }
        S.cam.x = clamp(S.cam.x, -960, 960); S.cam.y = clamp(S.cam.y, -960, 960);
        { const q = S.pc || (S.pc = { x: S.cam.x, y: S.cam.y }), cv = S.cv || (S.cv = { x: 0, y: 0 }), k = 1 - Math.exp(-dt * 14); cv.x += ((S.cam.x - q.x) / Math.max(dt, 1e-3) - cv.x) * k; cv.y += ((S.cam.y - q.y) / Math.max(dt, 1e-3) - cv.y) * k; q.x = S.cam.x; q.y = S.cam.y; }

        const Pp = P();
        for (let i = 0; i < WEAPONS.length; i++) {
            const w = WEAPONS[i], st = S.ws[i];
            st.cd = Math.max(0, st.cd - dt);
            if (st.reloadT > 0) { st.reloadT -= dt; if (st.reloadT <= 0) { st.reloadT = 0; st.ammo = capOf(i); } }
            if (w.regen && S.mode === 'play' && st.ammo < capOf(i)) { st.regenT += dt; if (st.regenT >= w.regen * Pp.mrRegen) { st.regenT = 0; st.ammo++; } }
        }
        refreshAim();
        if (S.mode === 'play' && S.firing) tryFire();

        for (let i = S.delayed.length - 1; i >= 0; i--) {
            const d = S.delayed[i]; d.t -= dt;
            if (d.t <= 0) { if (d.w) { if (d.w.delay) addPart({ k: 'flash', x: d.x, y: d.y, z: 60, vz: 0, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 160 }); impact(d.w, d.x, d.y, { sub: true }); } else { boom(d.x, d.y, 40, false); applyDamage(d.x, d.y, 48 * Pp.radius, 70 * Pp.dmg); } S.delayed.splice(i, 1); }
        }
        for (let i = S.fires.length - 1; i >= 0; i--) {
            const f = S.fires[i]; f.t -= dt;
            if (rnd() < dt * 8) addPart({ k: 'smoke', x: f.x + (rnd() - 0.5) * f.r, y: f.y + (rnd() - 0.5) * f.r, z: 4, vz: 20, vx: 0, vy: 0, life: 1.4, max: 1.4, size: 8, grow: 10 });
            for (const e of S.ents) { if (e.dead) continue; if (Math.hypot(e.x - f.x, e.y - f.y) < f.r) { e.hp -= 16 * dt * Pp.dmg; if (e.hp <= 0) kill(e); } }
            if (f.t <= 0) S.fires.splice(i, 1);
        }

        for (let i = S.proj.length - 1; i >= 0; i--) {
            const p = S.proj[i], w = p.w;
            if (p.wait > 0) { p.wait -= dt; continue; }
            p.age += dt;
            if (p.laser) { p.tx = AIM.x; p.ty = AIM.y; }
            else if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
            if (p.missile) {
                const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
                const want = Math.atan2(dy, dx);
                p.hd += clamp(angDiff(p.hd, want), -p.turn * dt, p.turn * dt);
                const step = p.speed * dt;
                p.x += Math.cos(p.hd) * step; p.y += Math.sin(p.hd) * step;
                p.ux = -Math.cos(p.hd); p.uy = -Math.sin(p.hd);
                p.z = 6 + 500 * clamp(d / 700, 0, 1);
                for (let k = 0; k < 3; k++) {
                    const bk = 12 + k * step / 3;
                    addPart({ k: 'smoke', x: p.x + p.ux * bk, y: p.y + p.uy * bk, z: p.z, vz: 0, vx: (rnd() - 0.5) * 5, vy: (rnd() - 0.5) * 5, life: w.id === 'rkt' ? 2.2 : 3.6, max: w.id === 'rkt' ? 2.2 : 3.6, size: (w.ts || 1) * (w.id === 'pred' ? 9 : w.id === 'rkt' ? 4 : 7), grow: (w.ts || 1) * (w.id === 'pred' ? 15 : w.id === 'rkt' ? 7 : 12) });
                }
                addPart({ k: 'flame', x: p.x + p.ux * 12, y: p.y + p.uy * 12, z: p.z, vz: 0, vx: 0, vy: 0, life: 0.18, max: 0.18, size: (w.ts || 1) * (w.id === 'pred' ? 14 : w.id === 'rkt' ? 7 : 10) });
                if (d <= step + 8 || p.age > (p.laser ? 14 : 7)) { impact(w, p.x, p.y, p); S.proj.splice(i, 1); }
                continue;
            }
            const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = w.speed * dt;
            p.ux = -dx / (d || 1); p.uy = -dy / (d || 1);
            p.z = 520 * clamp(d / p.total, 0, 1);
            if (d <= step + 2) { impact(w, p.tx, p.ty, p); S.proj.splice(i, 1); continue; }
            p.x += dx / d * step; p.y += dy / d * step;
        }

        S.sq = {};
        { const fld = S.gm === 'escort' ? S.fSquad : S.fBase;
          if (fld) for (const e of S.ents) { if (e.dead || !e.sid || e.state !== 'adv') continue; const d = fld[cellOf(e.x) + cellOf(e.y) * GN]; if (d >= 60000) continue; const q = S.sq[e.sid] || (S.sq[e.sid] = { n: 0, sum: 0 }); q.n++; q.sum += d; } }
        for (const e of S.ents) {
            if (e.dead) continue;
            const sp = SPEC[e.kind];
            e.phase += dt * (e.kind === 'sol' ? (e.panic > 0 ? 16 : 9) : 4);
            if (e.panic > 0) e.panic -= dt;
            if (sp.shoot) {
                const near = Math.hypot(e.x - S.cam.x, e.y - S.cam.y) < 520 / S.zoom + 120;
                if (S.mode === 'play' && near) { e.aimT -= dt; if (e.aimT <= 0) { e.aimT = sp.shoot[0] + rnd() * (sp.shoot[1] - sp.shoot[0]); shoot(e, sp.shoot); } }
            }
            if (e.kind === 'aa') continue;
            if (S.mode !== 'play') continue;
            if (e.kind === 'heli') { updateHeli(e, dt); continue; }
            if (e.kind === 'sol') updateSoldier(e, dt); else updateVehicle(e, dt);
        }
        for (let i = S.threats.length - 1; i >= 0; i--) {
            const t = S.threats[i]; t.t += dt;
            if (t.t > 1.1) {
                if (t.hit && !t.e.dead && S.mode === 'play') { const dmg = t.dmg * 0.6 * (1 - Math.min(0.75, Pp.armor)); S.health = Math.max(0, S.health - dmg); S.hurt = 1; S.shake = 9; sfx.hurt(); }
                S.threats.splice(i, 1);
            }
        }
        for (const b of S.bodies) b.t += dt;
        for (let i = S.wrecks.length - 1; i >= 0; i--) {
            const w = S.wrecks[i]; w.t += dt;
            if (w.boomAt && w.t > w.boomAt) { w.boomAt = 0; boom(w.x, w.y, 70, true); applyDamage(w.x, w.y, 70, 60); }
            if (w.t < 28 && rnd() < dt * 14) addPart({ k: rnd() < 0.5 ? 'smoke' : 'dark', x: w.x + (rnd() - 0.5) * 14, y: w.y + (rnd() - 0.5) * 10, z: 6, vz: 24 + rnd() * 10, vx: (rnd() - 0.5) * 8, vy: 0, life: 2.4, max: 2.4, size: 8, grow: 20 });
            if (w.t > (w.noBox ? 25 : 45)) S.wrecks.splice(i, 1);
        }
        for (let i = S.parts.length - 1; i >= 0; i--) {
            const p = S.parts[i]; p.life -= dt;
            if (p.life <= 0) { S.parts.splice(i, 1); continue; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz || 0) * dt;
            if (p.k === 'spark') { p.vx *= 0.96; p.vy *= 0.96; p.vz -= 220 * dt; if (p.z < 0) { p.z = 0; p.vz = 0; } }
            if (p.grow) p.size += p.grow * dt;
        }

        if (S.dirty) { S.dirty = false; refreshFields(); }
        if (S.mode === 'play') {
            S.waveT += dt;
            for (let i = S.spawnQ.length - 1; i >= 0; i--) { const q = S.spawnQ[i]; if (S.waveT >= q.t) { spawnSquad(q.kind, q.count); S.spawnQ.splice(i, 1); } }
            if (S.gm === 'escort') {
                S.fT -= dt;
                if (S.fT <= 0) { S.fT = 0.8; const c = squadCentre(); S.fSquad = c ? bfs(seedsAround(c.x, c.y, 24)) : null; }
                for (const a of S.allies) updateAlly(a, dt);
                const open = S.allies.reduce((n, a) => n + (a.dead || a.saved ? 0 : 1), 0);
                if (S.health <= 0) { S.endT += dt; if (S.endT > 1.6) endRun('hull'); }
                else if (open === 0) { S.endT += dt; if (S.endT > 1.8) { if (S.saved > 0) endWave(); else endRun('squad'); } }
            } else {
                if (S.base.hp < S.base.max * 0.5 && rnd() < dt * 6) addPart({ k: rnd() < 0.5 ? 'smoke' : 'dark', x: (rnd() - 0.5) * 40, y: (rnd() - 0.5) * 40, z: 20, vz: 26, vx: 0, vy: 0, life: 2.4, max: 2.4, size: 9, grow: 18 });
                if (S.base.hp <= 0 && !S.baseBoomed) { S.baseBoomed = true; boom(0, 0, 130, true); }
                const alive = S.ents.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
                if (S.health <= 0 || S.base.hp <= 0) { S.endT += dt; if (S.endT > 1.6) endRun(S.base.hp <= 0 ? 'base' : 'hull'); }
                else if (alive === 0 && S.spawnQ.length === 0) { S.endT += dt; if (S.endT > 2.0) endWave(); }
            }
        }
    }

    // ---------- drawing ----------
    function quad(pts, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
    let TINT = null;
    const gray = (v, a = 1) => {
        if (S.color) { const t = TINT || [1.04, 1, 0.9]; const r = clamp(Math.round(v * t[0]), 0, 255), g = clamp(Math.round(v * t[1]), 0, 255), b = clamp(Math.round(v * t[2]), 0, 255); return a < 1 ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`; }
        v = clamp(Math.round(v), 0, 255); return a < 1 ? `rgba(${v},${v},${v},${a})` : `rgb(${v},${v},${v})`;
    };
    const ROOF = [[1.0, 0.97, 0.9], [1.1, 0.95, 0.78], [1.12, 0.78, 0.68], [0.82, 1.0, 0.9], [0.85, 0.95, 1.1]];
    const CONT = [[1.15, 0.55, 0.4], [0.5, 0.8, 1.15], [0.55, 1.0, 0.6], [1.15, 1.0, 0.5], [0.9, 0.9, 0.95]];
    const KTINT = { fence: [0.9, 0.95, 1.05], cover: [1.15, 1.0, 0.7], silo: [0.95, 1.0, 1.08], tower: [0.9, 0.95, 0.9], wall: [1.0, 0.97, 0.92], tent: [0.75, 1.0, 0.6], mast: [1, 0.3, 0.3] };
    function ensureColorBase() {
        if (world.baseC) return;
        const src = world.base, SZ2 = src.width, c = document.createElement('canvas'); c.width = c.height = SZ2;
        const cg = c.getContext('2d'), sg = src.getContext('2d');
        const id = sg.getImageData(0, 0, SZ2, SZ2), d = id.data;
        const cp = [[0, 22, 23, 26], [20, 44, 46, 50], [24, 66, 72, 44], [34, 88, 96, 56], [48, 112, 108, 70], [75, 150, 146, 130], [120, 185, 181, 168], [200, 226, 222, 210], [255, 250, 248, 240]];
        const lut = new Uint8Array(256 * 3);
        for (let L = 0; L < 256; L++) { let k = 0; while (k < cp.length - 2 && L > cp[k + 1][0]) k++; const a = cp[k], b = cp[k + 1], t = clamp((L - a[0]) / (b[0] - a[0]), 0, 1); for (let j = 0; j < 3; j++) lut[L * 3 + j] = a[j + 1] + (b[j + 1] - a[j + 1]) * t; }
        for (let i = 0; i < d.length; i += 4) { const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0; d[i] = lut[L * 3]; d[i + 1] = lut[L * 3 + 1]; d[i + 2] = lut[L * 3 + 2]; }
        cg.putImageData(id, 0, 0);
        world.baseC = c; world.outerC = ctx.createPattern(c, 'repeat');
    }
    // oriented box: center (x,y), heading rot, length L (along heading), width Wd, base z0, height h
    function drawBox(x, y, rot, L, Wd, z0, h, tone, hot, floors) {
        const c = Math.cos(rot), s = Math.sin(rot);
        const loc = [[L / 2, Wd / 2], [L / 2, -Wd / 2], [-L / 2, -Wd / 2], [-L / 2, Wd / 2]];
        const wp = loc.map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
        const bot = wp.map(([px, py]) => proj(px, py, z0));
        const top = wp.map(([px, py]) => proj(px, py, z0 + h));
        const cen = proj(x, y, z0);
        const faces = [];
        for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            const mx = (bot[i][2] + bot[j][2]) / 2 - cen[2];
            // outward test in view space (y' axis points toward the viewer)
            const xm = ((bot[i][0] + bot[j][0]) / 2 - cen[0]);
            if (mx <= -0.001 * 0 && (bot[i][1] + bot[j][1]) / 2 - cen[1] < -1e9) continue;
            faces.push({ i, j, d: mx, xm });
        }
        faces.sort((a, b) => a.d - b.d);
        for (const f of faces) {
            if (f.d < -0.01 * Math.max(L, Wd)) continue; // back faces hidden by top
            const shade = f.d > 0 ? (Math.abs(f.xm) < 0.2 * Math.max(L, Wd) * S.zoom ? 0.5 : f.xm < 0 ? 0.68 : 0.33) : 0.5;
            quad([bot[f.i], bot[f.j], top[f.j], top[f.i]], gray(tone * shade));
            if (floors) {
                ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
                for (let q = 1; q < floors; q++) {
                    const tt = q / floors;
                    const a0 = [lerp(bot[f.i][0], top[f.i][0], tt), lerp(bot[f.i][1], top[f.i][1], tt)], a1 = [lerp(bot[f.j][0], top[f.j][0], tt), lerp(bot[f.j][1], top[f.j][1], tt)];
                    ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
                    ctx.strokeStyle = gray(tone * shade * 1.9, 0.5); ctx.setLineDash([3, 4]);
                    const b0 = [a0[0], a0[1] - 4 * S.zoom * HZ], b1 = [a1[0], a1[1] - 4 * S.zoom * HZ];
                    ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke(); ctx.setLineDash([]);
                    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
                }
            }
        }
        quad(top, gray(tone * 1.0));
        ctx.strokeStyle = gray(Math.min(255, tone * 1.5), 0.55); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(top[i][0], top[i][1]); ctx.closePath(); ctx.stroke();
        if (hot) { const tp = proj(x, y, z0 + h); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = hot; const sz = Math.max(L, Wd) * S.zoom * 1.1; ctx.drawImage(spr.eg, tp[0] - sz, tp[1] - sz * 0.7, sz * 2, sz * 1.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
    function shadowBox(x, y, w, l, h, rot) {
        const c = Math.cos(rot || 0), s = Math.sin(rot || 0);
        const off = h * 0.7 + 2;
        const pts = [[w / 2, l / 2], [w / 2, -l / 2], [-w / 2, -l / 2], [-w / 2, l / 2]].map(([a, b]) => proj(x + a * c - b * s + off, y + a * s + b * c + off, 0));
        // also the footprint corner for the long shadow edge
        const base = [[w / 2, l / 2], [w / 2, -l / 2], [-w / 2, -l / 2], [-w / 2, l / 2]].map(([a, b]) => proj(x + a * c - b * s, y + a * s + b * c, 0));
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.moveTo(base[0][0], base[0][1]); for (const p of base) ctx.lineTo(p[0], p[1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.fill();
        quad(pts, 'rgba(0,0,0,0.5)');
    }
    function drawJet(o) { TINT = [0.82, 0.95, 1.08]; drawJet0(o); TINT = null; }
    function drawJet0(o) {
        const c = Math.cos(o.rot), s = Math.sin(o.rot), sc = o.s;
        const poly = (pts, z, ox, oy) => pts.map(([a, b]) => proj(o.x + (a * c - b * s) * sc + ox, o.y + (a * s + b * c) * sc + oy, z));
        const parts = [
            [[34, 0], [10, -4], [-30, -4], [-34, 0], [-30, 4], [10, 4]],
            [[12, -3], [-16, -30], [-24, -30], [-14, -3]],
            [[12, 3], [-16, 30], [-24, 30], [-14, 3]],
            [[-34, -14], [-25, -14], [-25, -11], [-34, -11]], [[-34, 11], [-25, 11], [-25, 14], [-34, 14]],
        ];
        for (const pts of parts) quad(poly(pts, 0, 7, 7), 'rgba(0,0,0,0.5)');
        const tone = o.dead ? 45 : 185;
        for (const pts of parts) quad(poly(pts, 6, 0, 0), gray(tone));
        quad(poly([[-26, -1], [14, -1], [14, 1], [-26, 1]], 6.2, 0, 0), gray(o.dead ? 55 : 230));
        const ca = proj(o.x + 14 * c * sc, o.y + 14 * s * sc, 7);
        ctx.fillStyle = gray(o.dead ? 40 : 110); ctx.beginPath(); ctx.ellipse(ca[0], ca[1], 6 * sc * S.zoom, 2.2 * sc * S.zoom * K, 0, 0, TAU); ctx.fill();
    }
    function drawTree(o) { TINT = [0.55, 1.15, 0.5]; drawTree0(o); TINT = null; }
    function drawTree0(o) {
        const b = proj(o.x, o.y, 0), t = proj(o.x, o.y, o.h);
        const z = S.zoom;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(b[0] + o.r * 0.5 * z, b[1] + 2, o.r * z * 1.1, o.r * z * K * 0.9, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = gray(30); ctx.lineWidth = Math.max(1, 2 * z); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1] + o.r * z * 0.4); ctx.stroke();
        const tone = 48 + (o.x * 7 % 25);
        ctx.fillStyle = gray(tone); ctx.beginPath(); ctx.ellipse(t[0], t[1], o.r * z, o.r * z * 0.85, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(t[0] - o.r * z * 0.3, t[1] - o.r * z * 0.3, o.r * z * 0.5, o.r * z * 0.4, 0, 0, TAU); ctx.fill();
    }
    function drawObj(o) { TINT = o.kind === 'bld' ? ROOF[Math.floor((o.seed || 0) * 5) % 5] : o.kind === 'cont' ? CONT[Math.floor((o.seed || 0) * 5) % 5] : KTINT[o.kind] || null; drawObj0(o); TINT = null; }
    function drawObj0(o) {
        const z = S.zoom;
        if (o.kind === 'silo' && !o.dead) {
            const r = o.w / 2 * z, g0 = proj(o.x, o.y, 0), g1 = proj(o.x, o.y, o.h), ry = r * K;
            const gr = ctx.createLinearGradient(g0[0] - r, 0, g0[0] + r, 0); gr.addColorStop(0, gray(o.tone * 0.3)); gr.addColorStop(0.35, gray(o.tone * 1.1)); gr.addColorStop(1, gray(o.tone * 0.25));
            ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(g0[0] - r, g0[1]); ctx.lineTo(g1[0] - r, g1[1]); ctx.ellipse(g1[0], g1[1], r, ry, 0, Math.PI, 0, true); ctx.lineTo(g0[0] + r, g0[1]); ctx.ellipse(g0[0], g0[1], r, ry, 0, 0, Math.PI); ctx.fill();
            ctx.fillStyle = gray(o.tone * 1.25); ctx.beginPath(); ctx.ellipse(g1[0], g1[1], r, ry, 0, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(g1[0], g1[1], r * 0.6, ry * 0.6, 0, 0, TAU); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(g1[0] + r * 0.2, g1[1]); ctx.lineTo(g1[0] + r * 0.2, g1[1] - 6 * z); ctx.stroke();
            return;
        }
        drawBox(o.x, o.y, 0, o.w, o.l, 0, o.h, o.dead ? 40 : o.tone, 0, o.dead ? 0 : o.floors);
        if (o.dead) return;
        if (o.kind === 'tower') { drawBox(o.x, o.y, 0, 20, 20, o.h, 11, o.tone * 1.3); const t = proj(o.x, o.y, o.h + 11); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(t[0] - 2 * z, t[1] - 2 * z, 4 * z, 2 * z); }
        else if (o.kind === 'bld' && o.w > 50) {
            const sd = o.seed * 1000;
            for (let k = 0; k < 3; k++) { const hx = ((sd * (k + 3.1)) % 1) - 0.5, hy = ((sd * (k + 7.7)) % 1) - 0.5; drawBox(o.x + hx * (o.w - 24), o.y + hy * (o.l - 14), 0, 9 + k * 3, 7 + k * 2, o.h, 3 + k, o.tone * 1.25); }
        }
        else if (o.kind === 'mast') { const t = proj(o.x, o.y, o.h); ctx.fillStyle = '#fff'; ctx.fillRect(t[0] - 1.5 * z, t[1] - 1.5 * z, 3 * z, 3 * z); }
    }
    function drawEnt(e) { TINT = e.ally ? [0.7, 1.0, 1.1] : e.kind === 'sol' ? [1.1, 1.0, 0.72] : e.kind === 'boss' ? [0.9, 0.85, 0.8] : e.kind === 'aa' ? [0.9, 1.0, 0.7] : [0.95, 1.05, 0.7]; drawEnt0(e); TINT = null; }
    function drawHeli(e) {
        const z = S.zoom, c = Math.cos(e.h), sn = Math.sin(e.h), Z = 26;
        const g = proj(e.x + 8, e.y + 8, 0);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(g[0], g[1], 20 * z, 7 * z * K * 2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; const fp = proj(e.x, e.y, Z + 4); const gs = 34 * z; ctx.drawImage(spr.eg, fp[0] - gs, fp[1] - gs, gs * 2, gs * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        drawBox(e.x - c * 14, e.y - sn * 14, e.h, 18, 3, Z + 2, 3, 130);
        drawBox(e.x - c * 22, e.y - sn * 22, e.h, 3, 1.5, Z + 4, 7, 150);
        drawBox(e.x, e.y, e.h, 24, 9, Z, 9, 150);
        drawBox(e.x + c * 9, e.y + sn * 9, e.h, 9, 8, Z + 9, 4, 215);
        const m = proj(e.x, e.y, Z + 14), a0 = S.t * 38 + e.phase;
        ctx.globalAlpha = 0.18; ctx.fillStyle = gray(210); ctx.beginPath(); ctx.ellipse(m[0], m[1], 26 * z, 26 * z * K, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = gray(235); ctx.lineWidth = Math.max(1.2, 1.8 * z);
        for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2, b = proj(e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, Z + 14); ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        const tr = proj(e.x - c * 23, e.y - sn * 23, Z + 7), ta = S.t * 50;
        ctx.beginPath(); ctx.moveTo(tr[0] - Math.cos(ta) * 5 * z, tr[1] - Math.sin(ta) * 5 * z); ctx.lineTo(tr[0] + Math.cos(ta) * 5 * z, tr[1] + Math.sin(ta) * 5 * z); ctx.stroke();
        const hp = clamp(e.hp / e.max, 0, 1), b = proj(e.x, e.y, Z + 30), bw = 30 * z;
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(b[0] - bw / 2, b[1], bw, 4); ctx.fillStyle = '#fff'; ctx.fillRect(b[0] - bw / 2 + 1, b[1] + 1, (bw - 2) * hp, 2);
    }
    function drawEnt0(e) {
        const z = S.zoom;
        if (e.kind === 'heli') { drawHeli(e); return; }
        const g = proj(e.x, e.y, 0);
        if (e.kind === 'sol' || e.kind === 'aa') {
            const run = e.kind === 'sol', sw = Math.sin(e.phase) * (e.panic > 0 ? 3.4 : 2.6), cw = Math.cos(e.phase);
            const pxs = (v) => v * z;
            const bob = run ? Math.abs(Math.sin(e.phase)) * 1.5 : 0, lean = run ? (e.panic > 0 ? 1.6 : 0.9) : 0;
            const body = proj(e.x, e.y, 5 + bob), head = proj(e.x, e.y, 9 + bob * 1.1);
            ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(g[0] + pxs(2), g[1] + pxs(1), pxs(4), pxs(2.2) * K / 0.8, 0, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(spr.eg, body[0] - pxs(14), body[1] - pxs(14), pxs(28), pxs(28)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = gray(205); ctx.lineWidth = Math.max(1, pxs(1.8)); ctx.lineCap = 'round';
            const l1 = Math.max(0, cw) * 1.8, l2 = Math.max(0, -cw) * 1.8;
            ctx.beginPath(); ctx.moveTo(g[0] - pxs(1.2), body[1] + pxs(2)); ctx.lineTo(g[0] - pxs(1.2) + pxs(sw) * 0.55, g[1] - pxs(l1)); ctx.moveTo(g[0] + pxs(1.2), body[1] + pxs(2)); ctx.lineTo(g[0] + pxs(1.2) - pxs(sw) * 0.55, g[1] - pxs(l2)); ctx.stroke();
            ctx.strokeStyle = gray(170); ctx.lineWidth = Math.max(1, pxs(1.3));
            ctx.beginPath(); ctx.moveTo(body[0] - pxs(2.2), body[1] - pxs(0.5)); ctx.lineTo(body[0] - pxs(2.6) - pxs(sw) * 0.35, body[1] + pxs(3)); ctx.moveTo(body[0] + pxs(2.2), body[1] - pxs(0.5)); ctx.lineTo(body[0] + pxs(2.6) + pxs(sw) * 0.35, body[1] + pxs(3)); ctx.stroke();
            ctx.fillStyle = gray(245); ctx.beginPath(); ctx.ellipse(body[0] + pxs(lean) * 0.4, body[1] - pxs(1), pxs(2.6), pxs(4), lean * 0.12, 0, TAU); ctx.fill();
            ctx.strokeStyle = gray(120); ctx.lineWidth = Math.max(1, pxs(1.1)); ctx.beginPath(); ctx.moveTo(body[0] - pxs(3), body[1] + pxs(1.5)); ctx.lineTo(body[0] + pxs(4), body[1] - pxs(0.5)); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(head[0] + pxs(lean) * 0.7, head[1], pxs(2.3), 0, TAU); ctx.fill();
            if (e.ally) {
                const mk = proj(e.x, e.y, 20), bob = Math.sin(S.t * 5) * 1.5 * z;
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mk[0], mk[1] + 4 * z + bob); ctx.lineTo(mk[0] - 4 * z, mk[1] - 2 * z + bob); ctx.lineTo(mk[0] + 4 * z, mk[1] - 2 * z + bob); ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(g[0], g[1], 7 * z, 7 * z * K, 0, 0, TAU); ctx.stroke();
                const hp = clamp(e.hp / e.max, 0, 1); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(g[0] - 7 * z, g[1] + 6 * z, 14 * z, 3); ctx.fillStyle = '#fff'; ctx.fillRect(g[0] - 7 * z + 0.5, g[1] + 6 * z + 0.5, (14 * z - 1) * hp, 2);
            }
            if (e.kind === 'aa') {
                drawBox(e.x, e.y, e.h, 22, 15, 0.5, 6, 150);
                const pu = 0.5 + 0.5 * Math.sin(S.t * 6), mk = proj(e.x, e.y, 34);
                ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.4 * pu; const gs2 = (22 + 6 * pu) * S.zoom; ctx.drawImage(spr.eg, mk[0] - gs2, mk[1] - gs2, gs2 * 2, gs2 * 2); ctx.restore();
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mk[0], mk[1] + 7 * Math.max(0.8, S.zoom)); ctx.lineTo(mk[0] - 6 * Math.max(0.8, S.zoom), mk[1] - 3); ctx.lineTo(mk[0] + 6 * Math.max(0.8, S.zoom), mk[1] - 3); ctx.closePath(); ctx.fill();
                const t2 = proj(e.x + Math.cos(e.h) * 17, e.y + Math.sin(e.h) * 17, 12), t1 = proj(e.x - Math.cos(e.h) * 4, e.y - Math.sin(e.h) * 4, 9);
                ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, pxs(5)); ctx.beginPath(); ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.stroke();
            }
            if (e.kind === 'aa') {
                const dir = Math.cos(S.orbit) * 0; const tube = proj(e.x + Math.cos(e.h) * 9, e.y + Math.sin(e.h) * 9, 11);
                ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, pxs(2.4)); ctx.beginPath(); ctx.moveTo(body[0], body[1] - pxs(2)); ctx.lineTo(tube[0], tube[1] - pxs(1)); ctx.stroke(); void dir;
            }
            return;
        }
        const big = e.kind === 'boss', tk = e.kind === 'tank', apc = e.kind === 'apc';
        const jp = e.kind === 'jeep', L = big ? 64 : tk ? 44 : apc ? 38 : jp ? 22 : 32, Wd = big ? 32 : tk ? 22 : apc ? 19 : jp ? 11 : 15, H = big ? 12 : tk ? 8 : apc ? 9 : 8;
        shadowBox(e.x, e.y, L, Wd, H, e.h);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; const fp = proj(e.x + Math.cos(e.h) * L * 0.4, e.y + Math.sin(e.h) * L * 0.4, 4); const gs = 26 * z * (big ? 1.6 : 1); ctx.drawImage(spr.eg, fp[0] - gs, fp[1] - gs * 0.8, gs * 2, gs * 1.6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        drawBox(e.x, e.y, e.h, L, Wd, 1.5, H, big ? 120 : 125);
        if (e.kind === 'truck' || jp) {
            const cx = e.x + Math.cos(e.h) * L * 0.32, cy = e.y + Math.sin(e.h) * L * 0.32;
            drawBox(cx, cy, e.h, L * 0.34, Wd * 0.95, 1.5 + H, 4, 215);
        } else {
            const tx = e.x - Math.cos(e.h) * L * 0.05, ty = e.y - Math.sin(e.h) * L * 0.05;
            drawBox(tx, ty, e.h, L * (big ? 0.42 : 0.36), Wd * (big ? 0.7 : 0.62), 1.5 + H, big ? 9 : 5, 175);
            const g1 = proj(tx, ty, 1.5 + H + (big ? 6 : 3)), g2 = proj(tx + Math.cos(e.h) * (L * 0.62), ty + Math.sin(e.h) * (L * 0.62), 1.5 + H + (big ? 6 : 3));
            ctx.strokeStyle = gray(225); ctx.lineWidth = Math.max(1.5, (big ? 4 : 2.5) * z); ctx.beginPath(); ctx.moveTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.stroke();
        }
        if (big || tk) {
            const hp = clamp(e.hp / e.max, 0, 1), b = proj(e.x, e.y, H + (big ? 26 : 16));
            const bw = (big ? 60 : 36) * z;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(b[0] - bw / 2, b[1], bw, 4); ctx.fillStyle = '#fff'; ctx.fillRect(b[0] - bw / 2 + 1, b[1] + 1, (bw - 2) * hp, 2);
        }
    }
    function drawParts() {
        for (const p of S.parts) {
            const a = p.life / p.max;
            if (p.k !== 'smoke' && p.k !== 'dark') continue;
            const q = proj(p.x, p.y, p.z), sz = p.size * S.zoom;
            ctx.globalAlpha = Math.min(1, a * 1.1) * (p.k === 'smoke' ? 1 : 1.1);
            ctx.drawImage(p.k === 'smoke' ? spr.smoke : spr.dark, q[0] - sz, q[1] - sz * 0.9, sz * 2, sz * 1.8);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
        for (const p of S.parts) {
            const a = p.life / p.max;
            const q = proj(p.x, p.y, p.z);
            if (p.k === 'flash') { const s = p.size * (1.4 - a * 0.6) * S.zoom; ctx.globalAlpha = Math.min(1, a * 1.4); ctx.drawImage(spr.flash, q[0] - s, q[1] - s * 0.85, s * 2, s * 1.7); }
            else if (p.k === 'heat') { const s = p.size * (1 + (1 - a) * 0.6) * S.zoom; ctx.globalAlpha = a * 0.5; ctx.drawImage(spr.glow, q[0] - s, q[1] - s * K, s * 2, s * 2 * K); }
            else if (p.k === 'spark') { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.fillRect(q[0] - 1, q[1] - 1, 2, 2); }
            else if (p.k === 'ring') { const k = 1 - a; ctx.globalAlpha = a * 0.7; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 + a * 3; ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(0, p.size * k * S.zoom), Math.max(0, p.size * k * S.zoom * K), 0, 0, TAU); ctx.stroke(); }
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    function drawProj() {
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const Pp = P();
        for (const p of S.proj) {
            const w = p.w;
            if (p.wait > 0) continue;
            let tail = w.id === 'g25' ? 90 : w.id === 'g40' ? 70 : w.id === 'h105' ? 40 : 34;
            if (Pp.tracer && w.kind === 'gun') tail *= 2.4;
            let lw = w.id === 'g25' ? 1.6 : w.id === 'g40' ? 2.6 : w.id === 'h105' ? 4 : 3;
            if (Pp.tracer && w.kind === 'gun') lw *= 1.7;
            const z2 = p.z + tail * 0.5;
            const a = proj(p.x, p.y, p.z), b = proj(p.x + p.ux * tail, p.y + p.uy * tail, z2);
            ctx.strokeStyle = '#fff'; ctx.lineWidth = lw * Math.max(0.8, S.zoom); ctx.globalAlpha = 0.95;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
            if (p.missile) { const fs = (w.ts || 1) * (w.id === 'pred' ? 34 : w.id === 'rkt' ? 15 : 26) * S.zoom * (0.85 + rnd() * 0.3); const tl = proj(p.x + p.ux * 10, p.y + p.uy * 10, p.z); ctx.globalAlpha = 1; ctx.drawImage(spr.glow, tl[0] - fs, tl[1] - fs, fs * 2, fs * 2); ctx.drawImage(spr.glow, tl[0] - fs * 0.5, tl[1] - fs * 0.5, fs, fs); }
            ctx.globalAlpha = Pp.tracer && w.kind === 'gun' ? 0.9 : 0.6; const gs = (Pp.tracer && w.kind === 'gun' ? 22 : 14) * S.zoom; ctx.drawImage(spr.glow, a[0] - gs, a[1] - gs, gs * 2, gs * 2);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    function fmtTime(t) { t = Math.max(0, Math.ceil(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }

    function render() {
        setView();
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        const sh = S.shake;
        const shx = sh ? (rnd() - 0.5) * sh : 0, shy = sh ? (rnd() - 0.5) * sh : 0;
        ctx.save();
        ctx.translate(shx, shy);
        // ground plane
        ctx.save();
        ctx.translate(OX(), OY()); ctx.scale(S.zoom, S.zoom * K); ctx.rotate(-S.orbit); ctx.translate(-S.cam.x, -S.cam.y);
        ctx.save(); ctx.translate(-HALF, -HALF); if (S.color) ensureColorBase();
        ctx.fillStyle = S.color ? world.outerC : outerPat; ctx.fillRect(-6000, -6000, 14000, 14000); ctx.restore();
        if (!S.color) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-6000, -6000, 12000, 12000); }
        ctx.drawImage(S.color ? world.baseC : world.base, -HALF, -HALF);
        // fire patches and heat glows on the ground
        ctx.globalCompositeOperation = 'lighter';
        for (const f of S.fires) { ctx.globalAlpha = 0.45 + Math.sin(S.t * 14 + f.x) * 0.15; ctx.drawImage(spr.glow, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        ctx.restore();

        // visible bounds in screen space
        const m = 120;
        const vis = (x, y, rad) => { const q = proj(x, y, 0); return q[0] > -m - rad * S.zoom && q[0] < W + m + rad * S.zoom && q[1] > -m - rad * S.zoom - 60 && q[1] < H + m + rad * S.zoom; };
        // shadows
        for (const o of world.objs) {
            if (o.dead || o.k === 'tree' || o.k === 'jet' || o.kind === 'fence') continue;
            if (!vis(o.x, o.y, Math.max(o.w, o.l))) continue;
            shadowBox(o.x, o.y, o.w, o.l, o.h, 0);
        }
        // sorted drawables
        const items = [];
        for (const o of world.objs) {
            if (o.k === 'tree') { if (vis(o.x, o.y, 30)) items.push({ y: proj(o.x, o.y, 0)[2] + 1, f: () => drawTree(o) }); continue; }
            if (o.k === 'jet') { if (vis(o.x, o.y, 60)) items.push({ y: proj(o.x, o.y, 0)[2], f: () => drawJet(o) }); continue; }
            if (!vis(o.x, o.y, Math.max(o.w, o.l))) continue;
            const key = proj(o.x, o.y + o.l / 2, 0)[2];
            items.push({ y: o.dead ? key - 1000 : key, f: () => drawObj(o) });
        }
        for (const w of S.wrecks) {
            if (w.noBox) continue;
            const L = w.kind === 'boss' ? 64 : w.kind === 'apc' || w.kind === 'tank' ? 40 : 32, Wd = w.kind === 'boss' ? 32 : 18;
            items.push({ y: proj(w.x, w.y, 0)[2], f: () => { drawBox(w.x, w.y, w.h, L, Wd, 0, 5, 32); const q = proj(w.x, w.y, 4); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(1 - w.t / 40, 0.15, 1) * (0.8 + Math.sin(S.t * 13 + w.x) * 0.2); const gs = 30 * S.zoom; ctx.drawImage(spr.glow, q[0] - gs, q[1] - gs * 0.8, gs * 2, gs * 1.6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } });
        }
        for (const b of S.bodies) {
            items.push({ y: proj(b.x, b.y, 0)[2] - 0.5, f: () => {
                const k = clamp(1 - b.t / 12, 0.18, 1), q = proj(b.x, b.y, 1);
                ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4 * k; ctx.drawImage(spr.glow, q[0] - 10 * S.zoom, q[1] - 6 * S.zoom, 20 * S.zoom, 12 * S.zoom);
                ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.35 + 0.65 * k; ctx.fillStyle = gray(90 + 150 * k);
                ctx.beginPath(); ctx.ellipse(q[0], q[1], 5 * S.zoom, 2.2 * S.zoom, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
            } });
        }
        if (S.gm !== 'escort') items.push({ y: proj(0, 0, 0)[2], f: () => {
            const dead = S.base.hp <= 0;
            const c0 = proj(0, 0, 0);
            ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.ellipse(c0[0], c0[1], 92 * S.zoom, 92 * S.zoom * K, 0, 0, TAU); ctx.stroke(); ctx.restore();
            drawBox(0, 0, 0, 56, 56, 0, dead ? 6 : 30, dead ? 40 : 235, 0, dead ? 0 : 3);
            if (!dead) {
                drawBox(0, 0, 0, 26, 26, 30, 12, 255);
                const tp = proj(0, 0, 58), bw = 70 * S.zoom, hp = S.base.hp / S.base.max;
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(tp[0] - bw / 2, tp[1] - 5, bw, 8);
                ctx.fillStyle = hp > 0.35 ? '#fff' : '#999'; ctx.fillRect(tp[0] - bw / 2 + 1, tp[1] - 4, (bw - 2) * hp, 6);
                ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(9 + 4 * S.zoom)}px ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.fillText('BASE', tp[0], tp[1] - 9);
            }
        } });
        if (S.gm === 'escort') {
            items.push({ y: proj(S.lz.x, S.lz.y, 0)[2] - 400, f: () => {
                const c0 = proj(S.lz.x, S.lz.y, 0), r = 46 * S.zoom, pulse = 0.5 + 0.5 * Math.sin(S.t * 4);
                ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(c0[0], c0[1], r, r * K, 0, 0, TAU); ctx.stroke();
                ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + pulse * 0.4; ctx.beginPath(); ctx.ellipse(c0[0], c0[1], r * 0.62, r * 0.62 * K, 0, 0, TAU); ctx.stroke();
                ctx.font = `800 ${Math.round(16 * S.zoom + 4)}px ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.globalAlpha = 1; ctx.fillText('H', c0[0], c0[1] + 6 * S.zoom);
                const b = proj(S.lz.x, S.lz.y, 60 + pulse * 8); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(spr.glow, b[0] - 20 * S.zoom, b[1] - 20 * S.zoom, 40 * S.zoom, 40 * S.zoom); ctx.restore();
            } });
            for (const a of S.allies) if (!a.dead && !a.saved && vis(a.x, a.y, 40)) items.push({ y: proj(a.x, a.y, 0)[2], f: () => drawEnt(a) });
        }
        for (const e of S.ents) if (!e.dead && vis(e.x, e.y, 40)) items.push({ y: proj(e.x, e.y, 0)[2], f: () => drawEnt(e) });
        items.sort((a, b) => a.y - b.y);
        for (const it of items) it.f();
        drawProj();
        drawParts();
        for (const t of S.threats) {
            const k = t.t / 1.1, q = proj(t.e.x, t.e.y, 6);
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.t * 30);
            ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(1, (20 - k * 8) * S.zoom), Math.max(1, (20 - k * 8) * S.zoom * 0.8), 0, 0, TAU); ctx.stroke();
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
            const d = k * 700; const a = proj(t.e.x + t.ux * d, t.e.y + t.uy * d, 6 + d * 0.3), b = proj(t.e.x + t.ux * Math.max(0, d - 90), t.e.y + t.uy * Math.max(0, d - 90), 6 + Math.max(0, d - 90) * 0.3);
            ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';
        }
        ctx.restore();
        drawPost();
        drawHighlights();
        if (S.mode !== 'title') drawHud();
    }

    function drawPost() {
        // distance haze toward the top of the screen
        const hz = ctx.createLinearGradient(0, 0, 0, H * 0.55);
        hz.addColorStop(0, 'rgba(0,0,0,0.5)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H * 0.55);
        const m = Math.max(W, H);
        const vg = ctx.createRadialGradient(W / 2, H / 2, m * 0.2, W / 2, H / 2, m * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.72)');
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        if (!S.color) { ctx.fillStyle = scanPat; ctx.fillRect(0, 0, W, H); }
        ctx.globalAlpha = S.color ? 0 : 0.07; ctx.globalCompositeOperation = 'overlay';
        const gx = Math.floor(rnd() * 160), gy = Math.floor(rnd() * 160);
        for (let y = -gy; y < H; y += 160) for (let x = -gx; x < W; x += 160) ctx.drawImage(spr.grain, x, y);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (S.low && S.mode === 'play') {
            const pu = 0.5 + 0.5 * Math.sin(S.t * 6), g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
            g.addColorStop(0, 'rgba(255,40,30,0)'); g.addColorStop(1, `rgba(255,40,30,${0.18 + 0.3 * pu})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            ctx.save(); ctx.fillStyle = '#ff4a3d'; ctx.globalAlpha = 0.6 + 0.4 * pu; ctx.font = '800 ' + Math.round(Math.min(W, H) * 0.03 + 8) + 'px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HULL CRITICAL', W / 2, H * 0.1 + 34); ctx.restore();
        }
        if (S.hurt > 0) { ctx.fillStyle = `rgba(255,255,255,${0.25 * S.hurt})`; ctx.fillRect(0, 0, W, H); }
    }


    function drawHighlights() {
        hctx.setTransform(DPR, 0, 0, DPR, 0, 0); hctx.clearRect(0, 0, W, H);
        if (S.mode === 'title') return;
        const z = Math.max(0.7, S.zoom), t = S.t, pu = 0.5 + 0.5 * Math.sin(t * 6);
        const tri = (x, y, sz, col) => { if (x < 140 && y < 104) return; hctx.fillStyle = col; hctx.strokeStyle = '#000'; hctx.lineWidth = 2; hctx.beginPath(); hctx.moveTo(x, y + sz); hctx.lineTo(x - sz * 0.9, y - sz * 0.6); hctx.lineTo(x + sz * 0.9, y - sz * 0.6); hctx.closePath(); hctx.stroke(); hctx.fill(); };
        const ring = (x, y, r, col, lw) => { hctx.strokeStyle = col; hctx.lineWidth = lw; hctx.beginPath(); hctx.ellipse(x, y, r, r * K, 0, 0, TAU); hctx.stroke(); };
        const label = (txt, x, y, col) => { if (x < 140 && y < 104) return; hctx.font = '800 ' + Math.round(10 + 3 * z) + 'px ui-monospace, monospace'; hctx.textAlign = 'center'; hctx.lineWidth = 3; hctx.strokeStyle = '#000'; hctx.strokeText(txt, x, y); hctx.fillStyle = col; hctx.fillText(txt, x, y); };
        if (S.gm !== 'escort' && S.base && S.base.hp > 0) {
            const c0 = proj(0, 0, 0), tp = proj(0, 0, 70);
            ring(c0[0], c0[1], 92 * S.zoom, 'rgba(255,170,0,0.9)', 3);
            tri(tp[0], tp[1] + 6 * pu, 9 * z, '#ffae00'); label('BASE', tp[0], tp[1] - 12, '#ffcf5a');
        }
        if (S.gm === 'escort' && S.lz) {
            const c0 = proj(S.lz.x, S.lz.y, 0), r = 46 * S.zoom;
            ring(c0[0], c0[1], r, 'rgba(60,255,120,0.95)', 4); ring(c0[0], c0[1], r * 0.62, 'rgba(60,255,120,' + (0.5 + 0.4 * pu) + ')', 3);
            const tp = proj(S.lz.x, S.lz.y, 70 + pu * 8); tri(tp[0], tp[1], 10 * z, '#3dff7a'); label('EXTRACT', tp[0], tp[1] - 14, '#9dffb8');
            for (const a of S.allies) {
                if (a.dead || a.saved) continue;
                const g = proj(a.x, a.y, 0), mk = proj(a.x, a.y, 22); if (g[0] < -30 || g[0] > W + 30 || g[1] < -30 || g[1] > H + 30) continue;
                ring(g[0], g[1], 7 * z, 'rgba(60,220,255,0.95)', 2); tri(mk[0], mk[1] + Math.sin(t * 5) * 1.5, 4.5 * z, '#35d6ff');
                const hp = clamp(a.hp / a.max, 0, 1); hctx.fillStyle = 'rgba(0,0,0,0.7)'; hctx.fillRect(g[0] - 8 * z, g[1] + 7 * z, 16 * z, 4); hctx.fillStyle = hp > 0.4 ? '#35d6ff' : '#ff5a4a'; hctx.fillRect(g[0] - 8 * z + 1, g[1] + 7 * z + 1, (16 * z - 2) * hp, 2);
            }
        }
        for (const e of S.ents) {
            if (e.dead) continue;
            if (e.kind !== 'aa' && e.kind !== 'boss' && e.kind !== 'tank' && e.kind !== 'heli') continue;
            const g = proj(e.x, e.y, 0); if (g[0] < -30 || g[0] > W + 30 || g[1] < -30 || g[1] > H + 30) continue;
            const mk = proj(e.x, e.y, e.kind === 'boss' ? 56 : e.kind === 'tank' ? 34 : e.kind === 'heli' ? 64 : 30);
            if (e.kind === 'aa') { tri(mk[0], mk[1] + 3 * pu, 8 * z, '#ff3b2f'); ring(g[0], g[1], (14 + 3 * pu) * z, 'rgba(255,60,45,0.9)', 2.5); label('SAM', mk[0], mk[1] - 12, '#ff8a7f'); }
            else if (e.kind === 'heli') { tri(mk[0], mk[1], 7 * z, '#ff3b2f'); label('HELI', mk[0], mk[1] - 12, '#ff8a7f'); }
            else tri(mk[0], mk[1], 6 * z, e.kind === 'boss' ? '#ff3b2f' : '#ffb020');
        }
    }
    function drawHud() {
        const cx = W / 2, cy = H / 2, u = Math.min(W, H);
        ctx.save();
        { const vg = ctx.createRadialGradient(cx, cy, u * 0.35, cx, cy, Math.hypot(cx, cy)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); }
        { const m = Math.max(8, u * 0.025), l = u * 0.05; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
          for (const [x0, y0, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { ctx.moveTo(x0, y0 + sy * l); ctx.lineTo(x0, y0); ctx.lineTo(x0 + sx * l, y0); }
          ctx.stroke(); }
        { const t = Math.floor(S.t), tc = [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60].map((v) => String(v).padStart(2, '0')).join(':');
          const fov = S.zoom < 0.5 ? 'WFOV' : S.zoom < 1.3 ? 'MFOV' : 'NFOV', az = String(Math.round(((S.orbit * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0');
          ctx.font = '600 ' + Math.max(9, Math.round(u * 0.022 + 3)) + 'px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
          if (W >= 600) { const st = 'FLIR ' + (VIS[visI] ? VIS[visI][0] : '') + '  ' + fov + '  AZ ' + az + '  EL 52  ' + tc; ctx.fillText(st, cx, H - Math.max(8, u * 0.025) - 4);
          if (Math.floor(S.t * 1.2) % 2 === 0) { ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(cx - ctx.measureText(st).width / 2 - 10, H - Math.max(8, u * 0.025) - 8, 3, 0, TAU); ctx.fill(); } } }
        ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1.6;
        refreshAim(); const qx = MS.on ? MS.x : cx, qy = MS.on ? MS.y : cy;
        const arm = u * 0.2, gap = 14;
        ctx.beginPath();
        ctx.moveTo(qx - arm, qy); ctx.lineTo(qx - gap, qy); ctx.moveTo(qx + gap, qy); ctx.lineTo(qx + arm, qy);
        ctx.moveTo(qx, qy - arm * 0.8); ctx.lineTo(qx, qy - gap); ctx.moveTo(qx, qy + gap); ctx.lineTo(qx, qy + arm * 0.8);
        ctx.stroke();
        for (let k = 1; k <= 3; k++) {
            const d = gap + k * (arm - gap) / 4;
            ctx.beginPath(); ctx.moveTo(qx - d, qy - 5); ctx.lineTo(qx - d, qy + 5); ctx.moveTo(qx + d, qy - 5); ctx.lineTo(qx + d, qy + 5); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(qx - arm, qy - 8); ctx.lineTo(qx - arm, qy + 8); ctx.moveTo(qx + arm, qy - 8); ctx.lineTo(qx + arm, qy + 8); ctx.stroke();
        ctx.fillRect(qx - 1.5, qy - 1.5, 3, 3);
        const w = WEAPONS[S.weapon];
        if (w.spread > 0) { ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(qx, qy, Math.max(3, w.spread * P().spread * (1 + (S.bloom || 0)) * S.zoom), Math.max(2, w.spread * P().spread * (1 + (S.bloom || 0)) * S.zoom * K), 0, 0, TAU); ctx.stroke(); }
        else { ctx.globalAlpha = 0.5; const r = 28; ctx.beginPath(); ctx.moveTo(qx - r, qy - r + 8); ctx.lineTo(qx - r, qy - r); ctx.lineTo(qx - r + 8, qy - r); ctx.moveTo(qx + r - 8, qy - r); ctx.lineTo(qx + r, qy - r); ctx.lineTo(qx + r, qy - r + 8); ctx.moveTo(qx + r, qy + r - 8); ctx.lineTo(qx + r, qy + r); ctx.lineTo(qx + r - 8, qy + r); ctx.moveTo(qx - r + 8, qy + r); ctx.lineTo(qx - r, qy + r); ctx.lineTo(qx - r, qy + r - 8); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (S.hitT > 0 || S.killT > 0) {
            const kk = S.killT > 0, a = kk ? Math.min(1, S.killT / 0.3) : S.hitT / 0.22, d0 = kk ? 12 : 8, d1 = kk ? 26 : 17;
            ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = kk ? '#ff3b2f' : '#ffffff'; ctx.lineWidth = kk ? 3.5 : 2.2; ctx.beginPath();
            for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(qx + sx * d0, qy + sy * d0); ctx.lineTo(qx + sx * d1, qy + sy * d1); }
            ctx.stroke(); ctx.restore();
        }
        if ((S.cmb || 0) >= 2) { ctx.save(); ctx.globalAlpha = Math.min(1, S.cmbT); ctx.fillStyle = '#ffd24a'; ctx.font = '800 ' + Math.round(u * 0.04 + 8) + 'px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('COMBO x' + S.cmb, qx, qy + u * 0.17); ctx.restore(); }
        ctx.font = `600 ${Math.round(u * 0.032 + 6)}px ui-monospace, Menlo, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const crr = u * 0.34;
        for (const [ch, wx, wy] of [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]]) {
            const c = Math.cos(-S.orbit), s = Math.sin(-S.orbit);
            const sx = wx * c - wy * s, sy = wx * s + wy * c;
            ctx.fillText(ch, cx + sx * crr * 1.15, cy + sy * crr * K * 1.05);
        }
        ctx.font = `${Math.round(u * 0.022 + 5)}px ui-monospace, Menlo, monospace`; ctx.textAlign = 'left';
        const G = gunshipPos(); const rng = Math.round(Math.hypot(G.x - AIM.x, G.y - AIM.y) * 0.9);
        ctx.fillText('ALT ' + (Math.round(7000 / S.zoom / 100) * 100).toLocaleString('en-US') + ' FT', qx + 16, qy - 16);
        ctx.fillText(String(rng), qx + 16, qy + 24);
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        const tsz = Math.round(u * 0.05 + 8);
        ctx.font = `700 ${tsz}px ui-monospace, Menlo, monospace`;
        ctx.fillText(S.gm === 'escort' ? 'SQUAD ' + S.allies.reduce((n, a) => n + (a.dead || a.saved ? 0 : 1), 0) + '  SAVED ' + S.saved + '/' + S.squadN : 'BASE ' + Math.ceil(S.base.hp / S.base.max * 100) + '%', cx, 8 + tsz);
        const bw = Math.min(W * 0.45, 300), bh = 18, bx = cx - bw / 2, by = 14 + tsz;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx, by, bw, bh);
        const hp = clamp(S.health / P().hullMax, 0, 1);
        ctx.fillStyle = hp > 0.35 ? '#e8e8e8' : (Math.floor(S.t * 6) % 2 ? '#fff' : '#777'); ctx.fillRect(bx + 2, by + 2, (bw - 4) * hp, bh - 4);
        ctx.font = '700 11px ui-monospace, Menlo, monospace'; ctx.textBaseline = 'middle';
        ctx.fillStyle = hp > 0.5 ? '#000' : '#fff'; ctx.fillText('HULL ' + Math.ceil(S.health) + '/' + P().hullMax, cx, by + bh / 2 + 1);
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '700 12px ui-monospace, Menlo, monospace';
        const left = S.ents.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
        ctx.fillText('WAVE ' + S.wave, 10, 10);
        ctx.fillText('SCORE ' + String(S.score).padStart(5, '0'), 10, 27);
        ctx.fillText('LEFT ' + left, 10, 44);
        ctx.fillText('PERKS ' + S.perks.length, 10, 61);
        ctx.fillText('LV ' + M.level + '  CR ' + (M.credits + S.earnC + S.rc), 10, 78);
        const rr = Math.min(48, u * 0.09), rx = W - rr - 10, ry = rr + 10;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.stroke();
        const rs = (rr - 4) / ORBIT_R;
        ctx.save(); ctx.beginPath(); ctx.arc(rx, ry, rr, 0, TAU); ctx.clip(); ctx.translate(rx, ry); ctx.rotate(-S.orbit); ctx.translate(-rx, -ry);
        ctx.strokeRect(rx - HALF * rs, ry - HALF * rs, HALF * 2 * rs, HALF * 2 * rs);
        ctx.fillStyle = '#fff';
        if (S.gm === 'escort') {
            ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(rx + S.lz.x * rs, ry + S.lz.y * rs, 4, 0, TAU); ctx.stroke();
            for (const a of S.allies) if (!a.dead && !a.saved) { ctx.fillStyle = '#fff'; ctx.fillRect(rx + a.x * rs - 2, ry + a.y * rs - 2, 4, 4); ctx.strokeRect(rx + a.x * rs - 3.5, ry + a.y * rs - 3.5, 7, 7); }
        }
        ctx.fillStyle = '#fff';
        for (const e of S.ents) if (!e.dead) { ctx.fillStyle = e.kind === 'aa' ? '#ff3030' : '#fff'; const q = e.kind === 'aa' ? 4 : e.kind === 'boss' ? 4 : 2.2; ctx.fillRect(rx + e.x * rs - q / 2, ry + e.y * rs - q / 2, q, q); }
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#fff'; ctx.strokeRect(rx + S.cam.x * rs - 3, ry + S.cam.y * rs - 3, 6, 6);
        ctx.beginPath(); ctx.arc(rx + Math.cos(S.orbit) * ORBIT_R * rs, ry + Math.sin(S.orbit) * ORBIT_R * rs, 3, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffd24a'; ctx.font = '700 10px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', rx - (rr - 8) * Math.sin(S.orbit), ry - (rr - 8) * Math.cos(S.orbit)); ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fff';
        if (S.gm === 'escort') { ctx.fillStyle = '#fff'; const sc = squadCentre(); if (sc) { const dd = Math.round(Math.hypot(S.lz.x - sc.x, S.lz.y - sc.y)); ctx.textAlign = 'left'; ctx.fillText('EXTRACT ' + dd + 'm', 10, 95); } }
        if (S.banner > 0 && S.mode === 'play') {
            ctx.globalAlpha = Math.min(1, S.banner); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = `800 ${Math.round(u * 0.09 + 10)}px ui-monospace, Menlo, monospace`; ctx.fillText('WAVE ' + S.wave, cx, H * 0.32);
            if (S.wave % 5 === 0) { ctx.font = `700 ${Math.round(u * 0.035 + 6)}px ui-monospace, Menlo, monospace`; ctx.fillText('ARMORED BOSS', cx, H * 0.32 + u * 0.08); }
            ctx.globalAlpha = 1;
        }
        if (S.toasts && S.toasts.length) {
            if (!S.paused) { S.toasts[0].t -= 1 / 60; if (S.toasts[0].t <= 0) S.toasts.shift(); }
            const tq = S.toasts[0];
            if (tq) { ctx.save(); ctx.globalAlpha = Math.min(1, tq.t); ctx.fillStyle = '#ffd24a'; ctx.font = `800 ${Math.round(u * 0.03 + 8)}px ui-monospace, Menlo, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('\u2605 ' + tq.txt, cx, H * 0.2); ctx.restore(); }
        }
        if (S.paused) { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(u * 0.08 + 10)}px ui-monospace, Menlo, monospace`; ctx.fillText('PAUSED', cx, H * 0.45); ctx.font = `700 ${Math.round(u * 0.03 + 6)}px ui-monospace, Menlo, monospace`; ctx.fillText('P / ESC OR RESUME', cx, H * 0.45 + u * 0.09); ctx.restore(); }
        ctx.restore();
        const zt = 'x' + S.zoom.toFixed(1); if (ui.zoom.textContent !== zt) ui.zoom.textContent = zt;
    }

    // ---------- loop ----------
    let last = performance.now(), raf = 0, uiT = 0, dead = false;
    function frame(now) {
        if (dead) return;
        let dt = Math.min(0.05, (now - last) / 1000); last = now; if (S.slow > 0) { S.slow -= dt; dt *= 0.35; }
        try { if (!S.paused) update(dt); else if (S.mode !== 'play') S.paused = false; render(); } catch (err) { if (!S.errLogged) { S.errLogged = true; console.error(err); } }
        uiT += dt; if (uiT > 0.08) { uiT = 0; refreshWeaponButtons(); }
        raf = requestAnimationFrame(frame);
    }
    buildWeaponButtons();
    setVis(M.vis || 0);
    titleScreen();
    S.cam.x = -200; S.cam.y = 120;
    raf = requestAnimationFrame(frame);

    const api = { kill, get M() { return M; }, AIM, MS, dbg: (x, y) => ({ b: blocked[cellOf(x) + cellOf(y) * GN], d: S.fBase[cellOf(x) + cellOf(y) * GN], dir: stepDir(S.fBase, x, y) }), S, get world() { return world; }, newRun, nextWave, tryFire, endWave, endRun, pickScreen, PERKS, WEAPONS, step: update, render, destroy() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); if (ro) ro.disconnect(); } };
    root.__ag = api;
    return api;
                   }

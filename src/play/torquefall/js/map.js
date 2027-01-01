// Torquefall: where everything is. x = east, z = south, in metres. Edit names and places here.
export const SIZE = 5120, HALF = SIZE / 2, CELLS = 1024, CELL = SIZE / CELLS, GRID = CELLS + 1;

// Coastlines (closed curves)
export const OUTLINES = [
  // Minato, the south island
  [[-1650, 350], [-1150, 180], [-600, 260], [-100, 150], [450, 230], [1000, 140], [1500, 330], [1790, 760], [1740, 1250], [1400, 1580], [1250, 1930], [500, 2090], [-200, 2000], [-700, 2080], [-1250, 1840], [-1580, 1430], [-1900, 1080], [-1870, 650]],
  // Takamori, the north island
  [[-1310, -700], [-1070, -1260], [-660, -1670], [-100, -2060], [600, -2160], [1260, -1960], [1720, -1500], [1960, -950], [1720, -420], [1150, -290], [650, -410], [150, -250], [-350, -370], [-850, -290], [-1240, -380]],
  // Small islands
  [[-2080, -420], [-1900, -500], [-1780, -380], [-1840, -240], [-2030, -230]],
  [[2130, 180], [2260, 60], [2370, 170], [2320, 330], [2180, 330]],
  [[-2150, 1650], [-2050, 1560], [-1940, 1640], [-1990, 1760], [-2110, 1760]],
];

// Hills: x, z, radius, height, roughness
export const HILLS = [
  [330, -1230, 900, 330, 1], [-260, -1270, 560, 210, .9], [1180, -1230, 640, 220, .8], [650, -1650, 420, 130, .8], [-800, -950, 380, 80, .6],
  [-760, 1130, 640, 130, .5], [-1250, 1000, 420, 85, .4], [270, 1230, 380, 48, .3], [-380, 520, 300, 26, .2], [-1980, -360, 170, 46, .8], [2250, 200, 170, 60, .9], [-2040, 1660, 120, 30, .6],
];

// Flat areas: x, z, half width, half depth, height, blend distance
export const ZONES = {
  city: [850, 760, 350, 320, 7, 90],
  port: [1560, 1110, 165, 270, 3.4, 30],
  airfield: [190, 1795, 760, 95, 6, 60],
  festival: [-250, 960, 120, 85, 17, 60],
};

// Roads. w = width in metres, kind = highway | road | pass | city | dirt. A point tagged with a road id joins that road.
export const ROADS = [
  { id: 'coastS', name: 'Minato Coast Road', kind: 'highway', w: 16, closed: true, grade: .06, pts: [[-1480, 440], [-1120, 300], [-620, 380], [-120, 280], [430, 350], [960, 270], [1370, 430], [1500, 740], [1360, 960], [1325, 1270], [1190, 1500], [880, 1610], [400, 1620], [-150, 1600], [-600, 1690], [-980, 1790], [-1260, 1640], [-1430, 1320], [-1710, 1030], [-1700, 690]] },
  { id: 'coastN', name: 'Takamori Coast Road', kind: 'road', w: 12, closed: true, grade: .07, pts: [[-1150, -640], [-1090, -900], [-930, -1190], [-560, -1550], [-60, -1910], [600, -2020], [1180, -1830], [1580, -1430], [1810, -950], [1600, -560], [1120, -420], [650, -550], [140, -390], [-360, -500], [-820, -420], [-1070, -470]] },
  { id: 'pass', name: 'Raiden Pass', kind: 'pass', w: 9.6, grade: .088, pts: [[150, -393, 'coastN'], [225, -540], [110, -690], [300, -800], [560, -750], [670, -880], [440, -975], [215, -1010], [175, -1150], [400, -1165], [640, -1115], [745, -1250], [530, -1335], [300, -1330], [235, -1470], [420, -1560], [640, -1560], [700, -1730], [540, -1860], [560, -2016, 'coastN']] },
  { id: 'cross', name: 'Komorebi Way', kind: 'road', w: 11.5, grade: .06, pts: [[-1722, 850, 'coastS'], [-1480, 800], [-1230, 720], [-900, 640], [-560, 740], [-250, 800], [80, 770], [330, 740], [540, 760]] },
  { id: 'spine', name: 'Festival Road', kind: 'road', w: 11.5, grade: .06, pts: [[-120, 280, 'coastS'], [-170, 470], [-70, 640], [40, 770], [50, 950], [-70, 1180], [40, 1410], [60, 1604, 'coastS']] },
  { id: 'bridgeE', name: 'Tenku Bridge', kind: 'highway', w: 16, grade: .07, bridge: true, pts: [[1000, 278, 'coastS'], [1040, 110], [1060, -80, 27], [1080, -270], [1096, -424, 'coastN']] },
  { id: 'bridgeW', name: 'Kamome Causeway', kind: 'road', w: 12, grade: .06, bridge: true, pts: [[-1130, 303, 'coastS'], [-1080, 110], [-1010, -60, 9], [-960, -240], [-905, -418, 'coastN']] },
  { id: 'maple', name: 'Momiji Forest Road', kind: 'pass', w: 10, grade: .08, pts: [[-360, -500, 'coastN'], [-310, -690], [-440, -850], [-590, -960], [-540, -1140], [-700, -1250], [-745, -1385, 'coastN']] },
  { id: 'cedar', name: 'Sugi Ridge', kind: 'pass', w: 10, grade: .125, pts: [[1620, -580, 'coastN'], [1400, -700], [1260, -900], [1330, -1080], [1130, -1180], [930, -1120], [735, -1215, 'pass']] },
  { id: 'cA', name: 'Hoshino Avenue', kind: 'city', w: 15, grade: .05, pts: [[540, 760], [850, 760], [1180, 760], [1340, 760], [1499, 748, 'coastS']] },
  { id: 'cB', name: 'Starlight Street', kind: 'city', w: 15, grade: .05, pts: [[850, 305, 'coastS'], [850, 480], [850, 1050], [860, 1300], [870, 1612, 'coastS']] },
  { id: 'c1', name: 'First Street', kind: 'city', w: 12, grade: .05, pts: [[560, 480], [850, 480], [1160, 480]] },
  { id: 'c2', name: 'Second Street', kind: 'city', w: 12, grade: .05, pts: [[560, 620], [850, 620], [1160, 620]] },
  { id: 'c3', name: 'Third Street', kind: 'city', w: 12, grade: .05, pts: [[560, 900], [850, 900], [1160, 900]] },
  { id: 'c4', name: 'Fourth Street', kind: 'city', w: 12, grade: .05, pts: [[560, 1040], [850, 1040], [1160, 1040]] },
  { id: 'c5', name: 'West Side', kind: 'city', w: 12, grade: .05, pts: [[560, 474], [560, 760], [560, 1046]] },
  { id: 'c6', name: 'Market Street', kind: 'city', w: 12, grade: .05, pts: [[705, 480], [705, 760], [705, 1040]] },
  { id: 'c7', name: 'Lantern Street', kind: 'city', w: 12, grade: .05, pts: [[1000, 480], [1000, 760], [1000, 1040]] },
  { id: 'c8', name: 'East Side', kind: 'city', w: 12, grade: .05, pts: [[1160, 474], [1160, 760], [1160, 1046]] },
  { id: 'portR', name: 'Kuroda Port Gate', kind: 'road', w: 13, grade: .05, pts: [[1345, 1110, 'coastS'], [1410, 1110], [1480, 1110]] },
  { id: 'airR', name: 'Tsubame Access', kind: 'road', w: 12, grade: .05, pts: [[-260, 1612, 'coastS'], [-275, 1690], [-290, 1770]] },
  { id: 'airR2', name: 'Tsubame Return', kind: 'road', w: 12, grade: .05, pts: [[760, 1618, 'coastS'], [790, 1690], [800, 1770]] },
  { id: 'dirt', name: 'Kaze Hills Trail', kind: 'dirt', w: 9, grade: .1, pts: [[-1440, 1300, 'coastS'], [-1230, 1290], [-1060, 1120], [-900, 1230], [-740, 1060], [-560, 1180], [-420, 1060], [-250, 1200], [-66, 1180, 'spine']] },
];

// Woodland areas: x, z, radius
export const SAKURA = [[330, -560, 470], [-330, -700, 330], [40, -430, 330], [-250, 860, 260], [60, 640, 170]];
export const AUTUMN = [[-1050, -850, 520], [-700, -1300, 480], [-250, -1650, 450], [250, -1950, 420], [-560, -1000, 260]];
export const CEDAR = [[1350, -1150, 720], [450, -1300, 520], [1150, -1750, 420]];
export const BEACH = [[-1650, 1330, 420], [-1880, 900, 300], [-1350, 1800, 330], [-1700, 420, 260]];

// Cleaning garages: middle, height of the ground and which way the door faces
export const WASH = [{ id: 'fest', name: 'Festival', x: -192, z: 915, y: 17, ry: -Math.PI / 2 }, { id: 'port', name: 'Kuroda Port', x: 1532, z: 1112, y: 3.4, ry: -Math.PI / 2 }, { id: 'air', name: 'Tsubame Airfield', x: 289, z: 1723, y: 6, ry: 0 }];

// Safe houses: middle, height of the ground and which way the garage door faces (it looks at the road)
export const HOMES = [{ id: 'city', name: 'Hoshino City', x: 641, z: 1065, y: 7, ry: Math.PI }, { id: 'sakura', name: 'Sakura Valley', x: -47.7, z: -393.1, y: 11.85, ry: 2.858 }, { id: 'beach', name: 'Shirahama Beach', x: -1707.3, z: 1088.1, y: 8.14, ry: 2.201 }, { id: 'cape', name: 'North-east Cape', x: 1424.3, z: -445.8, y: 7.1, ry: -2.828 }];

// Posters for the billboards. To use your own picture, save it in the ads folder (twice as wide as it is tall, 1024 x 512 is best) and add a line here.
export const POSTERS = {
  torquefall: 'ads/torquefall.webp', aash: 'ads/aash.webp', tube: 'ads/tube.webp', reels: 'ads/reels.webp', bandits: 'ads/bandits.webp', // your own
  kaze: 'ads/kaze.webp', tsubasa: 'ads/tsubasa.webp', ramen: 'ads/ramen.webp', hoshi: 'ads/hoshi.webp', kitsune: 'ads/kitsune.webp', ryu: 'ads/ryu.webp', kirei: 'ads/kirei.webp', // the island's made-up brands
};
// Billboards: middle, which way the front looks (0 = south, 90 = east, 180 = north, 270 = west), the poster on the front and on the back.
// up = height of the picture above the ground, wide = width in metres, one = a single thick post, roof = stands on the roof of the nearest building
export const BILLBOARDS = [
  // Minato Coast Road
  { x: -974.2, z: 295.5, face: 258, up: 4, wide: 17, one: 1, front: 'bandits', back: 'tsubasa' }, { x: 174.1, z: 298.6, face: 259, up: 5, wide: 17, one: 1, front: 'tube', back: 'kaze' },
  { x: 1386.1, z: 419, face: 228, up: 3.5, wide: 17, one: 1, front: 'reels', back: 'ryu' }, { x: 1274.3, z: 1435.5, face: 147, up: 3.5, wide: 17, one: 1, front: 'aash', back: 'kirei' },
  { x: 144, z: 1625.3, face: 86, up: 3.5, wide: 17, one: 1, front: 'torquefall', back: 'kirei' }, { x: -1090.5, z: 1782.9, face: 68, up: 4.5, wide: 17, one: 1, front: 'ramen', back: 'tube' },
  { x: -1752.7, z: 940.6, face: 7, up: 3.5, wide: 17, one: 1, front: 'aash', back: 'hoshi' }, { x: 994.9, z: 223.4, face: 165, up: 5.5, wide: 14, one: 1, front: 'aash' },
  // Takamori Coast Road, the pass and Sugi Ridge
  { x: -1118.2, z: -867, face: 340, up: 4.5, wide: 12, front: 'kitsune', back: 'reels' }, { x: 485.8, z: -2036.3, face: 92, up: 5, wide: 12, front: 'tube', back: 'tsubasa' }, { x: 1285.5, z: -1776.7, face: 232, up: 4.5, wide: 14, front: 'kaze', back: 'bandits' },
  { x: 1622.7, z: -558.4, face: 129, up: 4, wide: 14, front: 'bandits', back: 'aash' }, { x: 1011.2, z: -421.6, face: 73, up: 3.5, wide: 14, front: 'ryu', back: 'torquefall' }, { x: -894.4, z: -404.7, face: 87, up: 3.5, wide: 14, front: 'torquefall', back: 'ramen' },
  { x: 583.5, z: -739.7, face: 309, up: 3.5, wide: 14, front: 'kitsune' }, { x: 1344.3, z: -735.2, face: 43, up: 4, wide: 14, front: 'hoshi' },
  // Komorebi Way, Festival Road and the airfield
  { x: -1120.3, z: 700.6, face: 289, up: 4.5, wide: 14, front: 'reels', back: 'kaze' }, { x: 334, z: 723.8, face: 271, up: 5.5, wide: 14, front: 'ramen', back: 'tube' }, { x: -145.4, z: 563, face: 214, up: 3.5, wide: 14, front: 'torquefall', back: 'aash' },
  { x: 38.4, z: 933.6, face: 167, up: 3.5, wide: 14, front: 'kirei', back: 'bandits' }, { x: 60, z: 1764, face: 270, up: 4, wide: 14, front: 'ryu', back: 'tsubasa' },
  // Hoshino City: at the ends of the streets, and on the roofs
  { x: 1180, z: 620, face: 270, up: 4, wide: 15, front: 'tube', back: 'kaze' }, { x: 1000, z: 1060, face: 180, up: 4, wide: 15, front: 'bandits', back: 'ramen' }, { x: 540, z: 900, face: 90, up: 4, wide: 15, front: 'reels', back: 'torquefall' },
  { x: 540, z: 620, face: 90, up: 4, wide: 15, front: 'ryu', back: 'aash' }, { x: 705, z: 460, face: 0, up: 4, wide: 15, front: 'torquefall', back: 'tube' }, { x: 1180, z: 900, face: 270, up: 4, wide: 15, front: 'hoshi', back: 'reels' },
  { x: 833, z: 994, face: 23, wide: 13, roof: 1, front: 'ramen' }, { x: 829, z: 495, face: 180, wide: 16, roof: 1, front: 'aash' }, { x: 594, z: 777, face: 90, wide: 13, roof: 1, front: 'kaze' }, { x: 981, z: 777, face: 135, wide: 13, roof: 1, front: 'tube' }, { x: 769, z: 743, face: 315, wide: 13, roof: 1, front: 'bandits' },
];

// Names on the map
export const PLACES = [
  { name: 'Hoshino City', x: 850, z: 760 }, { name: 'Kuroda Port', x: 1560, z: 1110 }, { name: 'Tsubame Airfield', x: 190, z: 1810 },
  { name: 'Sakura Valley', x: 330, z: -600 }, { name: 'Momiji Coast', x: -1000, z: -880 }, { name: 'Raiden Pass', x: 420, z: -1240 },
  { name: 'Sugi Ridge', x: 1330, z: -980 }, { name: 'Shirahama Beach', x: -1640, z: 1260 }, { name: 'Kaze Hills', x: -760, z: 1130 }, { name: 'Torquefall Festival', x: -250, z: 960 },
];

// Races. route = [road id, from point, to point] legs; the game works out the driving line.
export const RACES = [
  { id: 'sakura', name: 'Sakura Valley Sprint', type: 'Road sprint', color: '#ff8fc0', laps: 1, rivals: 7, cr: 9000, from: [-880, -418], via: [[-360, -500], [140, -390], [650, -550], [1120, -420], [1600, -560]], to: [1800, -920], blurb: 'Petals, sweepers and full throttle through the blossom.' },
  { id: 'harbour', name: 'Kuroda Harbour Sprint', type: 'Road sprint', color: '#ff7a3c', laps: 1, rivals: 7, cr: 8000, from: [1300, 390], via: [[1500, 740], [1325, 1270], [880, 1610], [-150, 1600]], to: [-900, 1775], blurb: 'Out past the cranes, then flat out along the south coast.' },
  { id: 'momiji', name: 'Momiji Coast Run', type: 'Road sprint', color: '#ff9a2e', laps: 1, rivals: 7, cr: 11000, from: [-1090, -500], via: [[-1090, -900], [-560, -1550], [-60, -1910]], to: [1100, -1865], blurb: 'Red maples on one side, the open sea on the other.' },
  { id: 'touge', name: 'Raiden Pass Duel', type: 'Touge 1 v 1', color: '#a77bff', laps: 1, rivals: 1, cr: 14000, from: [200, -480], via: [[300, -800], [440, -975], [400, -1165], [530, -1335], [420, -1560]], to: [545, -1880], blurb: 'One rival, seventeen corners, no room to pass.' },
  { id: 'city', name: 'Hoshino Night Circuit', type: 'Street circuit', color: '#38d6ff', laps: 3, rivals: 7, cr: 12000, circuit: [[600, 620], [850, 620], [1000, 620], [1000, 900], [850, 900], [705, 900], [560, 900], [560, 760]], blurb: 'Three laps of neon and ninety-degree corners.', time: 21.5 },
  { id: 'trail', name: 'Kaze Hills Trail', type: 'Dirt race', color: '#c9a25a', laps: 1, rivals: 7, cr: 10000, from: [-1400, 1300], via: [[-1060, 1120], [-740, 1060], [-420, 1060]], to: [-66, 1185], blurb: 'Loose gravel over the wind farm. Grip is a rumour.' },
  { id: 'drag', name: 'Tsubame Half Mile', type: 'Drag strip', color: '#ffe14a', laps: 1, rivals: 1, cr: 7000, drag: true, blurb: 'Wait for the green. Shift at the red. 804 metres.' },
  { id: 'grand', name: 'The Torquefall', type: 'Showcase endurance', color: '#ff3b6b', laps: 1, rivals: 9, cr: 40000, from: [-60, 1605], via: [[-600, 1690], [-1430, 1320], [-1700, 690], [-1480, 440], [-1130, 303], [-1010, -60], [-905, -418], [-1070, -470], [-1090, -900], [-560, -1550], [600, -2020], [1580, -1430], [1600, -560], [1120, -420], [1060, -80], [1000, 278], [1370, 430], [1325, 1270], [880, 1610]], to: [60, 1604], blurb: 'Every coast, both bridges, one lap of the whole island.' },
];

// Challenges out on the road
export const TRAPS = [ // speed cameras: x, z, three star speeds in km/h
  { id: 'st1', name: 'Tenku Bridge', x: 1060, z: -80, stars: [200, 260, 320] }, { id: 'st2', name: 'South Coast Flat', x: 400, z: 1620, stars: [210, 280, 340] },
  { id: 'st3', name: 'Kamome Causeway', x: -1010, z: -60, stars: [180, 240, 300] }, { id: 'st4', name: 'Hoshino Avenue', x: 780, z: 760, stars: [160, 210, 260] }, { id: 'st5', name: 'East Head', x: 1800, z: -940, stars: [180, 230, 290] },
];
export const DRIFTS = [ // drift zones: road id, start point, end point, three star scores
  { id: 'dz1', name: 'Raiden Hairpins', road: 'pass', a: [560, -750], b: [215, -1010], stars: [6000, 14000, 26000] },
  { id: 'dz2', name: 'Raiden Descent', road: 'pass', a: [745, -1250], b: [235, -1470], stars: [6000, 14000, 26000] },
  { id: 'dz3', name: 'Momiji Esses', road: 'maple', a: [-310, -690], b: [-700, -1250], stars: [7000, 16000, 30000] },
];
export const JUMPS = [ // danger signs: x, z, heading in degrees (0 = north, 90 = east), three star distances in metres
  { id: 'dj1', name: 'Quay Leap', x: 1500, z: 1215, dir: 180, stars: [60, 110, 155] },
  { id: 'dj2', name: 'Runway Launch', x: 560, z: 1850, dir: 270, stars: [70, 125, 175] },
  { id: 'dj3', name: 'Turbine Drop', x: -985, z: 1010, dir: 300, stars: [60, 120, 180] },
  { id: 'dj4', name: 'Beach Bomb', x: -1500, z: 1500, dir: 325, stars: [55, 100, 145] },
];

// Hoshino City's streets: centre lines, and half the width of each road
export const CITY = { X: [560, 705, 850, 1000, 1160], Z: [480, 620, 760, 900, 1040], half: i => i === 2 ? 7.5 : 6 };
// Trees along the city footpaths and in its two parks: x, z, size, blossom or not
export function cityTrees(r) {
  const { X, Z, half } = CITY, L = [];
  // keep clear of the lamps (every 30 m, sides taking turns) and the power poles (every 34 m)
  const busy = (t, s, t0, pole) => { for (let l = t0; l < 1160; l += 30) if ((l / 30 | 0) % 2 === (s > 0 ? 1 : 0) && Math.abs(t - l) < 3.4) return true; if (pole === s) for (let l = t0 - 8; l < 1160; l += 34) if (Math.abs(t - l) < 3) return true; return false; };
  const row = (P, O, t0) => P.forEach((p, i) => { if (i === 0 || i === P.length - 1) return; for (const s of [-1, 1]) for (let t = O[0] + 20; t < O[O.length - 1] - 16; t += 8.5) { if (O.some((o, k) => Math.abs(t - o) < half(k) + 11) || r() < .12 || busy(t, s, t0, i === 1 ? 1 : i === 3 ? -1 : 0)) continue; const o = p + s * (half(i) + 1.25), [x, z] = O === Z ? [o, t] : [t, o]; L.push([x, z, .72 + r() * .2, 0]); } });
  row(X, Z, 500); row(Z, X, 580);
  for (const [a, b] of [[1, 2], [3, 0]]) { const x0 = X[a] + half(a), x1 = X[a + 1] - half(a + 1), z0 = Z[b] + half(b), z1 = Z[b + 1] - half(b + 1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < 90; i++) { const x = x0 + 8 + r() * (x1 - x0 - 16), z = z0 + 8 + r() * (z1 - z0 - 16); if (Math.abs(x - cx) < 6 || Math.abs(z - cz) < 6 || L.some(q => Math.hypot(q[0] - x, q[1] - z) < 7.5) || Math.hypot(x - 925, z - 830) < 30) continue; L.push([x, z, .7 + r() * .4, r() < .55 ? 1 : 0]); } }
  return L;
}

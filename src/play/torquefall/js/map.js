// Torquefall: where everything is. x = east, z = south, in metres. Edit names and places here.
export const SIZE = 5120, HALF = SIZE / 2, CELLS = 1024, CELL = SIZE / CELLS, GRID = CELLS + 1;
// The world is twice as wide as it is deep: the first two islands fill the middle square, Cinder Island lies to the east and Mossfall Island to the west
export const WIDE = SIZE * 2, HX = WIDE / 2, CX = CELLS * 2, GX = CX + 1;
// The same for the graphics card: from metres to a place on the ground pictures, and on the height picture
export const MAP_UV = p => `((${p})/vec2(${WIDE.toFixed(1)},${SIZE.toFixed(1)})+.5)`, HEIGHT_UV = p => `((((${p})+vec2(${HX.toFixed(1)},${HALF.toFixed(1)}))/${CELL.toFixed(1)}+.5)/vec2(${GX.toFixed(1)},${GRID.toFixed(1)}))`;
export const OUTER_GLSL = 'float eastOf(float x){ return smoothstep(2610.,2630.,x); } float westOf(float x){ return smoothstep(-2610.,-2630.,x); }';
export const EAST = x => x > 2620, WEST = x => x < -2620; // which of the two outer islands a place belongs to

// Cinder Island's volcano: middle, radius of the cone, outer and inner edge of the rim, where the lava lake begins, height of the rim, and how far down the lava lies
export const VOLCANO = { x: 4030, z: -330, R: 880, out: 196, in: 158, lake: 118, H: 392, foot: 12, deep: 70 };
const at = (r, a) => [VOLCANO.x + r * Math.sin(a), VOLCANO.z + r * Math.cos(a)]; // a: 0 = south, a quarter turn = east
const coneR = h => VOLCANO.R - (VOLCANO.R - VOLCANO.out) * Math.pow(h / VOLCANO.H, 1 / 1.75); // how far from the middle the cone is h metres high
// The road up the volcano: three hairpins on the south side, then twice round the mountain at an even slope, up to the rim
function climb() {
  const L = [[4038, 712, 'ash'], [4046, 640], at(892, .01), at(842, .1), at(806, .21), at(776, .285), at(742, .27), at(716, .15), at(694, 0), at(672, -.15), at(646, -.285), at(612, -.3)]; let h = 74, a = -.2;
  while (h < VOLCANO.H - 4) { const r = coneR(h), s = 60; L.push(at(r, a)); a += s / r; h += s * .0815; } for (const r of [206, 197, 188]) { L.push(at(r, a)); a += 58 / r; } const e = at(177, a); L.push([e[0], e[1], 'rim']); return L; // it runs into the rim road at a shallow angle
}
const ring = (r, n) => Array.from({ length: n }, (_, i) => at(r, i / n * 6.28318)); const wave = (a, b, r0, r1, n, w) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), r = r0 + (r1 - r0) * t; return at(r, a + (b - a) * t + Math.sin(t * 15) * w * Math.min(1, t * 4) * 90 / r); });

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
  // Cinder Island, in the east
  [[3050, -300], [3010, -750], [3180, -1180], [3560, -1480], [4080, -1560], [4560, -1390], [4880, -980], [4975, -420], [4900, 120], [4945, 560], [4780, 980], [4390, 1290], [3900, 1400], [3430, 1290], [3120, 960], [2960, 560], [3070, 150]],
  // Mossfall Island, in the west, with a lagoon in its south-east
  [[-2930, -250], [-2960, -700], [-3180, -1130], [-3560, -1440], [-4060, -1560], [-4540, -1400], [-4870, -1020], [-4970, -520], [-4850, -60], [-4900, 380], [-4760, 880], [-4420, 1260], [-3960, 1420], [-3500, 1330], [-3230, 1030], [-3350, 660], [-3070, 380], [-2900, 80]],
];

// Hills: x, z, radius, height, roughness
export const HILLS = [
  [330, -1230, 900, 330, 1], [-260, -1270, 560, 210, .9], [1180, -1230, 640, 220, .8], [650, -1650, 420, 130, .8], [-800, -950, 380, 80, .6],
  [-760, 1130, 640, 130, .5], [-1250, 1000, 420, 85, .4], [270, 1230, 380, 48, .3], [-380, 520, 300, 26, .2], [-1980, -360, 170, 46, .8], [2250, 200, 170, 60, .9], [-2040, 1660, 120, 30, .6],
  [3420, -1080, 260, 46, .8], [4620, 260, 240, 34, .7], [3330, 800, 230, 26, .6], // Cinder Island
  [-4620, -900, 330, 92, .9], [-3420, -560, 300, 70, .8], [-4240, 1040, 330, 74, .8], [-4620, 560, 240, 46, .8], [-3330, -900, 260, 58, .8], [-3830, 880, 260, 40, .6], // Mossfall Island
];

// Mossfall's table mountain: gentle to the north, a sheer cliff to the south, where the river falls off it
export const MESA = { x: -4020, z: -420, r: 330, H: 112, wide: 540, sheer: 30 };
// Steep green rocks, on land and in the sea: x, z, radius, height
export const KARST = [[-3262, 812, 46, 78], [-3168, 726, 38, 64], [-3110, 868, 52, 98], [-3030, 660, 34, 54], [-3000, 1000, 44, 72], [-2850, -900, 40, 68], [-2780, -750, 52, 94], [-2735, -985, 36, 58], [-5015, 640, 40, 70], [-5000, 790, 30, 46], [-4420, 520, 58, 88], [-4286, 612, 42, 60], [-4530, 622, 44, 70], [-3700, -690, 60, 84], [-3560, -800, 46, 68], [-3740, 850, 54, 78], [-3862, 960, 40, 56]];
// Flat ground on the two outer islands: x, z, half width, half depth, height, blend distance
export const FLATS = { temple: [-3560, 96, 54, 48, 24, 60], springs: [3560, 905, 62, 50, 11, 60], power: [4470, 850, 74, 56, 12, 60], cove: [-3548, 905, 34, 60, 7, 50] };

// Rivers of lava and water. w = width at the start and at the end. They find their own way down from the height of the land
export const STREAMS = [
  { id: 'lavaA', kind: 'lava', w: [10, 21], pts: wave(2.2, 2.24, 216, 1130, 15, .5) },
  { id: 'lavaB', kind: 'lava', w: [8, 18], pts: wave(4.42, 4.56, 330, 1110, 13, .55) },
  { id: 'falls', kind: 'water', w: [13, 20], pts: [[-3950, -560], [-3956, -470], [-3966, -380], [-4002, -270], [-4016, -180], [-4018, -110], [-4018, -75], [-4017, -35], [-4010, 25], [-3980, 120], [-3925, 220], [-3830, 320], [-3710, 410], [-3600, 505], [-3480, 585], [-3380, 640], [-3290, 668]] },
];
// Still water and lava: x, z, radius. lvl = height, or it takes the height of the river that runs through it
export const LAKES = [{ id: 'crater', kind: 'lava', x: VOLCANO.x, z: VOLCANO.z, r: VOLCANO.lake, lvl: VOLCANO.foot + VOLCANO.H - VOLCANO.deep }, { id: 'pool', kind: 'water', x: -4016, z: -32, r: 42, of: 'falls' }, { id: 'spring', kind: 'water', x: -3950, z: -556, r: 40, of: 'falls' },
  // the hot pools of Steam Springs
  ...[[3530, 885, 15], [3566, 918, 11], [3592, 884, 9], [3545, 930, 8], [3602, 922, 7]].map(([x, z, r], i) => ({ id: 'hot' + i, kind: 'water', hot: 1, x, z, r, lvl: 10.55 }))];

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
  // --- the outer islands. far: added after everything else, so nothing on the first two islands moves ---
  { far: 1, id: 'coastV', name: 'Cinder Coast Road', kind: 'road', w: 13, closed: true, grade: .07, pts: [[3178, -300], [3135, -720], [3290, -1085], [3610, -1355], [4070, -1435], [4480, -1275], [4755, -905], [4842, -420], [4770, 100], [4818, 540], [4665, 900], [4320, 1165], [3900, 1268], [3485, 1165], [3225, 885], [3082, 540], [3190, 140]] },
  { far: 1, id: 'ash', name: 'Obsidian Way', kind: 'road', w: 11.5, grade: .07, pts: [[3084, 548, 'coastV'], [3330, 620], [3620, 690], [3930, 716], [4240, 700], [4560, 610], [4818, 556, 'coastV']] },
  { far: 1, id: 'cv1', name: 'Ash Street', kind: 'road', w: 11, grade: .06, pts: [[3900, 715, 'ash'], [3925, 860], [3890, 1030], [3915, 1150], [3905, 1268, 'coastV']] },
  { far: 1, id: 'rim', name: 'Crater Rim', kind: 'pass', w: 10, closed: true, grade: .05, pts: ring(177, 20) },
  { far: 1, id: 'climb', name: 'Crater Climb', kind: 'pass', sheer: 1, w: 10.4, grade: .092, pts: climb() },
  { far: 1, id: 'ashT', name: 'Ash Track', kind: 'dirt', w: 9.5, grade: .14, pts: [[3211, -938, 'coastV'], at(812, 4.02), at(720, 3.84), at(640, 3.66), at(655, 3.48), at(610, 3.3), at(640, 3.1), at(600, 2.92), at(680, 2.78), at(790, 2.72), at(900, 2.6), [4500, -1260, 'coastV']] },
  { far: 1, id: 'bridgeV', name: 'Ember Bridge', kind: 'highway', w: 16, grade: .07, bridge: true, towers: '#2c3038', pts: [[1810, -950, 'coastN'], [2020, -985], [2500, -975, 30], [2930, -915], [3192, -905, 'coastV']] },
  { far: 1, id: 'causeV', name: 'South Causeway', kind: 'road', w: 12, grade: .06, bridge: true, pts: [[1500, 740, 'coastS'], [1790, 672], [2230, 478, 12], [2700, 420], [3100, 430, 'coastV']] },
  { far: 1, id: 'coastJ', name: 'Mossfall Ring Road', kind: 'road', w: 12, closed: true, grade: .07, pts: [[-3062, -270], [-3100, -680], [-3290, -1040], [-3610, -1305], [-4050, -1420], [-4470, -1275], [-4745, -955], [-4828, -520], [-4722, -60], [-4768, 380], [-4640, 795], [-4340, 1125], [-3950, 1288], [-3585, 1205], [-3432, 1010], [-3490, 720], [-3350, 440], [-3088, 190]] },
  { far: 1, id: 'fern', name: 'Fern Way', kind: 'road', w: 11, grade: .07, pts: [[-4662, 752, 'coastJ'], [-4460, 860], [-4210, 800], [-4030, 690], [-3850, 590], [-3670, 650], [-3492, 745, 'coastJ']] },
  { far: 1, id: 'vine', name: 'Canopy Road', kind: 'pass', w: 10, grade: .1, pts: [[-4055, -1419, 'coastJ'], [-4085, -1310], [-3920, -1235], [-3860, -1160], [-4050, -1092], [-4240, -1060], [-4268, -965], [-4070, -920], [-3885, -880], [-3866, -796], [-4030, -742], [-4165, -640], [-4214, -470], [-4192, -290], [-4108, -142]] },
  { far: 1, id: 'templeT', name: 'Temple Trail', kind: 'dirt', w: 9.5, grade: .11, pts: [[-4746, 220, 'coastJ'], [-4600, 300], [-4440, 290], [-4280, 200], [-4130, 130], [-3960, 205], [-3800, 130], [-3670, 210], [-3540, 190], [-3410, 130], [-3240, 30], [-3062, 20, 'coastJ']] },
  { far: 1, id: 'fallsT', name: 'Falls Trail', kind: 'dirt', w: 9, grade: .14, pts: [[-4208, -420, 'vine'], [-4360, -440], [-4482, -352], [-4400, -236], [-4480, -126], [-4612, -58], [-4594, 90], [-4484, 178], [-4440, 288, 'templeT']] },
  { far: 1, id: 'bridgeJ', name: 'Palm Causeway', kind: 'road', w: 12, grade: .06, bridge: true, pts: [[-1150, -640, 'coastN'], [-1440, -590], [-1930, -592, 11], [-2500, -500], [-3070, -400, 'coastJ']] },
  { far: 1, id: 'bridgeJ2', name: 'Mossfall Bridge', kind: 'highway', w: 16, grade: .07, bridge: true, towers: '#3f7a5c', pts: [[-1700, 690, 'coastS'], [-1930, 630], [-2400, 540, 30], [-2850, 300], [-3080, 160, 'coastJ']] },
];

// Woodland areas: x, z, radius
export const SAKURA = [[330, -560, 470], [-330, -700, 330], [40, -430, 330], [-250, 860, 260], [60, 640, 170]];
export const AUTUMN = [[-1050, -850, 520], [-700, -1300, 480], [-250, -1650, 450], [250, -1950, 420], [-560, -1000, 260]];
export const CEDAR = [[1350, -1150, 720], [450, -1300, 520], [1150, -1750, 420]];
export const BEACH = [[-1650, 1330, 420], [-1880, 900, 300], [-1350, 1800, 330], [-1700, 420, 260]];

// Cleaning garages: middle, height of the ground and which way the door faces
export const WASH = [{ id: 'fest', name: 'Festival', x: -192, z: 915, y: 17, ry: -Math.PI / 2 }, { id: 'port', name: 'Kuroda Port', x: 1532, z: 1112, y: 3.4, ry: -Math.PI / 2 }, { id: 'air', name: 'Tsubame Airfield', x: 289, z: 1723, y: 6, ry: 0 }];

// Safe houses: middle, height of the ground and which way the garage door faces (it looks at the road)
export const HOMES = [{ id: 'city', name: 'Hoshino City', x: 641, z: 1065, y: 7, ry: Math.PI }, { id: 'sakura', name: 'Sakura Valley', x: -47.7, z: -393.1, y: 11.85, ry: 2.858 }, { id: 'beach', name: 'Shirahama Beach', x: -1707.3, z: 1088.1, y: 8.14, ry: 2.201 }, { id: 'cape', name: 'North-east Cape', x: 1424.3, z: -445.8, y: 7.1, ry: -2.828 }, { id: 'ashport', name: 'Ashport', x: 4082.9, z: 1273, y: 12, ry: -2.931 }, { id: 'mossfall', name: 'Mossfall Island', x: -3110.6, z: 179.2, y: 7.19, ry: 1.191 }];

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
  // Cinder Island and Mossfall Island
  { x: 3117.2, z: -675, face: 348, up: 4, wide: 14, front: 'torquefall', back: 'kaze' }, { x: 3793.3, z: -1399.4, face: 92, up: 4, wide: 14, front: 'bandits', back: 'ryu' }, { x: 4801.9, z: -814.9, face: 186, up: 4, wide: 14, front: 'aash', back: 'hoshi' },
  { x: 4791.9, z: 366, face: 1, up: 4, wide: 14, front: 'tube', back: 'ramen' }, { x: 3363.2, z: 1087.9, face: 35, up: 4, wide: 14, front: 'reels', back: 'torquefall' }, { x: 3566.1, z: 693.6, face: 68, up: 4, wide: 14, front: 'kitsune', back: 'aash' },
  { x: -3290.7, z: -1019.3, face: 28, up: 4, wide: 14, front: 'tube', back: 'kirei' }, { x: -4075.7, z: -1432.1, face: 264, up: 4, wide: 14, front: 'torquefall', back: 'tsubasa' }, { x: -4733.1, z: -192, face: 185, up: 4, wide: 14, front: 'reels', back: 'bandits' },
  { x: -4473.2, z: 1029.8, face: 35, up: 4, wide: 14, front: 'kaze', back: 'aash' }, { x: -4088.8, z: 712.8, face: 295, up: 4, wide: 14, front: 'bandits', back: 'hoshi' },
];

// Names on the map
export const PLACES = [
  { name: 'Hoshino City', x: 850, z: 760 }, { name: 'Kuroda Port', x: 1560, z: 1110 }, { name: 'Tsubame Airfield', x: 190, z: 1810 },
  { name: 'Sakura Valley', x: 330, z: -600 }, { name: 'Momiji Coast', x: -1000, z: -880 }, { name: 'Raiden Pass', x: 420, z: -1240 },
  { name: 'Sugi Ridge', x: 1330, z: -980 }, { name: 'Shirahama Beach', x: -1640, z: 1260 }, { name: 'Kaze Hills', x: -760, z: 1130 }, { name: 'Torquefall Festival', x: -250, z: 960 },
  // r: how far the name reaches
  { name: 'Cinder Island', x: 3960, z: 1120, big: 1 }, { name: 'Mossfall Island', x: -3960, z: 1120, big: 1 }, // these two are for the map seen from far away
  { name: 'Mount Cinder', x: 4030, z: -330, r: 620 }, { name: 'Ashport', x: 3905, z: 1120, r: 300 }, { name: 'Steam Springs', x: 3560, z: 905, r: 210 }, { name: 'Ember Point', x: 4850, z: -930, r: 260 }, { name: 'Ash Fields', x: 3800, z: -1180, r: 330 },
  { name: 'Mossfall Falls', x: -4016, z: -30, r: 260 }, { name: 'Lost Temple', x: -3560, z: 96, r: 200 }, { name: 'Lagoon Cove', x: -3430, z: 850, r: 260 }, { name: 'Canopy Plateau', x: -4090, z: -560, r: 360 }, { name: 'Stone Towers', x: -4420, z: 640, r: 260 },
];

// Races. route = [road id, from point, to point] legs; the game works out the driving line.
export const RACES = [
  { id: 'sakura', name: 'Sakura Valley Sprint', type: 'Road sprint', color: '#ff8fc0', laps: 1, rivals: 7, cr: 9000, from: [-880, -418], via: [[-360, -500], [140, -390], [650, -550], [1120, -420], [1600, -560]], to: [1800, -920], blurb: 'Petals, sweepers and full throttle through the blossom.' },
  { id: 'harbour', name: 'Kuroda Harbour Sprint', type: 'Road sprint', color: '#ff7a3c', laps: 1, rivals: 7, cr: 8000, from: [1300, 390], via: [[1500, 740], [1325, 1270], [880, 1610], [-150, 1600]], to: [-900, 1775], blurb: 'Out past the cranes, then flat out along the south coast.' },
  { id: 'momiji', name: 'Momiji Coast Run', type: 'Road sprint', color: '#ff9a2e', laps: 1, rivals: 7, cr: 11000, from: [-1090, -500], via: [[-1090, -900], [-560, -1550], [-60, -1910]], to: [1100, -1865], blurb: 'Red maples on one side, the open sea on the other.' },
  { id: 'touge', name: 'Raiden Pass Duel', type: 'Touge 1 v 1', color: '#a77bff', laps: 1, rivals: 1, cr: 14000, from: [200, -480], via: [[300, -800], [440, -975], [400, -1165], [530, -1335], [420, -1560]], to: [545, -1880], blurb: 'One rival, seventeen corners, no room to pass.' },
  { id: 'city', name: 'Hoshino Night Circuit', type: 'Street circuit', color: '#38d6ff', laps: 3, rivals: 7, cr: 12000, circuit: [[600, 620], [850, 620], [1000, 620], [1000, 900], [850, 900], [705, 900], [560, 900], [560, 760]], blurb: 'Three laps of neon and ninety-degree corners.', time: 21.5 },
  { id: 'trail', name: 'Kaze Hills Trail', type: 'Dirt race', color: '#c9a25a', laps: 1, rivals: 7, cr: 10000, from: [-1400, 1300], via: [[-1060, 1120], [-740, 1060], [-420, 1060]], to: [-66, 1185], dirt: 1, blurb: 'Loose gravel over the wind farm. Grip is a rumour.' },
  { id: 'drag', name: 'Tsubame Half Mile', type: 'Drag strip', color: '#ffe14a', laps: 1, rivals: 1, cr: 7000, drag: true, blurb: 'Wait for the green. Shift at the red. 804 metres.' },
  { id: 'grand', name: 'The Torquefall', type: 'Showcase endurance', color: '#ff3b6b', laps: 1, rivals: 9, cr: 40000, from: [-60, 1605], via: [[-600, 1690], [-1430, 1320], [-1700, 690], [-1480, 440], [-1130, 303], [-1010, -60], [-905, -418], [-1070, -470], [-1090, -900], [-560, -1550], [600, -2020], [1580, -1430], [1600, -560], [1120, -420], [1060, -80], [1000, 278], [1370, 430], [1325, 1270], [880, 1610]], to: [60, 1604], blurb: 'Every coast, both bridges, one lap of the whole island.' },
  { id: 'crater', name: 'Crater Climb', type: 'Hill climb', color: '#ff5a1f', laps: 1, rivals: 5, cr: 18000, from: [4038, 690], via: [], to: climb().at(-3).slice(0, 2), blurb: 'Five kilometres up a live volcano. The finish line is the edge of the crater.' },
  { id: 'lavaloop', name: 'Cinder Island Loop', type: 'Island circuit', color: '#ff8a3c', laps: 1, rivals: 7, cr: 15000, circuit: [[3485, 1165], [3190, 140], [3135, -720], [4070, -1435], [4842, -420], [4818, 540], [4320, 1165]], blurb: 'Flat out round the volcano, over two rivers of lava.', time: 18.4 },
  { id: 'mossloop', name: 'Mossfall Loop', type: 'Island circuit', color: '#5be584', laps: 1, rivals: 7, cr: 14000, circuit: [[-3088, 190], [-3350, 440], [-3585, 1205], [-4340, 1125], [-4768, 380], [-4828, -520], [-4050, -1420], [-3100, -680]], blurb: 'Seven kilometres of wet jungle, from the lagoon to the north beach.' },
  { id: 'temple', name: 'Temple Trail', type: 'Dirt race', color: '#9bd05a', laps: 1, rivals: 7, cr: 13000, from: [-4700, 250], via: [[-4130, 130], [-3670, 210]], to: [-3130, 22], dirt: 1, blurb: 'Mud, a wooden bridge and a temple nobody was meant to find.' },
];

// Challenges out on the road
// Speed limits by kind of road, km/h and mph: for the police, the sign on the screen and the numbers painted on the roads
export const KMH = { city: 100, pass: 120, road: 160, highway: 240 }, MPH = { city: 60, pass: 75, road: 100, highway: 150 };
export const TRAPS = [ // speed cameras: x, z, three star speeds in km/h
  { id: 'st1', name: 'Tenku Bridge', x: 1060, z: -80, stars: [200, 260, 320] }, { id: 'st2', name: 'South Coast Flat', x: 400, z: 1620, stars: [210, 280, 340] },
  { id: 'st3', name: 'Kamome Causeway', x: -1010, z: -60, stars: [180, 240, 300] }, { id: 'st4', name: 'Hoshino Avenue', x: 780, z: 760, stars: [160, 210, 260] }, { id: 'st5', name: 'East Head', x: 1800, z: -940, stars: [180, 230, 290] },
  { id: 'st6', name: 'Ember Bridge', x: 2500, z: -975, stars: [210, 280, 350] }, { id: 'st7', name: 'Mossfall Bridge', x: -2400, z: 540, stars: [210, 280, 350] }, { id: 'st8', name: 'Ember Point', x: 4842, z: -420, stars: [180, 240, 300] },
];
export const DRIFTS = [ // drift zones: road id, start point, end point, three star scores
  { id: 'dz1', name: 'Raiden Hairpins', road: 'pass', a: [560, -750], b: [215, -1010], stars: [6000, 14000, 26000] },
  { id: 'dz2', name: 'Raiden Descent', road: 'pass', a: [745, -1250], b: [235, -1470], stars: [6000, 14000, 26000] },
  { id: 'dz3', name: 'Momiji Esses', road: 'maple', a: [-310, -690], b: [-700, -1250], stars: [7000, 16000, 30000] },
  { id: 'dz4', name: 'Cinder Hairpins', road: 'climb', a: [4046, 560], b: [3895, 255], stars: [6000, 14000, 26000] },
  { id: 'dz5', name: 'Canopy Hairpins', road: 'vine', a: [-4085, -1310], b: [-3885, -880], stars: [6000, 14000, 26000] },
];
export const JUMPS = [ // danger signs: x, z, heading in degrees (0 = north, 90 = east), three star distances in metres
  { id: 'dj1', name: 'Quay Leap', x: 1500, z: 1215, dir: 180, stars: [60, 110, 155] },
  { id: 'dj2', name: 'Runway Launch', x: 560, z: 1850, dir: 270, stars: [70, 125, 175] },
  { id: 'dj3', name: 'Turbine Drop', x: -985, z: 1010, dir: 300, stars: [60, 120, 180] },
  { id: 'dj4', name: 'Beach Bomb', x: -1500, z: 1500, dir: 325, stars: [55, 100, 145] },
  { id: 'dj5', name: 'Lava Leap', x: 3080, z: -494, dir: 0, stars: [70, 120, 180] },
  { id: 'dj6', name: 'Falls Leap', x: -3930, z: -114, dir: 180, stars: [240, 320, 400] },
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

/* ---------- jobs ---------- */
// Bus stops: road, place, and which way the bus drives there (1 = the way the road was drawn, -1 = back)
export const STOPS = [
  { id: 'b1', name: 'Second Street', lines: '10', r: 'c2', x: 635, z: 620, d: 1 }, { id: 'b2', name: 'Lantern Street', lines: '10', r: 'c2', x: 925, z: 620, d: 1 }, { id: 'b3', name: 'East Side', lines: '10', r: 'c8', x: 1160, z: 692, d: 1 }, { id: 'b4', name: 'Third Street', lines: '10', r: 'c3', x: 1072, z: 900, d: -1 }, { id: 'b5', name: 'Market Street', lines: '10', r: 'c3', x: 772, z: 900, d: -1 }, { id: 'b6', name: 'West Side', lines: '10', r: 'c5', x: 560, z: 825, d: -1 },
  { id: 's1', name: 'Hoshino Avenue', lines: '7', r: 'cA', x: 775, z: 760, d: -1 }, { id: 's2', name: 'Komorebi Way', lines: '7', r: 'cross', x: 250, z: 750, d: -1 }, { id: 's3', name: 'Festival Gate', lines: '7', r: 'cross', x: -270, z: 795, d: -1 }, { id: 's4', name: 'Kaze Hills', lines: '7', r: 'cross', x: -930, z: 650, d: -1 }, { id: 's5', name: 'Shirahama Beach', lines: '7', r: 'coastS', x: -1712, z: 975, d: -1 },
  { id: 'v1', name: 'Kuroda Port', lines: 'V1', r: 'coastS', x: 1385, z: 915, d: -1 }, { id: 'v2', name: 'South Causeway', lines: 'V1', r: 'causeV', x: 1725, z: 688, d: 1 }, { id: 'v3', name: 'Steam Springs', lines: 'V1', r: 'ash', x: 3540, z: 672, d: 1 }, { id: 'v4', name: 'Volcano Road', lines: 'V1', r: 'climb', x: 4046, z: 615, d: 1 }, { id: 'v5', name: 'Crater Rim', lines: 'V1', r: 'rim', x: 0, z: 0, d: 1 },
  { id: 'm1', name: 'West Beach', lines: 'M1', r: 'coastS', x: -1710, z: 800, d: 1 }, { id: 'm2', name: 'Lagoon Cove', lines: 'M1', r: 'coastJ', x: -3462, z: 838, d: -1 }, { id: 'm3', name: 'South Shore', lines: 'M1', r: 'coastJ', x: -3990, z: 1280, d: -1 }, { id: 'm4', name: 'Temple Trail', lines: 'M1', r: 'coastJ', x: -4756, z: 300, d: -1 }, { id: 'm5', name: 'Canopy Road', lines: 'M1', r: 'coastJ', x: -4150, z: -1408, d: -1 },
]; { const c = climb(), e = c.at(-1), a = Math.atan2(e[0] - VOLCANO.x, e[1] - VOLCANO.z) + .85, s = STOPS.find(q => q.id === 'v5'); [s.x, s.z] = at(177, a); }
export const LINES = [
  { id: '10', name: 'City Circle', color: '#38d6ff', pay: 5200, stops: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b1'], blurb: 'Six stops round the middle of Hoshino City. Short, busy, lots of lights.' },
  { id: '7', name: 'Beach Line', color: '#ffd23f', pay: 6800, stops: ['s1', 's2', 's3', 's4', 's5'], blurb: 'From the city to the sea, past the festival and the wind farm.' },
  { id: 'V1', name: 'Volcano Express', color: '#ff5a1f', pay: 14500, stops: ['v1', 'v2', 'v3', 'v4', 'v5'], blurb: 'Over the causeway and all the way up to the crater. Mind the hairpins.' },
  { id: 'M1', name: 'Jungle Explorer', color: '#5be584', pay: 12500, stops: ['m1', 'm2', 'm3', 'm4', 'm5'], blurb: 'Across the long bridge and right round Mossfall Island.' },
];
// Where passengers and parcels wait and want to go: name, road, place
export const SPOTS = [
  ['Hoshino Tower', 'c7', 1000, 830], ['Market Street', 'c6', 705, 690], ['First Street', 'c1', 930, 480], ['Starlight Street', 'cB', 850, 1180], ['West Side', 'c5', 560, 560], ['Fourth Street', 'c4', 780, 1040], ['Kuroda Port', 'portR', 1410, 1110], ['Tsubame Airfield', 'airR', -275, 1690], ['Torquefall Festival', 'spine', -62, 655], ['Kaze Hills', 'cross', -1230, 720], ['Shirahama Beach', 'coastS', -1560, 1190], ['South Coast', 'coastS', 400, 1620], ['Harbour View', 'coastS', 1325, 1270],
  ['Sakura Valley', 'coastN', 330, -465], ['Raiden Pass', 'pass', 400, -1165], ['Momiji Coast', 'coastN', -1090, -900], ['Momiji Forest', 'maple', -540, -1140], ['Sugi Ridge', 'cedar', 1260, -900], ['East Head', 'coastN', 1700, -745], ['North Shore', 'coastN', 600, -2020],
  ['Ashport', 'cv1', 3890, 1030], ['Steam Springs', 'ash', 3640, 692], ['Power Station', 'coastV', 4600, 970], ['Ember Point', 'coastV', 4770, -860], ['Ash Fields', 'coastV', 3700, -1390], ['Crater Rim', 'rim', 4030, -507],
  ['Lagoon Cove', 'coastJ', -3488, 735], ['Fern Way', 'fern', -4030, 690], ['Canopy Lookout', 'vine', -4135, -190], ['North Beach', 'coastJ', -4470, -1275], ['West Cliffs', 'coastJ', -4828, -520], ['Mossfall South', 'coastJ', -4340, 1125], ['Palm Landing', 'coastJ', -3078, -450],
];

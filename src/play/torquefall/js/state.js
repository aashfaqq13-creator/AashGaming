// The save file and settings (kept in this browser)
const KEY = 'redline-island-v1'; /* the game's old name: keep it, or everybody loses their cars and money */ const fresh = () => ({ cr: 12000, xp: 0, car: null, owned: {}, races: {}, stars: {}, best: {}, boards: [], coins: 0, km: 0, skillBest: 0, tips: {}, crew: { driver: 'racer', helmet: 'night' }, set: { quality: 'auto', rays: true, units: matchMedia && /^en-(US|GB)/.test(navigator.language) ? 'mph' : 'kmh', auto: true, assist: true, line: true, diff: 1, sfx: .8, music: .5, traffic: true, people: true, ign: true, cam: 0, mouse: 1, blur: true, dmg: true, ccam: 'free', police: true, clock: true, day: 24, weather: 'auto', loot: true, map3: true, radio: 0 } });
export let save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { const f = fresh(); save = { ...f, ...s, crew: { ...f.crew, ...s.crew }, set: { ...f.set, ...s.set } }; } } catch (e) {}
let t = 0; export const persist = () => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }, 200); };
export const wipe = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
export const level = xp => { let l = 1, n = 3000; while (xp >= n) { xp -= n; l++; n = 3000 + l * 900; } return { l, f: xp / n }; };
export const starCount = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

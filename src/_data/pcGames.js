// All "Can I run it?" games in one list, plus the games that have their own page.
// Hand-checked games (canirun.yaml) win over Steam ones; canirunPages.yaml adds page text and corrections.
import fs from "node:fs";
import * as yaml from "js-yaml";
import "../js/canirun-core.js";

const read = f => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const S = globalThis.AGSpec;

const CARDS = [
  "GeForce GTX 1050 Ti", "GeForce GTX 1650", "GeForce GTX 1060 6GB", "GeForce GTX 1660 Super", "GeForce RTX 3050", "GeForce RTX 2060",
  "GeForce RTX 3060", "GeForce RTX 4060", "GeForce RTX 5060", "GeForce RTX 4070",
  "Radeon RX 570", "Radeon RX 580", "Radeon RX 6600", "Radeon RX 7600", "Radeon RX 6700 XT",
  "Intel UHD Graphics 620", "Intel Iris Xe Graphics", "AMD Radeon Vega 8",
];
const CHIPS = [
  "Intel Core i5-7500", "Intel Core i5-8400", "Intel Core i5-10400F", "Intel Core i5-12400F", "Intel Core i5-13600K",
  "AMD Ryzen 5 1600", "AMD Ryzen 5 2600", "AMD Ryzen 5 3600", "AMD Ryzen 5 5600", "AMD Ryzen 7 7800X3D",
];

export default function () {
  const parts = JSON.parse(read("canirunParts.json"));
  const { checked, upgrades, pages } = yaml.load(read("canirunPages.yaml"));
  const hand = yaml.load(read("canirun.yaml")).games;
  const seen = new Set(hand.map(g => g.name.toLowerCase()));
  const all = [...hand, ...JSON.parse(read("canirunSteam.json")).games.filter(g => !seen.has(g.name.toLowerCase()))]
    .map(g => structuredClone(g));
  const score = { gpu: new Map(parts.gpus), cpu: new Map(parts.cpus) };
  const part = (kind, name) => {
    if (!score[kind].has(name)) throw new Error(`Can I run it?: unknown part "${name}"`);
    return { name, score: score[kind].get(name) };
  };
  const bar = (spec, kind, brand) => !spec ? null
    : spec[kind + "_score"] ?? S.bar((spec[kind] || []).map(n => part(kind, n)), brand);

  for (const p of pages) {
    const g = all.find(x => x.name === p.name);
    if (!g) throw new Error(`canirunPages.yaml: no game called "${p.name}"`);
    g.page = p.slug;
    if (p.rt) g.rt = true;
    if (p.storage) for (const s of [g.min, g.rec]) if (s) s.storage = p.storage;
  }

  const demand = g => bar(g.min, "gpu", "nvidia") ?? 0;
  const share = (list, v) => Math.round(100 * list.filter(x => x < v).length / list.length);
  const loads = all.map(demand), disks = all.map(g => g.min.storage).filter(Boolean);
  const tidy = t => String(t || "").replace(/[®™]/g, "").replace(/\bnvidia\b\s*/gi, "").replace(/\s*\|\s*/g, " / ").replace(/\s+/g, " ").trim();
  const short = n => n.replace(/^(GeForce|Radeon|Intel|AMD) (?=GTX|RTX|RX|Core|Ryzen|FX|R\d|HD \d)/, "");
  const either = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " or " + a.at(-1);

  const an = s => (/^(R|I|FX|HD|A)/.test(s) ? "an " : "a ") + s;

  const level = (kind, g, name) => {
    const p = part(kind, name), b = S.brand(name);
    const row = { name, cls: "low", label: "Below minimum" };
    if (kind === "gpu" && g.rt && !S.hasRt(name)) return { ...row, label: "No ray tracing" };
    if (g.rec && p.score >= bar(g.rec, kind, b)) return { ...row, cls: "rec", label: "Recommended" };
    if (p.score >= bar(g.min, kind, b)) return { ...row, cls: "min", label: "Minimum" };
    return row;
  };

  const built = pages.map(p => {
    const g = all.find(x => x.name === p.name), top = g.rec || g.min;
    const names = (spec, kind) => spec[kind]?.length ? either(spec[kind].map(short)) : tidy(spec["text_" + kind]);
    const ideas = ["nvidia", "amd"].map(b => upgrades.gpus.map(n => part("gpu", n))
      .filter(c => S.brand(c.name) === b && c.score >= bar(top, "gpu", b) && (!g.rt || S.hasRt(c.name)))
      .sort((x, y) => x.score - y.score)[0]?.name).filter(Boolean).map(short);
    return {
      ...p, source: g.source, min: g.min, rec: g.rec, needGpu: names(g.min, "gpu"),
      needs: [an(names(g.min, "gpu")), an(names(g.min, "cpu"))],
      text: { minGpu: tidy(g.min.text_gpu), minCpu: tidy(g.min.text_cpu), recGpu: tidy(g.rec?.text_gpu), recCpu: tidy(g.rec?.text_cpu) },
      cards: CARDS.map(n => level("gpu", g, n)), chips: CHIPS.map(n => level("cpu", g, n)),
      ideas, load: demand(g), heavier: share(loads, demand(g)), bigger: g.min.storage ? share(disks, g.min.storage) : null,
      hash: g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    };
  });
  for (const b of built) b.similar = built.filter(o => o !== b).sort((x, y) => Math.abs(x.load - b.load) - Math.abs(y.load - b.load)).slice(0, 6)
    .map(({ slug, title, needGpu }) => ({ slug, title, needGpu }));

  const byGame = Object.fromEntries(built.flatMap(b => [b.title, ...(b.also || [])].map(t => [t, b.slug])));
  return { all, pages: built, byGame, checked, upgrades, total: all.length };
}

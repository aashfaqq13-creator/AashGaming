// AashGaming build settings. You normally never need to edit this file:
// write posts in src/posts/ and edit lists in src/_data/ instead.
import fs from "node:fs";
import * as yaml from "js-yaml";

const PLATFORMS = { pc: "PC", playstation: "PlayStation", xbox: "Xbox", nintendo: "Nintendo", mobile: "Mobile" };

// Colour sets used for automatic cover art when a post has no image: [background, sun, hills]
const PALETTE = [
  ["#2b4c7e", "#ffcf6b", "#162a47"], ["#3d5a3a", "#e9e2a6", "#223321"], ["#4a2e5c", "#ff8fa3", "#2a1835"],
  ["#c75b2a", "#ffe1a8", "#7a3214"], ["#1f6b73", "#c5f0e9", "#0f3c41"], ["#5a4636", "#9be6ff", "#33271e"],
  ["#1252ad", "#9be6ff", "#0b2a5c"], ["#0e7fa3", "#c5f0e9", "#06465c"], ["#4f2b96", "#ff8fc8", "#241446"],
  ["#3b2580", "#19b3e0", "#1b1840"], ["#a3166c", "#ffe1a8", "#5a1048"], ["#5a1048", "#ff8fc8", "#2e0826"],
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const slug = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const isoDate = d => {
  if (!d) return "";
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
};

// Turn a site path such as "/css/style.css" into a relative link that works from any page,
// so the site works on any host, in a subfolder, or opened from disk.
function rel(url, pageUrl = "/") {
  if (!url || /^(https?:|mailto:|#|data:)/.test(url)) return url;
  const depth = Math.max(0, String(pageUrl).split("/").length - 2);
  const clean = String(url).replace(/^\//, "");
  return "../".repeat(depth) + (clean || "index.html");
}

function palette(data) {
  const n = Number.isInteger(data.color) ? data.color : hash(data.title || "");
  return PALETTE[((n % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

function artFile(name) {
  const file = `src/_includes/art/${slug(name)}.svg`;
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension("yaml,yml", contents => yaml.load(contents));

  // Check for changed files every half second while previewing (works in every folder)
  eleventyConfig.setChokidarConfig({ usePolling: true, interval: 500 });

  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/img");
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.addPassthroughCopy("src/play");
  eleventyConfig.ignores.add("src/play/**");
  eleventyConfig.ignores.add("src/admin/**");

  // Collections: newest first, drafts left out
  const posts = (api, folder) => api.getFilteredByGlob(`src/posts/${folder}/*.md`)
    .filter(p => !p.data.draft)
    .sort((a, b) => b.date - a.date);
  eleventyConfig.addCollection("news", api => posts(api, "news"));
  eleventyConfig.addCollection("reviews", api => posts(api, "reviews"));
  eleventyConfig.addCollection("guides", api => posts(api, "guides"));
  eleventyConfig.addCollection("videos", api => posts(api, "videos"));
  eleventyConfig.addCollection("buzz", api => posts(api, "buzz"));
  eleventyConfig.addCollection("marvel", api => posts(api, "marvel"));
  eleventyConfig.addCollection("trending", api => ["news", "buzz", "marvel", "reviews", "guides"]
    .flatMap(f => posts(api, f)).filter(p => p.data.trending).sort((a, b) => b.date - a.date));

  // Give every heading in a post an id, so chapters can link to it
  eleventyConfig.amendLibrary("md", md => {
    md.core.ruler.push("heading_ids", state => {
      state.tokens.forEach((t, i) => {
        if (t.type === "heading_open" && !t.attrGet("id")) t.attrSet("id", slug(state.tokens[i + 1].content));
      });
    });
  });

  // Links
  eleventyConfig.addFilter("rel", rel);
  // Public address of a page, as Cloudflare serves it (without ".html")
  eleventyConfig.addFilter("cleanUrl", (url, base) => (base || "").replace(/\/$/, "") + String(url || "/").replace(/index\.html$/, "").replace(/\.html$/, ""));
  eleventyConfig.addFilter("absUrl", (url, base) => /^https?:/.test(url || "") ? url : (base || "").replace(/\/$/, "") + "/" + String(url || "").replace(/^\//, ""));

  // Facts about each page for search engines (schema.org JSON-LD).
  // Reviews here are critics' averages, so they are marked as articles, not as our own star ratings,
  // and they get no publish date because a review's "date" is the game's release date.
  eleventyConfig.addFilter("schema", d => {
    const base = d.site.url.replace(/\/$/, "");
    const abs = u => /^https?:/.test(u) ? u : base + "/" + String(u).replace(/^\//, "");
    const url = base + String(d.url || "/").replace(/index\.html$/, "").replace(/\.html$/, "");
    const org = { "@type": "Organization", "@id": base + "/#org", name: d.site.name, url: base + "/", logo: abs("/img/logo.svg"),
      sameAs: [d.site.youtube, d.site.facebook, d.site.facebook_gameplay, d.site.twitch, d.site.x].filter(Boolean) };
    const graph = [org];
    const iso = x => new Date(x).toISOString();
    if (d.url === "/" || d.url === "/index.html") {
      graph.push({ "@type": "WebSite", "@id": base + "/#site", name: d.site.name, url: base + "/", publisher: { "@id": org["@id"] } });
    } else {
      const crumbs = [["Home", base + "/"]];
      if (d.section) crumbs.push([d.section[0].toUpperCase() + d.section.slice(1), `${base}/${d.section}`]);
      crumbs.push([d.title, url]);
      graph.push({ "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
    }
    if (d.section) {
      const article = { "@type": ["news", "buzz"].includes(d.section) ? "NewsArticle" : "Article", headline: d.title, description: d.summary,
        image: [abs(d.image)], mainEntityOfPage: url, author: { "@type": "Person", name: d.author || d.site.author, url: base + "/about" }, publisher: { "@id": org["@id"] } };
      if (!d.critics) article.datePublished = iso(d.date);
      if (d.updated) article.dateModified = iso(d.updated);
      graph.push(article);
    }
    if (d.video) {
      const [s = 0, m = 0, h = 0] = String(d.video_length || "0").split(":").map(Number).reverse();
      graph.push({ "@type": "VideoObject", name: d.title, description: d.summary, thumbnailUrl: [abs(d.image)], uploadDate: iso(d.date),
        ...(d.video_length ? { duration: `PT${h}H${m}M${s}S` } : {}), embedUrl: `https://www.youtube.com/embed/${d.video}` });
    }
    return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  });

  // Dates
  eleventyConfig.addFilter("niceDate", d => {
    const s = isoDate(d); if (!s) return "";
    const [y, m, dd] = s.split("-").map(Number);
    return `${dd} ${MONTHS[m - 1]} ${y}`;
  });
  eleventyConfig.addFilter("isoDate", isoDate);

  // Words
  eleventyConfig.addFilter("platformList", (list, sep = " · ") => (list || []).map(p => PLATFORMS[p] || p).join(sep));
  eleventyConfig.addFilter("platformName", p => PLATFORMS[p] || p);
  eleventyConfig.addFilter("slug", slug);
  eleventyConfig.addFilter("cap", s => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1));
  eleventyConfig.addFilter("readTime", (content, override) => {
    if (override) return override;
    const words = String(content || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  });

  // Lists
  eleventyConfig.addFilter("uniq", (items, key) => [...new Set((items || []).map(i => key.split(".").reduce((o, k) => o?.[k], i)).filter(Boolean))]);
  eleventyConfig.addFilter("pick", (items, key, value) => (items || []).filter(i => key.split(".").reduce((o, k) => o?.[k], i) === value));
  eleventyConfig.addFilter("first", (items, key) => (items || []).find(i => key.split(".").reduce((o, k) => o?.[k], i)) || (items || [])[0]);
  eleventyConfig.addFilter("without", (items, item) => (items || []).filter(i => i !== item));
  eleventyConfig.addFilter("others", (items, url, n = 3) => (items || []).filter(i => i.url !== url).slice(0, n));
  eleventyConfig.addFilter("concat", (a, b) => [...(a || []), ...(b || [])]);
  // Split an article's HTML just before its "Sources" heading: [before, sources]
  eleventyConfig.addFilter("splitSources", html => {
    const s = String(html || ""); const i = s.indexOf('<h2 id="sources">');
    return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)];
  });
  // "Can I run it?": hand-checked games first, then Steam games not already listed
  eleventyConfig.addFilter("mergeGames", (hand, steam) => {
    const seen = new Set((hand || []).map(g => g.name.toLowerCase()));
    return [...(hand || []), ...(steam || []).filter(g => !seen.has(g.name.toLowerCase()))];
  });
  eleventyConfig.addFilter("limit", (items, n) => (items || []).slice(0, n));
  eleventyConfig.addFilter("skip", (items, n) => (items || []).slice(n));
  eleventyConfig.addFilter("byScore", items => [...(items || [])].sort((a, b) => (b.data.score || 0) - (a.data.score || 0)));

  // Reviews
  eleventyConfig.addFilter("scoreClass", s => s >= 9 ? "t9" : s >= 8 ? "t8" : s >= 7 ? "t7" : s >= 5 ? "t5" : "t1");
  eleventyConfig.addFilter("scoreWord", s => s >= 9 ? "Masterpiece" : s >= 8 ? "Great" : s >= 7 ? "Good" : s >= 5 ? "Mixed" : "Skip it");
  eleventyConfig.addFilter("score", s => Number(s || 0).toFixed(1));

  // Videos: "1:02:05" -> seconds
  eleventyConfig.addFilter("seconds", len => String(len || "0").split(":").map(Number).reduce((t, n) => t * 60 + (n || 0), 0));

  // Guides
  eleventyConfig.addFilter("tileColor", name => PALETTE[hash(name) % PALETTE.length][0]);
  eleventyConfig.addFilter("diffClass", d => ({ easy: "d1", medium: "d2", hard: "d3" }[String(d).toLowerCase()] || "d2"));

  // Releases: keep the ones from today on (plus date-to-be-announced), grouped by month
  eleventyConfig.addFilter("releaseMonths", list => {
    const today = new Date().toISOString().slice(0, 10);
    const rows = (list || []).map(r => ({ ...r, date: isoDate(r.date) }))
      .filter(r => !r.date || r.date >= today)
      .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    const groups = [];
    for (const r of rows) {
      const name = r.date ? `${MONTHS_LONG[+r.date.slice(5, 7) - 1]} ${r.date.slice(0, 4)}` : "Date to be announced";
      if (!groups.length || groups.at(-1).name !== name) groups.push({ name, rows: [] });
      groups.at(-1).rows.push(r);
    }
    return groups;
  });
  eleventyConfig.addFilter("upcoming", (list, n = 4) => (list || []).map(r => ({ ...r, date: isoDate(r.date) }))
    .filter(r => r.date && r.date >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, n));
  eleventyConfig.addFilter("mon", d => d ? MONTHS[+isoDate(d).slice(5, 7) - 1] : "TBA");
  eleventyConfig.addFilter("day", d => d ? isoDate(d).slice(8, 10) : "?");

  // Cover art. Uses, in order: the post's image, a named drawing from src/_includes/art, or automatic art.
  eleventyConfig.addFilter("thumb", (data, pageUrl) => {
    if (data.image) return `<img src="${esc(rel(data.image, pageUrl))}" alt="" loading="lazy">`;
    const [bg, sun, hill] = palette(data);
    const x = 60 + (hash((data.title || "") + "x") % 200);
    return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="180" fill="${bg}"/><circle cx="${x}" cy="70" r="38" fill="${sun}"/><path d="M0 140 L80 90 L150 130 L230 80 L320 125 V180 H0 Z" fill="${hill}"/></svg>`;
  });
  eleventyConfig.addFilter("cover", (data, pageUrl) => {
    if (data.image) return `<img src="${esc(rel(data.image, pageUrl))}" alt="${esc(data.image_alt || "")}">`;
    const drawn = data.art && artFile(data.art);
    if (drawn) return drawn;
    const [bg, sun, hill] = palette(data);
    const x = 150 + (hash((data.title || "") + "x") % 500);
    return `<svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="800" height="420" fill="${bg}"/><circle cx="${x}" cy="150" r="80" fill="${sun}"/><path d="M0 300 L180 190 L330 270 L500 170 L650 250 L800 200 V420 H0 Z" fill="${hill}" opacity="0.7"/><path d="M0 350 C200 320 330 345 460 315 C600 295 700 340 800 330 V420 H0 Z" fill="${hill}"/></svg>`;
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}

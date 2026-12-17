// Site lock until launch (runs on Cloudflare Pages for every page).
//
// While SITE_PASSWORD is set in Cloudflare (Settings → Variables and secrets),
// visitors must enter SITE_USERNAME and SITE_PASSWORD to see the site.
// To open or lock the site, flip LOCKED below and push. (Deleting SITE_PASSWORD in Cloudflare
// also opens it.)

// Quick switch: false = site open to everyone; true = password lock on
// (the lock also needs SITE_PASSWORD set in Cloudflare).
const LOCKED = false;

const encoder = new TextEncoder();

// Compare without leaking timing information
function same(a, b) {
  const x = encoder.encode(a), y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export async function onRequest({ request, env, next }) {
  const password = env.SITE_PASSWORD;
  if (!LOCKED || !password) return next(); // lock off or no password: the site is open

  const user = env.SITE_USERNAME || "aashgaming";
  const header = request.headers.get("Authorization") || "";
  if (header.startsWith("Basic ")) {
    let decoded = "";
    try { decoded = atob(header.slice(6)); } catch (e) {}
    const i = decoded.indexOf(":");
    if (i > -1 && same(decoded.slice(0, i), user) && same(decoded.slice(i + 1), password)) {
      const res = await next();
      const out = new Response(res.body, res);
      out.headers.set("X-Robots-Tag", "noindex, nofollow"); // keep search engines out before launch
      out.headers.set("Cache-Control", "private, no-store");
      return out;
    }
  }
  return new Response("AashGaming is coming soon.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="AashGaming (coming soon)", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

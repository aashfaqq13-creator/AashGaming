// Editor sign-in, step 2 (runs on Cloudflare Pages).
// GitHub sends the user back here; we swap the code for a token and hand it to the editor window.
// Needs the GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET settings in Cloudflare.
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookie = (request.headers.get("Cookie") || "").match(/ag_oauth_state=([\w-]+)/);

  const page = (status, content) => new Response(`<!doctype html><html><body><p>${status === "success" ? "Signed in. You can close this window." : "Sign-in failed. Close this window and try again."}</p><script>
(function () {
  var msg = "authorization:github:${status}:" + ${JSON.stringify(JSON.stringify(content))};
  function receive(e) {
    if (e.origin !== ${JSON.stringify(url.origin)}) return;
    window.opener.postMessage(msg, e.origin);
    window.removeEventListener("message", receive, false);
  }
  window.addEventListener("message", receive, false);
  window.opener && window.opener.postMessage("authorizing:github", ${JSON.stringify(url.origin)});
})();
</script></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Set-Cookie": "ag_oauth_state=; Path=/api; Max-Age=0" } });

  if (!code || !state || !cookie || cookie[1] !== state) return page("error", { message: "Invalid sign-in request." });

  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "aashgaming-editor" },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.access_token) return page("error", { message: data.error_description || "GitHub did not return a token." });
  return page("success", { token: data.access_token, provider: "github" });
}

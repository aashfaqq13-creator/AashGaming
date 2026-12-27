// Lets phones play the videos in src/video/ (runs on Cloudflare Pages).
//
// iPhones and iPads ask for a video piece by piece, and every browser does the same when you
// skip ahead. Cloudflare Pages always sends the whole file, so this cuts out the piece asked for.
export async function onRequest({ request, next }) {
  const asked = request.headers.get("Range");
  const headers = new Headers(request.headers);
  headers.delete("Range");
  if (asked) for (const h of ["If-None-Match", "If-Modified-Since", "If-Range"]) headers.delete(h);
  const file = await next(new Request(request.url, { method: request.method, headers }));
  const size = Number(file.headers.get("Content-Length"));
  if (file.status !== 200 || !size) return file;

  const out = new Headers(file.headers);
  out.set("Accept-Ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec((asked || "").trim());
  if (!m || (!m[1] && !m[2]) || !file.body) return new Response(file.body, { status: 200, headers: out });

  // "bytes=5-9" is from 5 to 9, "bytes=5-" is from 5 to the end, "bytes=-5" is the last 5
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end) {
    await file.body.cancel();
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  out.set("Content-Range", `bytes ${start}-${end}/${size}`);
  out.set("Content-Length", String(end - start + 1));
  return new Response(piece(file.body, start, end - start + 1), { status: 206, headers: out });
}

function piece(body, skip, left) {
  const { readable, writable } = globalThis.FixedLengthStream ? new FixedLengthStream(left) : new TransformStream();
  (async () => {
    const reader = body.getReader(), writer = writable.getWriter();
    try {
      while (left > 0) {
        const { done, value } = await reader.read();
        if (done) break;
        if (skip >= value.length) { skip -= value.length; continue; }
        const part = value.subarray(skip, skip + left);
        skip = 0;
        left -= part.length;
        await writer.write(part);
      }
      await writer.close();
    } catch (e) { writer.abort(e).catch(() => {}); } // the visitor stopped watching or skipped ahead
    reader.cancel().catch(() => {});
  })();
  return readable;
}

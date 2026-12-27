// Lets phones play the videos in src/video/ (runs on Cloudflare Pages).
//
// iPhones and iPads ask for a video piece by piece, and every browser does the same when you
// skip ahead. Cloudflare Pages always sends the whole file, so this cuts out the piece asked for.

const sizes = new Map(); // video sizes already measured, by the file's ETag

export async function onRequest({ request, env, next }) {
  if (request.method !== "GET") return next();
  const get = () => env.ASSETS.fetch(new Request(request.url)); // the whole file, always
  const asked = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get("Range") || "").trim());
  if (!asked || (!asked[1] && !asked[2])) {
    const res = await next();
    if (res.status !== 200) return res;
    const headers = new Headers(res.headers);
    headers.set("Accept-Ranges", "bytes");
    return new Response(res.body, { status: 200, headers });
  }

  const file = await get();
  const etag = file.headers.get("ETag");
  const only = request.headers.get("If-Range"); // "a piece, but only if the file is still this one"
  if (file.status !== 200 || !file.body || (only && only !== etag)) return file;

  // Pages doesn't say how big the file is, so measure it once and remember
  let size = Number(file.headers.get("Content-Length")) || sizes.get(etag);
  if (!size) {
    size = (await (await get()).arrayBuffer()).byteLength;
    if (etag) sizes.set(etag, size);
  }

  // "bytes=5-9" is from 5 to 9, "bytes=5-" is from 5 to the end, "bytes=-5" is the last 5
  const start = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]));
  const end = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1;
  if (start > end) {
    file.body.cancel().catch(() => {});
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  const headers = new Headers(file.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(piece(file.body, start, end - start + 1, end === size - 1), { status: 206, headers });
}

function piece(body, skip, left, toTheEnd) {
  const { readable, writable } = globalThis.FixedLengthStream ? new FixedLengthStream(left) : new TransformStream();
  (async () => {
    if (!skip && toTheEnd) return body.pipeTo(writable); // everything: nothing to cut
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
        if (toTheEnd && left > 0) { // the start is cut off, so the rest can flow straight through
          reader.releaseLock();
          writer.releaseLock();
          return body.pipeTo(writable);
        }
      }
      await writer.close();
    } catch (e) { writer.abort(e).catch(() => {}); }
    reader.cancel().catch(() => {});
  })().catch(() => {}); // the visitor stopped watching or skipped ahead
  return readable;
}

// #...
const BASE_URL = (process.env.TARGET_DOMAIN || "").replace(/\/$/, "");

const HEADERS_TO_STRIP = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
]);

export default async function handler(req) {
  if (!BASE_URL) {
    return new Response("Misconfigured:TARGETDOMAIN is not set", { status: 500 });
  }

  try {
    const pathStart = req.url.indexOf("/", 8);
    const targetUrl =
      pathStart === -1 ? BASE_URL + "/" : BASE_URL + req.url.slice(pathStart);

    const newHeaders = new Headers();
    let ip = null;
    for (const [k, v] of req.headers) {
      if (HEADERS_TO_STRIP.has(k)) continue;
      if (k.startsWith("x-vercel-")) continue;
      if (k === "x-real-ip") {
        ip = v;
        continue;
      }
      if (k === "x-forwarded-for") {
        if (!ip) ip = v;
        continue;
      }
      newHeaders.set(k, v);
    }
    if (ip) newHeaders.set("x-forwarded-for", ip);

    const method = req.method;
    const hasBody = method !== "GET" && method !== "HEAD";

    return await fetch(targetUrl, {
      method,
      headers: newHeaders,
      body: hasBody ? req.body : undefined,
      duplex: "half",
      redirect: "manual",
    });
  } catch (err) {
    console.error("relay error:", err);
    return new Response("Bad Gateway:tunnel Failed", { status: 502 });
  }
}

export const config = { runtime: "edge" };

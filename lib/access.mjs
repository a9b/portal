const peers = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const hostPattern = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/i;

export function isLocal(req) {
  return (
    peers.has(req.socket.remoteAddress) &&
    hostPattern.test(req.headers.host ?? "")
  );
}

export function allowedRequest(req) {
  if (!isLocal(req) || req.headers["sec-fetch-site"] === "cross-site")
    return false;
  if (
    Object.keys(req.headers).some(
      (k) => k === "forwarded" || k.startsWith("x-forwarded-"),
    )
  )
    return false;
  return (
    !req.headers.origin || req.headers.origin === "http://" + req.headers.host
  );
}

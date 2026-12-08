export function isAllowedOrigin(origin, allowedOrigins, environment = process.env.NODE_ENV) {
  if (allowedOrigins.includes(origin)) return true;
  if (environment !== "development") return false;

  try {
    const url = new URL(origin);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      url.origin === origin
    );
  } catch {
    return false;
  }
}

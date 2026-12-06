import jwt from "jsonwebtoken";

export function requireOwner(req, res, next) {
  const token = req.cookies?.party_owner;
  if (!token) return res.status(401).json({ message: "Sign in to continue." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!["owner", "staff"].includes(payload.role))
      return res.status(403).json({ message: "You don't have permission to do that." });
    req.user = payload;
    next();
  } catch {
    res.clearCookie("party_owner");
    return res.status(401).json({ message: "Your session has expired. Sign in again." });
  }
}

export function requireSameOrigin(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next();
  const allowed = (process.env.CLIENT_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowed.includes(origin)) return next();
  return res.status(403).json({ message: "Request origin is not allowed." });
}

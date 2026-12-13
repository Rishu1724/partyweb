import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { connectDatabase } from "./config/database.js";
import { requireSameOrigin } from "./middleware/auth.js";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import customerAuthRoutes from "./routes/customerAuth.js";
import customerRoutes from "./routes/customer.js";
import User from "./models/User.js";
import Settings from "./models/Settings.js";
import { getFirebaseAdminApp } from "./config/firebaseAdmin.js";
import { DEFAULT_SERVICEABLE_POSTAL_CODES } from "./utils/serviceAreas.js";
import { isAllowedOrigin } from "./utils/origins.js";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

function assertEnvironment() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  if (!process.env.FIREBASE_PROJECT_ID)
    throw new Error("FIREBASE_PROJECT_ID is required for Firebase Admin.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new Error("Set JWT_SECRET to a random secret of at least 32 characters.");
  if (
    !process.env.ADMIN_EMAIL ||
    !process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD.length < 12
  ) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters.");
  }
}

async function ensureOwner() {
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email });
  if (!existing) {
    await User.create({
      email,
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      role: "owner",
    });
    console.info(`Created initial owner account for ${email}`);
  }
}

async function initializeSettings() {
  await Settings.updateOne(
    { key: "business" },
    {
      $setOnInsert: {
        businessName: process.env.BUSINESS_NAME || "Party Pop",
        businessPhone: process.env.BUSINESS_PHONE || "",
        deliveryCharge: 100,
        setupCharge: 500,
        serviceAreas: ["Bengaluru"],
        serviceAreaLabel: "Kumaraswamy Layout",
        serviceablePostalCodes: [...DEFAULT_SERVICEABLE_POSTAL_CODES],
      },
    },
    { upsert: true },
  );
}

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isAllowedOrigin(origin, allowedOrigins)) return callback(null, true);
      callback(new Error("Origin is not allowed by CORS."));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  }),
);
app.use("/api/webhooks/razorpay", express.raw({ type: "application/json", limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(requireSameOrigin);
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
app.use("/api/auth", customerAuthRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api", publicRoutes);
app.use("/api/admin", adminRoutes);
app.use((req, res) => res.status(404).json({ message: "Endpoint not found." }));
app.use((error, _req, res, _next) => {
  if (error.name === "MulterError") {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Image must be 5 MB or smaller."
        : "Upload a single valid image.";
    return res.status(400).json({ message });
  }
  if (error.code === 11000)
    return res
      .status(409)
      .json({ message: "This record already exists. Please refresh and try again." });
  if (error.name === "ValidationError")
    return res.status(400).json({ message: "Some submitted details are invalid." });
  if (error.message === "Origin is not allowed by CORS.")
    return res.status(403).json({ message: error.message });
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error("API request failed:", error);
  res
    .status(status)
    .json({ message: status >= 500 ? "Something went wrong. Please try again." : error.message });
});

async function start() {
  assertEnvironment();
  await connectDatabase();
  getFirebaseAdminApp();
  await ensureOwner();
  await initializeSettings();
  const port = Number(process.env.PORT) || 4000;
  app.listen(port, () => console.info(`Party Pop API listening on port ${port}`));
}

start().catch((error) => {
  console.error("Could not start Party Pop API:", error);
  process.exitCode = 1;
});

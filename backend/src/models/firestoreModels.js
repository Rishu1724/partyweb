import { randomBytes } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { z } from "zod";
import { getFirebaseAdminApp } from "../config/firebaseAdmin.js";

export const isValidDocumentId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export function serializeFirestoreValue(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) return value.map(serializeFirestoreValue);
  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "__proto__")
        .map(([key, child]) => [key, serializeFirestoreValue(child)]),
    );
  }
  return value;
}

export function serializeFirestoreDocument(id, data) {
  return { ...serializeFirestoreValue(data), _id: id };
}

const packageSchema = z
  .object({
    name: z.string().min(1),
    rentalPrice: z.number().finite().nonnegative(),
    securityDeposit: z.number().finite().nonnegative(),
    inventory: z.number().int().nonnegative(),
    includedItems: z.array(z.string()).default([]),
    includedPropKeys: z.array(z.string()).default([]),
    durationDays: z.number().int().positive().default(1),
    setupAvailable: z.boolean().default(false),
  })
  .passthrough();
const propSchema = z
  .object({
    key: z.string().min(1),
    name: z.string().min(1),
    quantity: z.number().int().nonnegative(),
    unit: z.string().default("pieces"),
  })
  .passthrough();
const themeSchema = z
  .object({
    name: z.string().min(1),
    slug: z.string().min(1),
    category: z.string().min(1),
    description: z.string().min(1),
    coverImage: z.union([z.string().url(), z.literal("")]),
    guestCapacity: z.number().int().positive(),
    props: z.array(propSchema).default([]),
    packages: z.array(packageSchema).default([]),
    addOns: z
      .array(
        z
          .object({ name: z.string().min(1), price: z.number().finite().nonnegative() })
          .passthrough(),
      )
      .default([]),
    availabilityStatus: z.enum(["available", "unavailable"]).default("available"),
    active: z.boolean().default(true),
    featured: z.boolean().default(false),
  })
  .passthrough()
  .superRefine((theme, context) => {
    if (theme.active && !theme.coverImage.startsWith("https://res.cloudinary.com/")) {
      context.addIssue({
        code: "custom",
        path: ["coverImage"],
        message: "Published themes must use an uploaded Cloudinary cover image.",
      });
    }
    const propKeys = theme.props.map((item) => item.key);
    if (new Set(propKeys).size !== propKeys.length) {
      context.addIssue({
        code: "custom",
        path: ["props"],
        message: "Prop keys must be unique within a theme.",
      });
    }
    const packageNames = theme.packages.map((item) => item.name.toLowerCase());
    if (new Set(packageNames).size !== packageNames.length) {
      context.addIssue({
        code: "custom",
        path: ["packages"],
        message: "Package names must be unique within a theme.",
      });
    }
    for (const [index, pkg] of theme.packages.entries()) {
      if (pkg.includedPropKeys.some((key) => !propKeys.includes(key))) {
        context.addIssue({
          code: "custom",
          path: ["packages", index, "includedPropKeys"],
          message: "Packages can only refer to props defined by this theme.",
        });
      }
    }
  });
const bookingSchema = z
  .object({
    bookingNumber: z.string().min(1),
    customer: z.object({ name: z.string().min(1), phone: z.string().min(1) }).passthrough(),
    theme: z.string().refine(isValidDocumentId),
    packageId: z.string().refine(isValidDocumentId),
    packageName: z.string().min(1),
    rental: z
      .object({
        startDate: z.union([z.date(), z.string()]),
        endDate: z.union([z.date(), z.string()]),
        deliveryDate: z.union([z.date(), z.string()]),
        guests: z.number().int().positive(),
        service: z.enum(["delivery", "setup", "pickup"]),
        days: z.number().int().positive(),
      })
      .passthrough(),
    charges: z
      .object({
        rental: z.number().finite().nonnegative(),
        delivery: z.number().finite().nonnegative(),
        setup: z.number().finite().nonnegative(),
        deposit: z.number().finite().nonnegative(),
        total: z.number().finite().nonnegative(),
      })
      .passthrough(),
  })
  .passthrough();

function documentId() {
  return randomBytes(12).toString("hex");
}

function cleanValue(value) {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) return value.map(cleanValue);
  if (value instanceof Date) return value;
  if (value && typeof value === "object") {
    const result = {};
    for (const [key, child] of Object.entries(value)) {
      if (key === "__proto__" || child === undefined) continue;
      result[key] = cleanValue(child);
    }
    return result;
  }
  if (typeof value === "number" && !Number.isFinite(value))
    throw new TypeError("Firestore documents cannot contain non-finite numbers.");
  return value;
}

export function normalizeFirestoreDocument(collectionName, document, id) {
  if (!isValidDocumentId(id)) throw new TypeError("Firestore document IDs must be 24-hex strings.");
  const result = cleanValue(document);
  result._id = id;
  if (collectionName === "themes") {
    Object.assign(result, {
      tagline: "",
      fullDescription: "",
      colorPalette: [],
      coverImagePath: "",
      gallery: [],
      galleryPaths: [],
      minGuests: 1,
      rentalDurationHours: 24,
      props: [],
      addOns: [],
      packages: [],
      availabilityStatus: "available",
      featured: false,
      active: true,
      ...result,
    });
    const parsed = themeSchema.parse(result);
    parsed.packages = parsed.packages.map((item) => ({
      ...item,
      _id: isValidDocumentId(item._id) ? item._id : documentId(),
    }));
    parsed.props = parsed.props.map((item) => ({
      ...item,
      _id: isValidDocumentId(item._id) ? item._id : documentId(),
    }));
    parsed.createdAt = parsed.createdAt instanceof Date ? parsed.createdAt : new Date();
    parsed.updatedAt = new Date();
    return parsed;
  }
  const parsed = bookingSchema.parse({
    whatsappOptIn: false,
    paymentStatus: "Not Submitted",
    status: "Payment Pending",
    reservedProps: [],
    inventoryReserved: true,
    ...result,
    customer: { email: "", ...result.customer },
    rental: { deliveryTime: "", ...result.rental },
    address: {
      building: "",
      landmark: "",
      instructions: "",
      ...result.address,
    },
    payment: {
      reference: "",
      screenshotPath: "",
      screenshotPublicId: "",
      screenshotFormat: "",
      provider: "",
      razorpayOrderId: "",
      razorpayPaymentId: "",
      razorpayAmountPaise: 0,
      razorpayCurrency: "",
      refundRequired: false,
      ...result.payment,
    },
    deposit: {
      status: "Not collected",
      refundAmount: 0,
      deductionAmount: 0,
      deductionReason: "",
      refundReference: "",
      ...result.deposit,
    },
  });
  parsed.createdAt = parsed.createdAt instanceof Date ? parsed.createdAt : new Date();
  parsed.updatedAt = new Date();
  return parsed;
}

function valueAtPath(value, path) {
  return path.split(".").reduce((current, part) => current?.[part], value);
}

function equal(left, right) {
  if (left instanceof Date || right instanceof Date) {
    const leftDate = left instanceof Date ? left.getTime() : new Date(left).getTime();
    const rightDate = right instanceof Date ? right.getTime() : new Date(right).getTime();
    return leftDate === rightDate;
  }
  return String(left) === String(right);
}

function compareCondition(actual, condition) {
  if (
    condition &&
    typeof condition === "object" &&
    !(condition instanceof Date) &&
    !Array.isArray(condition)
  ) {
    return Object.entries(condition).every(([operator, expected]) => {
      switch (operator) {
        case "$ne":
          return !equal(actual, expected);
        case "$in":
          return expected.some((item) => equal(actual, item));
        case "$nin":
          return !expected.some((item) => equal(actual, item));
        case "$exists":
          return expected ? actual !== undefined : actual === undefined;
        case "$regex": {
          const flags = condition.$options || "";
          return new RegExp(expected, flags).test(String(actual ?? ""));
        }
        case "$options":
          return true;
        case "$gte":
          return actual >= expected;
        case "$gt":
          return actual > expected;
        case "$lte":
          return actual <= expected;
        case "$lt":
          return actual < expected;
        default:
          return false;
      }
    });
  }
  return equal(actual, condition);
}

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === "$or") return condition.some((part) => matches(document, part));
    if (key === "$and") return condition.every((part) => matches(document, part));
    return compareCondition(valueAtPath(document, key), condition);
  });
}

function applyProjection(document, fields) {
  if (!fields) return document;
  const paths = fields.split(/\s+/).filter(Boolean);
  const result = { _id: document._id };
  for (const path of paths) {
    if (path.startsWith("-")) continue;
    const value = valueAtPath(document, path);
    if (value === undefined) continue;
    const keys = path.split(".");
    let target = result;
    let source = document;
    for (const [index, key] of keys.entries()) {
      source = source?.[key];
      if (index === keys.length - 1) target[key] = source;
      else target = target[key] ||= {};
    }
  }
  return result;
}

class FirestoreDocument {
  constructor(model, data) {
    Object.assign(this, data);
    Object.defineProperty(this, "_model", { value: model });
  }

  set(data) {
    Object.assign(this, data);
  }

  async save() {
    const prepared = normalizeFirestoreDocument(this._model.collectionName, this, this._id);
    const { _id, ...stored } = cleanValue(prepared);
    await this._model.collection.doc(_id).set(stored);
    for (const [key, value] of Object.entries(prepared)) this[key] = value;
    return this;
  }
}

class FirestoreQuery {
  constructor(model, resolver) {
    this.model = model;
    this.resolver = resolver;
    this.sortSpec = null;
    this.offset = 0;
    this.limitCount = Infinity;
    this.projection = null;
    this.populateSpec = null;
  }

  sort(spec) {
    this.sortSpec = spec;
    return this;
  }

  skip(count) {
    this.offset = count;
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  lean() {
    return this;
  }

  select(fields) {
    this.projection = fields;
    return this;
  }

  populate(path, fields) {
    this.populateSpec = { path, fields };
    return this;
  }

  async execute() {
    let result = await this.resolver();
    const many = Array.isArray(result);
    let rows = many ? result : result ? [result] : [];
    if (this.sortSpec) {
      const [[field, direction]] = Object.entries(this.sortSpec);
      rows.sort((left, right) => {
        const a = valueAtPath(left, field);
        const b = valueAtPath(right, field);
        if (a === b) return 0;
        return (a < b ? -1 : 1) * direction;
      });
    }
    rows = rows.slice(this.offset, this.offset + this.limitCount);
    if (this.populateSpec?.path === "theme" && this.model.collectionName === "bookings") {
      rows = await Promise.all(
        rows.map(async (row) => {
          const theme = await models.Theme.findById(row.theme);
          if (theme) row.theme = applyProjection(theme, this.populateSpec.fields);
          return row;
        }),
      );
    }
    if (this.projection) rows = rows.map((row) => applyProjection(row, this.projection));
    return many ? rows : rows[0] || null;
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

class FirestoreModel {
  constructor(collectionName) {
    this.collectionName = collectionName;
  }

  get collection() {
    return getFirestore(getFirebaseAdminApp()).collection(this.collectionName);
  }

  document(data) {
    return data ? new FirestoreDocument(this, data) : null;
  }

  query(filter, firstOnly = false) {
    return new FirestoreQuery(this, async () => {
      const snapshot = await this.collection.get();
      const results = snapshot.docs
        .map((item) => this.document(serializeFirestoreDocument(item.id, item.data())))
        .filter((item) => matches(item, filter));
      return firstOnly ? results[0] || null : results;
    });
  }

  find(filter = {}) {
    return this.query(filter);
  }

  findOne(filter = {}) {
    return this.query(filter, true);
  }

  findById(id) {
    return new FirestoreQuery(this, async () => {
      if (!isValidDocumentId(String(id))) return null;
      const snapshot = await this.collection.doc(String(id)).get();
      return snapshot.exists
        ? this.document(serializeFirestoreDocument(snapshot.id, snapshot.data()))
        : null;
    });
  }

  async create(data) {
    const id = isValidDocumentId(data._id) ? data._id : documentId();
    const prepared = normalizeFirestoreDocument(this.collectionName, data, id);
    const { _id, ...stored } = cleanValue(prepared);
    await this.collection.doc(id).create(stored);
    return this.document(prepared);
  }

  async exists(filter) {
    return Boolean(await this.findOne(filter));
  }

  async deleteById(id) {
    if (!isValidDocumentId(String(id))) return false;
    const result = await this.collection.doc(String(id)).delete();
    return result.writeTime !== undefined;
  }

  async countDocuments(filter = {}) {
    return (await this.find(filter)).length;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const current = await this.findById(id);
    if (!current) return null;
    current.set(update.$set || update);
    await current.save();
    return options.new ? current : current;
  }

  async findOneAndUpdate(filter, update, options = {}) {
    let current = await this.findOne(filter);
    if (!current && !options.upsert) return null;
    if (!current) {
      const data = { ...(update.$setOnInsert || {}), ...(update.$set || {}) };
      current = await this.create(data);
    } else {
      current.set(update.$set || update);
      await current.save();
    }
    return current;
  }
}

const models = {
  Theme: new FirestoreModel("themes"),
  Booking: new FirestoreModel("bookings"),
};

export const Theme = models.Theme;
export const Booking = models.Booking;

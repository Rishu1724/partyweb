import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidDocumentId,
  normalizeFirestoreDocument,
  serializeFirestoreDocument,
} from "../src/models/firestoreModels.js";

const themeFixture = {
  themeId: "CUS-01234567",
  name: "Test Celebration",
  slug: "test-celebration",
  category: "Celebration",
  tagline: "A test theme",
  description: "A test theme description for Firestore model validation.",
  fullDescription: "",
  colorPalette: [],
  guestCapacity: 8,
  minGuests: 1,
  rentalDurationHours: 24,
  coverImage: "https://res.cloudinary.com/party-pop-test/image/upload/theme.jpg",
  gallery: [],
  props: [{ key: "backdrop", name: "Backdrop", quantity: 1, unit: "pieces" }],
  packages: [
    {
      name: "Standard",
      rentalPrice: 1000,
      securityDeposit: 300,
      inventory: 1,
      includedItems: ["Backdrop"],
      includedPropKeys: ["backdrop"],
      durationDays: 1,
      setupAvailable: false,
    },
  ],
  addOns: [],
  availabilityStatus: "available",
  active: true,
  featured: false,
};

test("Firestore document serialization converts timestamps and adds string document IDs", () => {
  const timestamp = { toDate: () => new Date("2026-01-02T03:04:05.000Z") };
  const result = serializeFirestoreDocument("0123456789abcdef01234567", {
    name: "Theme",
    createdAt: timestamp,
    nested: { updatedAt: timestamp },
  });

  assert.equal(result._id, "0123456789abcdef01234567");
  assert.deepEqual(result.createdAt, new Date("2026-01-02T03:04:05.000Z"));
  assert.deepEqual(result.nested.updatedAt, new Date("2026-01-02T03:04:05.000Z"));
});

test("theme normalization validates documents and assigns 24-hex IDs to embedded records", () => {
  const theme = normalizeFirestoreDocument(
    "themes",
    {
      ...themeFixture,
      coverImage: "https://res.cloudinary.com/party-pop-test/image/upload/theme.jpg",
    },
    "0123456789abcdef01234567",
  );

  assert.equal(theme._id, "0123456789abcdef01234567");
  assert.ok(theme.packages.every((item) => isValidDocumentId(item._id)));
  assert.ok(theme.props.every((item) => isValidDocumentId(item._id)));
  assert.throws(
    () => normalizeFirestoreDocument("themes", { ...themeFixture, guestCapacity: 0 }, theme._id),
    /guestCapacity/,
  );
  assert.throws(
    () =>
      normalizeFirestoreDocument(
        "themes",
        { ...themeFixture, coverImage: "https://example.com/theme.jpg" },
        theme._id,
      ),
    /coverImage/,
  );
  assert.throws(() => normalizeFirestoreDocument("themes", themeFixture, "THM001"), /24-hex/);
});

test("unpublished themes can be saved as drafts without exposing placeholder photos", () => {
  const draft = normalizeFirestoreDocument(
    "themes",
    { ...themeFixture, coverImage: "", active: false },
    "0123456789abcdef01234567",
  );
  assert.equal(draft.coverImage, "");
  assert.equal(draft.active, false);
});

test("booking normalization requires valid Firestore-compatible theme and package references", () => {
  const booking = {
    bookingNumber: "PP-12345678-ABC",
    customer: { name: "Customer", phone: "9876543210" },
    theme: "0123456789abcdef01234567",
    packageId: "abcdef0123456789abcdef01",
    packageName: "Standard",
    rental: {
      startDate: new Date("2026-01-02"),
      endDate: new Date("2026-01-02"),
      deliveryDate: new Date("2026-01-02"),
      guests: 8,
      service: "delivery",
      days: 1,
    },
    charges: { rental: 100, delivery: 100, setup: 0, deposit: 300, total: 500 },
  };

  assert.equal(
    normalizeFirestoreDocument("bookings", booking, "fedcba9876543210fedcba98")._id,
    "fedcba9876543210fedcba98",
  );
  assert.throws(
    () =>
      normalizeFirestoreDocument(
        "bookings",
        { ...booking, theme: "THM001" },
        "fedcba9876543210fedcba98",
      ),
    /theme/,
  );
});

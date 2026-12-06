import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeFirestoreDocument } from "../src/models/firestoreModels.js";
import { demoThemes } from "../src/data/demoThemes.js";

const demoPhotoDirectory = fileURLToPath(
  new URL("../../customer-website/public/demo-themes/", import.meta.url),
);

test("demo catalogue has ten stable and uniquely identified themes", () => {
  assert.equal(demoThemes.length, 10);
  assert.deepEqual(
    demoThemes.map((theme) => theme.themeId),
    Array.from({ length: 10 }, (_, index) => `THM${String(index + 1).padStart(3, "0")}`),
  );
  assert.equal(new Set(demoThemes.map((theme) => theme.slug)).size, 10);
  assert.equal(new Set(demoThemes.map((theme) => theme.coverImage)).size, 10);
});

test("new bookings start without claiming a payment was submitted", () => {
  const booking = normalizeFirestoreDocument(
    "bookings",
    {
      bookingNumber: "PP-12345678-ABC",
      customer: { name: "Test Customer", phone: "9876543210" },
      theme: "0123456789abcdef01234567",
      packageId: "abcdef0123456789abcdef01",
      packageName: "Basic",
      rental: {
        startDate: new Date("2026-12-24"),
        endDate: new Date("2026-12-25"),
        deliveryDate: new Date("2026-12-24"),
        guests: 5,
        service: "delivery",
        days: 1,
      },
      address: {
        line1: "1",
        street: "Test Street",
        area: "Test Area",
        city: "Bengaluru",
        postalCode: "560001",
      },
      location: { latitude: 12.9716, longitude: 77.5946 },
      charges: { rental: 1000, delivery: 100, setup: 0, deposit: 300, total: 1400 },
    },
    "fedcba9876543210fedcba98",
  );

  assert.equal(booking.paymentStatus, "Not Submitted");
  assert.equal(booking.status, "Payment Pending");
  assert.equal(booking.payment.reference, "");
  assert.equal(booking.deposit.status, "Not collected");
});

test("every demo package has valid prices and references props in its theme", () => {
  for (const theme of demoThemes) {
    const propKeys = theme.props.map((prop) => prop.key);
    assert.equal(new Set(propKeys).size, propKeys.length, `${theme.name} prop keys are unique`);
    assert.ok(theme.packages.length > 0, `${theme.name} has at least one package`);

    for (const pkg of theme.packages) {
      assert.ok(pkg.rentalPrice > 0, `${theme.name} ${pkg.name} has a rental price`);
      assert.ok(pkg.securityDeposit >= 0, `${theme.name} ${pkg.name} has a deposit`);
      assert.ok(
        pkg.includedPropKeys.every((key) => propKeys.includes(key)),
        `${theme.name} ${pkg.name} only refers to defined props`,
      );
    }
  }
});

test("demo themes use local photos available for Cloudinary upload", async () => {
  const imageUrls = demoThemes.flatMap((theme) => [theme.coverImage, ...theme.gallery]);
  const filenames = [
    ...new Set(imageUrls.map((url) => basename(new URL(url, "http://localhost").pathname))),
  ];

  assert.equal(new Set(demoThemes.map((theme) => theme.coverImage)).size, demoThemes.length);
  for (const url of imageUrls) {
    assert.ok(url.startsWith("/demo-themes/"), `Expected a local demo photo URL: ${url}`);
  }
  for (const filename of filenames) {
    await access(join(demoPhotoDirectory, filename));
  }
});

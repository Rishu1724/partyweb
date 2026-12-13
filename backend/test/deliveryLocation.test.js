import test from "node:test";
import assert from "node:assert/strict";
import { deliveryLocationSchema } from "../src/utils/deliveryLocation.js";

test("delivery location accepts bounded coordinates with an explicit source", () => {
  assert.deepEqual(
    deliveryLocationSchema.parse({ latitude: 12.9716, longitude: 77.5946, source: "gps" }),
    { latitude: 12.9716, longitude: 77.5946, source: "gps" },
  );
  assert.deepEqual(
    deliveryLocationSchema.parse({ latitude: -90, longitude: 180, source: "manual" }),
    { latitude: -90, longitude: 180, source: "manual" },
  );
});

test("delivery location rejects invalid coordinates and unknown sources", () => {
  for (const location of [
    { latitude: 90.01, longitude: 0, source: "gps" },
    { latitude: 0, longitude: -180.01, source: "manual" },
    { latitude: "12.9716", longitude: 77.5946, source: "gps" },
    { latitude: 12.9716, longitude: 77.5946, source: "saved" },
  ]) {
    assert.equal(deliveryLocationSchema.safeParse(location).success, false);
  }
});

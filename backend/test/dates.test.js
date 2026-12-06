import test from "node:test";
import assert from "node:assert/strict";
import { getIndiaDateKey, getRentalDateKeys } from "../src/utils/dates.js";

test("reserves each rental night but not the return date", () => {
  assert.deepEqual(getRentalDateKeys("2026-12-24", "2026-12-27"), [
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
  ]);
});

test("a same-day rental reserves one date", () => {
  assert.deepEqual(getRentalDateKeys("2026-12-24", "2026-12-24"), ["2026-12-24"]);
});

test("calculates today in Bengaluru's time zone", () => {
  assert.equal(getIndiaDateKey(new Date("2026-12-06T20:00:00.000Z")), "2026-12-07");
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SERVICEABLE_POSTAL_CODES,
  isServiceablePostalCode,
} from "../src/utils/serviceAreas.js";

test("the default service area allows Kumaraswamy Layout's PIN code", () => {
  assert.equal(isServiceablePostalCode("560078", DEFAULT_SERVICEABLE_POSTAL_CODES), true);
});

test("service-area validation trims input and rejects other PIN codes", () => {
  assert.equal(isServiceablePostalCode(" 560078 ", ["560078"]), true);
  assert.equal(isServiceablePostalCode("560076", ["560078"]), false);
  assert.equal(isServiceablePostalCode(null, ["560078"]), false);
});

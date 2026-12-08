import test from "node:test";
import assert from "node:assert/strict";
import { isAllowedOrigin } from "../src/utils/origins.js";

test("configured origins remain allowed in every environment", () => {
  assert.equal(
    isAllowedOrigin("https://party.example", ["https://party.example"], "production"),
    true,
  );
});

test("development accepts valid loopback origins but production does not", () => {
  assert.equal(isAllowedOrigin("http://127.0.0.1:5181", [], "development"), true);
  assert.equal(isAllowedOrigin("http://localhost:5180", [], "development"), true);
  assert.equal(isAllowedOrigin("http://127.0.0.1:5181", [], "production"), false);
  assert.equal(isAllowedOrigin("https://localhost.evil.test", [], "development"), false);
});

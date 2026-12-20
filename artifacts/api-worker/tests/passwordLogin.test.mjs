import test from "node:test";
import assert from "node:assert/strict";
import { canUseAdminPasswordLogin } from "../src/passwordLogin.ts";

test("allows password login only for the two listed administrator IDs", () => {
  assert.equal(canUseAdminPasswordLogin("1454233406438248559", 1), true);
  assert.equal(canUseAdminPasswordLogin("962257272518635522", 9), true);
  assert.equal(canUseAdminPasswordLogin("123456789012345678", 9), false);
  assert.equal(canUseAdminPasswordLogin("1454233406438248559", 0), false);
  assert.equal(canUseAdminPasswordLogin("962257272518635522", 0), false);
});

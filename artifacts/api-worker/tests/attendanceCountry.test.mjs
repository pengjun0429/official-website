import assert from "node:assert/strict";
import test from "node:test";
import { findAttendanceState, normalizeCountryName } from "../src/attendanceCountry.ts";

const states = [
  { fullName: "德義聯邦帝國", status: "observer" },
  { fullName: "North Federation", status: "member" },
];

test("country-name matching ignores surrounding and repeated Unicode whitespace", () => {
  assert.equal(findAttendanceState(states, "　德義聯邦帝國  "), states[0]);
  assert.equal(findAttendanceState(states, " North   Federation "), states[1]);
});

test("country-name matching normalizes compatibility characters and Latin case", () => {
  assert.equal(normalizeCountryName("ＮＯＲＴＨ Federation"), "north federation");
  assert.equal(findAttendanceState(states, "ＮＯＲＴＨ FEDERATION"), states[1]);
});

test("country-name matching does not associate an unrelated or empty name", () => {
  assert.equal(findAttendanceState(states, "德義聯邦"), null);
  assert.equal(findAttendanceState(states, "　 "), null);
});

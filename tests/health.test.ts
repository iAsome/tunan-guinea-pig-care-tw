import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateVitaminC,
  classifyVitaminCProduct,
  estimateFoodNutrient,
  evaluateTriage,
  type TriageItem,
} from "../lib/health.ts";

const items: TriageItem[] = [
  { id: "breathing", level: "red", title: "呼吸困難" },
  { id: "bloat", level: "red", title: "腹部脹硬" },
  { id: "reduced", level: "orange", title: "食量下降" },
];

test("triage escalates red flags and blocks unsafe feeding", () => {
  const result = evaluateTriage(items, ["breathing"]);
  assert.equal(result.level, "emergency");
  assert.equal(result.feedingBlocked, true);
});

test("triage escalates an orange sign when deterioration is rapid", () => {
  assert.equal(
    evaluateTriage(items, ["reduced"], { rapidDeterioration: true }).level,
    "emergency",
  );
  assert.equal(evaluateTriage(items, ["reduced"]).level, "same-day");
  assert.equal(evaluateTriage(items, []).level, "unknown");
});

test("vitamin C and food estimates keep the documented units", () => {
  assert.deepEqual(calculateVitaminC(800, "adult"), {
    minimumMg: 8,
    maximumMg: 20,
  });
  assert.deepEqual(calculateVitaminC(1000, "higher"), {
    minimumMg: 30,
    maximumMg: null,
  });
  assert.equal(estimateFoodNutrient(127.7, 10), 12.77);
  assert.throws(() => calculateVitaminC(0, "adult"));
});

test("pharmacy label check rejects dangerous mixtures", () => {
  assert.equal(classifyVitaminCProduct("抗壞血酸", ""), "clear");
  assert.equal(classifyVitaminCProduct("維生素 C", "木糖醇"), "unsafe");
  assert.equal(classifyVitaminCProduct("綜合維他命", ""), "unsafe");
});

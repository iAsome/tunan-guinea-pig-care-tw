import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const data = JSON.parse(
  await readFile(new URL("../data/guinea-pig-data.json", import.meta.url), "utf8"),
);

test("migration keeps every baseline record", () => {
  assert.equal(data.triage.length, 15);
  assert.equal(Object.keys(data.lifeStages).length, 4);
  assert.equal(data.foods.length, 34);
  assert.equal(data.diseases.length, 18);
  assert.equal(data.drugs.length, 26);
  assert.equal(data.herbs.length, 15);
  assert.equal(data.sources.length, 23);
});

test("IDs and disease sources remain valid", () => {
  const ids = data.triage.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  const sourceIds = new Set(data.sources.map(({ id }) => id));
  for (const disease of data.diseases) {
    assert.ok(disease.sources.length > 0, disease.id);
    assert.ok(disease.sources.every((id) => sourceIds.has(id)), disease.id);
  }
});

test("food values use finite non-negative numbers", () => {
  for (const food of data.foods) {
    assert.ok(Number.isFinite(food.vitC) && food.vitC >= 0, food.name);
    assert.ok(Number.isFinite(food.calcium) && food.calcium >= 0, food.name);
  }
});

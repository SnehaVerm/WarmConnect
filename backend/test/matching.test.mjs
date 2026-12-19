import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateMatch } from "../src/services/matchingService.js";

function match(d = {}, r = {}) {
  const base = {
    category: "Blankets",
    city: "Prayagraj"
  };

  return calculateMatch(
    {
      ...base,
      quantity: 15,
      ...d
    },
    {
      ...base,
      priority: "Critical",
      remainingQuantity: 12,
      createdAt: new Date().toISOString(),
      ...r
    }
  );
}

// Test 1
test("Critical same-city match scores 90", () => {
  const m = match();

  assert.equal(m.matchScore, 90);
  assert.equal(m.recommendedQuantity, 12);
  assert.equal(m.remainingDonationQuantity, 3);
  assert.equal(m.remainingRequestQuantity, 0);
});

// Test 2
test("Different categories do not match", () => {
  assert.equal(match({ category: "Shoes" }), null);
});

// Test 3
test("Zero stock blocks a match", () => {
  assert.equal(match({ remainingQuantity: 0 }), null);
});

// Test 4
test("Fulfilled requests do not match", () => {
  assert.equal(match({}, { remainingQuantity: 0 }), null);
});

// Test 5
test("Partial stock covers only 3 of 12", () => {
  const m = match({ remainingQuantity: 3 });

  assert.equal(m.recommendedQuantity, 3);
  assert.equal(m.remainingRequestQuantity, 9);
  assert.equal(m.scoreBreakdown.quantity, 5);
});

// Test 6
test("City matching ignores case and spaces", () => {
  const m = match({ city: " PRAYAGRAJ " });

  assert.equal(m.scoreBreakdown.location, 30);
});

// Test 7
test("Intercity match loses 30 points", () => {
  const m = match({ city: "Lucknow" });

  assert.equal(m.matchScore, 60);
});

// Test 8
test("High priority scores below Critical", () => {
  const m = match({}, { priority: "High" });

  assert.equal(m.matchScore, 80);
});

// Test 9
test("Waiting 13 hours adds 2 points", () => {
  const createdAt = new Date(
    Date.now() - 13 * 3600000
  ).toISOString();

  const m = match({}, { createdAt });

  assert.equal(m.matchScore, 92);
});

// Test 10
test("Waiting bonus is capped at 10", () => {
  const m = match({}, {
    createdAt: "2020-01-01T00:00:00Z"
  });

  assert.equal(m.scoreBreakdown.waitingTime, 10);
  assert.equal(m.matchScore, 100);
});
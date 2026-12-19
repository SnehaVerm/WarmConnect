import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/services/impact.js";

const donation = (quantity, remaining, delivered, reserved = 0) => ({
  category: "Blankets",
  quantity,
  remainingQuantity: remaining,
  deliveredQuantity: delivered,
  reservedQuantity: reserved,
});

const fulfilled = (n) => ({
  status: "Fulfilled",
  fulfilledQuantity: n,
  remainingQuantity: 0,
});

const delivery = (quantity, confirmAt = "2026-12-18T08:46:11Z") => ({
  status: "Delivered",
  quantity,
  confirmAt,
});

// Test 1
test("Empty inventory", () => {
  const a = summarize([], [], []);
  assert.equal(a.inventory.deliveredPercent, null);
  assert.equal(a.totalsAgree, true);
});

// Test 2
test("New donations are available", () => {
  const a = summarize(
    [{ category: "Jackets", quantity: 4 }],
    [],
    []
  );

  assert.equal(a.inventory.available, 4);
});

// Test 3
test("Partial delivery calculation", () => {
  const a = summarize(
    [donation(15, 3, 12)],
    [fulfilled(12)],
    [delivery(12)]
  );

  assert.equal(a.inventory.available, 3);
  assert.equal(a.inventory.deliveredPercent, 80);
});

// Test 4
test("Reserved items calculation", () => {
  const a = summarize(
    [donation(3, 0, 0, 3)],
    [{ reservedQuantity: 3 }],
    [{ quantity: 3, status: "In Transit" }]
  );

  assert.equal(a.inventory.reserved, 3);
  assert.equal(a.pickups.completed, 0);
});

// Test 5
test("Complete donation delivery", () => {
  const a = summarize(
    [donation(15, 0, 15)],
    [fulfilled(12), fulfilled(3)],
    [delivery(12), delivery(3)]
  );

  assert.equal(a.inventory.deliveredPercent, 100);
  assert.equal(a.requests.fulfilled, 2);
  assert.equal(a.pickups.completed, 2);
  assert.equal(a.totalsAgree, true);
});

// Test 6
test("Cancelled donations are excluded", () => {
  const cancelled = {
    status: "Cancelled",
    category: "Socks",
    quantity: 8,
    remainingQuantity: 8,
  };

  const a = summarize([cancelled], [], []);

  assert.equal(a.inventory.offered, 0);
});

// Test 7
test("Critical requests calculation", () => {
  const a = summarize(
    [],
    [
      { priority: "Critical", remainingQuantity: 3 },
      { priority: "Critical", remainingQuantity: 0 },
      { priority: "Medium", remainingQuantity: 2 },
    ],
    []
  );

  assert.equal(a.requests.criticalOpen, 1);
});

// Test 8
test("Category wise inventory", () => {
  const a = summarize(
    [
      donation(4, 4, 0),
      donation(3, 3, 0),
      { category: "Shoes", quantity: 2 },
    ],
    [],
    []
  );

  assert.equal(a.byCategory.length, 2);
  assert.equal(a.byCategory[0].available, 7);
});

// Test 9
test("Indian timezone delivery tracking", () => {
  const a = summarize(
    [],
    [],
    [
      delivery(1, "2026-12-18T18:29:59Z"),
      delivery(2, "2026-12-18T18:30:00Z"),
    ]
  );

  assert.equal(a.dailyIST.length, 2);
});

// Test 10
test("Detect inconsistent inventory data", () => {
  const a = summarize(
    [donation(3, 0, 3)],
    [fulfilled(3)],
    []
  );

  assert.equal(a.totalsAgree, false);
});
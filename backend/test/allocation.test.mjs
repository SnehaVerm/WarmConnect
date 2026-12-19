import { test } from "node:test";
import assert from "node:assert/strict";
import { reserve } from "../src/services/allocationService.js";
import { dynamoDB } from "../src/config/dynamodb.js";

const body = {
  donationId: "donation1",
  requestId: "request01",
  quantity: 3
};

const book = (quantity = 3, key = "reserve01") =>
  reserve("volunteer1", { ...body, quantity }, key);

function setup(t) {
  const db = {
    Donations: {
      category: "Blankets",
      status: "Available",
      quantity: 5,
      updatedAt: "2026-12-18T08:00:00Z"
    },

    ShelterRequests: {
      category: "Blankets",
      status: "Pending",
      remainingQuantity: 3,
      version: 1
    },

    writes: []
  };

  t.mock.method(dynamoDB, "send", async ({ input }) => {
    const tx = input.TransactItems;

    if (!tx) {
      const row = db[input.TableName];

      if (
        input.TableName === "ClaimsV2" &&
        row?.claimId !== input.Key.claimId
      ) return {};

      return { Item: row };
    }

    if (db.conflict) {
      throw Object.assign(new Error("Conflict"), {
        name: "TransactionConflictException"
      });
    }

    db.writes.push(tx);

    db.ClaimsV2 = tx.find(
      x => x.Put?.TableName === "ClaimsV2"
    ).Put.Item;

    return {};
  });

  return db;
}

// Test 1
test("Reserve 3 of 5 and assign one pickup", async t => {
  const db = setup(t);
  const result = await book();

  assert.equal(result.replayed, false);
  assert.equal(db.writes.length, 1);

  const [stock, need, claim, pickup] = db.writes[0];

  assert.equal(
    stock.Update.ExpressionAttributeValues[":left"], 2
  );

  assert.equal(
    need.Update.ExpressionAttributeValues[":left"], 0
  );

  assert.equal(claim.Put.Item.status, "Reserved");
  assert.equal(pickup.Put.Item.status, "Assigned");

  assert.equal(
    pickup.Put.Item.pickupId,
    result.claim.pickupId
  );
});

// Test 2
test("Prevent duplicate reservation", async t => {
  const db = setup(t);

  const first = await book();
  const retry = await book();

  assert.equal(retry.replayed, true);

  assert.equal(
    retry.claim.pickupId,
    first.claim.pickupId
  );

  assert.equal(db.writes.length, 1);
});

// Test 3
test("Changed quantity cannot reuse the same key", async t => {
  const db = setup(t);

  await book();

  await assert.rejects(book(2), {
    status: 409
  });

  assert.equal(db.writes.length, 1);
});

// Tests 4 to 10
for (const [name, change, call, status] of [
  ["Missing key", null, () => book(3, ""), 400],

  ["Zero quantity", null, () => book(0), 400],

  ["Fractional quantity", null, () => book(1.5), 400],

  ["Wrong category",
    d => d.Donations.category = "Shoes", book, 400],

  ["Insufficient stock",
    d => d.Donations.remainingQuantity = 2, book, 409],

  ["Exceeds shelter demand",
    null, () => book(4), 409],

  ["Transaction conflict",
    d => d.conflict = true, book, 409]
]) {
  test(name, async t => {
    const db = setup(t);

    change?.(db);

    await assert.rejects(call(), { status });

    assert.equal(db.writes.length, 0);
  });
}
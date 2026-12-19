import { test } from "node:test";
import assert from "node:assert/strict";
import { advance } from "../src/services/pickupService.js";
import { dynamoDB } from "../src/config/dynamodb.js";

const v = { role: "volunteer", userId: "v1" };
const s = { role: "shelter", userId: "s1" };

function setup(t, status) {
  const writes = [];

  const stock = {
    quantity: 3,
    remainingQuantity: 0,
    reservedQuantity: 3
  };

  const rows = {
    Pickups: {
      pickupId: "p",
      claimId: "c",
      donationId: "d",
      requestId: "r",
      volunteerId: "v1",
      quantity: 3,
      status
    },
    Donations: { ...stock },
    ShelterRequests: {
      ...stock,
      shelterId: "s1",
      version: 1
    }
  };

  t.mock.method(dynamoDB, "send", async ({ input }) => {
    if (!input.TransactItems) {
      return { Item: rows[input.TableName] };
    }

    writes.push(input.TransactItems.map(x => x.Update));
    return {};
  });

  return writes;
}

// Successful delivery transitions

for (const [action, from, to] of [
  ["collect", "Assigned", "Picked Up"],
  ["dispatch", "Picked Up", "In Transit"],
  ["arrive", "In Transit", "Awaiting Confirmation"],
  ["confirm", "Awaiting Confirmation", "Delivered"]
]) {
  test(from + " -> " + to, async t => {
    const writes = setup(t, from);
    const confirm = action === "confirm";

    const result = await advance(
      confirm ? s : v,
      "p",
      action
    );

    assert.equal(result.status, to);
    assert.equal(writes.length, 1);

    const updates = writes[0];

    assert.deepEqual(
      updates.map(u => u.TableName),
      confirm
        ? ["Pickups", "ClaimsV2", "Donations", "ShelterRequests"]
        : ["Pickups", "ClaimsV2"]
    );

    for (const u of updates.slice(0, 2)) {
      assert.equal(
        u.ExpressionAttributeValues[":to"],
        to
      );
    }

    for (const u of updates.slice(2)) {
      assert.equal(u.ExpressionAttributeValues[":after"], 0);
      assert.equal(u.ExpressionAttributeValues[":total"], 3);
    }
  });
}

// Authorization and invalid transitions

for (const [name, user, state, action, status] of [
  ["Unknown action", v, "Assigned", "skip", 400],

  ["Cannot skip collection", v,
    "Assigned", "dispatch", 409],

  ["Cannot collect twice", v,
    "Picked Up", "collect", 409],

  ["Volunteer cannot confirm", v,
    "Awaiting Confirmation", "confirm", 403],

  ["Wrong volunteer", { ...v, userId: "v2" },
    "Assigned", "collect", 403],

  ["Wrong shelter", { ...s, userId: "s2" },
    "Awaiting Confirmation", "confirm", 403]
]) {
  test(name, async t => {
    const writes = setup(t, state);

    await assert.rejects(
      advance(user, "p", action),
      { status }
    );

    assert.equal(writes.length, 0);
  });
}
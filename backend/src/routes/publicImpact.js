import { Router } from "express";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import { client, dynamoDB } from "../config/dynamodb.js";

const router = Router();
async function scan(TableName, fields, visit) {
  const aliases = Object.fromEntries(
    fields.map((field, i) => ["#f" + i, field]),
  );
  let cursor;
  do {
    const page = await dynamoDB.send(
      new ScanCommand({
        TableName,
        ConsistentRead: true,
        ExclusiveStartKey: cursor,
        ProjectionExpression: Object.keys(aliases).join(", "),
        ExpressionAttributeNames: aliases,
      }),
    );
    for (const row of page.Items ?? [])
      if (row.status !== "Cancelled") visit(row);
    cursor = page.LastEvaluatedKey;
  } while (cursor);
}
async function totals() {
  const endpoint = await client.config.endpoint?.();
  if (
    !["127.0.0.1", "localhost"].includes(endpoint?.hostname) ||
    Number(endpoint.port) !== 8001
  )
    throw Error("Expected DynamoDB Local");
  const counts = { offered: 0, delivered: 0, available: 0, fulfilled: 0 };
  await Promise.all([
    scan(
      "Donations",
      ["status", "quantity", "remainingQuantity", "deliveredQuantity"],
      (d) => {
        counts.offered += d.quantity;
        counts.delivered += d.deliveredQuantity ?? 0;
        counts.available += d.remainingQuantity ?? d.quantity;
      },
    ),
    scan("ShelterRequests", ["status"], (r) => {
      if (r.status === "Fulfilled") counts.fulfilled++;
    }),
  ]);
  if (!Object.values(counts).every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("Invalid counters");
  return counts;
}
// Coalesce concurrent reads so each group of visitors shares a short-lived snapshot.
let cached,
  expires = 0,
  pending;
router.get("/", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (Date.now() >= expires) {
      pending ??= totals()
        .then((data) => {
          cached = data;
          expires = Date.now() + 5000;
        })
        .finally(() => {
          pending = null;
        });
      await pending;
    }
    res.json(cached);
  } catch (error) {
    console.error("Community impact unavailable", error.name);
    res.status(503).json({ message: "Community impact unavailable" });
  }
});
export default router;

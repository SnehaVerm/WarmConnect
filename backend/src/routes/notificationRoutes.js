import { Router } from "express";
import { GetCommand, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { client, dynamoDB } from "../config/dynamodb.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();
const TableName = "NotificationReads";
const stages = [
  ["createdAt", "Pickup assigned"],
  ["collectAt", "Items collected"],
  ["dispatchAt", "Delivery in transit"],
  ["arriveAt", "Awaiting shelter confirmation"],
  ["confirmAt", "Delivery confirmed"],
];
// Derive history from committed pickup transitions, including earlier deliveries.
async function events({ role, userId }) {
  const volunteer = role === "volunteer",
    donor = role === "donor";
  const related = donor ? "Donations" : "ShelterRequests",
    key = donor ? "donationId" : "requestId",
    owner = donor ? "donorId" : "shelterId";
  const owned = new Set(),
    result = [];
  async function scan(table, fields, filter) {
    let cursor;
    do {
      const page = await dynamoDB.send(
        new ScanCommand({
          TableName: table,
          ConsistentRead: true,
          ExclusiveStartKey: cursor,
          ProjectionExpression: fields.map((_, i) => "#f" + i).join(","),
          ExpressionAttributeNames: Object.fromEntries(
            fields.map((f, i) => ["#f" + i, f]),
          ),
          ...(filter
            ? {
                FilterExpression: filter + " = :me",
                ExpressionAttributeValues: { ":me": userId },
              }
            : {}),
        }),
      );
      for (const p of page.Items) {
        if (table !== "Pickups") {
          owned.add(p[key]);
          continue;
        }
        if (!volunteer && !owned.has(p[key])) continue;
        for (const [stage, title] of stages) {
          const time = p[stage];
          if (!time || !Number.isFinite(Date.parse(time))) continue;
          result.push({
            id: p.pickupId + "." + stage,
            time,
            title:
              role === "shelter" &&
              stage === "arriveAt" &&
              p.status === "Awaiting Confirmation"
                ? "Confirm this delivery"
                : title,
            detail: p.quantity + " × " + p.category,
          });
        }
      }
      cursor = page.LastEvaluatedKey;
    } while (cursor);
  }
  if (!volunteer) await scan(related, [key], owner);
  await scan(
    "Pickups",
    [
      "pickupId",
      "quantity",
      "category",
      "status",
      "donationId",
      "requestId",
      ...stages.map(([field]) => field),
    ],
    volunteer ? "volunteerId" : null,
  );
  return result
    .sort(
      (a, b) =>
        Date.parse(b.time) - Date.parse(a.time) || a.id.localeCompare(b.id),
    )
    .slice(0, 50);
}
router.use(protect, async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (
    !req.user?.userId ||
    !["volunteer", "donor", "shelter"].includes(req.user.role)
  )
    return res.sendStatus(403);
  const target = await client.config.endpoint?.();
  if (
    !["127.0.0.1", "localhost"].includes(target?.hostname) ||
    Number(target.port) !== 8001
  )
    return res.sendStatus(503);
  next();
});
router.get("/", async (req, res) => {
  const Key = { userId: req.user.userId };
  const [items, { Item }] = await Promise.all([
    events(req.user),
    dynamoDB.send(new GetCommand({ TableName, Key, ConsistentRead: true })),
  ]);
  res.json({
    ...Key,
    items: items.map((item) => ({
      ...item,
      read: Item?.seen?.has(item.id) ?? false,
    })),
  });
});
router.post("/read", async (req, res) => {
  const { ids, userId } = req.body ?? {};
  if (!req.is("application/json") || userId !== req.user.userId)
    return res.sendStatus(403);
  if (!Array.isArray(ids) || !ids.length || ids.length > 50)
    return res.sendStatus(400);
  const available = new Set((await events(req.user)).map((e) => e.id));
  if (!ids.every((id) => available.has(id))) return res.sendStatus(409);
  await dynamoDB.send(
    new UpdateCommand({
      TableName,
      Key: { userId },
      UpdateExpression: "ADD #seen :ids",
      ExpressionAttributeNames: { "#seen": "seen" },
      ExpressionAttributeValues: { ":ids": new Set(ids) },
    }),
  );
  res.json({ success: true });
});
router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error("Notifications", error.name);
  res.status(500).json({ message: "Notifications unavailable" });
});
export default router;

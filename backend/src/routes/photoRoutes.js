import express from "express";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { dynamoDB, client } from "../config/dynamodb.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const TableName = "ProfilePhotos";
router.use(protect, async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (!req.user?.userId) return res.sendStatus(401);
  const target = await client.config.endpoint?.();
  if (
    !["127.0.0.1", "localhost"].includes(target?.hostname) ||
    Number(target.port) !== 8001
  )
    return res.sendStatus(503);
  next();
});
router.get("/", async (req, res) => {
  const { Item } = await dynamoDB.send(
    new GetCommand({
      TableName,
      Key: { userId: req.user.userId },
      ConsistentRead: true,
    }),
  );
  res.json({
    userId: req.user.userId,
    exists: !!Item,
    photo: Item?.jpeg
      ? "data:image/jpeg;base64," + Buffer.from(Item.jpeg).toString("base64")
      : "",
  });
});
router.post(
  "/",
  express.raw({ type: "image/jpeg", limit: "180kb", inflate: false }),
  async (req, res) => {
    const userId = req.user.userId;
    if (req.get("X-Photo-Owner") !== userId) return res.sendStatus(403);
    const Item = { userId, updatedAt: new Date().toISOString() };
    if (req.is("image/jpeg")) {
      const bytes = req.body;
      if (
        !Buffer.isBuffer(bytes) ||
        bytes.length < 100 ||
        bytes.readUIntBE(0, 3) !== 0xffd8ff ||
        bytes.readUInt16BE(bytes.length - 2) !== 0xffd9
      )
        return res.sendStatus(400);
      Item.jpeg = bytes;
    } else if (!req.is("application/json") || req.body?.remove !== true)
      return res.sendStatus(400);
    // A removal marker prevents older browser copies from reappearing.
    await dynamoDB.send(new PutCommand({ TableName, Item }));
    res.json({ success: true });
  },
);
router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res
    .status(err.status === 413 ? 413 : 500)
    .json({ success: false, message: "Photo request failed" });
});
export default router;

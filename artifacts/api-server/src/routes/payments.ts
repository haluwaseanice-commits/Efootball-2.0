import { Router } from "express";
import { db } from "@workspace/db";
import { paymentsTable, playersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { CreatePaymentBody, VerifyPaymentParams } from "@workspace/api-zod";

export const paymentsRouter = Router();

// GET /payments
paymentsRouter.get("/", async (req, res) => {
  try {
    const payments = await db.select().from(paymentsTable).orderBy(desc(paymentsTable.createdAt));
    res.json(payments.map(formatPayment));
  } catch (err) {
    logger.error({ err }, "Failed to get payments");
    res.status(500).json({ error: "Failed to get payments" });
  }
});

// POST /payments
paymentsRouter.post("/", async (req, res) => {
  const parsed = CreatePaymentBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

  try {
    const [payment] = await db.insert(paymentsTable).values({
      playerId: parsed.data.playerId,
      leagueId: parsed.data.leagueId,
      amount: parsed.data.amount,
      mpesaRef: parsed.data.mpesaRef ?? null,
      screenshotUrl: parsed.data.screenshotUrl ?? null,
      status: "pending",
    }).returning();
    res.status(201).json(formatPayment(payment));
  } catch (err) {
    logger.error({ err }, "Failed to create payment");
    res.status(500).json({ error: "Failed to create payment" });
  }
});

// POST /payments/:id/verify
paymentsRouter.post("/:id/verify", async (req, res) => {
  const parsed = VerifyPaymentParams.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid id" });

  try {
    const [payment] = await db.update(paymentsTable).set({
      status: "verified",
      verifiedAt: new Date(),
    }).where(eq(paymentsTable.id, parsed.data.id)).returning();

    if (!payment) return res.status(404).json({ error: "Payment not found" });

    // Mark player as payment verified
    await db.update(playersTable).set({ paymentVerified: true }).where(eq(playersTable.id, payment.playerId));

    res.json(formatPayment(payment));
  } catch (err) {
    logger.error({ err }, "Failed to verify payment");
    res.status(500).json({ error: "Failed to verify payment" });
  }
});

function formatPayment(p: typeof paymentsTable.$inferSelect) {
  return {
    id: p.id,
    playerId: p.playerId,
    leagueId: p.leagueId,
    amount: Number(p.amount),
    mpesaRef: p.mpesaRef ?? null,
    screenshotUrl: p.screenshotUrl ?? null,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    verifiedAt: p.verifiedAt?.toISOString() ?? null,
  };
}

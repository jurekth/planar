import { createHmac, timingSafeEqual } from "node:crypto";
import type { Db } from "@newfront/db";
import { user } from "@newfront/db/schema/auth";
import { workspace } from "@newfront/db/schema/tracker";
import {
  extrasPriceAnnual,
  hasActiveExtras,
  resolveTheme,
  type BillingStatus,
  type Subscription,
} from "@newfront/domain";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { lockWorkspace, ownedWorkspace } from "./workspace-access";

export type StripeConfig = {
  secretKey: string;
  webhookSecret: string;
  priceId: string;
  returnOrigin: string;
};

const stripeApi = "https://api.stripe.com/v1";
const timeout = 15_000;
const webhookToleranceSeconds = 300;

const stripeSession = z.object({ url: z.url() });
const stripeSubscription = z.object({
  id: z.string(),
  customer: z.string(),
  status: z.string(),
  cancel_at_period_end: z.boolean().optional(),
  current_period_end: z.number().optional(),
  items: z
    .object({
      data: z.array(z.object({ current_period_end: z.number().optional() })),
    })
    .optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

async function stripePost(
  secretKey: string,
  path: string,
  params: Record<string, string>,
) {
  const response = await fetch(`${stripeApi}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok)
    throw new Error(`Stripe ${path} failed: ${response.status}`);
  return response.json();
}

async function stripeGet(secretKey: string, path: string) {
  const response = await fetch(`${stripeApi}${path}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok)
    throw new Error(`Stripe ${path} failed: ${response.status}`);
  return response.json();
}

function verifyStripeSignature(
  payload: string,
  header: string | undefined,
  secret: string,
  nowMs = Date.now(),
): boolean {
  if (!header) return false;
  const parts = header.split(",").map((entry) => entry.trim().split("="));
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!timestamp || !signatures.length) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Math.floor(nowMs / 1000) - ts) > webhookToleranceSeconds)
    return false;
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  return signatures.some((sig) => {
    if (!sig || sig.length !== expected.length) return false;
    try {
      return timingSafeEqual(expectedBuf, Buffer.from(sig, "hex"));
    } catch {
      return false;
    }
  });
}

function periodEndIso(sub: z.infer<typeof stripeSubscription>): string {
  const epochSeconds =
    sub.current_period_end ?? sub.items?.data[0]?.current_period_end;
  return epochSeconds
    ? new Date(epochSeconds * 1000).toISOString()
    : oneYearFromNow();
}

function oneYearFromNow() {
  const next = new Date();
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  return next.toISOString();
}

function toStoredSubscription(
  sub: z.infer<typeof stripeSubscription>,
): Subscription | null {
  if (!["active", "trialing", "past_due"].includes(sub.status)) return null;
  return {
    status: sub.cancel_at_period_end ? "canceled" : "active",
    renewsAt: periodEndIso(sub),
    provider: "stripe",
    customerId: sub.customer,
    subscriptionId: sub.id,
  };
}

export function createBillingServices(
  db: Db,
  {
    stripe,
    allowLocal,
  }: {
    stripe: StripeConfig | null;
    allowLocal: boolean;
  },
) {
  const provider: BillingStatus["provider"] = stripe
    ? "stripe"
    : allowLocal
      ? "local"
      : "unavailable";

  async function billingGet(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ): Promise<BillingStatus | null> {
    const [owner] = await db
      .select({ subscription: workspace.subscription })
      .from(workspace)
      .where(ownedWorkspace(userId, workspaceId));
    if (!owner) return null;
    const active = hasActiveExtras(owner.subscription);
    return {
      plan: active ? "extras" : "free",
      active,
      canceled: active && owner.subscription?.status === "canceled",
      renewsAt: active ? owner.subscription!.renewsAt : null,
      provider,
      priceAnnual: extrasPriceAnnual,
    };
  }

  async function billingCheckout(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ): Promise<
    | { url: string | null; activated: boolean }
    | "forbidden"
    | "unavailable"
    | "already-active"
  > {
    if (provider === "unavailable") return "unavailable";
    if (provider === "local") {
      return db.transaction(async (tx) => {
        const owner = await lockWorkspace(tx, userId, workspaceId);
        if (!owner) return "forbidden";
        if (hasActiveExtras(owner.subscription)) return "already-active";
        const next: Subscription = {
          status: "active",
          renewsAt: oneYearFromNow(),
          provider: "local",
          customerId: null,
          subscriptionId: null,
        };
        await tx
          .update(workspace)
          .set({ subscription: next })
          .where(eq(workspace.id, workspaceId));
        return { url: null, activated: true };
      });
    }
    const [row] = await db
      .select({
        subscription: workspace.subscription,
        email: user.email,
      })
      .from(workspace)
      .innerJoin(user, eq(user.id, workspace.ownerId))
      .where(ownedWorkspace(userId, workspaceId));
    if (!row) return "forbidden";
    if (hasActiveExtras(row.subscription)) return "already-active";
    const params: Record<string, string> = {
      mode: "subscription",
      "line_items[0][price]": stripe!.priceId,
      "line_items[0][quantity]": "1",
      client_reference_id: workspaceId,
      "metadata[workspaceId]": workspaceId,
      "subscription_data[metadata][workspaceId]": workspaceId,
      success_url: `${stripe!.returnOrigin}/preferences?billing=success`,
      cancel_url: `${stripe!.returnOrigin}/preferences?billing=canceled`,
    };
    if (row.subscription?.customerId)
      params.customer = row.subscription.customerId;
    else params.customer_email = row.email;
    const created = stripeSession.parse(
      await stripePost(stripe!.secretKey, "/checkout/sessions", params),
    );
    return { url: created.url, activated: false };
  }

  async function billingManage(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ): Promise<
    | { url: string | null; canceled: boolean }
    | "forbidden"
    | "unavailable"
    | "no-subscription"
  > {
    if (provider === "unavailable") return "unavailable";
    if (provider === "local") {
      return db.transaction(async (tx) => {
        const owner = await lockWorkspace(tx, userId, workspaceId);
        if (!owner) return "forbidden";
        if (!hasActiveExtras(owner.subscription)) return "no-subscription";
        await tx
          .update(workspace)
          .set({
            subscription: null,
            theme: resolveTheme(owner.theme, false),
          })
          .where(eq(workspace.id, workspaceId));
        return { url: null, canceled: true };
      });
    }
    const [owner] = await db
      .select({ subscription: workspace.subscription })
      .from(workspace)
      .where(ownedWorkspace(userId, workspaceId));
    if (!owner) return "forbidden";
    const customerId = owner.subscription?.customerId;
    if (!customerId) return "no-subscription";
    const portal = stripeSession.parse(
      await stripePost(stripe!.secretKey, "/billing_portal/sessions", {
        customer: customerId,
        return_url: `${stripe!.returnOrigin}/preferences`,
      }),
    );
    return { url: portal.url, canceled: false };
  }

  async function applyStripeSubscription(
    workspaceId: string | undefined,
    sub: Subscription | null,
    matchCustomerId?: string,
    matchSubscriptionId?: string,
  ) {
    await db.transaction(async (tx) => {
      const [row] = workspaceId
        ? await tx
            .select()
            .from(workspace)
            .where(eq(workspace.id, workspaceId))
            .for("update")
        : matchSubscriptionId
          ? await tx
              .select()
              .from(workspace)
              .where(
                sql`${workspace.subscription}->>'subscriptionId' = ${matchSubscriptionId}`,
              )
              .for("update")
          : matchCustomerId
            ? await tx
                .select()
                .from(workspace)
                .where(
                  sql`${workspace.subscription}->>'customerId' = ${matchCustomerId}`,
                )
                .for("update")
            : [];
      if (!row) return;
      const active = hasActiveExtras(sub);
      await tx
        .update(workspace)
        .set({
          subscription: sub,
          theme: resolveTheme(row.theme, active),
        })
        .where(eq(workspace.id, row.id));
    });
  }

  async function handleStripeWebhook(
    rawBody: string,
    signature: string | undefined,
  ): Promise<"ok" | "unavailable" | "invalid-signature"> {
    if (!stripe) return "unavailable";
    if (!verifyStripeSignature(rawBody, signature, stripe.webhookSecret))
      return "invalid-signature";
    const event = z
      .object({
        type: z.string(),
        data: z.object({ object: z.record(z.string(), z.unknown()) }),
      })
      .parse(JSON.parse(rawBody));
    if (event.type === "checkout.session.completed") {
      const session = z
        .object({
          client_reference_id: z.string().nullable().optional(),
          customer: z.string().nullable().optional(),
          subscription: z.string().nullable().optional(),
          metadata: z.record(z.string(), z.string()).optional(),
        })
        .parse(event.data.object);
      const workspaceId =
        session.metadata?.workspaceId ??
        session.client_reference_id ??
        undefined;
      if (session.subscription) {
        const fetched = stripeSubscription.parse(
          await stripeGet(
            stripe.secretKey,
            `/subscriptions/${encodeURIComponent(session.subscription)}`,
          ),
        );
        await applyStripeSubscription(
          workspaceId ?? fetched.metadata?.workspaceId,
          toStoredSubscription(fetched),
          fetched.customer,
          fetched.id,
        );
      } else if (workspaceId && session.customer) {
        await applyStripeSubscription(workspaceId, {
          status: "active",
          renewsAt: oneYearFromNow(),
          provider: "stripe",
          customerId: session.customer,
          subscriptionId: null,
        });
      }
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated"
    ) {
      const sub = stripeSubscription.parse(event.data.object);
      await applyStripeSubscription(
        sub.metadata?.workspaceId,
        toStoredSubscription(sub),
        sub.customer,
        sub.id,
      );
    } else if (event.type === "customer.subscription.deleted") {
      const sub = stripeSubscription.parse(event.data.object);
      await applyStripeSubscription(
        sub.metadata?.workspaceId,
        null,
        sub.customer,
        sub.id,
      );
    }
    return "ok";
  }

  return {
    billingGet,
    billingCheckout,
    billingManage,
    handleStripeWebhook,
  };
}

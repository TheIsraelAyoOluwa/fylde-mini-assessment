import { beforeEach, describe, expect, it } from "vitest";
import { app, WEBHOOK_SECRET } from "../src/app";
import { db, resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.request(path, { headers });

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });

  // Bug 1: order authorization — customers must only see their own orders
  it("does not let a user view another user's order", async () => {
    // Alice places an order
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    const { data: order } = (await createRes.json()) as { data: { id: number } };

    // Bob tries to view Alice's order — should be denied
    const viewRes = await get(`/orders/${order.id}`, { "x-user-id": "u_bob" });
    expect(viewRes.status).toBe(404);
  });

  it("lets a user view their own order", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    const { data: order } = (await createRes.json()) as { data: { id: number } };

    const viewRes = await get(`/orders/${order.id}`, { "x-user-id": "u_alice" });
    expect(viewRes.status).toBe(200);
  });

  // Bug 2: referral credit — only once, on the first paid order
  it("awards £5 credit to referrer on the referred customer's first paid order", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_bob" },
    );
    const { data: order } = (await createRes.json()) as { data: { id: number } };

    await post(
      "/webhooks/payment",
      { orderId: order.id, paymentId: "pay_1", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    const alice = db.users.find((u) => u.id === "u_alice")!;
    expect(alice.credit).toBe("5.00");
  });

  it("does NOT award referral credit again on a second order", async () => {
    // First order — triggers the reward
    const res1 = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_bob" },
    );
    const { data: order1 } = (await res1.json()) as { data: { id: number } };
    await post(
      "/webhooks/payment",
      { orderId: order1.id, paymentId: "pay_1", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    // Second order — should NOT trigger the reward again
    const res2 = await post(
      "/orders",
      { lines: [{ productId: 4, quantity: 2 }] },
      { "x-user-id": "u_bob" },
    );
    const { data: order2 } = (await res2.json()) as { data: { id: number } };
    await post(
      "/webhooks/payment",
      { orderId: order2.id, paymentId: "pay_2", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    const alice = db.users.find((u) => u.id === "u_alice")!;
    expect(alice.credit).toBe("5.00"); // still £5, not £10
  });

  it("does NOT double-award on a duplicate webhook", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_bob" },
    );
    const { data: order } = (await res.json()) as { data: { id: number } };

    // Same webhook delivered twice
    await post(
      "/webhooks/payment",
      { orderId: order.id, paymentId: "pay_1", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );
    await post(
      "/webhooks/payment",
      { orderId: order.id, paymentId: "pay_1", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    const alice = db.users.find((u) => u.id === "u_alice")!;
    expect(alice.credit).toBe("5.00"); // not £10
  });
});

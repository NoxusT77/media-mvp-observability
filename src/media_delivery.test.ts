import assert from "node:assert/strict";
import test from "node:test";
import { decideDelivery } from "./media_delivery.ts";

test("processed short-form assets are delivered, while unfinished assets stay held", () => {
  assert.equal(decideDelivery({ assetId: "a", creatorId: "c", durationSeconds: 300, processed: true }), "deliver");
  assert.equal(decideDelivery({ assetId: "b", creatorId: "c", durationSeconds: 300, processed: false }), "hold");
  assert.equal(decideDelivery({ assetId: "c", creatorId: "c", durationSeconds: 901, processed: true }), "hold");
});

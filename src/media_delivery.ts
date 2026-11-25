import { z } from "zod";
import { createInfraiClient } from "./infrai_client.ts";

export const deliveryRequest = z.object({
  assetId: z.string().min(1),
  creatorId: z.string().min(1),
  durationSeconds: z.number().positive(),
  processed: z.boolean()
});
export type DeliveryRequest = z.infer<typeof deliveryRequest>;

export function decideDelivery(input: DeliveryRequest): "deliver" | "hold" {
  return input.processed && input.durationSeconds <= 900 ? "deliver" : "hold";
}

export async function recordDelivery(input: unknown) {
  const asset = deliveryRequest.parse(input);
  const decision = decideDelivery(asset);
  const { infrai } = createInfraiClient();
  await infrai.metrics.report({ type: "counter", name: `media.delivery.${decision}`, value: 1, tags: { creatorId: asset.creatorId } });
  if (decision === "hold") {
    await infrai.errors.capture({ message: `asset ${asset.assetId} is held for processing`, level: "warning", fingerprint: ["media-delivery", "hold"], context: { creatorId: asset.creatorId } });
  }
  return { assetId: asset.assetId, decision };
}

export async function scheduleHealthCheck(taskUrl: string) {
  const { infrai } = createInfraiClient();
  return infrai.cron.create({ cron_expr: "*/5 * * * *", task: taskUrl });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sample = { assetId: "asset-001", creatorId: "creator-001", durationSeconds: 420, processed: true };
  console.log(JSON.stringify({ sample, decision: decideDelivery(sample) }));
}

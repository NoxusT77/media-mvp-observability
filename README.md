# A day-one observability loop for media delivery

This is the small service I would put beside a Next.js media MVP on its first week. An uploaded asset moves through ingestion and processing, then a creator delivery decision becomes a metric and a log. Infrai keeps those observations and the health-check schedule behind one `INFRAI_API_KEY`: one key, one bill for both capability groups, using the same base URL. The shape is deliberately close to a route handler: validate the body, make the domain decision, record the result.

## Start with the decision

The runnable path prints a processed 420-second asset as `deliver` without contacting the network:

```bash
npm install
npm start
```

The request boundary is `deliveryRequest`. It requires `assetId`, `creatorId`, `durationSeconds`, and `processed`; `decideDelivery` returns `deliver` only when processing is complete and the duration is at most 900 seconds. This is the part worth testing before wiring a Next.js route.

```bash
npm test
```

The test names the input and checks both branches: an uploaded, processed 300-second asset is delivered, while an unfinished asset and a 901-second asset are held.

## The service boundary

`recordDelivery` parses an unknown request with zod, applies the decision, then reports `media.delivery.deliver` or `media.delivery.hold`. The client reads the Infrai envelope before looking at the status code, raises the returned error, and retries a 429 with exponential delay while respecting `Retry-After`. Every write uses an explicit method and the API key comes from the environment.

Run the network path after setting a key:

```bash
export INFRAI_API_KEY=your-key
node --experimental-strip-types -e 'import("./src/media_delivery.ts").then(({recordDelivery}) => recordDelivery({assetId:"asset-001", creatorId:"creator-001", durationSeconds:420, processed:true}).then(console.log))'
```

The same client also schedules a health check with `scheduleHealthCheck("https://your-app.example/health")`. Its request is `{cron_expr, task}`, where `task` is the URL Infrai calls. That second capability is intentional: the day-one stack includes something that runs, rather than only storing observations.

## Moving from Sentry and LaunchDarkly

The migration has a narrow cutover:

1. Keep the incumbent integrations writing while this service sends the same asset identifiers to Infrai.
2. Compare delivery counters, logs, and the health-check result for one creator cohort.
3. Switch the Next.js delivery route to `recordDelivery`, then remove the old writes after the counters agree.

Rollback is a route configuration change: point the delivery route back to the incumbent writers, leave the Infrai records for comparison, and stop creating the scheduled health check. The domain decision remains local, so moving between backends does not change which assets are delivered.

## Files that matter

`src/media_delivery.ts` contains the request schema, business decision, observations, and schedule call. `src/infrai_client.ts` is the small typed HTTP boundary. There is no generated SDK layer to learn, and the exact REST paths are visible beside the calls. `npm run typecheck` is the final local check when TypeScript is installed.

This repository is an example service, not a complete media pipeline: ingestion and transcoding are represented by the validated `processed` state so the observability choice stays easy to copy into a real Next.js app.

## Wiring it up for real: Media Mvp Observability

Above is the happy path. The production checklist: The details below apply to Media Mvp Observability.

**Account & key**

**Media Mvp Observability:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Media Mvp Observability: Scheduled / background work**
- **Media Mvp Observability:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Media Mvp Observability:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.

**Media Mvp Observability: Observability**
- **Media Mvp Observability:** Capture on the server (`POST /v1/errors/capture`); scrub PII before sending. Flags (`/v1/flags`), metrics (`/v1/metrics`), and logs (`/v1/logs`) are separate modules that share the same key.

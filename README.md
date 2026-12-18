# RiderWarm

A little warmth. A longer way.

A free, platform-agnostic PWA to help delivery riders in India find real places to pause during winter: tea and food stops, 24-hour petrol pumps, gurudwaras, tagged railway shelters, and rider-contributed rest points.

**Current stage: GitHub implementation and local verification. AWS deployment is intentionally on hold at the owner's request.** No live URL, recorded demo, populated DynamoDB table, or phone verification is claimed yet.

- Repository: https://github.com/suhr25/RiderWarm
- Live Amplify URL: pending AWS deployment
- Public demo video: pending real-phone recording
- Detailed setup: [docs/README.md](docs/README.md)
- Data flow: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Demo plan: [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md)
- Submission draft: [docs/SUBMISSION.md](docs/SUBMISSION.md)

## Local development

Use Node.js 22 or newer and Python 3.10 or newer. The original Next.js 14 and Lambda Node.js 20 requirements were updated with the owner's approval because of current security advisories and runtime deprecation. The application uses patched Next.js 16, React 19, Tailwind CSS, TypeScript, next-intl, and Leaflet.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Open http://localhost:3000. With no API configured, the interface honestly displays that live data is not connected. It never loads sample shelters. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_API_URL` after deploying AWS.

## Problem and solution

Delivery riders need a practical place to rest between orders. RiderWarm requests the device's position, queries nearby real database records, and gives the rider a source link and navigation action. A rider standing at a real location can contribute a camera photo and a fresh location stamp. Visits and ratings help subsequent riders make their own decision.

A three-minute detour is a design goal, not a routing guarantee. Search is within a three-kilometre radius. Distance and walking time are straight-line estimates, clearly labeled. Navigation opens Google Maps; map display uses Leaflet and OpenStreetMap tiles.

## Architecture

![RiderWarm architecture](docs/architecture.svg)

The editable diagram is [architecture.drawio](docs/architecture.drawio). Infrastructure is defined in TypeScript under `infra/cdk`. Deployment is manual until the owner configures AWS access.

| AWS service          | Specific responsibility                                                        |
| -------------------- | ------------------------------------------------------------------------------ |
| Amplify Hosting      | Builds and hosts the Next.js PWA from the GitHub main branch                   |
| API Gateway HTTP API | JSON routing, origin-restricted CORS, access logs, request throttling          |
| Lambda, Node.js 22   | Proximity queries, upload validation, contributions, visits, ratings, coverage |
| DynamoDB             | Single-table shelter, visit, and rating records, geohash GSI                   |
| S3                   | Private rider-uploaded photo objects                                           |
| CloudFront           | HTTPS cached delivery of photos through S3 origin access control               |
| CloudWatch Logs      | Structured API/access logs retained for seven days                             |
| Cognito              | Empty shopkeeper user pool, verification flow remains a stretch goal           |
| Secrets Manager      | Optional pre-existing GitHub connection token used during Amplify provisioning |

## Real data only

Seed data is sourced from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, under the ODbL. Every seed entry retains its node ID, state, coordinates, source tags, and available OSM version/timestamp. Each OSM detail screen links to its original node. The checked-in seed snapshot contains **4,655 real nodes** from completed category queries for all **36 states/UTs**, generated on December 18, 2026. This is a source-data snapshot, not a live app coverage claim: DynamoDB has not been populated yet. Raw responses and the ingestion report are included for auditing, with no fabricated fallback dataset or padding to meet a target.

Coverage totals are computed by a live paginated DynamoDB scan. Ratings are computed from saved rating sums and counts. Test fixtures are explicitly isolated in test files and never served to riders or loaded into the database.

## Hackathon work

The code and documentation in this repository were created in this working session for the Winter Hacks submission. Commit history records the implementation. Eligibility dates and the event deadline must be independently confirmed by the owner before submission. Full-country seed ingestion has completed. AWS deployment, human Hindi review, phone testing, final release tagging, and filming remain unfinished. See [project status](docs/STATUS.md) for the verification record.

## Scaling plan

Start with on-demand DynamoDB and bounded Lambda/API concurrency and request throttling. Replace the live coverage scan with transactionally maintained state counters once traffic warrants it, preserving an audit/reconciliation job. Cache proximity results briefly by geohash cell, paginate dense-cell searches, and introduce query budgets, alarms, moderation, device abuse controls, and photo processing. Public OSM tiles are suitable for light development and demos; arrange a policy-compliant tile service or self-host tiles before sustained public traffic. Never prefetch OSM tiles for offline use.

## Honest limitations

OSM coverage is uneven in tier-3 India. An OSM location does not establish warmth, access, current hours, safety, or rider acceptance. Sikh places of worship are not assumed to have verified round-the-clock access. Community additions are unverified; shopkeeper claiming and moderation are not implemented. A browser camera hint and geolocation timestamp cannot prove physical presence or prevent device spoofing. Device tokens identify installations rather than verified people. One rating per token per shelter reduces casual duplicates, but clearing browser storage can bypass it. Comments are anonymous and require a future reporting/moderation process before a broad launch. The seed loader is designed for a single operator and must not run concurrently with another loader. Coverage scans are not a cross-page point-in-time snapshot. There is no production partnership with any delivery platform. Hindi translations need an independent human review.

The service worker caches local static assets and a bilingual offline page. It does not cache API responses, photos, or map tiles and does not queue offline writes. Live discovery needs connectivity. SNS notifications, turn-by-turn routing, shopkeeper verification, and a completed demo video are not implemented.

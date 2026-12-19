# RiderWarm

A little warmth. A longer way.

A free, platform-agnostic PWA to help delivery riders in India find real places to pause during winter: tea and food stops, 24-hour petrol pumps, gurudwaras, tagged railway shelters, and rider-contributed rest points.

**Live on AWS Amplify with a Lambda/API Gateway backend and 7,673 sourced OSM records in DynamoDB.** Discovery includes unverified mapped candidates, with unknown hours kept explicit. Photo contributions are temporarily disabled because AWS requires account verification before the photo CloudFront distribution can be created. A real-phone demo and independent Hindi review remain pending.

- Repository: https://github.com/suhr25/RiderWarm
- Live Amplify URL: https://main.d2d7anductdaye.amplifyapp.com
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

Open http://localhost:3000. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `NEXT_PUBLIC_API_URL=https://o4ocw49wne.execute-api.ap-south-1.amazonaws.com` to use the deployed API. With no API configured, the interface displays an unavailable state and never loads sample shelters. To preview the production static export, build and run `npm run start -w @riderwarm/web -- --port 3107`. The current local preview is at http://localhost:3107.

## Problem and solution

Delivery riders need a practical place to rest between orders. RiderWarm requests the device's position, queries nearby real database records, and gives the rider a source link and navigation action. A rider standing at a real location can contribute a camera photo and a fresh location stamp. Visits and ratings help subsequent riders make their own decision.

A three-minute detour is a design goal, not a routing guarantee. Search is within a three-kilometre radius. Distance and walking time are straight-line estimates, clearly labeled. Navigation opens Google Maps; map display uses Leaflet and OpenStreetMap tiles.

## Architecture

![RiderWarm architecture](docs/architecture.svg)

The editable diagram is [architecture.drawio](docs/architecture.drawio). Infrastructure is defined in TypeScript under `infra/cdk`. The deployed recovery stack is `RiderWarmBackend` in `ap-south-1`; it reuses the table retained from the first stack attempt. The diagram shows the full target architecture. Photo delivery remains pending AWS account verification.

| AWS service          | Specific responsibility                                                        |
| -------------------- | ------------------------------------------------------------------------------ |
| Amplify Hosting      | Hosts the prebuilt Next.js static PWA; artifacts deploy through its API        |
| API Gateway HTTP API | JSON routing, origin-restricted CORS, access logs, request throttling          |
| Lambda, Node.js 22   | Proximity queries, upload validation, contributions, visits, ratings, coverage |
| DynamoDB             | Single-table shelter, visit, and rating records, geohash GSI                   |
| S3                   | Planned private photo storage; uploads currently disabled                      |
| CloudFront           | Planned photo delivery; blocked by AWS account verification                    |
| CloudWatch Logs      | Structured API/access logs retained for seven days                             |
| Cognito              | Retained empty pool; shopkeeper verification remains a stretch goal            |

## Real data only

Seed data is sourced from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, under the ODbL. Every seed entry retains its node ID, state, coordinates, source tags, and available OSM version/timestamp. Each OSM detail screen links to its original node. All **4,655 real seed nodes** were loaded into DynamoDB. All **36 states/UTs** were queried; **31** have qualifying records in this snapshot. The live coverage screen queries DynamoDB rather than displaying documentation snapshot counts. Raw responses and the ingestion report are included for auditing, with no fabricated fallback dataset or padding.

Coverage totals are computed by a live paginated DynamoDB scan. Ratings are computed from saved rating sums and counts. Test fixtures are explicitly isolated in test files and never served to riders or loaded into the database.

The owner approved broader local discovery around Brookefield, Bengaluru: real OSM nodes, ways and relations, including unknown-hours candidates. This added 3,018 records without overwriting the existing seed or ratings. The live 3 km query around Brookefield's mapped center increased from 70 to 597 matches. Search now returns 20 places per page with Load More, rather than three. See [verification and limitations](docs/BROOKEFIELD_COVERAGE.md). Area centers are labeled and always link to the correct OSM element type.

## Hackathon work

The code and documentation in this repository were created for the Winter Hacks submission. Commit history records the implementation. Eligibility dates and the event deadline must be independently confirmed by the owner before submission. Seed ingestion, DynamoDB loading, and core AWS deployment are complete. Photo delivery, human Hindi review, phone testing, final release tagging, and filming remain unfinished. See [project status](docs/STATUS.md) for the verification record.

## Scaling plan

Start with on-demand DynamoDB and bounded Lambda/API concurrency and request throttling. Replace the live coverage scan with transactionally maintained state counters once traffic warrants it, preserving an audit/reconciliation job. Cache proximity results briefly by geohash cell, paginate dense-cell searches, and introduce query budgets, alarms, moderation, device abuse controls, and photo processing. Public OSM tiles are suitable for light development and demos; arrange a policy-compliant tile service or self-host tiles before sustained public traffic. Never prefetch OSM tiles for offline use.

## Honest limitations

OSM coverage is uneven in tier-3 India. An OSM location does not establish warmth, access, current hours, safety, or rider acceptance. Sikh places of worship are not assumed to have verified round-the-clock access. Community additions are unverified; shopkeeper claiming and moderation are not implemented. A browser camera hint and geolocation timestamp cannot prove physical presence or prevent device spoofing. Device tokens identify installations rather than verified people. One rating per token per shelter reduces casual duplicates, but clearing browser storage can bypass it. Comments are anonymous and require a future reporting/moderation process before a broad launch. The seed loader is designed for a single operator and must not run concurrently with another loader. Coverage scans are not a cross-page point-in-time snapshot. There is no production partnership with any delivery platform. Hindi translations need an independent human review.

The service worker caches local static assets and a bilingual offline page. It does not cache API responses, photos, or map tiles and does not queue offline writes. Live discovery needs connectivity. SNS notifications, turn-by-turn routing, shopkeeper verification, and a completed demo video are not implemented.

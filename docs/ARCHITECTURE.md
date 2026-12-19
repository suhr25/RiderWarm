# RiderWarm data flow

The current deployment is the core `RiderWarmBackend` stack: Amplify static export, API Gateway HTTP API, Node.js 22 Lambda, DynamoDB and CloudWatch. The full target diagram includes photo delivery that is currently disabled. AWS rejected the direct photo CloudFront distribution pending account verification. The owner asked to leave the Support request prepared and unsent.

Amplify receives a ZIP of the contents of `apps/web/out` through CreateDeployment and StartDeployment. This requires no GitHub token transfer. `GET /status` exposes the actual photo capability; presigns and contributions fail with HTTP 503 while photo delivery is unavailable. Map-area search uses an explicitly selected center for read-only queries, independent of real GPS stamps required for contributions.

![System data flow](architecture.svg)

Editable source: [architecture.drawio](architecture.drawio).

```mermaid
flowchart LR
  Rider[Phone PWA] --> Amplify[Amplify Hosting]
  Rider --> Tiles[OpenStreetMap tiles]
  Rider --> HTTP[API Gateway HTTP API]
  HTTP --> Lambda[Node.js 22 Lambda]
  Lambda --> DB[(DynamoDB + geohash GSI)]
  Lambda --> Presign[S3 short-lived PUT URL]
  Rider -->|Photo PUT| S3[(Private S3)]
  S3 --> CDN[CloudFront OAC]
  CDN --> Rider
  Lambda --> Logs[CloudWatch JSON logs]
  OSM[Overpass by state and category] --> Raw[Raw response checkpoints]
  Raw --> Seed[Deduplicated node JSON]
  Seed --> Loader[Single-operator batch loader]
  Loader --> DB
```

## Read path

Nearby search defaults to 20 matches per page, accepts limits from 1 to 50 and a nonnegative result offset, and returns `total`, `next_offset` and `radius_m`. The total is computed from real GSI query matches after category and distance filtering. Ordering uses distance and a stable record-ID tie breaker. Pagination is a fresh query rather than a database snapshot; the client deduplicates record IDs when appending pages.

Owner-approved local enrichment includes OSM nodes, ways and relations. Node keys stay `osm-<id>`; area keys are `osm-way-<id>` or `osm-relation-<id>`. Source type is also recoverable from the key in older GSI projections. Public source URLs therefore never assume an area is a node. Area locations use OSM-provided centers with an explicit entrance/access caveat. Unknown hours and rider access are not inferred.

The optional nearby `category` query parameter accepts `all`, `tea`, `fuel`, `worship`, or `shelter`. Matching categories are selected before nearest-result limits are applied, so a category search is not restricted to the initial unfiltered cards. Invalid categories are rejected before querying DynamoDB.

The browser asks for current geolocation. Denial leaves an India-wide map centered on Delhi and a retry prompt. The map has no fabricated markers. `GET /shelters/nearby` validates Indian bounding coordinates and a bounded limit, computes a five-character geohash with ngeohash, queries its cell and eight neighbors with pagination, deduplicates by PK, computes Haversine distances, filters to three kilometres, sorts, and returns nearest records. Derived walking time assumes 1.4 metres/second along a straight line and is labeled as an estimate. The client opens a Google Maps driving destination for actual navigation.

`GET /shelters/{id}` returns public metadata and recent comments without device hashes or raw location stamps. OSM source links retain the exact node ID. An unnamed OSM location displays its translated category, not an invented name. Coverage scans all META items with pagination at request time, grouping actual state values. Strong consistency applies per page, not to the entire multi-page result. A future transactional counter design should reconcile with scans.

## Write path

The browser creates an anonymous random UUID in localStorage. Write requests use it as a bearer token; Lambda stores only its SHA-256 hash. This is pseudonymous installation identification, not Cognito authentication or a guarantee against abuse.

`POST /uploads/presign` signs a token-scoped S3 PUT for an allowed image type and declared length, valid for five minutes. `POST /shelters` validates a device location less than two minutes old and at most 200 metres reported accuracy, checks the uploaded object's existence, actual size, age, content type and magic bytes, and atomically records its one-use claim and community metadata. Photo bytes are delivered through CloudFront OAC; the bucket blocks public access. Coordinates are browser-reported and are not attested.

`POST /shelters/{id}/visits` writes a timestamped visit and a per-token visited marker. `POST /shelters/{id}/ratings` requires that marker and atomically creates a duplicate guard, creates a rating item, and increments the shelter's sum and count. One token can rate a shelter once. Public averages are computed from sum/count. No visitor count is displayed. Clearing browser storage creates a new identity; this is an honest limitation.

## Single-table keys

| Record              | PK                                       | SK                          |
| ------------------- | ---------------------------------------- | --------------------------- |
| Shelter             | `SHELTER#<uuid>` or `SHELTER#osm-<node>` | `META`                      |
| Rating              | Shelter PK                               | `RATING#<timestamp>#<uuid>` |
| Visit               | Shelter PK                               | `VISIT#<timestamp>#<uuid>`  |
| Rated guard         | Shelter PK                               | `RATED#<token-hash>`        |
| Visited marker      | Shelter PK                               | `VISITED#<token-hash>`      |
| One-use photo claim | `PHOTO#<s3-key>`                         | `CLAIM`                     |

The GSI is sparse: only META items have `GSI1PK` (five-character prefix) and `GSI1SK` (seven-character hash). Public listing fields are projected; token hashes and location stamps are excluded. `rating_avg` is derived from the stored sum and count on each public read. Initial zero-average fields are removed on the first rating so an outdated stored average cannot mislead database inspection. GSI reads are eventually consistent, so a newly contributed spot can take a short time to appear in nearby queries. The contribution response immediately returns the saved spot.

## Deployment and observability

All application infrastructure is CDK TypeScript. Retain policies protect the table, bucket, and Cognito pool from accidental stack deletion. Lambda is scoped to the table and photo prefix. API Gateway restricts CORS to the Amplify branch origin and throttles the stage. CORS does not authenticate non-browser callers. Structured logs contain request IDs, route, status and latency, with seven-day retention. Cognito is provisioned but not connected to a shopkeeper flow. Notifications and a moderator console remain future work.

## Offline behavior

The service worker caches same-origin static build assets and a bilingual offline document. API responses and OSM tiles are never cached. On loss of connectivity, the UI announces the state and network actions fail clearly. No stale metrics are presented as live and no write is silently queued.

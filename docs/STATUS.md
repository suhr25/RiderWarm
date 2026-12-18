# Project status

Recorded December 18, 2026. AWS deployment is intentionally on hold at the owner's request.

## Completed GitHub phase

- English/Hindi PWA with Leaflet/OSM map, geolocation handling, nearby listings, detail/source screen, photo contribution form, visit/rating flow, and live-query coverage UI.
- Lambda API with geohash proximity search, token-scoped photo presigns, image/type/size checks, fresh location-stamp validation, atomic photo claims, atomic ratings, visit markers, and paginated live coverage counts.
- CDK application stack and separate main-branch GitHub OIDC access stack. No resources have been deployed.
- Manual-only AWS deployment workflow and automatic verification workflow.
- Resumable real OSM ingestion, original per-state raw responses, seven-character geohashes, node-ID deduplication, source links, data license, and a database loader with a no-AWS dry run.
- A completed seed snapshot with 4,655 real nodes, 36 fully queried states/UTs, and zero failed queries. The original 20,000 to 80,000 estimate was not enforced. Query categories require explicit tags; this dataset does not imply comprehensive real-world availability.
- Setup guide, editable architecture diagram and SVG export, shot-by-shot demo plan, and an honestly marked submission draft.

## Verification evidence

- Production Next.js build passed locally.
- Workspace TypeScript checks passed.
- Nine API/domain tests passed, including geohash-neighbor union, Haversine distance, invalid request rejection, anonymous field filtering, atomic rating behavior, paginated coverage, browser-compatible photo signing, and category filtering before nearest-result limits.
- Three Python ingestion tests passed. The real dataset loader's dry run validates source records without needing AWS credentials.
- Six browser checks passed across desktop and mobile viewports: map initialization, honest disconnected states, attribution, no horizontal overflow, persistent Hindi, contribution photo gating, modal behavior, and no fabricated coverage totals.
- Dependency installation/audit reported zero vulnerabilities after the approved framework upgrades.
- GitHub verification succeeded on the app/test commit and subsequent OIDC-infrastructure commit. New commits trigger the same checks; consult the [Actions page](https://github.com/suhr25/RiderWarm/actions) for their actual status.

Tests use clearly labeled, isolated fixtures. They never create application listings, production data, testimonials, usage numbers, or seed entries. Browser viewport emulation is not real-phone verification.

## Pending AWS and release phase

Owner-configured AWS access and budget; CDK bootstrap and deployment; repository connection for Amplify; actual seed loading into DynamoDB; live API and cross-origin photo-upload verification; HTTPS/PWA testing on a real phone; independent human Hindi review; camera/location checks on the target phone; app install/offline checks; public demo recording and upload; completed submission links; and the final v1.0 release tag.

Shopkeeper claims, content moderation, photo EXIF stripping, reporting/deletion workflows, stronger abuse controls, notifications, and guaranteed route-based short detours remain limitations or future work. The app does not claim them as completed features.

# Setup and operations

Live app: https://main.d2d7anductdaye.amplifyapp.com

Live API: https://o4ocw49wne.execute-api.ap-south-1.amazonaws.com

Regional services run in ap-south-1. RiderWarmBackend is the deployed recovery stack, reusing the populated riderwarm table retained from the initial full-stack attempt. The original 4,655 seed records and 3,018 additional sourced Brookefield-region records are loaded, totaling 7,673 at verification. Local enrichment includes unknown-hours candidates and mapped areas, with clear source/access caveats. See BROOKEFIELD_COVERAGE.md for before/after checks.

The first RiderWarm stack rolled back when AWS required account verification before creating the photo CloudFront distribution. Retained data resources were preserved. Do not delete or recreate the populated table. AWS_VERIFICATION.md contains the exact error and prepared Support request. The owner asked to leave that request prepared rather than send it.

Photo contributions and presigns return HTTP 503 while photo delivery is unavailable. GET /status reports photo_uploads: false, and the form explains the limitation and disables submission. Discovery, map-area search, details, OSM source links, live coverage and navigation remain available.

## Local app

Use Node.js 22 or newer and Python 3.10 or newer. Copy apps/web/.env.example to apps/web/.env.local and set NEXT_PUBLIC_API_URL to the deployed API. The environment file is ignored by Git.

```sh
npm ci
npm run dev
# Production static preview:
npm run build
npm run start -w @riderwarm/web -- --port 3107
```

Next.js exports static files to apps/web/out. Amplify and scripts/serve-local.mjs set security headers; the service worker uses no-cache. Riders can use GPS or pan the map and Search this area. Map-area distances are labeled from the selected center. Manual searches never supply a contribution's device geolocation stamp.

## Source data

```sh
python infra/seed/ingest_osm.py --states Delhi Haryana Maharashtra
python -m unittest discover -s infra/seed -p 'test_*.py'
python infra/seed/ingest_osm.py
python infra/seed/ingest_osm.py --cached-only
```

The standard-library fetcher runs categories serially with pauses, backoff and per-state checkpoints. All 36 raw state responses, the seed JSON and ingestion report are checked in. Missing boundaries are errors. There is no minimum count or generated fallback. The default Asia mirror refreshes from regional extracts; inspect source timestamps when refreshing.

## AWS updates

Sign in using the AWS CLI browser flow. Do not commit credentials or pass long-lived secrets in command arguments.

```sh
aws login --profile riderwarm --region ap-south-1
aws sts get-caller-identity --profile riderwarm
# Set AWS_PROFILE=riderwarm and AWS_REGION=ap-south-1 in your shell.
cd infra/cdk
npx cdk --app "npx tsx backend.ts" --output ../../.tools/cdk-backend deploy RiderWarmBackend -c hosting=true --profile riderwarm --outputs-file ../../backend-outputs.json --require-approval broadening
```

From the repository root set OUTPUTS_FILE=backend-outputs.json, AWS_PROFILE=riderwarm and AWS_REGION=ap-south-1, then run:

```sh
node scripts/deploy-web.mjs
```

The helper builds with the real API endpoint, packages the contents of apps/web/out, calls Amplify CreateDeployment, uploads the ZIP to its presigned URL, and starts deployment. Output files and the ZIP are ignored by Git. No GitHub credential is transferred to AWS.

```sh
python -m pip install -r infra/seed/requirements.txt
python infra/seed/load_dynamo.py --dry-run
python infra/seed/load_dynamo.py --profile riderwarm --region ap-south-1
```

The SDK CRT extra supports AWS CLI login sessions. The loader skips existing records, preserving ratings. Run one loader at a time. Batches contain at most 25 writes and retry unprocessed operations.

## Completing photo delivery

Obtain CloudFront account verification through AWS Support first. The full target stack remains infra/cdk/app.ts. Pass -c existingTableName=riderwarm to reuse the populated table. Resolve the failed original CloudFormation stack's metadata before retrying, preserving retained data resources. Review its changeset. After the full stack succeeds, build against its API outputs and verify a genuine camera/GPS contribution before describing photo contributions as working.

## CI and release

Verification runs on pushes and pull requests. The deployment workflow is manual-only and targets the full stack; keep it unused while CloudFront account verification is blocked. Its repository variables are AWS_REGION and AWS_DEPLOY_ROLE_ARN. Optional GitHub OIDC access is defined in infra/cdk/github-oidc.ts but has not been deployed. Its trust is restricted to this repository's main branch. No repository connection token is needed for static artifact deployment.

Run type checks, API tests, Python tests, production build and formatting checks before release. Browser CI explicitly uses an unconfigured API to avoid production writes. Live checks must remain read-only unless an actual rider is recording a real visit or contribution. The phone checks, independent Hindi review, install/offline checks, real video and final v1.0 release tag remain pending.

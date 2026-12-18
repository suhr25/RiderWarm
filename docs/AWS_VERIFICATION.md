# AWS CloudFront account verification

The AWS account is signed in and the regional Lambda/API Gateway/DynamoDB backend is deployed. Direct CloudFront distribution creation was rejected by AWS account verification. This is an AWS account restriction, not a missing deployment permission in the application role.

AWS returned:

> Your account must be verified before you can add new CloudFront resources. To verify your account, please contact AWS Support and include this error message.

Service: CloudFront. HTTP status: 403. Request ID: `b7d606c0-209f-45e5-a54a-e81eda91c4c3`.

## Prepared support request

Subject: Verify CloudFront access for RiderWarm photo delivery

Please verify this AWS account for CloudFront distribution creation. I am deploying RiderWarm, a free application for delivery riders in India to find real OpenStreetMap-sourced rest locations. CloudFront will cache rider-contributed photos stored in a private S3 bucket using origin access control. Creating the distribution returns: “Your account must be verified before you can add new CloudFront resources.” The CloudFront request ID is b7d606c0-209f-45e5-a54a-e81eda91c4c3. Please advise whether any account-verification information is required.

Send this through the signed-in account's [AWS Support Center](https://console.aws.amazon.com/support/home#/). Do not post passwords, access keys, identity documents, or billing information in this repository.

Until photo delivery is operational, the API reports `photo_uploads: false` and rejects photo presigns and contributions with HTTP 503. The UI states this limitation and disables submission. Existing OSM discovery, source links, coverage, and navigation use the live DynamoDB-backed API.

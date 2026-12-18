import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import * as amplify from 'aws-cdk-lib/aws-amplify';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as path from 'node:path';

// Recovery deployment for an account whose CloudFront access needs AWS verification.
// The retained table was created by app.ts and is reused without deleting any data.
const app = new cdk.App();
const stack = new cdk.Stack(app, 'RiderWarmBackend', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-south-1',
  },
});
const table = dynamodb.Table.fromTableAttributes(stack, 'RetainedTable', {
  tableName: app.node.tryGetContext('existingTableName') || 'riderwarm',
  globalIndexes: ['GSI1'],
});
const web = app.node.tryGetContext('hosting')
  ? new amplify.CfnApp(stack, 'Web', {
      name: 'RiderWarm',
      platform: 'WEB',
      customHeaders:
        'customHeaders:\n  - pattern: "**/*"\n    headers:\n      - key: X-Content-Type-Options\n        value: nosniff\n      - key: Referrer-Policy\n        value: strict-origin-when-cross-origin\n      - key: Permissions-Policy\n        value: "geolocation=(self), camera=(self), microphone=()"\n  - pattern: /sw.js\n    headers:\n      - key: Cache-Control\n        value: no-cache\n',
    })
  : undefined;
const webOrigin = web ? `https://main.${web.attrDefaultDomain}` : undefined;
const logGroup = new logs.LogGroup(stack, 'ApiLogs', {
  retention: logs.RetentionDays.ONE_WEEK,
  removalPolicy: cdk.RemovalPolicy.DESTROY,
});
const handler = new NodejsFunction(stack, 'ApiHandler', {
  runtime: lambda.Runtime.NODEJS_22_X,
  entry: path.join(__dirname, '../../services/api/src/handler.ts'),
  handler: 'handler',
  timeout: cdk.Duration.seconds(29),
  memorySize: 512,
  logGroup,
  environment: { TABLE_NAME: table.tableName, PHOTO_BUCKET: '', PHOTO_DOMAIN: '' },
  bundling: { minify: true, sourceMap: true, externalModules: [] },
});
table.grantReadWriteData(handler);
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3107',
  'http://127.0.0.1:3107',
  ...(webOrigin ? [webOrigin] : []),
  ...(app.node.tryGetContext('webOrigin') ? [app.node.tryGetContext('webOrigin')] : []),
];
const api = new apigw.HttpApi(stack, 'HttpApi', {
  apiName: 'riderwarm-backend',
  corsPreflight: {
    allowOrigins: allowedOrigins,
    allowMethods: [
      apigw.CorsHttpMethod.GET,
      apigw.CorsHttpMethod.POST,
      apigw.CorsHttpMethod.OPTIONS,
    ],
    allowHeaders: ['content-type', 'authorization'],
    maxAge: cdk.Duration.hours(1),
  },
});
api.addRoutes({
  path: '/{proxy+}',
  methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST],
  integration: new HttpLambdaIntegration('Api', handler),
});
const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
stage.defaultRouteSettings = { throttlingRateLimit: 20, throttlingBurstLimit: 40 };
const accessLogs = new logs.LogGroup(stack, 'AccessLogs', {
  retention: logs.RetentionDays.ONE_WEEK,
  removalPolicy: cdk.RemovalPolicy.DESTROY,
});
stage.accessLogSettings = {
  destinationArn: accessLogs.logGroupArn,
  format: JSON.stringify({
    requestId: '$context.requestId',
    route: '$context.routeKey',
    status: '$context.status',
    latency: '$context.responseLatency',
  }),
};
new cdk.CfnOutput(stack, 'ApiUrl', { value: api.apiEndpoint });
new cdk.CfnOutput(stack, 'TableName', { value: table.tableName });
if (web && webOrigin) {
  new amplify.CfnBranch(stack, 'Main', {
    appId: web.attrAppId,
    branchName: 'main',
    framework: 'Next.js - SSG',
    stage: 'PRODUCTION',
    enableAutoBuild: false,
    environmentVariables: [{ name: 'NEXT_PUBLIC_API_URL', value: api.apiEndpoint }],
  });
  new cdk.CfnOutput(stack, 'AmplifyAppId', { value: web.attrAppId });
  new cdk.CfnOutput(stack, 'WebUrl', { value: webOrigin });
}

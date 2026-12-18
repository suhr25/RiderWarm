import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as amplify from 'aws-cdk-lib/aws-amplify';

import * as path from 'node:path';
class RiderWarm extends cdk.Stack {
  constructor(scope: Construct, id: string, props: cdk.StackProps) {
    super(scope, id, props);
    const table = this.node.tryGetContext('existingTableName')
      ? dynamodb.Table.fromTableAttributes(this, 'RetainedTable', {
          tableName: this.node.tryGetContext('existingTableName'),
          globalIndexes: ['GSI1'],
        })
      : new dynamodb.Table(this, 'Shelters', {
          tableName: 'riderwarm',
          partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
          sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
          billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
          pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
          removalPolicy: cdk.RemovalPolicy.RETAIN,
        });
    if (table instanceof dynamodb.Table)
      table.addGlobalSecondaryIndex({
        indexName: 'GSI1',
        partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
        sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
        projectionType: dynamodb.ProjectionType.INCLUDE,
        nonKeyAttributes: [
          'source',
          'osm_id',
          'lat',
          'lng',
          'name_en',
          'name_hi',
          'type',
          'verified',
          'rating_sum',
          'rating_count',
          'photo_url',
          'created_at',
          'opening_hours',
          'address',
          'state',
          'description',
        ],
      });
    const frontend = new amplify.CfnApp(this, 'Web', {
      name: 'RiderWarm',
      platform: 'WEB',
      customHeaders:
        'customHeaders:\n  - pattern: "**/*"\n    headers:\n      - key: X-Content-Type-Options\n        value: nosniff\n      - key: Referrer-Policy\n        value: strict-origin-when-cross-origin\n      - key: Permissions-Policy\n        value: "geolocation=(self), camera=(self), microphone=()"\n  - pattern: /sw.js\n    headers:\n      - key: Cache-Control\n        value: no-cache\n',
      buildSpec:
        'version: 1\napplications:\n  - appRoot: apps/web\n    frontend:\n      buildPath: /\n      phases:\n        preBuild:\n          commands:\n            - npm ci\n        build:\n          commands:\n            - npm run build\n      artifacts:\n        baseDirectory: apps/web/out\n        files:\n          - "**/*"\n      cache:\n        paths:\n          - node_modules/**/*\n          - apps/web/.next/cache/**/*\n',
      environmentVariables: [{ name: 'AMPLIFY_MONOREPO_APP_ROOT', value: 'apps/web' }],
    });
    const branch = new amplify.CfnBranch(this, 'Main', {
      appId: frontend.attrAppId,
      branchName: 'main',
      stage: 'PRODUCTION',
      framework: 'Next.js - SSG',
      enableAutoBuild: false,
    });
    const webOrigin = `https://main.${frontend.attrDefaultDomain}`;
    const originsAllowed = [
      webOrigin,
      ...(this.node.tryGetContext('webOrigin') ? [this.node.tryGetContext('webOrigin')] : []),
      ...(this.node.tryGetContext('localDev')
        ? ['http://localhost:3000', 'http://localhost:3107', 'http://127.0.0.1:3107']
        : []),
    ];
    const bucket = new s3.Bucket(this, 'Photos', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      cors: [
        {
          allowedOrigins: originsAllowed,
          allowedMethods: [s3.HttpMethods.PUT],
          allowedHeaders: ['Content-Type', 'Content-Length', 'x-amz-*'],
          maxAge: 300,
        },
      ],
    });
    const cdn = new cloudfront.Distribution(this, 'PhotoCDN', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      comment: 'RiderWarm community photos',
    });
    const logGroup = new logs.LogGroup(this, 'ApiLogs', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    const handler = new NodejsFunction(this, 'ApiHandler', {
      runtime: lambda.Runtime.NODEJS_22_X,
      entry: path.join(__dirname, '../../services/api/src/handler.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(29),
      memorySize: 512,
      logGroup,
      environment: {
        TABLE_NAME: table.tableName,
        PHOTO_BUCKET: bucket.bucketName,
        PHOTO_DOMAIN: cdn.distributionDomainName,
      },
      bundling: { minify: true, sourceMap: true, externalModules: [] },
    });
    table.grantReadWriteData(handler);
    bucket.grantRead(handler, 'contributions/*');
    bucket.grantPut(handler, 'contributions/*');
    const api = new apigw.HttpApi(this, 'HttpApi', {
      apiName: 'riderwarm',
      corsPreflight: {
        allowOrigins: originsAllowed,
        allowMethods: [
          apigw.CorsHttpMethod.GET,
          apigw.CorsHttpMethod.POST,
          apigw.CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ['content-type', 'authorization'],
        maxAge: cdk.Duration.hours(1),
      },
    });
    const integration = new HttpLambdaIntegration('Lambda', handler);
    api.addRoutes({
      path: '/{proxy+}',
      methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST],
      integration,
    });
    const stage = api.defaultStage!.node.defaultChild as apigw.CfnStage;
    stage.defaultRouteSettings = { throttlingBurstLimit: 40, throttlingRateLimit: 20 };
    const accessLogs = new logs.LogGroup(this, 'AccessLogs', {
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
    branch.environmentVariables = [{ name: 'NEXT_PUBLIC_API_URL', value: api.apiEndpoint }];
    new cognito.UserPool(this, 'Shopkeepers', {
      userPoolName: 'riderwarm-shopkeepers',
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    new cdk.CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new cdk.CfnOutput(this, 'WebUrl', { value: webOrigin });
    new cdk.CfnOutput(this, 'AmplifyAppId', { value: frontend.attrAppId });
    new cdk.CfnOutput(this, 'TableName', { value: table.tableName });
    new cdk.CfnOutput(this, 'PhotoDomain', { value: cdn.distributionDomainName });
  }
}
const app = new cdk.App();
new RiderWarm(app, 'RiderWarm', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-south-1',
  },
});

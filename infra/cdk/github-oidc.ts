import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';

// Optional one-time CI access stack. Deploy locally using the owner's AWS profile.
// This file does not run when the application stack is synthesized.
const app = new cdk.App();
const stack = new cdk.Stack(app, 'RiderWarmGitHubAccess', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'ap-south-1',
  },
});
const existingProvider = app.node.tryGetContext('oidcProviderArn');
const provider = existingProvider
  ? iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      stack,
      'GitHubProvider',
      existingProvider,
    )
  : new iam.OpenIdConnectProvider(stack, 'GitHubProvider', {
      url: 'https://token.actions.githubusercontent.com',
      clientIds: ['sts.amazonaws.com'],
    });
const repo = app.node.tryGetContext('githubRepository') || 'suhr25/RiderWarm';
const qualifier = app.node.tryGetContext('bootstrapQualifier') || 'hnb659fds';
const role = new iam.Role(stack, 'DeployRole', {
  description: 'RiderWarm manual deployment from GitHub main using short-lived OIDC credentials',
  assumedBy: new iam.OpenIdConnectPrincipal(provider, {
    StringEquals: {
      'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
      'token.actions.githubusercontent.com:sub': `repo:${repo}:ref:refs/heads/main`,
    },
  }),
  maxSessionDuration: cdk.Duration.hours(1),
});
role.addToPolicy(
  new iam.PolicyStatement({
    actions: ['sts:AssumeRole'],
    resources: ['deploy', 'lookup', 'file-publishing', 'image-publishing'].map(
      (kind) =>
        `arn:${stack.partition}:iam::${stack.account}:role/cdk-${qualifier}-${kind}-role-${stack.account}-${stack.region}`,
    ),
  }),
);
role.addToPolicy(
  new iam.PolicyStatement({
    actions: ['ssm:GetParameter'],
    resources: [
      `arn:${stack.partition}:ssm:${stack.region}:${stack.account}:parameter/cdk-bootstrap/${qualifier}/version`,
    ],
  }),
);
role.addToPolicy(
  new iam.PolicyStatement({
    actions: ['cloudformation:DescribeStacks'],
    resources: [
      `arn:${stack.partition}:cloudformation:${stack.region}:${stack.account}:stack/RiderWarm/*`,
    ],
  }),
);
role.addToPolicy(
  new iam.PolicyStatement({
    actions: ['amplify:CreateDeployment', 'amplify:StartDeployment', 'amplify:GetJob'],
    resources: [`arn:${stack.partition}:amplify:${stack.region}:${stack.account}:apps/*`],
  }),
);
new cdk.CfnOutput(stack, 'GitHubDeployRoleArn', { value: role.roleArn });

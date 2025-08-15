#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { CognitoStack } from './cognito-stack';

const app = new cdk.App();

// Environment configuration
const environments = {
  dev: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
    domainPrefix: 'usp-dev',
    callbackUrls: [
      'http://localhost:3000/auth/callback',
      'https://dev.universalstamps.io/auth/callback',
    ],
    logoutUrls: [
      'http://localhost:3000/logout',
      'https://dev.universalstamps.io/logout',
    ],
  },
  staging: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
    domainPrefix: 'usp-staging',
    callbackUrls: [
      'https://staging.universalstamps.io/auth/callback',
    ],
    logoutUrls: [
      'https://staging.universalstamps.io/logout',
    ],
  },
  prod: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-1',
    domainPrefix: 'usp-prod',
    callbackUrls: [
      'https://app.universalstamps.io/auth/callback',
    ],
    logoutUrls: [
      'https://app.universalstamps.io/logout',
    ],
  },
};

// Deploy stack for the specified environment
const environment = (process.env.DEPLOY_ENV || 'dev') as keyof typeof environments;
const envConfig = environments[environment];

new CognitoStack(app, `UspCognitoStack-${environment}`, {
  env: {
    account: envConfig.account,
    region: envConfig.region,
  },
  environment,
  domainPrefix: envConfig.domainPrefix,
  callbackUrls: envConfig.callbackUrls,
  logoutUrls: envConfig.logoutUrls,
  description: `USP Cognito Stack for ${environment} environment`,
});

app.synth();
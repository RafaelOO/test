import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface CognitoStackProps extends cdk.StackProps {
  environment: 'dev' | 'staging' | 'prod';
  domainPrefix: string;
  callbackUrls: string[];
  logoutUrls: string[];
}

export class CognitoStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly userPoolDomain: cognito.UserPoolDomain;

  constructor(scope: Construct, id: string, props: CognitoStackProps) {
    super(scope, id, props);

    // Custom attributes for USP users
    const customAttributes = {
      role: new cognito.StringAttribute({
        mutable: false, // immutable as per requirements
      }),
      plan: new cognito.StringAttribute({
        mutable: true, // mutable as per requirements
      }),
    };

    // Create User Pool with requirements from 4.1.1
    this.userPool = new cognito.UserPool(this, 'UspUserPool', {
      userPoolName: 'usp-users',
      
      // Self sign-up configuration
      selfSignUpEnabled: true,
      
      // Email configuration
      signInAliases: {
        email: true,
        username: false, // Only email sign-in
      },
      
      // Auto verification
      autoVerify: {
        email: true,
      },
      
      // Standard attributes
      standardAttributes: {
        email: {
          required: true,
          mutable: true,
        },
        givenName: {
          required: true,
          mutable: true,
        },
        familyName: {
          required: false,
          mutable: true,
        },
      },
      
      // Custom attributes
      customAttributes,
      
      // Password policy as per requirements 4.1.1
      passwordPolicy: {
        minLength: 12,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
        tempPasswordValidity: cdk.Duration.days(7),
      },
      
      // MFA Configuration - OPTIONAL with SOFTWARE_TOKEN_MFA
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: {
        sms: false,
        otp: true, // SOFTWARE_TOKEN_MFA
      },
      
      // Account recovery via verified email
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      
      // Advanced security features
      advancedSecurityMode: cognito.AdvancedSecurityMode.ENFORCED,
      
      // User invitation configuration
      userInvitation: {
        emailSubject: 'Welcome to Universal Stamps Protocol',
        emailBody: 'Hello {username}, you have been invited to join USP. Your temporary password is {####}',
        smsMessage: 'Welcome to USP! Your username is {username} and temporary password is {####}',
      },
      
      // Email settings
      email: cognito.UserPoolEmail.withCognito('noreply@universalstamps.io'),
      
      // Deletion protection for production
      deletionProtection: props.environment === 'prod',
      
      // Device tracking
      deviceTracking: {
        challengeRequiredOnNewDevice: true,
        deviceOnlyRememberedOnUserPrompt: false,
      },
      
      // Lambda triggers (placeholders for future implementation)
      lambdaTriggers: {
        // preSignUp: preSignUpLambda,
        // postConfirmation: postConfirmationLambda,
      },
    });

    // App Client Configuration as per requirements 4.1.2
    this.userPoolClient = new cognito.UserPoolClient(this, 'UspWebClient', {
      userPool: this.userPool,
      userPoolClientName: 'usp-web-client',
      
      // No client secret for SPA
      generateSecret: false,
      
      // OAuth flows
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
          implicitCodeGrant: true,
        },
        scopes: [
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.PROFILE,
        ],
        callbackUrls: props.callbackUrls,
        logoutUrls: props.logoutUrls,
      },
      
      // Supported identity providers
      supportedIdentityProviders: [
        cognito.UserPoolClientIdentityProvider.COGNITO,
        // Additional providers will be added later:
        // cognito.UserPoolClientIdentityProvider.GOOGLE,
        // cognito.UserPoolClientIdentityProvider.GITHUB,
      ],
      
      // Token validity
      idTokenValidity: cdk.Duration.hours(1),
      accessTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
      
      // Prevent user existence errors
      preventUserExistenceErrors: true,
      
      // Read/write attributes
      readAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({
          email: true,
          emailVerified: true,
          givenName: true,
          familyName: true,
        })
        .withCustomAttributes('role', 'plan'),
      
      writeAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({
          email: true,
          givenName: true,
          familyName: true,
        })
        .withCustomAttributes('plan'), // role is immutable
      
      // Auth flows
      authFlows: {
        adminUserPassword: true,
        custom: false,
        userPassword: true,
        userSrp: true,
      },
    });

    // User Pool Domain
    this.userPoolDomain = new cognito.UserPoolDomain(this, 'UspUserPoolDomain', {
      userPool: this.userPool,
      cognitoDomain: {
        domainPrefix: props.domainPrefix,
      },
    });

    // Identity Pool for AWS resource access (if needed)
    const identityPool = new cognito.CfnIdentityPool(this, 'UspIdentityPool', {
      allowUnauthenticatedIdentities: false,
      cognitoIdentityProviders: [{
        clientId: this.userPoolClient.userPoolClientId,
        providerName: this.userPool.userPoolProviderName,
      }],
      identityPoolName: 'usp-identity-pool',
    });

    // IAM roles for authenticated users
    const authenticatedRole = new iam.Role(this, 'CognitoAuthenticatedRole', {
      assumedBy: new iam.FederatedPrincipal('cognito-identity.amazonaws.com', {
        StringEquals: {
          'cognito-identity.amazonaws.com:aud': identityPool.ref,
        },
        'ForAnyValue:StringLike': {
          'cognito-identity.amazonaws.com:amr': 'authenticated',
        },
      }),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonCognitoPowerUser'),
      ],
      inlinePolicies: {
        UspUserPolicy: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                's3:GetObject',
                's3:PutObject',
              ],
              resources: [
                `arn:aws:s3:::usp-${props.environment}-storage/*`,
              ],
            }),
          ],
        }),
      },
    });

    // Attach roles to identity pool
    new cognito.CfnIdentityPoolRoleAttachment(this, 'IdentityPoolRoleAttachment', {
      identityPoolId: identityPool.ref,
      roles: {
        authenticated: authenticatedRole.roleArn,
      },
    });

    // CloudFormation outputs
    new cdk.CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      description: 'Cognito User Pool ID',
      exportName: `UspUserPoolId-${props.environment}`,
    });

    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
      exportName: `UspUserPoolClientId-${props.environment}`,
    });

    new cdk.CfnOutput(this, 'UserPoolDomain', {
      value: `https://${this.userPoolDomain.domainName}.auth.${this.region}.amazoncognito.com`,
      description: 'Cognito User Pool Domain',
      exportName: `UspUserPoolDomain-${props.environment}`,
    });

    new cdk.CfnOutput(this, 'IdentityPoolId', {
      value: identityPool.ref,
      description: 'Cognito Identity Pool ID',
      exportName: `UspIdentityPoolId-${props.environment}`,
    });

    // Tags
    cdk.Tags.of(this).add('Project', 'UniversalStampsProtocol');
    cdk.Tags.of(this).add('Environment', props.environment);
    cdk.Tags.of(this).add('Component', 'Authentication');
  }
}
# AWS Cognito Infrastructure for Universal Stamps Protocol

This directory contains the AWS CDK infrastructure code for setting up AWS Cognito User Pool and Identity Pool for the Universal Stamps Protocol (USP) authentication system.

## Overview

The Cognito infrastructure provides:

- **User Pool**: Manages user registration, authentication, and user profiles
- **User Pool Client**: Handles OAuth flows for web applications
- **Identity Pool**: Provides AWS credentials for authenticated users
- **Custom Attributes**: Stores USP-specific user data (role and plan)
- **Security Features**: MFA, advanced security, password policies

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Web App       │◄──►│   User Pool      │◄──►│  Identity Pool  │
│                 │    │                  │    │                 │
│ - Login/Logout  │    │ - Authentication │    │ - AWS Access    │
│ - User Profile  │    │ - User Storage   │    │ - Temporary     │
│ - OAuth Flows   │    │ - MFA            │    │   Credentials   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Requirements Compliance

This implementation fulfills requirements **4.1.1** and **4.1.2**:

### 4.1.1 User Pool Configuration
- ✅ User Pool Name: `usp-users`
- ✅ Region: `us-east-1`
- ✅ Password Policy: 12+ chars, uppercase, lowercase, numbers, symbols
- ✅ MFA: OPTIONAL with SOFTWARE_TOKEN_MFA
- ✅ Custom attributes: `role` (immutable), `plan` (mutable)
- ✅ Email verification enabled
- ✅ Recovery via `verified_email`

### 4.1.2 App Client Configuration
- ✅ Client Name: `usp-web-client`
- ✅ No client secret (SPA compatible)
- ✅ OAuth flows: authorization_code, implicit
- ✅ OAuth scopes: email, openid, profile
- ✅ Callback/Logout URLs configured per environment
- ✅ Identity providers: COGNITO (extensible for Google, GitHub, SAML)

## Project Structure

```
cognito/
├── README.md                 # This file
├── package.json             # Dependencies and scripts
├── tsconfig.json            # TypeScript configuration
├── cdk.json                 # CDK configuration
├── jest.config.js           # Test configuration
├── app.ts                   # CDK application entry point
├── cognito-stack.ts         # Main Cognito stack
├── cognito-stack.test.ts    # Infrastructure tests
├── test-setup.ts            # Test setup utilities
├── .env.example             # Environment variables template
└── scripts/
    └── deploy.sh            # Deployment script
```

## Quick Start

### Prerequisites

1. **AWS CLI** configured with appropriate credentials
2. **AWS CDK** v2 installed globally: `npm install -g aws-cdk`
3. **Node.js** 18+ and npm

### Installation

```bash
cd packages/api/infrastructure/cognito
npm install
```

### Configuration

1. Copy environment template:
   ```bash
   cp .env.example .env
   ```

2. Update `.env` with your AWS account details:
   ```env
   AWS_ACCOUNT_ID=123456789012
   AWS_REGION=us-east-1
   DEPLOY_ENV=dev
   ```

### Deployment

#### Development Environment
```bash
# Quick deployment
npm run deploy:dev

# Or using the deployment script
./scripts/deploy.sh dev
```

#### Staging Environment
```bash
npm run deploy:staging
```

#### Production Environment
```bash
# Production requires manual approval
npm run deploy:prod

# Or with the interactive script
./scripts/deploy.sh prod
```

### Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### Validation

```bash
# Validate CDK templates
npm run validate

# Show deployment differences
npm run diff:dev
```

## Environment Configuration

### Development
- **Domain**: `usp-dev`
- **Callback URLs**: `http://localhost:3000/auth/callback`, `https://dev.universalstamps.io/auth/callback`
- **Logout URLs**: `http://localhost:3000/logout`, `https://dev.universalstamps.io/logout`
- **Deletion Protection**: Disabled

### Staging
- **Domain**: `usp-staging`
- **Callback URLs**: `https://staging.universalstamps.io/auth/callback`
- **Logout URLs**: `https://staging.universalstamps.io/logout`
- **Deletion Protection**: Disabled

### Production
- **Domain**: `usp-prod`
- **Callback URLs**: `https://app.universalstamps.io/auth/callback`
- **Logout URLs**: `https://app.universalstamps.io/logout`
- **Deletion Protection**: Enabled

## Configuration API

The `cognito.config.ts` module provides a TypeScript configuration interface:

```typescript
import { getCognitoConfig, validateCognitoConfig } from './cognito.config';

// Get environment-specific configuration
const config = getCognitoConfig();

// Validate configuration
const isValid = validateCognitoConfig(config);

// Get OAuth URLs
const urls = getCognitoUrls(config);
console.log(urls.login); // Login URL
console.log(urls.logout); // Logout URL
```

## Custom Attributes

USP defines two custom attributes:

### `custom:role` (Immutable)
- **Purpose**: User's role in the USP system
- **Values**: `admin`, `artist`, `collector`, `viewer`
- **Mutability**: Cannot be changed after creation

### `custom:plan` (Mutable)
- **Purpose**: User's subscription plan
- **Values**: `free`, `basic`, `premium`, `enterprise`
- **Mutability**: Can be updated by the user or admin

## Security Features

### Password Policy
- Minimum 12 characters
- Requires uppercase letters
- Requires lowercase letters
- Requires numbers
- Requires symbols
- Temporary password valid for 7 days

### Multi-Factor Authentication (MFA)
- **Mode**: OPTIONAL (users can enable)
- **Method**: SOFTWARE_TOKEN_MFA (TOTP apps like Google Authenticator)
- **SMS MFA**: Disabled for cost optimization

### Advanced Security
- **Advanced Security Mode**: ENFORCED
- **Risk-based authentication**: Enabled
- **Compromised credentials check**: Enabled
- **Device tracking**: Enabled with challenge on new devices

### Account Recovery
- **Primary method**: Verified email address
- **SMS recovery**: Disabled

## OAuth 2.0 / OpenID Connect

### Supported Flows
- **Authorization Code**: Recommended for server-side apps
- **Implicit**: For single-page applications

### Scopes
- `openid`: Required for OpenID Connect
- `email`: Access to email address
- `profile`: Access to profile information

### Endpoints
After deployment, the following endpoints are available:

```
# Replace {domain} with your domain prefix and {region} with your AWS region
Authorization: https://{domain}.auth.{region}.amazoncognito.com/login
Token: https://{domain}.auth.{region}.amazoncognito.com/oauth2/token
UserInfo: https://{domain}.auth.{region}.amazoncognito.com/oauth2/userInfo
Logout: https://{domain}.auth.{region}.amazoncognito.com/logout
JWKS: https://cognito-idp.{region}.amazonaws.com/{poolId}/.well-known/jwks.json
```

## Monitoring and Logging

### CloudWatch Logs
Cognito automatically creates log groups:
- `/aws/cognito/userpools/{region}_{poolId}/errors`
- `/aws/cognito/userpools/{region}_{poolId}/exports`

### Metrics
Monitor these CloudWatch metrics:
- `SignInSuccesses`
- `SignInFailures`
- `TokenRefreshSuccesses`
- `TokenRefreshFailures`
- `FederationSuccesses`
- `FederationFailures`

## Cost Optimization

### Pricing Factors
- **Monthly Active Users (MAUs)**: First 50,000 are free
- **Advanced Security**: $0.05 per MAU
- **MFA SMS**: $0.10 per SMS (disabled in our config)
- **Email**: $0.25 per 1,000 emails

### Cost-Saving Features
- Email verification using Cognito (not SES)
- Software token MFA (no SMS costs)
- Efficient token validity periods
- Proper session management

## Troubleshooting

### Common Issues

#### 1. Deployment Fails with "DomainPrefix already exists"
**Solution**: Domain prefixes must be globally unique. Update the domain prefix in your configuration.

#### 2. User Pool Client has no read/write attributes
**Cause**: Custom attributes not properly referenced
**Solution**: Ensure custom attributes are created before client attributes are set

#### 3. OAuth callback fails with invalid redirect_uri
**Cause**: Callback URL not in the allowed list
**Solution**: Add the callback URL to `callbackUrls` array in stack configuration

#### 4. MFA setup fails
**Cause**: User doesn't have MFA enabled
**Solution**: MFA is OPTIONAL. Users must enable it in their profile

#### 5. Advanced security blocks legitimate users
**Cause**: Risk-based authentication false positives
**Solution**: Review CloudWatch logs and adjust risk configuration if needed

### Debug Commands

```bash
# Check stack status
aws cloudformation describe-stacks --stack-name UspCognitoStack-dev

# Get User Pool details
aws cognito-idp describe-user-pool --user-pool-id us-east-1_XXXXXXXXX

# Test authentication
aws cognito-idp admin-initiate-auth \
  --user-pool-id us-east-1_XXXXXXXXX \
  --client-id XXXXXXXXXXXXXXXXXXXXXXXXXX \
  --auth-flow ADMIN_NO_SRP_AUTH \
  --auth-parameters USERNAME=test@example.com,PASSWORD=TempPassword123!

# View logs
aws logs describe-log-groups --log-group-name-prefix /aws/cognito
```

## Integration Examples

### React Frontend
```typescript
import { Auth } from 'aws-amplify';

// Configure Amplify
Auth.configure({
  region: config.region,
  userPoolId: config.userPoolId,
  userPoolWebClientId: config.clientId,
  oauth: {
    domain: config.domain,
    scope: config.oauth.scopes,
    redirectSignIn: config.oauth.callbackUrls[0],
    redirectSignOut: config.oauth.logoutUrls[0],
    responseType: config.oauth.responseType,
  },
});

// Sign in
const user = await Auth.signIn(username, password);

// Sign up with custom attributes
await Auth.signUp({
  username: email,
  password: password,
  attributes: {
    email: email,
    given_name: firstName,
    family_name: lastName,
    'custom:role': 'artist',
    'custom:plan': 'free',
  },
});
```

### Node.js Backend
```typescript
import { CognitoJwtVerifier } from 'aws-jwt-verify';

// Create verifier
const verifier = CognitoJwtVerifier.create({
  userPoolId: config.userPoolId,
  tokenUse: 'access',
  clientId: config.clientId,
});

// Verify token
try {
  const payload = await verifier.verify(accessToken);
  console.log('Token is valid. User:', payload.username);
} catch {
  console.log('Token invalid');
}
```

## Contributing

### Running Tests
```bash
# Install dependencies
npm install

# Run unit tests
npm test

# Run integration tests (requires AWS credentials)
npm run test:integration

# Check coverage
npm run test:coverage
```

### Code Style
- Use TypeScript strict mode
- Follow AWS CDK best practices
- Maintain >95% test coverage
- Document all public APIs

### Submitting Changes
1. Create feature branch
2. Add/update tests
3. Ensure all tests pass
4. Update documentation
5. Submit pull request

## Resources

- [AWS Cognito Developer Guide](https://docs.aws.amazon.com/cognito/latest/developerguide/)
- [AWS CDK Cognito Module](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_cognito-readme.html)
- [OAuth 2.0 Specification](https://tools.ietf.org/html/rfc6749)
- [OpenID Connect Specification](https://openid.net/specs/openid-connect-core-1_0.html)
- [TOTP RFC 6238](https://tools.ietf.org/html/rfc6238)

## Support

For issues related to:
- **Infrastructure**: Check CloudFormation stack events
- **Authentication**: Check Cognito CloudWatch logs
- **Integration**: Review AWS Amplify documentation
- **Security**: Contact the security team

---

*Last Updated: Current Date*
*Version: 1.0.0*
*Maintainer: USP DevOps Team*
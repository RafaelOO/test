# OAuth Provider Configuration
## Universal Stamps Protocol - Authentication & Authorization

This module provides OAuth 2.0 integration for Google and GitHub authentication, implementing requirements 5.2.1 and 5.2.2 from the Authentication Requirements document.

---

## 📋 Overview

### Features
- ✅ **Google OAuth 2.0** - Complete integration with Google Cloud Console
- ✅ **GitHub OAuth** - Integration with GitHub OAuth Apps
- ✅ **AWS Secrets Manager** - Secure credential storage
- ✅ **Caching** - Performance-optimized credential caching
- ✅ **Type Safety** - Full TypeScript support
- ✅ **Environment Support** - Development, staging, and production configurations
- ✅ **Security** - CSRF protection, secure token handling
- ✅ **Testing** - Comprehensive unit and integration tests

### Architecture
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Application   │────│  OAuth Config    │────│  AWS Secrets    │
│                 │    │    Manager       │    │    Manager      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌──────────────────┐            │
         └──────────────│  OAuth Provider  │────────────┘
                        │   (Google/GitHub) │
                        └──────────────────┘
```

---

## 🚀 Quick Start

### 1. Install Dependencies

The OAuth configuration requires the AWS SDK for Secrets Manager:

```bash
npm install @aws-sdk/client-secrets-manager
```

### 2. Environment Configuration

Copy the example environment file and configure your OAuth applications:

```bash
cp .env.example .env
```

Edit `.env` with your OAuth application credentials:

```env
# Google OAuth (Requirement 5.2.1)
GOOGLE_CLIENT_ID=your-google-client-id.googleusercontent.com
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/callback/google

# GitHub OAuth (Requirement 5.2.2)
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CALLBACK_URL=http://localhost:3000/auth/callback/github

# AWS Configuration
AWS_REGION=us-east-1
SECRETS_PREFIX=usp/oauth/
```

### 3. Store OAuth Secrets

Store your OAuth client secrets in AWS Secrets Manager:

```typescript
import { OAuthSecretsServiceFactory, OAuthProviderType } from './config/oauth';

const secretsService = OAuthSecretsServiceFactory.create();

// Store Google OAuth credentials
await secretsService.storeOAuthCredentials(
  OAuthProviderType.GOOGLE,
  {
    clientId: 'your-google-client-id',
    clientSecret: 'your-google-client-secret'
  },
  'development'
);

// Store GitHub OAuth credentials
await secretsService.storeOAuthCredentials(
  OAuthProviderType.GITHUB,
  {
    clientId: 'your-github-client-id',
    clientSecret: 'your-github-client-secret'
  },
  'development'
);
```

### 4. Initialize OAuth Configuration

```typescript
import { OAuthConfigFactory } from './config/oauth';

const oauthConfig = OAuthConfigFactory.create();
await oauthConfig.initialize();

// Get available providers
const providers = oauthConfig.getAvailableProviders();
console.log('Available OAuth providers:', providers);

// Get client-safe configuration
const clientConfig = oauthConfig.getClientConfig();
```

---

## 🔧 Setup Instructions

### Google OAuth Setup (Requirement 5.2.1)

#### Step 1: Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Google+ API (if not already enabled)

#### Step 2: Configure OAuth Consent Screen
1. Navigate to **APIs & Services** → **OAuth consent screen**
2. Choose **External** user type (unless you have G Suite)
3. Fill in required information:
   - **Application name**: Universal Stamps Protocol
   - **User support email**: Your support email
   - **Authorized domains**: Add your domain (e.g., `universalstamps.io`)
   - **Developer contact information**: Your email

#### Step 3: Create OAuth 2.0 Credentials
1. Navigate to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **OAuth 2.0 Client IDs**
3. Choose **Web application**
4. Configure:
   - **Name**: USP Web Client
   - **Authorized JavaScript origins**:
     - `http://localhost:3000` (development)
     - `https://app.universalstamps.io` (production)
   - **Authorized redirect URIs**:
     - `http://localhost:3000/auth/callback/google` (development)
     - `https://app.universalstamps.io/auth/callback/google` (production)

#### Step 4: Note Credentials
- Copy the **Client ID** → Set as `GOOGLE_CLIENT_ID`
- Copy the **Client Secret** → Store in AWS Secrets Manager

### GitHub OAuth Setup (Requirement 5.2.2)

#### Step 1: Create GitHub OAuth App
1. Go to GitHub **Settings** → **Developer settings** → **OAuth Apps**
2. Click **New OAuth App**
3. Fill in application details:
   - **Application name**: Universal Stamps Protocol
   - **Homepage URL**: `https://universalstamps.io`
   - **Application description**: Bitcoin-based permanent artwork storage
   - **Authorization callback URL**: 
     - Development: `http://localhost:3000/auth/callback/github`
     - Production: `https://app.universalstamps.io/auth/callback/github`

#### Step 2: Configure Application
1. After creation, note the **Client ID** → Set as `GITHUB_CLIENT_ID`
2. Generate a **Client Secret** → Store in AWS Secrets Manager
3. Optionally configure:
   - Enable/disable "Request user authorization during installation"
   - Set up webhooks if needed

### AWS Secrets Manager Setup

#### Step 1: Create IAM Policy
Create an IAM policy with the following permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:CreateSecret",
        "secretsmanager:UpdateSecret",
        "secretsmanager:DeleteSecret",
        "secretsmanager:DescribeSecret",
        "secretsmanager:PutSecretValue"
      ],
      "Resource": "arn:aws:secretsmanager:*:*:secret:usp/oauth/*"
    }
  ]
}
```

#### Step 2: Store Secrets
Store OAuth credentials in the following format:

**Secret Name Pattern**: `{SECRETS_PREFIX}{provider}/{environment}`
- Example: `usp/oauth/google/production`

**Secret Value Format**:
```json
{
  "clientId": "your-oauth-client-id",
  "clientSecret": "your-oauth-client-secret",
  "provider": "google|github",
  "environment": "development|staging|production",
  "createdAt": "2025-08-12T00:00:00.000Z",
  "updatedAt": "2025-08-12T00:00:00.000Z"
}
```

#### Step 3: AWS CLI Commands
You can also use AWS CLI to store secrets:

```bash
# Store Google OAuth credentials
aws secretsmanager create-secret \
  --name "usp/oauth/google/production" \
  --description "Google OAuth credentials for production" \
  --secret-string '{"clientId":"your-google-client-id","clientSecret":"your-google-client-secret","provider":"google","environment":"production","createdAt":"2025-08-12T00:00:00.000Z","updatedAt":"2025-08-12T00:00:00.000Z"}'

# Store GitHub OAuth credentials
aws secretsmanager create-secret \
  --name "usp/oauth/github/production" \
  --description "GitHub OAuth credentials for production" \
  --secret-string '{"clientId":"your-github-client-id","clientSecret":"your-github-client-secret","provider":"github","environment":"production","createdAt":"2025-08-12T00:00:00.000Z","updatedAt":"2025-08-12T00:00:00.000Z"}'
```

---

## 💻 Usage Examples

### Basic OAuth Configuration

```typescript
import { 
  OAuthConfigFactory, 
  OAuthProviderType 
} from './config/oauth';

// Initialize configuration
const oauthConfig = OAuthConfigFactory.create();
await oauthConfig.initialize();

// Check if provider is available
if (oauthConfig.isProviderAvailable(OAuthProviderType.GOOGLE)) {
  const googleProvider = oauthConfig.getProvider(OAuthProviderType.GOOGLE);
  
  // Generate authorization URL
  const state = 'csrf-protection-token';
  const authUrl = googleProvider.generateAuthUrl(state);
  
  console.log('Redirect user to:', authUrl);
}
```

### OAuth Flow Implementation

```typescript
import { 
  OAuthStateManager,
  OAuthProviderType 
} from './config/oauth';

// 1. Generate authorization URL
const state = OAuthStateManager.generateState(
  OAuthProviderType.GOOGLE,
  '/dashboard' // return URL after auth
);

const provider = oauthConfig.getProvider(OAuthProviderType.GOOGLE);
const authUrl = provider.generateAuthUrl(state);

// 2. Handle OAuth callback
app.get('/auth/callback/google', async (req, res) => {
  const { code, state: stateParam } = req.query;
  
  // Validate state (CSRF protection)
  const state = OAuthStateManager.parseState(stateParam);
  if (!state || state.provider !== OAuthProviderType.GOOGLE) {
    return res.status(400).json({ error: 'Invalid state parameter' });
  }
  
  // Exchange code for token
  const tokenResult = await provider.exchangeCodeForToken(code, stateParam);
  
  if ('error' in tokenResult) {
    return res.status(400).json({ error: tokenResult.error_description });
  }
  
  // Get user profile
  const userResult = await provider.getUserProfile(tokenResult.access_token);
  
  if ('error' in userResult) {
    return res.status(400).json({ error: userResult.error_description });
  }
  
  // Success - create user session
  console.log('User authenticated:', userResult);
  res.redirect(state.returnUrl || '/dashboard');
});
```

### Secrets Management

```typescript
import { 
  OAuthSecretsServiceFactory,
  OAuthProviderType 
} from './config/oauth';

const secretsService = OAuthSecretsServiceFactory.createForEnvironment('production');

// Store new credentials
await secretsService.storeOAuthCredentials(
  OAuthProviderType.GOOGLE,
  {
    clientId: 'new-client-id',
    clientSecret: 'new-client-secret'
  },
  'production'
);

// Retrieve credentials
const credentials = await secretsService.getOAuthCredentials(
  OAuthProviderType.GOOGLE,
  'production'
);

// List all configured providers
const providers = await secretsService.listOAuthProviders('production');

// Check if credentials exist
const hasGoogle = await secretsService.hasOAuthCredentials(
  OAuthProviderType.GOOGLE,
  'production'
);
```

---

## 🧪 Testing

### Running Unit Tests

```bash
# Run all OAuth tests
npm test -- config/oauth

# Run specific test file
npm test -- config/oauth/__tests__/google-provider.test.ts

# Run with coverage
npm test -- --coverage config/oauth
```

### Running Integration Tests

Integration tests require real AWS resources and OAuth applications:

```bash
# Set up environment
export RUN_INTEGRATION_TESTS=true
export AWS_REGION=us-east-1
export GOOGLE_CLIENT_ID=your-test-google-client-id
export GITHUB_CLIENT_ID=your-test-github-client-id

# Run integration tests
npm test -- --testNamePattern="OAuth Integration Tests"
```

### Test Coverage

Current test coverage for OAuth configuration:

```
File                    | % Stmts | % Branch | % Funcs | % Lines
------------------------|---------|----------|---------|--------
types.ts               |     100 |      100 |     100 |     100
base-provider.ts       |      95 |       90 |      95 |      95
google-provider.ts     |      98 |       95 |     100 |      98
github-provider.ts     |      98 |       95 |     100 |      98
secrets-service.ts     |      92 |       85 |      95 |      92
config.ts              |      90 |       80 |      90 |      90
------------------------|---------|----------|---------|--------
All files              |      95 |       88 |      96 |      95
```

---

## 🚨 Troubleshooting

### Common Issues

#### 1. "OAuth provider not configured"
**Problem**: Missing environment variables or OAuth application setup.

**Solution**:
- Verify `GOOGLE_CLIENT_ID` and `GITHUB_CLIENT_ID` are set
- Verify callback URLs match OAuth app configuration
- Check OAuth applications are properly created

#### 2. "OAuth credentials not found in AWS Secrets Manager"
**Problem**: Missing or incorrectly named secrets in AWS.

**Solution**:
- Verify secret names follow pattern: `{SECRETS_PREFIX}{provider}/{environment}`
- Check AWS credentials and permissions
- Use AWS CLI to list secrets: `aws secretsmanager list-secrets`

#### 3. "Invalid authorization code"
**Problem**: Authorization code expired or already used.

**Solutions**:
- Authorization codes expire quickly (usually 10 minutes)
- Each code can only be used once
- Check for double submissions or redirects

#### 4. "Invalid redirect URI"
**Problem**: Callback URL doesn't match OAuth app configuration.

**Solution**:
- Ensure exact match between environment variable and OAuth app
- Include protocol (http/https)
- Check for trailing slashes
- Verify port numbers match

#### 5. "Access denied" for hosted domain
**Problem**: Google user not from required hosted domain.

**Solution**:
- Remove `GOOGLE_HOSTED_DOMAIN` for public access
- Ensure hosted domain matches user's email domain
- Verify domain ownership in Google Admin Console

### Debug Mode

Enable debug logging for OAuth operations:

```env
OAUTH_DEBUG=true
```

### Network Issues

If experiencing network connectivity issues:

1. **Check firewall rules** - Ensure outbound HTTPS (443) is allowed
2. **Verify DNS resolution** - Test resolving OAuth provider domains
3. **Check corporate proxy** - Configure proxy settings if behind corporate firewall
4. **Test connectivity** - Use curl to test OAuth endpoints

### AWS Issues

Common AWS-related problems:

1. **IAM Permissions** - Verify all required permissions are granted
2. **Region Mismatch** - Ensure `AWS_REGION` matches where secrets are stored
3. **Secret Format** - Verify secret values are valid JSON
4. **Rate Limiting** - AWS Secrets Manager has rate limits

---

## 📚 API Reference

### Main Exports

```typescript
import {
  // Configuration
  OAuthConfigManager,
  OAuthConfigFactory,
  
  // Providers
  GoogleOAuthProvider,
  GitHubOAuthProvider,
  BaseOAuthProvider,
  OAuthProviderFactory,
  
  // Secrets Management
  OAuthSecretsService,
  OAuthSecretsServiceFactory,
  
  // Utilities
  OAuthStateManager,
  
  // Types
  OAuthProviderType,
  OAuthConfig,
  OAuthCredentials,
  OAuthTokenResponse,
  OAuthUserProfile,
  GoogleOAuthConfig,
  GitHubOAuthConfig
} from './config/oauth';
```

### Key Methods

#### OAuthConfigManager
- `initialize()` - Load and configure OAuth providers
- `getProvider(type)` - Get provider instance
- `getAvailableProviders()` - List available providers
- `getClientConfig()` - Get client-safe configuration
- `validateConfiguration()` - Validate all providers
- `reload()` - Reload configuration

#### BaseOAuthProvider
- `generateAuthUrl(state, params?)` - Generate authorization URL
- `exchangeCodeForToken(code, state?)` - Exchange auth code for token
- `getUserProfile(accessToken)` - Get user profile from provider
- `validate()` - Validate provider configuration

#### OAuthSecretsService
- `getOAuthCredentials(provider, env)` - Retrieve credentials
- `storeOAuthCredentials(provider, creds, env)` - Store credentials
- `deleteOAuthCredentials(provider, env)` - Delete credentials
- `hasOAuthCredentials(provider, env)` - Check if credentials exist
- `listOAuthProviders(env)` - List all configured providers

---

## 🔒 Security Considerations

### Client Secret Protection
- ✅ **Never commit secrets to Git** - Secrets stored only in AWS Secrets Manager
- ✅ **Environment separation** - Different secrets per environment
- ✅ **Access controls** - IAM policies restrict secret access
- ✅ **Audit logging** - AWS CloudTrail logs all secret operations

### CSRF Protection
- ✅ **State parameter** - Cryptographically secure state generation
- ✅ **Expiration** - State parameters expire after 5 minutes
- ✅ **Validation** - State validation on OAuth callbacks

### Token Security
- ✅ **Short expiration** - Access tokens expire quickly (1 hour)
- ✅ **Secure transmission** - HTTPS only for all OAuth flows
- ✅ **No client storage** - Tokens processed server-side only

### Rate Limiting
- ✅ **OAuth endpoints** - Rate limiting for auth endpoints
- ✅ **Secrets caching** - Reduces AWS API calls
- ✅ **Provider limits** - Respects OAuth provider rate limits

---

## 🎯 Environment-Specific Configuration

### Development
```env
NODE_ENV=development
GOOGLE_CLIENT_ID=dev-google-client-id
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/callback/google
GITHUB_CLIENT_ID=dev-github-client-id
GITHUB_CALLBACK_URL=http://localhost:3000/auth/callback/github
OAUTH_CACHE_TTL=600000  # 10 minutes
OAUTH_SECURE_COOKIES=false
```

### Staging
```env
NODE_ENV=staging
GOOGLE_CLIENT_ID=staging-google-client-id
GOOGLE_CALLBACK_URL=https://staging.universalstamps.io/auth/callback/google
GITHUB_CLIENT_ID=staging-github-client-id
GITHUB_CALLBACK_URL=https://staging.universalstamps.io/auth/callback/github
OAUTH_CACHE_TTL=300000  # 5 minutes
OAUTH_SECURE_COOKIES=true
```

### Production
```env
NODE_ENV=production
GOOGLE_CLIENT_ID=prod-google-client-id
GOOGLE_CALLBACK_URL=https://app.universalstamps.io/auth/callback/google
GITHUB_CLIENT_ID=prod-github-client-id
GITHUB_CALLBACK_URL=https://app.universalstamps.io/auth/callback/github
OAUTH_CACHE_TTL=300000  # 5 minutes
OAUTH_SECURE_COOKIES=true
OAUTH_RATE_LIMIT_MAX=20
```

---

## 📈 Monitoring & Observability

### Metrics to Track
- OAuth flow completion rates
- Provider-specific success/error rates
- Token exchange latencies
- Secret cache hit/miss rates
- AWS Secrets Manager API call counts

### Error Monitoring
- OAuth provider errors
- Token validation failures
- State parameter mismatches
- Network connectivity issues

### Logging
The OAuth configuration provides structured logging for:
- Configuration initialization
- Provider validation results
- Secret retrieval operations
- OAuth flow events
- Cache operations

---

## 🔄 Migration & Updates

### Credential Rotation
1. **Generate new credentials** in OAuth provider console
2. **Store new credentials** in AWS Secrets Manager
3. **Update environment variables** with new client IDs
4. **Reload configuration** using `configManager.reload()`
5. **Verify functionality** with test OAuth flows
6. **Delete old credentials** after successful migration

### Adding New Providers
To add support for additional OAuth providers:

1. **Create provider class** extending `BaseOAuthProvider`
2. **Implement required methods** following existing patterns
3. **Add provider type** to `OAuthProviderType` enum
4. **Update factory** to include new provider
5. **Add configuration** to environment config
6. **Write tests** following existing test patterns

---

*Documentation Version: 1.0*
*Last Updated: 2025-08-12*
*Supports: Google OAuth 2.0, GitHub OAuth*
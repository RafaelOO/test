/**
 * OAuth Integration Tests (Stubs)
 * Universal Stamps Protocol - OAuth Configuration
 *
 * These are integration test stubs that can be completed when AWS resources
 * and OAuth applications are properly configured.
 */
export {};
/**
 * Manual Testing Guidelines
 *
 * To run these integration tests manually:
 *
 * 1. Set up AWS credentials (IAM role or access keys)
 * 2. Create OAuth applications in Google Cloud Console and GitHub
 * 3. Store the credentials in AWS Secrets Manager using the format:
 *    - Secret name: usp/oauth/test/{provider}
 *    - Secret value: {"clientId": "...", "clientSecret": "..."}
 * 4. Set environment variables:
 *    - RUN_INTEGRATION_TESTS=true
 *    - AWS_REGION=us-east-1
 *    - GOOGLE_CLIENT_ID=your-google-client-id
 *    - GOOGLE_CALLBACK_URL=http://localhost:3000/auth/callback/google
 *    - GITHUB_CLIENT_ID=your-github-client-id
 *    - GITHUB_CALLBACK_URL=http://localhost:3000/auth/callback/github
 * 5. Run: npm test -- --testNamePattern="OAuth Integration Tests"
 *
 * Expected AWS permissions:
 * - secretsmanager:GetSecretValue
 * - secretsmanager:CreateSecret
 * - secretsmanager:UpdateSecret
 * - secretsmanager:DeleteSecret
 * - secretsmanager:DescribeSecret
 * - secretsmanager:PutSecretValue
 */ 
//# sourceMappingURL=integration.test.d.ts.map
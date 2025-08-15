/**
 * Integration Verification for USP-111A API Client Authentication
 * 
 * This script verifies that all API services are properly integrated
 * with the new authenticated client and that authentication flows work correctly.
 */

import authenticatedApiClient, { AuthTokens } from './authenticated-client';
import enhancedWebSocketClient from './enhanced-websocket.client';
import StampsAPIService from './stamps.api';
import TransactionsAPIService from './transactions.api';
import AnalyticsAPIService from './analytics.api';
import authService from '../auth.service';

interface VerificationResult {
  component: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  message: string;
  details?: any;
}

/**
 * Comprehensive verification of API client authentication integration
 */
export class AuthenticationIntegrationVerifier {
  private results: VerificationResult[] = [];

  /**
   * Run all verification tests
   */
  async verifyAll(): Promise<VerificationResult[]> {
    console.log('Starting USP-111A API Client Authentication Verification...\n');

    // Core authentication client tests
    await this.verifyAuthenticatedClient();
    await this.verifyTokenManagement();
    await this.verifyRequestInterceptors();
    await this.verifyErrorHandling();

    // API service integration tests
    await this.verifyStampsAPIIntegration();
    await this.verifyTransactionsAPIIntegration();
    await this.verifyAnalyticsAPIIntegration();

    // WebSocket integration tests
    await this.verifyWebSocketIntegration();

    // End-to-end flow tests
    await this.verifyAuthenticationFlow();

    this.printResults();
    return this.results;
  }

  /**
   * Verify authenticated client basic functionality
   */
  private async verifyAuthenticatedClient(): Promise<void> {
    try {
      // Check if client is properly instantiated
      if (!authenticatedApiClient) {
        this.addResult('AuthenticatedClient', 'FAIL', 'Client not instantiated');
        return;
      }

      // Check required methods exist
      const requiredMethods = [
        'setTokens', 'getTokens', 'clearTokens', 'isTokenExpired',
        'refreshTokens', 'addAuthHeaders', 'get', 'post', 'put', 'patch', 'delete',
        'uploadFile', 'isAuthenticated', 'getCurrentTokens'
      ];

      for (const method of requiredMethods) {
        if (typeof (authenticatedApiClient as any)[method] !== 'function') {
          this.addResult('AuthenticatedClient', 'FAIL', `Missing method: ${method}`);
          return;
        }
      }

      this.addResult('AuthenticatedClient', 'PASS', 'All required methods present');
    } catch (error) {
      this.addResult('AuthenticatedClient', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify token management functionality
   */
  private async verifyTokenManagement(): Promise<void> {
    try {
      const mockTokens: AuthTokens = {
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: Date.now() + 3600000
      };

      // Test token setting
      authenticatedApiClient.setTokens(mockTokens);
      
      // Test token retrieval
      const retrievedTokens = authenticatedApiClient.getTokens();
      
      if (!retrievedTokens) {
        this.addResult('TokenManagement', 'FAIL', 'Failed to retrieve tokens');
        return;
      }

      if (retrievedTokens.accessToken !== mockTokens.accessToken) {
        this.addResult('TokenManagement', 'FAIL', 'Token mismatch');
        return;
      }

      // Test expiry detection
      const isExpired = authenticatedApiClient.isTokenExpired();
      if (isExpired) {
        this.addResult('TokenManagement', 'FAIL', 'Valid token detected as expired');
        return;
      }

      // Test authentication state
      const isAuthenticated = authenticatedApiClient.isAuthenticated();
      if (!isAuthenticated) {
        this.addResult('TokenManagement', 'FAIL', 'Authentication state incorrect');
        return;
      }

      // Test token clearing
      authenticatedApiClient.clearTokens();
      const clearedTokens = authenticatedApiClient.getTokens();
      
      if (clearedTokens) {
        this.addResult('TokenManagement', 'FAIL', 'Tokens not properly cleared');
        return;
      }

      this.addResult('TokenManagement', 'PASS', 'Token management working correctly');
    } catch (error) {
      this.addResult('TokenManagement', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify request interceptors
   */
  private async verifyRequestInterceptors(): Promise<void> {
    try {
      const mockTokens: AuthTokens = {
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: Date.now() + 3600000
      };

      authenticatedApiClient.setTokens(mockTokens);

      // Test auth header addition
      const config = {
        url: '/api/stamps',
        headers: {},
        method: 'GET'
      };

      const enhancedConfig = authenticatedApiClient.addAuthHeaders(config);

      if (!enhancedConfig.headers.Authorization) {
        this.addResult('RequestInterceptors', 'FAIL', 'Auth header not added');
        return;
      }

      if (enhancedConfig.headers.Authorization !== `Bearer ${mockTokens.accessToken}`) {
        this.addResult('RequestInterceptors', 'FAIL', 'Incorrect auth header format');
        return;
      }

      // Test excluded endpoints
      const excludedConfig = {
        url: '/api/auth/login',
        headers: {},
        method: 'POST'
      };

      const excludedEnhanced = authenticatedApiClient.addAuthHeaders(excludedConfig);

      if (excludedEnhanced.headers.Authorization) {
        this.addResult('RequestInterceptors', 'FAIL', 'Auth header added to excluded endpoint');
        return;
      }

      // Test additional headers
      if (!enhancedConfig.headers['X-Request-ID'] || 
          !enhancedConfig.headers['X-Client-Version'] ||
          !enhancedConfig.headers['X-Timestamp']) {
        this.addResult('RequestInterceptors', 'FAIL', 'Missing additional headers');
        return;
      }

      this.addResult('RequestInterceptors', 'PASS', 'Request interceptors working correctly');
    } catch (error) {
      this.addResult('RequestInterceptors', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify error handling
   */
  private async verifyErrorHandling(): Promise<void> {
    try {
      // Test network error handling
      const networkError = {
        message: 'Network Error',
        request: {}
      };

      const apiError = (authenticatedApiClient as any).handleError(networkError);

      if (apiError.status !== 0 || apiError.code !== 'NETWORK_ERROR') {
        this.addResult('ErrorHandling', 'FAIL', 'Network error not handled correctly');
        return;
      }

      // Test server error handling
      const serverError = {
        response: {
          status: 500,
          data: { message: 'Internal server error' }
        }
      };

      const serverApiError = (authenticatedApiClient as any).handleError(serverError);

      if (serverApiError.status !== 500) {
        this.addResult('ErrorHandling', 'FAIL', 'Server error not handled correctly');
        return;
      }

      this.addResult('ErrorHandling', 'PASS', 'Error handling working correctly');
    } catch (error) {
      this.addResult('ErrorHandling', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify stamps API integration
   */
  private async verifyStampsAPIIntegration(): Promise<void> {
    try {
      // Check if StampsAPIService uses authenticatedApiClient
      const stampsApiCode = StampsAPIService.toString();
      
      if (!stampsApiCode.includes('authenticatedApiClient')) {
        this.addResult('StampsAPI', 'FAIL', 'StampsAPIService not using authenticatedApiClient');
        return;
      }

      // Check required methods exist
      const requiredMethods = [
        'createStamp', 'getStamp', 'getUserStamps', 'verifyStamp',
        'getStampContent', 'updateStampMetadata', 'cancelStamp',
        'searchStamps', 'batchVerifyStamps'
      ];

      for (const method of requiredMethods) {
        if (typeof (StampsAPIService as any)[method] !== 'function') {
          this.addResult('StampsAPI', 'FAIL', `Missing method: ${method}`);
          return;
        }
      }

      this.addResult('StampsAPI', 'PASS', 'StampsAPIService properly integrated');
    } catch (error) {
      this.addResult('StampsAPI', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify transactions API integration
   */
  private async verifyTransactionsAPIIntegration(): Promise<void> {
    try {
      // Check if TransactionsAPIService uses authenticatedApiClient
      const transactionsApiCode = TransactionsAPIService.toString();
      
      if (!transactionsApiCode.includes('authenticatedApiClient')) {
        this.addResult('TransactionsAPI', 'FAIL', 'TransactionsAPIService not using authenticatedApiClient');
        return;
      }

      // Check required methods exist
      const requiredMethods = [
        'getTransaction', 'getTransactionStatus', 'broadcastTransaction',
        'getWalletBalance', 'getUTXOs', 'getWalletTransactions',
        'getNetworkStatus', 'getFeeEstimates', 'batchGetTransactions'
      ];

      for (const method of requiredMethods) {
        if (typeof (TransactionsAPIService as any)[method] !== 'function') {
          this.addResult('TransactionsAPI', 'FAIL', `Missing method: ${method}`);
          return;
        }
      }

      this.addResult('TransactionsAPI', 'PASS', 'TransactionsAPIService properly integrated');
    } catch (error) {
      this.addResult('TransactionsAPI', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify analytics API integration
   */
  private async verifyAnalyticsAPIIntegration(): Promise<void> {
    try {
      // Check if AnalyticsAPIService uses authenticatedApiClient
      const analyticsApiCode = AnalyticsAPIService.toString();
      
      if (!analyticsApiCode.includes('authenticatedApiClient')) {
        this.addResult('AnalyticsAPI', 'FAIL', 'AnalyticsAPIService not using authenticatedApiClient');
        return;
      }

      // Check required methods exist
      const requiredMethods = [
        'getStampAnalytics', 'getUserAnalytics', 'getNetworkAnalytics',
        'getDashboardMetrics', 'getModeAnalytics', 'getCostAnalytics',
        'getPerformanceAnalytics', 'exportAnalytics'
      ];

      for (const method of requiredMethods) {
        if (typeof (AnalyticsAPIService as any)[method] !== 'function') {
          this.addResult('AnalyticsAPI', 'FAIL', `Missing method: ${method}`);
          return;
        }
      }

      this.addResult('AnalyticsAPI', 'PASS', 'AnalyticsAPIService properly integrated');
    } catch (error) {
      this.addResult('AnalyticsAPI', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify WebSocket integration
   */
  private async verifyWebSocketIntegration(): Promise<void> {
    try {
      // Check if enhanced WebSocket client exists
      if (!enhancedWebSocketClient) {
        this.addResult('WebSocketIntegration', 'FAIL', 'Enhanced WebSocket client not available');
        return;
      }

      // Check required methods exist
      const requiredMethods = [
        'connect', 'disconnect', 'subscribe', 'unsubscribe',
        'subscribeToStampUpdates', 'subscribeToTransactionUpdates',
        'subscribeToNetworkUpdates', 'subscribeToUserUpdates',
        'addEventListener', 'removeEventListener', 'isConnected'
      ];

      for (const method of requiredMethods) {
        if (typeof (enhancedWebSocketClient as any)[method] !== 'function') {
          this.addResult('WebSocketIntegration', 'FAIL', `Missing method: ${method}`);
          return;
        }
      }

      // Check integration with auth system
      const wsCode = enhancedWebSocketClient.constructor.toString();
      if (!wsCode.includes('authenticatedApiClient') && !wsCode.includes('authService')) {
        this.addResult('WebSocketIntegration', 'FAIL', 'WebSocket not integrated with auth system');
        return;
      }

      this.addResult('WebSocketIntegration', 'PASS', 'WebSocket properly integrated with authentication');
    } catch (error) {
      this.addResult('WebSocketIntegration', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Verify authentication flow
   */
  private async verifyAuthenticationFlow(): Promise<void> {
    try {
      // Test authentication state changes
      const initialAuth = authenticatedApiClient.isAuthenticated();
      
      // Set valid tokens
      const mockTokens: AuthTokens = {
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: Date.now() + 3600000
      };

      authenticatedApiClient.setTokens(mockTokens);
      const afterSetAuth = authenticatedApiClient.isAuthenticated();

      if (!afterSetAuth) {
        this.addResult('AuthenticationFlow', 'FAIL', 'Authentication not detected after setting tokens');
        return;
      }

      // Clear tokens
      authenticatedApiClient.clearTokens();
      const afterClearAuth = authenticatedApiClient.isAuthenticated();

      if (afterClearAuth) {
        this.addResult('AuthenticationFlow', 'FAIL', 'Authentication still detected after clearing tokens');
        return;
      }

      this.addResult('AuthenticationFlow', 'PASS', 'Authentication flow working correctly');
    } catch (error) {
      this.addResult('AuthenticationFlow', 'FAIL', `Error: ${error}`);
    }
  }

  /**
   * Add verification result
   */
  private addResult(component: string, status: 'PASS' | 'FAIL' | 'SKIP', message: string, details?: any): void {
    this.results.push({ component, status, message, details });
  }

  /**
   * Print verification results
   */
  private printResults(): void {
    console.log('\n=== USP-111A API Client Authentication Verification Results ===\n');

    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const skipped = this.results.filter(r => r.status === 'SKIP').length;

    this.results.forEach(result => {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⏭️';
      console.log(`${icon} ${result.component}: ${result.message}`);
      if (result.details) {
        console.log(`   Details: ${JSON.stringify(result.details, null, 2)}`);
      }
    });

    console.log(`\n=== Summary ===`);
    console.log(`Total Tests: ${this.results.length}`);
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`⏭️ Skipped: ${skipped}`);

    const successRate = (passed / this.results.length) * 100;
    console.log(`\nSuccess Rate: ${successRate.toFixed(1)}%`);

    if (failed === 0) {
      console.log('\n🎉 All authentication integration tests passed!');
      console.log('✅ USP-111A API Client Authentication is ready for Wave 2!');
    } else {
      console.log(`\n⚠️ ${failed} test(s) failed. Please review and fix issues before proceeding.`);
    }
  }

  /**
   * Get verification summary
   */
  getVerificationSummary(): {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    successRate: number;
    ready: boolean;
  } {
    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const skipped = this.results.filter(r => r.status === 'SKIP').length;
    const successRate = (passed / this.results.length) * 100;

    return {
      total: this.results.length,
      passed,
      failed,
      skipped,
      successRate,
      ready: failed === 0
    };
  }
}

// Export verification function for easy use
export const verifyAuthenticationIntegration = async (): Promise<VerificationResult[]> => {
  const verifier = new AuthenticationIntegrationVerifier();
  return await verifier.verifyAll();
};

export default AuthenticationIntegrationVerifier;
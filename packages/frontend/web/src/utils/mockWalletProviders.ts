/**
 * Mock Wallet Providers for Development/Testing
 * This file sets up mock wallet providers that simulate real wallet extensions
 */

interface MockProvider {
  isInstalled: boolean;
  isConnected: boolean;
  accounts: string[];
  network: string;
}

class MockXverseProvider implements MockProvider {
  isInstalled = true;
  isConnected = false;
  accounts: string[] = [];
  network = 'Testnet';
  
  async request(args: { method: string; params?: any[] }): Promise<any> {
    console.log('[MockXverse] Request:', args);
    
    switch (args.method) {
      case 'getAccounts':
        if (!this.isConnected) {
          // Simulate user approving connection
          this.isConnected = true;
          // Use a valid testnet bech32 address (42 chars total, 39 after tb1q)
          this.accounts = ['tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'];
        }
        return this.accounts;
        
      case 'getNetwork':
        return this.network;
        
      case 'signTransaction':
        return {
          txid: 'mock-xverse-txid-' + Date.now(),
          hex: '0x' + '00'.repeat(32)
        };
        
      case 'signMessage':
        return {
          signature: 'mock-xverse-signature',
          address: this.accounts[0]
        };
        
      default:
        throw new Error(`Method ${args.method} not supported`);
    }
  }
  
  on(event: string, handler: Function) {
    console.log('[MockXverse] Event listener registered:', event);
  }
  
  removeListener(event: string, handler: Function) {
    console.log('[MockXverse] Event listener removed:', event);
  }
}

class MockLeatherProvider implements MockProvider {
  isInstalled = true;
  isConnected = false;
  accounts: string[] = [];
  network = 'testnet';
  private listeners: Map<string, Function[]> = new Map();
  
  async request(method: string, params?: any): Promise<any> {
    console.log('[MockLeather] Request:', method, params);
    
    switch (method) {
      case 'getAddresses':
        if (!this.isConnected) {
          // Simulate user approving connection
          this.isConnected = true;
          // Use a valid testnet bech32 address
          this.accounts = ['tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7'];
        }
        return {
          addresses: [
            {
              symbol: 'BTC',
              type: 'p2wpkh',
              address: this.accounts[0]
            }
          ]
        };
        
      case 'getNetwork':
        return { network: this.network };
        
      case 'signPsbt':
        return {
          hex: '0x' + '00'.repeat(32),
          txid: 'mock-leather-txid-' + Date.now()
        };
        
      case 'signMessage':
        return {
          signature: 'mock-leather-signature',
          address: this.accounts[0]
        };
        
      default:
        throw new Error(`Method ${method} not supported`);
    }
  }
  
  // Leather uses 'listen' instead of 'on'
  listen(event: string, handler: Function) {
    console.log('[MockLeather] Event listener registered (listen):', event);
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(handler);
  }
  
  on(event: string, handler: Function) {
    console.log('[MockLeather] Event listener registered (on):', event);
    this.listen(event, handler);
  }
  
  removeListener(event: string, handler: Function) {
    console.log('[MockLeather] Event listener removed:', event);
    const handlers = this.listeners.get(event);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }
}

class MockUnisatProvider implements MockProvider {
  isInstalled = true;
  isConnected = false;
  accounts: string[] = [];
  network = 'testnet';
  
  async requestAccounts(): Promise<string[]> {
    console.log('[MockUnisat] Requesting accounts');
    if (!this.isConnected) {
      // Simulate user approving connection
      this.isConnected = true;
      // Use a valid testnet bech32 address
      this.accounts = ['tb1q9u62588spffmq4dzjxsr5l297znf3z6j5p2688'];
    }
    return this.accounts;
  }
  
  async getAccounts(): Promise<string[]> {
    console.log('[MockUnisat] Getting accounts');
    return this.accounts;
  }
  
  async getNetwork(): Promise<string> {
    console.log('[MockUnisat] Getting network');
    return this.network;
  }
  
  async getBalance(): Promise<{ confirmed: number; unconfirmed: number; total: number }> {
    console.log('[MockUnisat] Getting balance');
    return {
      confirmed: 100000,
      unconfirmed: 0,
      total: 100000
    };
  }
  
  async signPsbt(psbtHex: string): Promise<string> {
    console.log('[MockUnisat] Signing PSBT');
    return '0x' + '00'.repeat(32);
  }
  
  async signMessage(message: string): Promise<string> {
    console.log('[MockUnisat] Signing message:', message);
    return 'mock-unisat-signature';
  }
  
  on(event: string, handler: Function) {
    console.log('[MockUnisat] Event listener registered:', event);
  }
  
  removeListener(event: string, handler: Function) {
    console.log('[MockUnisat] Event listener removed:', event);
  }
}

/**
 * Setup mock wallet providers on the window object
 * This simulates having wallet extensions installed
 */
export function setupMockWalletProviders(): void {
  console.log('🔧 Setting up mock wallet providers...');
  
  // Ensure window is available
  if (typeof window === 'undefined') {
    console.warn('Window object not available, cannot setup mock providers');
    return;
  }
  
  // Setup Xverse mock
  if (!(window as any).XverseProviders) {
    (window as any).XverseProviders = {
      BitcoinProvider: new MockXverseProvider()
    };
    console.log('✅ Mock Xverse provider installed');
  }
  
  // Setup Leather mock  
  if (!window.LeatherProvider) {
    window.LeatherProvider = new MockLeatherProvider() as any;
    console.log('✅ Mock Leather provider installed');
  }
  
  // Setup UniSat mock
  if (!window.unisat) {
    window.unisat = new MockUnisatProvider() as any;
    console.log('✅ Mock UniSat provider installed');
  }
  
  console.log('🎯 All mock wallet providers setup complete');
  
  // Log current state
  console.log('Current wallet state:', {
    xverse: !!(window as any).XverseProviders?.BitcoinProvider,
    leather: !!window.LeatherProvider,
    unisat: !!window.unisat
  });
}

/**
 * Remove mock wallet providers
 * Useful for testing "not installed" scenarios
 */
export function removeMockWalletProviders(): void {
  console.log('🗑️ Removing mock wallet providers...');
  
  if ((window as any).XverseProviders) {
    delete (window as any).XverseProviders;
    console.log('❌ Mock Xverse provider removed');
  }
  
  if (window.LeatherProvider) {
    delete window.LeatherProvider;
    console.log('❌ Mock Leather provider removed');
  }
  
  if (window.unisat) {
    delete window.unisat;
    console.log('❌ Mock UniSat provider removed');
  }
}

/**
 * Simulate wallet connection approval
 */
export function simulateWalletApproval(walletType: 'xverse' | 'leather' | 'unisat'): void {
  console.log(`📝 Simulating ${walletType} wallet approval...`);
  
  switch (walletType) {
    case 'xverse':
      const xverse = (window as any).XverseProviders?.BitcoinProvider;
      if (xverse) {
        xverse.isConnected = true;
        xverse.accounts = ['tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'];
      }
      break;
      
    case 'leather':
      const leather = window.LeatherProvider as any;
      if (leather) {
        leather.isConnected = true;
        leather.accounts = ['tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7'];
      }
      break;
      
    case 'unisat':
      const unisat = window.unisat as any;
      if (unisat) {
        unisat.isConnected = true;
        unisat.accounts = ['tb1q9u62588spffmq4dzjxsr5l297znf3z6j5p2688'];
      }
      break;
  }
}

/**
 * Simulate wallet connection rejection
 */
export function simulateWalletRejection(walletType: 'xverse' | 'leather' | 'unisat'): void {
  console.log(`🚫 Simulating ${walletType} wallet rejection...`);
  
  switch (walletType) {
    case 'xverse':
      const xverse = (window as any).XverseProviders?.BitcoinProvider;
      if (xverse) {
        xverse.request = async () => {
          throw new Error('User rejected the request');
        };
      }
      break;
      
    case 'leather':
      const leather = window.LeatherProvider as any;
      if (leather) {
        leather.request = async () => {
          throw new Error('User denied permission');
        };
      }
      break;
      
    case 'unisat':
      const unisat = window.unisat as any;
      if (unisat) {
        unisat.requestAccounts = async () => {
          throw new Error('User canceled connection');
        };
      }
      break;
  }
}

// Don't auto-setup here - it's now done in index.tsx before React renders
// This ensures proper timing and prevents race conditions
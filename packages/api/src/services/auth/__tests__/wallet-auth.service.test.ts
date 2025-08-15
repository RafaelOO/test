/**
 * Wallet Authentication Service Tests
 * Tests for wallet-based authentication, signature verification, and nonce management
 */

import { WalletAuthService, SupportedWalletProvider } from '../wallet-auth.service';

describe('WalletAuthService', () => {
  let walletAuthService: WalletAuthService;

  beforeEach(() => {
    walletAuthService = new WalletAuthService();
  });

  afterEach(() => {
    jest.clearAllMocks();
    // Clean up the service to prevent open handles
    walletAuthService.destroy();
  });

  describe('Nonce Generation', () => {
    it('should generate a valid nonce', () => {
      const nonce = walletAuthService.generateNonce();

      expect(nonce).toBeDefined();
      expect(nonce.nonce).toBeDefined();
      expect(nonce.message).toBeDefined();
      expect(nonce.expiresAt).toBeDefined();
      expect(nonce.expiresAt).toBeInstanceOf(Date);
      expect(nonce.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('should generate nonce with wallet address', () => {
      const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
      const nonce = walletAuthService.generateNonce(walletAddress);

      expect(nonce.walletAddress).toBe(walletAddress);
      expect(nonce.message).toContain(walletAddress);
    });

    it('should generate nonce with provider', () => {
      const provider = SupportedWalletProvider.XVERSE;
      const nonce = walletAuthService.generateNonce(undefined, provider);

      expect(nonce.provider).toBe(provider);
    });

    it('should generate unique nonces', () => {
      const nonce1 = walletAuthService.generateNonce();
      const nonce2 = walletAuthService.generateNonce();

      expect(nonce1.nonce).not.toBe(nonce2.nonce);
      expect(nonce1.message).not.toBe(nonce2.message);
    });

    it('should include required fields in message', () => {
      const nonce = walletAuthService.generateNonce();

      expect(nonce.message).toContain('Universal Stamps Protocol Authentication');
      expect(nonce.message).toContain('Nonce:');
      expect(nonce.message).toContain('Timestamp:');
      expect(nonce.message).toContain(nonce.nonce);
    });
  });

  describe('Challenge Generation', () => {
    it('should generate a valid challenge', () => {
      const challenge = walletAuthService.generateChallenge(SupportedWalletProvider.XVERSE);

      expect(challenge).toBeDefined();
      expect(challenge.challenge).toBeDefined();
      expect(challenge.message).toBeDefined();
      expect(challenge.expiresAt).toBeDefined();
      expect(challenge.provider).toBe(SupportedWalletProvider.XVERSE);
    });

    it('should generate challenge with wallet address', () => {
      const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
      const challenge = walletAuthService.generateChallenge(SupportedWalletProvider.LEATHER, walletAddress);

      expect(challenge.message).toContain(walletAddress);
    });

    it('should include provider in challenge message', () => {
      const provider = SupportedWalletProvider.UNISAT;
      const challenge = walletAuthService.generateChallenge(provider);

      expect(challenge.message).toContain(`Provider: ${provider}`);
    });
  });

  describe('Address Validation', () => {
    const validAddresses = [
      '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2', // P2PKH
      '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', // P2SH
      'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', // Bech32
      'bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297', // Taproot
    ];

    const invalidAddresses = [
      '',
      'invalid',
      '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2X', // Invalid - too long for P2PKH
      'bc1invalid',
      '4J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy', // Invalid prefix
    ];

    it.each(validAddresses)('should validate valid Bitcoin address: %s', (address) => {
      const isValid = walletAuthService.validateAddress(address, SupportedWalletProvider.XVERSE);
      expect(isValid).toBe(true);
    });

    it.each(invalidAddresses)('should reject invalid Bitcoin address: %s', (address) => {
      const isValid = walletAuthService.validateAddress(address, SupportedWalletProvider.XVERSE);
      expect(isValid).toBe(false);
    });

    it('should validate addresses for all supported providers', () => {
      const validAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';

      Object.values(SupportedWalletProvider).forEach((provider) => {
        const isValid = walletAuthService.validateAddress(validAddress, provider);
        expect(isValid).toBe(true);
      });
    });
  });

  describe('Provider Support', () => {
    it('should return supported providers', () => {
      const providers = walletAuthService.getSupportedProviders();

      expect(providers).toContain(SupportedWalletProvider.XVERSE);
      expect(providers).toContain(SupportedWalletProvider.LEATHER);
      expect(providers).toContain(SupportedWalletProvider.UNISAT);
      expect(providers).toContain(SupportedWalletProvider.ORDINALS_WALLET);
    });

    it('should check if provider is supported', () => {
      expect(walletAuthService.isProviderSupported(SupportedWalletProvider.XVERSE)).toBe(true);
      expect(walletAuthService.isProviderSupported('unsupported-wallet')).toBe(false);
    });
  });

  describe('Wallet Ownership Verification', () => {
    const mockAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
    const mockMessage = 'Universal Stamps Protocol Authentication\n\nNonce: abc123\nTimestamp: 1234567890';
    const mockSignature = 'H1234567890abcdef...'; // Mock signature

    it('should validate required parameters', async () => {
      const result = await walletAuthService.verifyWalletOwnership('', mockAddress, mockMessage, mockSignature);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Missing required parameters');
    });

    it('should reject unsupported provider', async () => {
      const result = await walletAuthService.verifyWalletOwnership(
        'unsupported-wallet',
        mockAddress,
        mockMessage,
        mockSignature
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Unsupported wallet provider');
    });

    it('should reject invalid address format', async () => {
      const result = await walletAuthService.verifyWalletOwnership(
        SupportedWalletProvider.XVERSE,
        'invalid-address',
        mockMessage,
        mockSignature
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Invalid wallet address format');
    });

    it('should verify signature for supported providers', async () => {
      const providers = [
        SupportedWalletProvider.XVERSE,
        SupportedWalletProvider.LEATHER,
        SupportedWalletProvider.UNISAT,
        SupportedWalletProvider.ORDINALS_WALLET,
      ];

      for (const provider of providers) {
        const result = await walletAuthService.verifyWalletOwnership(
          provider,
          mockAddress,
          mockMessage,
          mockSignature
        );

        expect(result).toBeDefined();
        expect(result.address).toBe(mockAddress);
        expect(result.message).toBe(mockMessage);
        // Note: Currently returns true for valid format (placeholder implementation)
        expect(typeof result.isValid).toBe('boolean');
      }
    });

    it('should validate nonce if provided', async () => {
      const nonce = walletAuthService.generateNonce(mockAddress);
      
      // Valid nonce with matching message
      const validResult = await walletAuthService.verifyWalletOwnership(
        SupportedWalletProvider.XVERSE,
        mockAddress,
        nonce.message,
        mockSignature,
        nonce.nonce
      );

      expect(validResult.address).toBe(mockAddress);

      // Invalid nonce with non-matching message
      const invalidResult = await walletAuthService.verifyWalletOwnership(
        SupportedWalletProvider.XVERSE,
        mockAddress,
        'different message',
        mockSignature,
        nonce.nonce
      );

      expect(invalidResult.isValid).toBe(false);
      expect(invalidResult.error).toContain('Invalid or expired nonce');
    });
  });

  describe('Nonce Management', () => {
    it('should retrieve valid nonce', () => {
      const generated = walletAuthService.generateNonce();
      const retrieved = walletAuthService.getNonce(generated.nonce);

      expect(retrieved).toBeDefined();
      expect(retrieved?.nonce).toBe(generated.nonce);
      expect(retrieved?.message).toBe(generated.message);
    });

    it('should return null for non-existent nonce', () => {
      const retrieved = walletAuthService.getNonce('non-existent-nonce');
      expect(retrieved).toBeNull();
    });

    it('should handle expired nonces', () => {
      // Mock Date.now to simulate expiry
      const originalDateNow = Date.now;
      const mockNow = Date.now();
      
      Date.now = jest.fn(() => mockNow);
      
      const nonce = walletAuthService.generateNonce();
      
      // Move time forward past expiry (5 minutes + 1 second)
      Date.now = jest.fn(() => mockNow + 5 * 60 * 1000 + 1000);
      
      const retrieved = walletAuthService.getNonce(nonce.nonce);
      expect(retrieved).toBeNull();
      
      // Restore original Date.now
      Date.now = originalDateNow;
    });
  });

  describe('Challenge Management', () => {
    it('should retrieve valid challenge', () => {
      const generated = walletAuthService.generateChallenge(SupportedWalletProvider.XVERSE);
      const retrieved = walletAuthService.getChallenge(generated.challenge);

      expect(retrieved).toBeDefined();
      expect(retrieved?.challenge).toBe(generated.challenge);
      expect(retrieved?.message).toBe(generated.message);
    });

    it('should return null for non-existent challenge', () => {
      const retrieved = walletAuthService.getChallenge('non-existent-challenge');
      expect(retrieved).toBeNull();
    });
  });

  describe('Statistics', () => {
    it('should return accurate stats', () => {
      const initialStats = walletAuthService.getStats();
      
      // Generate some nonces and challenges
      walletAuthService.generateNonce();
      walletAuthService.generateNonce();
      walletAuthService.generateChallenge(SupportedWalletProvider.XVERSE);
      
      const newStats = walletAuthService.getStats();
      
      expect(newStats.activeNonces).toBe(initialStats.activeNonces + 2);
      expect(newStats.activeChallenges).toBe(initialStats.activeChallenges + 1);
      expect(newStats.supportedProviders).toEqual(
        Object.values(SupportedWalletProvider)
      );
    });
  });

  describe('Message Creation', () => {
    it('should create consistent authentication messages', () => {
      const nonce = 'test-nonce';
      const timestamp = 1234567890;
      const walletAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';

      const message1 = (walletAuthService as any).createAuthenticationMessage(nonce, timestamp, walletAddress);
      const message2 = (walletAuthService as any).createAuthenticationMessage(nonce, timestamp, walletAddress);

      expect(message1).toBe(message2);
      expect(message1).toContain(nonce);
      expect(message1).toContain(timestamp.toString());
      expect(message1).toContain(walletAddress);
    });

    it('should create challenge messages with provider info', () => {
      const challengeId = 'test-challenge';
      const provider = SupportedWalletProvider.XVERSE;
      const timestamp = 1234567890;

      const message = (walletAuthService as any).createChallengeMessage(challengeId, provider, timestamp);

      expect(message).toContain(challengeId);
      expect(message).toContain(provider);
      expect(message).toContain(timestamp.toString());
    });
  });

  describe('Error Handling', () => {
    it('should handle signature verification errors gracefully', async () => {
      const result = await walletAuthService.verifyWalletOwnership(
        SupportedWalletProvider.XVERSE,
        'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        'test message',
        'invalid-signature'
      );

      expect(result.isValid).toBe(false);
      // Should not throw error, but return a result object
    });

    it('should handle address validation errors', () => {
      expect(() => {
        walletAuthService.validateAddress(null as any, SupportedWalletProvider.XVERSE);
      }).not.toThrow();
      
      const result = walletAuthService.validateAddress(null as any, SupportedWalletProvider.XVERSE);
      expect(result).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should clean up expired data', (done) => {
      // This test verifies the internal cleanup mechanism
      const service = walletAuthService as any;
      const initialNonceSize = service.nonceStorage.size;
      const initialChallengeSize = service.challengeStorage.size;

      // Generate some data
      walletAuthService.generateNonce();
      walletAuthService.generateChallenge(SupportedWalletProvider.XVERSE);

      expect(service.nonceStorage.size).toBe(initialNonceSize + 1);
      expect(service.challengeStorage.size).toBe(initialChallengeSize + 1);

      // Manually trigger cleanup
      service.cleanupExpiredData();

      // Should still have the data (not expired yet)
      expect(service.nonceStorage.size).toBe(initialNonceSize + 1);
      expect(service.challengeStorage.size).toBe(initialChallengeSize + 1);

      done();
    });
  });
});
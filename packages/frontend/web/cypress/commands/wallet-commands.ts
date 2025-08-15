/// <reference types="cypress" />

/**
 * Custom Cypress commands for wallet interactions
 */

Cypress.Commands.add('connectMockWallet', (walletType = 'xverse') => {
  // Mock the global wallet object
  cy.window().then((win) => {
    const mockWallet = {
      address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      publicKey: '02b4632d08485ff1df2db55b9dafd23347d1c47a457072a1e87be26896549a8737',
      network: 'testnet',
      connected: true,
      
      connect: cy.stub().resolves({
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        publicKey: '02b4632d08485ff1df2db55b9dafd23347d1c47a457072a1e87be26896549a8737'
      }),
      
      disconnect: cy.stub().resolves(),
      
      signMessage: cy.stub().resolves('mock-signature'),
      
      signPsbt: cy.stub().resolves({
        hex: 'mock-signed-psbt-hex'
      }),
      
      getBalance: cy.stub().resolves({
        confirmed: 100000000, // 1 BTC
        unconfirmed: 0,
        total: 100000000
      }),
      
      getUtxos: cy.stub().resolves([
        {
          txid: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
          vout: 0,
          status: {
            confirmed: true,
            block_height: 830000,
            block_hash: '00000000000000000002a7c4c1e48d76c5a37902165a270156b7a8d72728a054',
            block_time: 1672531200
          },
          value: 100000000
        }
      ])
    };

    // Set up wallet provider based on type
    switch (walletType) {
      case 'xverse':
        (win as any).XverseProviders = {
          BitcoinProvider: mockWallet
        };
        break;
      case 'leather':
        (win as any).LeatherProvider = mockWallet;
        break;
      case 'unisat':
        (win as any).unisat = mockWallet;
        break;
    }

    // Dispatch wallet connection event
    win.dispatchEvent(new CustomEvent('wallet:connected', {
      detail: { wallet: walletType, ...mockWallet }
    }));
  });

  // Click the connect wallet button if it exists
  cy.get('[data-cy=wallet-connect-button]', { timeout: 1000 })
    .should('be.visible')
    .click();

  // Wait for wallet connection to be reflected in UI
  cy.get('[data-cy=wallet-address]', { timeout: 5000 })
    .should('contain', 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
});

Cypress.Commands.add('disconnectWallet', () => {
  cy.window().then((win) => {
    // Clear wallet providers
    delete (win as any).XverseProviders;
    delete (win as any).LeatherProvider;
    delete (win as any).unisat;

    // Dispatch wallet disconnection event
    win.dispatchEvent(new CustomEvent('wallet:disconnected'));
  });

  // Click disconnect if button exists
  cy.get('[data-cy=wallet-disconnect-button]', { timeout: 1000 })
    .should('be.visible')
    .click();

  // Verify wallet is disconnected
  cy.get('[data-cy=wallet-connect-button]', { timeout: 5000 })
    .should('be.visible');
});

Cypress.Commands.add('mockWalletBalance', (balance: number) => {
  cy.window().then((win) => {
    const mockBalance = {
      confirmed: balance,
      unconfirmed: 0,
      total: balance
    };

    // Update all possible wallet providers
    if ((win as any).XverseProviders?.BitcoinProvider) {
      (win as any).XverseProviders.BitcoinProvider.getBalance = cy.stub().resolves(mockBalance);
    }
    if ((win as any).LeatherProvider) {
      (win as any).LeatherProvider.getBalance = cy.stub().resolves(mockBalance);
    }
    if ((win as any).unisat) {
      (win as any).unisat.getBalance = cy.stub().resolves(mockBalance);
    }

    // Dispatch balance update event
    win.dispatchEvent(new CustomEvent('wallet:balance-updated', {
      detail: mockBalance
    }));
  });
});

Cypress.Commands.add('mockWalletUTXOs', (utxos: any[]) => {
  cy.window().then((win) => {
    // Update all possible wallet providers
    if ((win as any).XverseProviders?.BitcoinProvider) {
      (win as any).XverseProviders.BitcoinProvider.getUtxos = cy.stub().resolves(utxos);
    }
    if ((win as any).LeatherProvider) {
      (win as any).LeatherProvider.getUtxos = cy.stub().resolves(utxos);
    }
    if ((win as any).unisat) {
      (win as any).unisat.getUtxos = cy.stub().resolves(utxos);
    }
  });
});

// Helper command to wait for wallet provider to be available
Cypress.Commands.add('waitForWalletProvider', (walletType = 'xverse', timeout = 10000) => {
  cy.window().should((win) => {
    switch (walletType) {
      case 'xverse':
        expect((win as any).XverseProviders?.BitcoinProvider).to.exist;
        break;
      case 'leather':
        expect((win as any).LeatherProvider).to.exist;
        break;
      case 'unisat':
        expect((win as any).unisat).to.exist;
        break;
    }
  });
});

// Command to simulate wallet rejection
Cypress.Commands.add('mockWalletRejection', (errorMessage = 'User rejected request') => {
  cy.window().then((win) => {
    const mockError = new Error(errorMessage);
    
    // Update all possible wallet providers to reject
    if ((win as any).XverseProviders?.BitcoinProvider) {
      (win as any).XverseProviders.BitcoinProvider.connect = cy.stub().rejects(mockError);
      (win as any).XverseProviders.BitcoinProvider.signPsbt = cy.stub().rejects(mockError);
    }
    if ((win as any).LeatherProvider) {
      (win as any).LeatherProvider.connect = cy.stub().rejects(mockError);
      (win as any).LeatherProvider.signPsbt = cy.stub().rejects(mockError);
    }
    if ((win as any).unisat) {
      (win as any).unisat.connect = cy.stub().rejects(mockError);
      (win as any).unisat.signPsbt = cy.stub().rejects(mockError);
    }
  });
});

declare global {
  namespace Cypress {
    interface Chainable {
      waitForWalletProvider(walletType?: string, timeout?: number): Chainable<Element>;
      mockWalletRejection(errorMessage?: string): Chainable<Element>;
    }
  }
}
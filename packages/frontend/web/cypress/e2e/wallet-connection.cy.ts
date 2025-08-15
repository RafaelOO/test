describe('Wallet Connection Flow', () => {
  beforeEach(() => {
    cy.visit('/');
    cy.clearStorage();
  });

  it('should display wallet connection options', () => {
    cy.get('[data-cy=wallet-connect-button]').should('be.visible');
    cy.get('[data-cy=wallet-connect-button]').click();
    
    // Should show wallet options
    cy.get('[data-cy=wallet-option-xverse]').should('be.visible');
    cy.get('[data-cy=wallet-option-leather]').should('be.visible');
    cy.get('[data-cy=wallet-option-unisat]').should('be.visible');
  });

  it('should connect Xverse wallet successfully', () => {
    cy.connectMockWallet('xverse');
    
    // Should show connected state
    cy.get('[data-cy=wallet-address]')
      .should('be.visible')
      .and('contain', 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
    
    cy.get('[data-cy=wallet-balance]').should('be.visible');
    cy.get('[data-cy=wallet-disconnect-button]').should('be.visible');
  });

  it('should connect Leather wallet successfully', () => {
    cy.connectMockWallet('leather');
    
    // Should show connected state
    cy.get('[data-cy=wallet-address]')
      .should('be.visible')
      .and('contain', 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
    
    cy.get('[data-cy=wallet-balance]').should('be.visible');
  });

  it('should connect UniSat wallet successfully', () => {
    cy.connectMockWallet('unisat');
    
    // Should show connected state
    cy.get('[data-cy=wallet-address]')
      .should('be.visible')
      .and('contain', 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
  });

  it('should disconnect wallet successfully', () => {
    cy.connectMockWallet('xverse');
    
    // Verify connected state
    cy.get('[data-cy=wallet-address]').should('be.visible');
    
    // Disconnect
    cy.disconnectWallet();
    
    // Should show disconnected state
    cy.get('[data-cy=wallet-connect-button]').should('be.visible');
    cy.get('[data-cy=wallet-address]').should('not.exist');
  });

  it('should handle wallet connection rejection', () => {
    cy.mockWalletRejection('User rejected connection');
    
    cy.get('[data-cy=wallet-connect-button]').click();
    cy.get('[data-cy=wallet-option-xverse]').click();
    
    // Should show error message
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'User rejected connection');
    
    // Should remain in disconnected state
    cy.get('[data-cy=wallet-connect-button]').should('be.visible');
  });

  it('should display wallet balance correctly', () => {
    cy.connectMockWallet('xverse');
    cy.mockWalletBalance(250000000); // 2.5 BTC
    
    cy.get('[data-cy=wallet-balance]')
      .should('be.visible')
      .and('contain', '2.5');
  });

  it('should persist wallet connection across page reloads', () => {
    cy.connectMockWallet('xverse');
    
    // Verify connected
    cy.get('[data-cy=wallet-address]').should('be.visible');
    
    // Reload page
    cy.reload();
    
    // Should still be connected
    cy.get('[data-cy=wallet-address]').should('be.visible');
  });

  it('should handle network changes', () => {
    cy.connectMockWallet('xverse');
    
    // Mock network change event
    cy.window().then((win) => {
      win.dispatchEvent(new CustomEvent('wallet:network-changed', {
        detail: { network: 'mainnet' }
      }));
    });
    
    // Should show network change notification
    cy.get('[data-cy=notification]')
      .should('be.visible')
      .and('contain', 'Network changed');
  });

  it('should handle account changes', () => {
    cy.connectMockWallet('xverse');
    
    const oldAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
    const newAddress = 'bc1qnew2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
    
    // Verify initial address
    cy.get('[data-cy=wallet-address]').should('contain', oldAddress);
    
    // Mock account change
    cy.window().then((win) => {
      win.dispatchEvent(new CustomEvent('wallet:account-changed', {
        detail: { address: newAddress }
      }));
    });
    
    // Should update to new address
    cy.get('[data-cy=wallet-address]').should('contain', newAddress);
  });

  it('should handle wallet not installed', () => {
    // Clear wallet providers
    cy.window().then((win) => {
      delete (win as any).XverseProviders;
      delete (win as any).LeatherProvider;
      delete (win as any).unisat;
    });
    
    cy.get('[data-cy=wallet-connect-button]').click();
    cy.get('[data-cy=wallet-option-xverse]').click();
    
    // Should show installation prompt
    cy.get('[data-cy=wallet-install-prompt]')
      .should('be.visible')
      .and('contain', 'Xverse wallet is not installed');
  });
});
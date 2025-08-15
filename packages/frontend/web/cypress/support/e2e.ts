// ***********************************************************
// This example support/e2e.ts is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

// Import commands.js using ES2015 syntax:
import './commands';
import '../commands/wallet-commands';
import '../commands/stamp-commands';

// Alternatively you can use CommonJS syntax:
// require('./commands')

import { mount } from 'cypress/react';

// Augment the Cypress namespace to include type definitions for
// your custom command.
declare global {
  namespace Cypress {
    interface Chainable {
      mount: typeof mount;
      // Wallet commands
      connectMockWallet(walletType?: 'xverse' | 'leather' | 'unisat'): Chainable<Element>;
      disconnectWallet(): Chainable<Element>;
      mockWalletBalance(balance: number): Chainable<Element>;
      mockWalletUTXOs(utxos: any[]): Chainable<Element>;
      // Stamp commands  
      uploadStampImage(filePath: string): Chainable<Element>;
      fillStampForm(data: any): Chainable<Element>;
      submitStampCreation(): Chainable<Element>;
      waitForTransactionConfirmation(txId: string): Chainable<Element>;
      // API commands
      mockApiResponse(endpoint: string, response: any): Chainable<Element>;
      interceptApiCall(method: string, url: string): Chainable<Element>;
    }
  }
}

Cypress.Commands.add('mount', mount);

// Example of how to use this:
// cy.mount(<MyComponent />)
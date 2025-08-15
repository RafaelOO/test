/// <reference types="cypress" />

/**
 * Custom Cypress commands for stamp creation and management
 */

Cypress.Commands.add('uploadStampImage', (filePath: string) => {
  cy.get('[data-cy=image-upload-input]').should('exist');
  cy.fixture(filePath, 'base64').then((fileContent) => {
    const blob = Cypress.Blob.base64StringToBlob(fileContent, 'image/png');
    const file = new File([blob], 'test-image.png', { type: 'image/png' });
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    cy.get('[data-cy=image-upload-input]').trigger('drop', { dataTransfer });
  });

  // Wait for image preview to appear
  cy.get('[data-cy=image-preview]', { timeout: 10000 }).should('be.visible');
});

Cypress.Commands.add('fillStampForm', (data: any) => {
  // Fill in basic stamp information
  if (data.title) {
    cy.get('[data-cy=stamp-title-input]').clear().type(data.title);
  }
  
  if (data.description) {
    cy.get('[data-cy=stamp-description-input]').clear().type(data.description);
  }
  
  if (data.artistName) {
    cy.get('[data-cy=artist-name-input]').clear().type(data.artistName);
  }
  
  if (data.collection) {
    cy.get('[data-cy=collection-input]').clear().type(data.collection);
  }
  
  if (data.edition) {
    cy.get('[data-cy=edition-input]').clear().type(data.edition.toString());
  }
  
  if (data.tags && Array.isArray(data.tags)) {
    // Clear existing tags first
    cy.get('[data-cy=tags-input]').clear();
    data.tags.forEach((tag: string, index: number) => {
      cy.get('[data-cy=tags-input]').type(tag);
      if (index < data.tags.length - 1) {
        cy.get('[data-cy=tags-input]').type(',');
      }
    });
  }
  
  if (data.mode) {
    cy.get('[data-cy=mode-selector]').select(data.mode);
  }
});

Cypress.Commands.add('submitStampCreation', () => {
  // Click the create stamp button
  cy.get('[data-cy=create-stamp-button]')
    .should('be.visible')
    .and('not.be.disabled')
    .click();

  // Wait for transaction to be initiated
  cy.get('[data-cy=transaction-status]', { timeout: 30000 })
    .should('be.visible')
    .and('contain', 'Transaction initiated');
});

Cypress.Commands.add('waitForTransactionConfirmation', (txId: string) => {
  // Mock the blockchain confirmation
  cy.window().then((win) => {
    setTimeout(() => {
      win.dispatchEvent(new CustomEvent('transaction:confirmed', {
        detail: {
          txId,
          confirmations: 1,
          blockHeight: 830000,
          status: 'confirmed'
        }
      }));
    }, 2000);
  });

  // Wait for confirmation message
  cy.get('[data-cy=transaction-status]', { timeout: 30000 })
    .should('contain', 'confirmed')
    .or('contain', 'success');
});

// Command to mock stamp creation API responses
Cypress.Commands.add('mockStampCreationFlow', () => {
  // Mock the stamp creation API endpoint
  cy.intercept('POST', '/api/stamps', {
    statusCode: 201,
    body: {
      success: true,
      data: {
        id: 'test-stamp-id',
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        status: 'pending',
        estimated_confirmation: '10 minutes'
      }
    }
  }).as('createStamp');

  // Mock fee estimation
  cy.intercept('GET', '/api/fees/estimate*', {
    statusCode: 200,
    body: {
      success: true,
      data: {
        instant: { satPerByte: 50, estimatedTime: '10 minutes' },
        balanced: { satPerByte: 20, estimatedTime: '30 minutes' },
        efficient: { satPerByte: 5, estimatedTime: '60 minutes' }
      }
    }
  }).as('feeEstimate');

  // Mock transaction broadcast
  cy.intercept('POST', '/api/transactions/broadcast', {
    statusCode: 200,
    body: {
      success: true,
      data: {
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        status: 'broadcasted'
      }
    }
  }).as('broadcastTransaction');

  // Mock transaction status check
  cy.intercept('GET', '/api/transactions/*/status', {
    statusCode: 200,
    body: {
      success: true,
      data: {
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        status: 'confirmed',
        confirmations: 6,
        blockHeight: 830000
      }
    }
  }).as('transactionStatus');
});

// Command to create a complete stamp with all steps
Cypress.Commands.add('createCompleteStamp', (stampData: any, imagePath = 'test-images/sample.png') => {
  // Navigate to stamp creation page
  cy.visit('/create');
  
  // Connect wallet if not connected
  cy.get('body').then(($body) => {
    if ($body.find('[data-cy=wallet-connect-button]').length > 0) {
      cy.connectMockWallet();
    }
  });

  // Mock the stamp creation flow
  cy.mockStampCreationFlow();

  // Upload image
  cy.uploadStampImage(imagePath);

  // Fill form
  cy.fillStampForm(stampData);

  // Submit creation
  cy.submitStampCreation();

  // Wait for API calls
  cy.wait('@createStamp');
  cy.wait('@broadcastTransaction');

  // Wait for transaction confirmation
  cy.waitForTransactionConfirmation('f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16');
});

// Command to verify stamp in gallery
Cypress.Commands.add('verifyStampInGallery', (stampData: any) => {
  cy.visit('/gallery');
  
  // Should see the stamp in the gallery
  cy.get('[data-cy=stamp-card]')
    .should('contain', stampData.title)
    .and('contain', stampData.artistName);
    
  if (stampData.collection) {
    cy.get('[data-cy=stamp-card]').should('contain', stampData.collection);
  }
});

// Command to test stamp details page
Cypress.Commands.add('viewStampDetails', (stampId: string) => {
  cy.intercept('GET', `/api/stamps/${stampId}`, {
    statusCode: 200,
    body: {
      success: true,
      data: {
        id: stampId,
        title: 'Test Artwork',
        description: 'Test description',
        artistName: 'Test Artist',
        collection: 'Test Collection',
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        status: 'confirmed',
        createdAt: new Date().toISOString()
      }
    }
  }).as('getStampDetails');

  cy.visit(`/stamp/${stampId}`);
  cy.wait('@getStampDetails');
  
  // Verify details are displayed
  cy.get('[data-cy=stamp-title]').should('contain', 'Test Artwork');
  cy.get('[data-cy=stamp-description]').should('contain', 'Test description');
  cy.get('[data-cy=artist-name]').should('contain', 'Test Artist');
  cy.get('[data-cy=transaction-id]').should('contain', 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16');
});

declare global {
  namespace Cypress {
    interface Chainable {
      mockStampCreationFlow(): Chainable<Element>;
      createCompleteStamp(stampData: any, imagePath?: string): Chainable<Element>;
      verifyStampInGallery(stampData: any): Chainable<Element>;
      viewStampDetails(stampId: string): Chainable<Element>;
    }
  }
}
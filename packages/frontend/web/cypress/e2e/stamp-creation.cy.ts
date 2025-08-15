describe('Stamp Creation Flow', () => {
  beforeEach(() => {
    cy.visit('/');
    cy.clearStorage();
    cy.connectMockWallet('xverse');
  });

  it('should navigate to stamp creation page', () => {
    cy.get('[data-cy=create-stamp-nav]').click();
    cy.url().should('include', '/create');
    cy.get('[data-cy=stamp-creation-form]').should('be.visible');
  });

  it('should require wallet connection for stamp creation', () => {
    cy.disconnectWallet();
    cy.visit('/create');
    
    // Should show wallet connection prompt
    cy.get('[data-cy=wallet-required-message]')
      .should('be.visible')
      .and('contain', 'Please connect your wallet');
      
    cy.get('[data-cy=stamp-creation-form]').should('not.exist');
  });

  it('should upload and preview image successfully', () => {
    cy.visit('/create');
    cy.uploadStampImage('test-images/sample.png');
    
    // Should show image preview
    cy.get('[data-cy=image-preview]').should('be.visible');
    cy.get('[data-cy=image-preview] img').should('have.attr', 'src');
    
    // Should show image details
    cy.get('[data-cy=image-size]').should('be.visible');
    cy.get('[data-cy=image-format]').should('contain', 'PNG');
  });

  it('should validate image file types', () => {
    cy.visit('/create');
    
    // Try to upload invalid file type
    cy.get('[data-cy=image-upload-input]').selectFile('cypress/fixtures/invalid.txt', { force: true });
    
    // Should show error message
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'Invalid file type');
  });

  it('should validate image file size', () => {
    cy.visit('/create');
    
    // Mock large file upload
    cy.fixture('test-images/large.png', 'base64').then((fileContent) => {
      const blob = new Blob([fileContent], { type: 'image/png' });
      Object.defineProperty(blob, 'size', { value: 10 * 1024 * 1024 }); // 10MB
      
      const file = new File([blob], 'large.png', { type: 'image/png' });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);

      cy.get('[data-cy=image-upload-input]').trigger('drop', { dataTransfer });
    });
    
    // Should show error message
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'File too large');
  });

  it('should fill stamp form with validation', () => {
    cy.visit('/create');
    cy.uploadStampImage('test-images/sample.png');
    
    const stampData = {
      title: 'My Test Artwork',
      description: 'This is a test artwork created during E2E testing',
      artistName: 'Test Artist',
      collection: 'Test Collection',
      edition: 1,
      tags: ['test', 'cypress', 'e2e'],
      mode: 'balanced'
    };
    
    cy.fillStampForm(stampData);
    
    // Verify form fields are filled
    cy.get('[data-cy=stamp-title-input]').should('have.value', stampData.title);
    cy.get('[data-cy=stamp-description-input]').should('have.value', stampData.description);
    cy.get('[data-cy=artist-name-input]').should('have.value', stampData.artistName);
    cy.get('[data-cy=collection-input]').should('have.value', stampData.collection);
    cy.get('[data-cy=edition-input]').should('have.value', stampData.edition.toString());
  });

  it('should show fee estimates for different modes', () => {
    cy.visit('/create');
    cy.uploadStampImage('test-images/sample.png');
    
    // Mock fee estimation API
    cy.intercept('GET', '/api/fees/estimate*', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          instant: { satPerByte: 50, estimatedTime: '10 minutes', totalFee: 5000 },
          balanced: { satPerByte: 20, estimatedTime: '30 minutes', totalFee: 2000 },
          efficient: { satPerByte: 5, estimatedTime: '60 minutes', totalFee: 500 }
        }
      }
    }).as('feeEstimate');
    
    // Fill basic form to trigger fee estimation
    cy.get('[data-cy=stamp-title-input]').type('Test');
    
    cy.wait('@feeEstimate');
    
    // Should show fee estimates
    cy.get('[data-cy=fee-instant]').should('contain', '5000');
    cy.get('[data-cy=fee-balanced]').should('contain', '2000');
    cy.get('[data-cy=fee-efficient]').should('contain', '500');
  });

  it('should create stamp successfully with instant mode', () => {
    cy.visit('/create');
    
    const stampData = {
      title: 'Instant Mode Test',
      description: 'Testing instant mode creation',
      artistName: 'Speed Artist',
      mode: 'instant'
    };
    
    cy.createCompleteStamp(stampData);
    
    // Should show success message
    cy.get('[data-cy=success-message]')
      .should('be.visible')
      .and('contain', 'Stamp created successfully');
    
    // Should redirect to stamp details or gallery
    cy.url().should('match', /(\/stamp\/|\/gallery)/);
  });

  it('should create stamp successfully with balanced mode', () => {
    cy.visit('/create');
    
    const stampData = {
      title: 'Balanced Mode Test',
      description: 'Testing balanced mode creation',
      artistName: 'Balanced Artist',
      mode: 'balanced'
    };
    
    cy.createCompleteStamp(stampData);
    
    // Should show success message
    cy.get('[data-cy=success-message]').should('be.visible');
  });

  it('should create stamp successfully with efficient mode', () => {
    cy.visit('/create');
    
    const stampData = {
      title: 'Efficient Mode Test',
      description: 'Testing efficient mode creation',
      artistName: 'Efficient Artist',
      mode: 'efficient'
    };
    
    cy.createCompleteStamp(stampData);
    
    // Should show success message
    cy.get('[data-cy=success-message]').should('be.visible');
  });

  it('should handle insufficient balance error', () => {
    cy.mockWalletBalance(1000); // Very low balance
    cy.visit('/create');
    cy.uploadStampImage('test-images/sample.png');
    
    const stampData = {
      title: 'Low Balance Test',
      mode: 'instant'
    };
    
    cy.fillStampForm(stampData);
    
    // Should show insufficient balance error
    cy.get('[data-cy=create-stamp-button]').should('be.disabled');
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'Insufficient balance');
  });

  it('should handle transaction signing rejection', () => {
    cy.mockWalletRejection('User rejected transaction');
    cy.visit('/create');
    
    const stampData = {
      title: 'Rejection Test',
      description: 'Testing transaction rejection',
      artistName: 'Reject Artist'
    };
    
    cy.uploadStampImage('test-images/sample.png');
    cy.fillStampForm(stampData);
    cy.get('[data-cy=create-stamp-button]').click();
    
    // Should show rejection error
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'User rejected transaction');
  });

  it('should validate required fields', () => {
    cy.visit('/create');
    
    // Try to submit without filling required fields
    cy.get('[data-cy=create-stamp-button]').should('be.disabled');
    
    // Fill image only
    cy.uploadStampImage('test-images/sample.png');
    cy.get('[data-cy=create-stamp-button]').should('be.disabled');
    
    // Fill title
    cy.get('[data-cy=stamp-title-input]').type('Test Title');
    cy.get('[data-cy=create-stamp-button]').should('not.be.disabled');
  });

  it('should show transaction progress', () => {
    cy.visit('/create');
    
    const stampData = {
      title: 'Progress Test',
      description: 'Testing transaction progress',
      artistName: 'Progress Artist'
    };
    
    cy.uploadStampImage('test-images/sample.png');
    cy.fillStampForm(stampData);
    cy.mockStampCreationFlow();
    
    cy.get('[data-cy=create-stamp-button]').click();
    
    // Should show progress steps
    cy.get('[data-cy=progress-step-signing]').should('be.visible');
    cy.get('[data-cy=progress-step-broadcasting]').should('be.visible');
    cy.get('[data-cy=progress-step-confirming]').should('be.visible');
  });

  it('should allow canceling during creation', () => {
    cy.visit('/create');
    
    const stampData = {
      title: 'Cancel Test',
      artistName: 'Cancel Artist'
    };
    
    cy.uploadStampImage('test-images/sample.png');
    cy.fillStampForm(stampData);
    cy.get('[data-cy=create-stamp-button]').click();
    
    // Should show cancel button during progress
    cy.get('[data-cy=cancel-creation-button]').should('be.visible').click();
    
    // Should cancel and return to form
    cy.get('[data-cy=stamp-creation-form]').should('be.visible');
    cy.get('[data-cy=create-stamp-button]').should('not.be.disabled');
  });
});
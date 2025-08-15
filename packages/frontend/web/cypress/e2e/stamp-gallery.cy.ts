describe('Stamp Gallery', () => {
  beforeEach(() => {
    cy.visit('/gallery');
    cy.clearStorage();
  });

  it('should display gallery page with stamps', () => {
    // Mock gallery API
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 'stamp-1',
            title: 'Artwork 1',
            artistName: 'Artist 1',
            imageUrl: '/images/stamp-1.png',
            createdAt: '2024-01-01T00:00:00Z',
            status: 'confirmed'
          },
          {
            id: 'stamp-2',
            title: 'Artwork 2',
            artistName: 'Artist 2',
            imageUrl: '/images/stamp-2.png',
            createdAt: '2024-01-02T00:00:00Z',
            status: 'confirmed'
          }
        ],
        metadata: {
          pagination: {
            currentPage: 1,
            totalPages: 1,
            totalItems: 2,
            itemsPerPage: 20
          }
        }
      }
    }).as('getStamps');

    cy.wait('@getStamps');

    // Should display stamp cards
    cy.get('[data-cy=stamp-card]').should('have.length', 2);
    cy.get('[data-cy=stamp-card]').first().should('contain', 'Artwork 1');
    cy.get('[data-cy=stamp-card]').last().should('contain', 'Artwork 2');
  });

  it('should handle empty gallery', () => {
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [],
        metadata: {
          pagination: {
            currentPage: 1,
            totalPages: 0,
            totalItems: 0,
            itemsPerPage: 20
          }
        }
      }
    }).as('getEmptyStamps');

    cy.wait('@getEmptyStamps');

    // Should show empty state
    cy.get('[data-cy=empty-gallery]').should('be.visible');
    cy.get('[data-cy=empty-gallery]').should('contain', 'No stamps found');
    cy.get('[data-cy=create-first-stamp-button]').should('be.visible');
  });

  it('should filter stamps by search query', () => {
    // Mock initial load
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { id: 'stamp-1', title: 'Bitcoin Art', artistName: 'Crypto Artist' },
          { id: 'stamp-2', title: 'Digital Paint', artistName: 'Modern Artist' }
        ]
      }
    }).as('getAllStamps');

    // Mock search results
    cy.intercept('GET', '/api/stamps*search=bitcoin*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { id: 'stamp-1', title: 'Bitcoin Art', artistName: 'Crypto Artist' }
        ]
      }
    }).as('searchStamps');

    cy.wait('@getAllStamps');

    // Should show all stamps initially
    cy.get('[data-cy=stamp-card]').should('have.length', 2);

    // Search for specific stamp
    cy.get('[data-cy=search-input]').type('bitcoin');
    cy.get('[data-cy=search-button]').click();

    cy.wait('@searchStamps');

    // Should show filtered results
    cy.get('[data-cy=stamp-card]').should('have.length', 1);
    cy.get('[data-cy=stamp-card]').should('contain', 'Bitcoin Art');
  });

  it('should filter stamps by artist', () => {
    cy.intercept('GET', '/api/stamps*artist=Crypto+Artist*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { id: 'stamp-1', title: 'Bitcoin Art', artistName: 'Crypto Artist' }
        ]
      }
    }).as('filterByArtist');

    cy.get('[data-cy=artist-filter]').select('Crypto Artist');
    cy.wait('@filterByArtist');

    cy.get('[data-cy=stamp-card]').should('have.length', 1);
    cy.get('[data-cy=stamp-card]').should('contain', 'Crypto Artist');
  });

  it('should sort stamps by different criteria', () => {
    // Mock sorted results
    cy.intercept('GET', '/api/stamps*sort=created_desc*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { id: 'stamp-2', title: 'Newer Art', createdAt: '2024-01-02T00:00:00Z' },
          { id: 'stamp-1', title: 'Older Art', createdAt: '2024-01-01T00:00:00Z' }
        ]
      }
    }).as('sortByNewest');

    cy.get('[data-cy=sort-select]').select('Newest First');
    cy.wait('@sortByNewest');

    // Should show stamps in correct order
    cy.get('[data-cy=stamp-card]').first().should('contain', 'Newer Art');
    cy.get('[data-cy=stamp-card]').last().should('contain', 'Older Art');
  });

  it('should handle pagination', () => {
    // Mock first page
    cy.intercept('GET', '/api/stamps*page=1*', {
      statusCode: 200,
      body: {
        success: true,
        data: Array.from({ length: 20 }, (_, i) => ({
          id: `stamp-${i + 1}`,
          title: `Artwork ${i + 1}`,
          artistName: `Artist ${i + 1}`
        })),
        metadata: {
          pagination: {
            currentPage: 1,
            totalPages: 3,
            totalItems: 50,
            itemsPerPage: 20,
            hasNext: true,
            hasPrevious: false
          }
        }
      }
    }).as('getFirstPage');

    // Mock second page
    cy.intercept('GET', '/api/stamps*page=2*', {
      statusCode: 200,
      body: {
        success: true,
        data: Array.from({ length: 20 }, (_, i) => ({
          id: `stamp-${i + 21}`,
          title: `Artwork ${i + 21}`,
          artistName: `Artist ${i + 21}`
        })),
        metadata: {
          pagination: {
            currentPage: 2,
            totalPages: 3,
            totalItems: 50,
            itemsPerPage: 20,
            hasNext: true,
            hasPrevious: true
          }
        }
      }
    }).as('getSecondPage');

    cy.wait('@getFirstPage');

    // Should show pagination controls
    cy.get('[data-cy=pagination]').should('be.visible');
    cy.get('[data-cy=page-info]').should('contain', 'Page 1 of 3');
    cy.get('[data-cy=next-page-button]').should('be.visible');
    cy.get('[data-cy=previous-page-button]').should('be.disabled');

    // Navigate to next page
    cy.get('[data-cy=next-page-button]').click();
    cy.wait('@getSecondPage');

    // Should show second page content
    cy.get('[data-cy=page-info]').should('contain', 'Page 2 of 3');
    cy.get('[data-cy=previous-page-button]').should('not.be.disabled');
    cy.get('[data-cy=stamp-card]').first().should('contain', 'Artwork 21');
  });

  it('should navigate to stamp details on click', () => {
    // Mock gallery
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 'stamp-123',
            title: 'Clickable Art',
            artistName: 'Click Artist',
            imageUrl: '/images/stamp-123.png'
          }
        ]
      }
    }).as('getStamps');

    // Mock stamp details
    cy.intercept('GET', '/api/stamps/stamp-123', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          id: 'stamp-123',
          title: 'Clickable Art',
          artistName: 'Click Artist',
          description: 'Detailed description',
          txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16'
        }
      }
    }).as('getStampDetails');

    cy.wait('@getStamps');

    // Click on stamp card
    cy.get('[data-cy=stamp-card]').first().click();

    // Should navigate to details page
    cy.url().should('include', '/stamp/stamp-123');
    cy.wait('@getStampDetails');

    // Should show stamp details
    cy.get('[data-cy=stamp-title]').should('contain', 'Clickable Art');
    cy.get('[data-cy=stamp-description]').should('contain', 'Detailed description');
  });

  it('should show loading state', () => {
    // Mock slow API response
    cy.intercept('GET', '/api/stamps*', (req) => {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            statusCode: 200,
            body: { success: true, data: [] }
          });
        }, 2000);
      });
    }).as('getSlowStamps');

    // Should show loading state
    cy.get('[data-cy=loading-spinner]').should('be.visible');
    cy.get('[data-cy=loading-text]').should('contain', 'Loading stamps');

    cy.wait('@getSlowStamps');

    // Should hide loading state
    cy.get('[data-cy=loading-spinner]').should('not.exist');
  });

  it('should handle API errors gracefully', () => {
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 500,
      body: {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: 'Internal server error'
        }
      }
    }).as('getStampsError');

    cy.wait('@getStampsError');

    // Should show error message
    cy.get('[data-cy=error-message]')
      .should('be.visible')
      .and('contain', 'Failed to load stamps');
    
    cy.get('[data-cy=retry-button]').should('be.visible');
  });

  it('should retry loading stamps on error', () => {
    // First call fails
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 500,
      body: { success: false, error: { message: 'Server error' } }
    }).as('getStampsError');

    cy.wait('@getStampsError');

    // Mock successful retry
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { id: 'stamp-1', title: 'Retry Success', artistName: 'Retry Artist' }
        ]
      }
    }).as('getStampsRetry');

    // Click retry button
    cy.get('[data-cy=retry-button]').click();
    cy.wait('@getStampsRetry');

    // Should show stamps after successful retry
    cy.get('[data-cy=stamp-card]').should('have.length', 1);
    cy.get('[data-cy=error-message]').should('not.exist');
  });

  it('should allow sharing stamp', () => {
    cy.intercept('GET', '/api/stamps*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          {
            id: 'stamp-share',
            title: 'Shareable Art',
            artistName: 'Share Artist'
          }
        ]
      }
    }).as('getStamps');

    cy.wait('@getStamps');

    // Click share button on stamp card
    cy.get('[data-cy=stamp-card]').first().find('[data-cy=share-button]').click();

    // Should show share modal
    cy.get('[data-cy=share-modal]').should('be.visible');
    cy.get('[data-cy=share-url]').should('contain', '/stamp/stamp-share');

    // Should have copy button
    cy.get('[data-cy=copy-share-link]').click();

    // Should show success message
    cy.get('[data-cy=copy-success]')
      .should('be.visible')
      .and('contain', 'Link copied');
  });
});
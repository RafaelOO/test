/// <reference types="cypress" />
// ***********************************************
// This example commands.ts shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************

// Basic authentication commands
Cypress.Commands.add('login', (email: string, password: string) => {
  cy.visit('/login');
  cy.get('[data-cy=email-input]').type(email);
  cy.get('[data-cy=password-input]').type(password);
  cy.get('[data-cy=login-button]').click();
  cy.url().should('not.include', '/login');
});

Cypress.Commands.add('logout', () => {
  cy.get('[data-cy=user-menu]').click();
  cy.get('[data-cy=logout-button]').click();
  cy.url().should('include', '/login');
});

// Local storage helpers
Cypress.Commands.add('saveLocalStorage', () => {
  Object.keys(localStorage).forEach(key => {
    cy.task('setLocalStorage', { key, value: localStorage.getItem(key) });
  });
});

Cypress.Commands.add('restoreLocalStorage', () => {
  cy.task('getLocalStorage').then((storage: any) => {
    if (storage) {
      Object.keys(storage).forEach(key => {
        localStorage.setItem(key, storage[key]);
      });
    }
  });
});

// Session storage helpers
Cypress.Commands.add('clearStorage', () => {
  cy.clearLocalStorage();
  cy.clearCookies();
  cy.window().then((win) => {
    win.sessionStorage.clear();
  });
});

// Wait for network idle
Cypress.Commands.add('waitForNetworkIdle', (timeout = 5000) => {
  let requestCount = 0;
  let lastRequestTime = Date.now();

  cy.intercept('**', (req) => {
    requestCount++;
    lastRequestTime = Date.now();
    req.continue();
  }).as('allRequests');

  cy.waitUntil(() => {
    return Date.now() - lastRequestTime > 1000;
  }, {
    timeout,
    interval: 100,
    errorMsg: `Network did not idle within ${timeout}ms`
  });
});

// Custom assertions
Cypress.Commands.add('shouldBeVisible', { prevSubject: 'element' }, (subject) => {
  cy.wrap(subject).should('be.visible').and('not.have.css', 'opacity', '0');
});

Cypress.Commands.add('shouldBeHidden', { prevSubject: 'element' }, (subject) => {
  cy.wrap(subject).should('not.be.visible');
});

// File upload helper
Cypress.Commands.add('uploadFile', { prevSubject: 'element' }, (subject, fileName, fileType = 'image/png') => {
  cy.fixture(fileName, 'base64').then((fileContent) => {
    const blob = Cypress.Blob.base64StringToBlob(fileContent, fileType);
    const file = new File([blob], fileName, { type: fileType });
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    cy.wrap(subject).trigger('drop', {
      dataTransfer
    });
  });
});

// Drag and drop helper
Cypress.Commands.add('dragAndDrop', { prevSubject: 'element' }, (subject, target) => {
  cy.wrap(subject).trigger('mousedown', { button: 0 });
  cy.get(target).trigger('mousemove').trigger('mouseup');
});

// Keyboard shortcuts
Cypress.Commands.add('pressKey', (key: string, options?: any) => {
  cy.get('body').type(key, options);
});

Cypress.Commands.add('pressKeys', (keys: string[]) => {
  keys.forEach(key => {
    cy.get('body').type(key);
  });
});

// Scroll helpers
Cypress.Commands.add('scrollToBottom', () => {
  cy.window().its('scrollY').then((currentScrollY) => {
    cy.window().its('document.body.scrollHeight').then((scrollHeight) => {
      if (currentScrollY < scrollHeight) {
        cy.scrollTo('bottom');
      }
    });
  });
});

Cypress.Commands.add('scrollToTop', () => {
  cy.scrollTo('top');
});

// Error handling
Cypress.Commands.add('handleUncaughtException', () => {
  Cypress.on('uncaught:exception', (err, runnable) => {
    // returning false here prevents Cypress from failing the test
    return false;
  });
});

declare global {
  namespace Cypress {
    interface Chainable {
      login(email: string, password: string): Chainable<Element>;
      logout(): Chainable<Element>;
      saveLocalStorage(): Chainable<Element>;
      restoreLocalStorage(): Chainable<Element>;
      clearStorage(): Chainable<Element>;
      waitForNetworkIdle(timeout?: number): Chainable<Element>;
      shouldBeVisible(): Chainable<Element>;
      shouldBeHidden(): Chainable<Element>;
      uploadFile(fileName: string, fileType?: string): Chainable<Element>;
      dragAndDrop(target: string): Chainable<Element>;
      pressKey(key: string, options?: any): Chainable<Element>;
      pressKeys(keys: string[]): Chainable<Element>;
      scrollToBottom(): Chainable<Element>;
      scrollToTop(): Chainable<Element>;
      handleUncaughtException(): Chainable<Element>;
    }
  }
}
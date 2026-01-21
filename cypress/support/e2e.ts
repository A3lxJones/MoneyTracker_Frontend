/// <reference types="cypress" />

import './commands';

// Clear IndexedDB before each test
beforeEach(() => {
    cy.clearIndexedDB();
    localStorage.clear();
});

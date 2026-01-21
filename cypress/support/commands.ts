/// <reference types="cypress" />

// Custom commands for MoneyTracker

Cypress.Commands.add('login', (email: string, password: string) => {
    cy.visit('/login');
    cy.get('input[formControlName="email"]').type(email);
    cy.get('input[formControlName="password"]').type(password);
    cy.get('button[type="submit"]').click();
    cy.url().should('include', '/dashboard');
});

Cypress.Commands.add('register', (email: string, password: string, name?: string) => {
    cy.visit('/register');
    if (name) {
        cy.get('input[formControlName="name"]').type(name);
    }
    cy.get('input[formControlName="email"]').type(email);
    cy.get('input[formControlName="password"]').type(password);
    cy.get('input[formControlName="confirmPassword"]').type(password);
    cy.get('button[type="submit"]').click();
    cy.url().should('include', '/dashboard');
});

Cypress.Commands.add('clearIndexedDB', () => {
    cy.window().then((win) => {
        return new Cypress.Promise((resolve) => {
            const deleteRequest = win.indexedDB.deleteDatabase('MoneyTrackerDB');
            deleteRequest.onsuccess = () => resolve(undefined);
            deleteRequest.onerror = () => resolve(undefined);
        });
    });
});

declare global {
    namespace Cypress {
        interface Chainable {
            login(email: string, password: string): Chainable<void>;
            register(email: string, password: string, name?: string): Chainable<void>;
            clearIndexedDB(): Chainable<void>;
        }
    }
}

export { };

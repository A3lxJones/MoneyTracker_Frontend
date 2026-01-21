describe('Authentication', () => {
    beforeEach(() => {
        cy.clearIndexedDB();
        localStorage.clear();
    });

    describe('Login', () => {
        it('should display login page', () => {
            cy.visit('/login');
            cy.contains('MoneyTracker').should('be.visible');
            cy.contains('Sign in to your account').should('be.visible');
        });

        it('should show validation errors for empty fields', () => {
            cy.visit('/login');
            cy.get('button[type="submit"]').should('be.disabled');
        });

        it('should show validation error for invalid email', () => {
            cy.visit('/login');
            cy.get('input[formControlName="email"]').type('invalid-email');
            cy.get('input[formControlName="password"]').click();
            cy.contains('Please enter a valid email').should('be.visible');
        });

        it('should navigate to register page', () => {
            cy.visit('/login');
            cy.contains('Register').click();
            cy.url().should('include', '/register');
        });
    });

    describe('Register', () => {
        it('should display register page', () => {
            cy.visit('/register');
            cy.contains('Create your account').should('be.visible');
        });

        it('should show password mismatch error', () => {
            cy.visit('/register');
            cy.get('input[formControlName="email"]').type('test@example.com');
            cy.get('input[formControlName="password"]').type('password123');
            cy.get('input[formControlName="confirmPassword"]').type('different');
            cy.contains('Passwords do not match').should('be.visible');
        });

        it('should navigate to login page', () => {
            cy.visit('/register');
            cy.contains('Sign In').click();
            cy.url().should('include', '/login');
        });
    });

    describe('Auth Guard', () => {
        it('should redirect to login when accessing protected route', () => {
            cy.visit('/dashboard');
            cy.url().should('include', '/login');
        });

        it('should redirect to login when accessing accounts', () => {
            cy.visit('/accounts');
            cy.url().should('include', '/login');
        });
    });
});

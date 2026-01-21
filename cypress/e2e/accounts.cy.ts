describe('Accounts Management', () => {
    beforeEach(() => {
        // Mock auth - set token directly
        localStorage.setItem('auth_token', 'mock-jwt-token');
        localStorage.setItem('auth_user', JSON.stringify({
            id: 'test-user-1',
            email: 'test@example.com',
            name: 'Test User'
        }));

        // Intercept auth validation
        cy.intercept('GET', '**/auth/me', {
            statusCode: 200,
            body: {
                success: true,
                data: { id: 'test-user-1', email: 'test@example.com', name: 'Test User' }
            }
        });
    });

    it('should display empty state when no accounts', () => {
        cy.visit('/accounts');
        cy.contains('No Accounts Yet').should('be.visible');
        cy.contains('Add Your First Account').should('be.visible');
    });

    it('should open add account dialog', () => {
        cy.visit('/accounts');
        cy.contains('Add Account').click();
        cy.contains('Add Account').should('be.visible');
        cy.get('input[formControlName="name"]').should('be.visible');
    });

    it('should create a new account', () => {
        cy.visit('/accounts');
        cy.contains('Add Account').click();

        cy.get('input[formControlName="name"]').type('My Checking Account');
        cy.get('mat-select[formControlName="type"]').click();
        cy.get('mat-option').contains('Checking').click();
        cy.get('input[formControlName="balance"]').clear().type('1000');

        cy.contains('Create').click();

        cy.contains('Account created successfully').should('be.visible');
        cy.contains('My Checking Account').should('be.visible');
        cy.contains('$1,000.00').should('be.visible');
    });

    it('should edit an existing account', () => {
        // First create an account
        cy.visit('/accounts');
        cy.contains('Add Account').click();
        cy.get('input[formControlName="name"]').type('Test Account');
        cy.contains('Create').click();
        cy.contains('Test Account').should('be.visible');

        // Now edit it
        cy.get('button[mat-icon-button]').first().click();
        cy.contains('Edit').click();

        cy.get('input[formControlName="name"]').clear().type('Updated Account');
        cy.contains('Update').click();

        cy.contains('Account updated successfully').should('be.visible');
        cy.contains('Updated Account').should('be.visible');
    });

    it('should delete an account', () => {
        // First create an account
        cy.visit('/accounts');
        cy.contains('Add Account').click();
        cy.get('input[formControlName="name"]').type('Account to Delete');
        cy.contains('Create').click();
        cy.contains('Account to Delete').should('be.visible');

        // Now delete it
        cy.get('button[mat-icon-button]').first().click();
        cy.contains('Delete').click();

        // Confirm deletion
        cy.on('window:confirm', () => true);

        cy.contains('Account deleted').should('be.visible');
        cy.contains('No Accounts Yet').should('be.visible');
    });
});

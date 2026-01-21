describe('Backup & Restore', () => {
    beforeEach(() => {
        // Mock auth
        localStorage.setItem('auth_token', 'mock-jwt-token');
        localStorage.setItem('auth_user', JSON.stringify({
            id: 'test-user-1',
            email: 'test@example.com',
            name: 'Test User'
        }));

        cy.intercept('GET', '**/auth/me', {
            statusCode: 200,
            body: {
                success: true,
                data: { id: 'test-user-1', email: 'test@example.com', name: 'Test User' }
            }
        });
    });

    it('should display backup page', () => {
        cy.visit('/backup');
        cy.contains('Backup & Settings').should('be.visible');
        cy.contains('Export Data').should('be.visible');
        cy.contains('Cloud Backups').should('be.visible');
    });

    it('should show local data summary', () => {
        cy.visit('/backup');
        cy.contains('Accounts').should('be.visible');
        cy.contains('Transactions').should('be.visible');
        cy.contains('Categories').should('be.visible');
    });

    it('should allow downloading local backup', () => {
        cy.visit('/backup');
        cy.contains('Download Local Backup').should('be.visible');
    });

    describe('Cloud Backup', () => {
        it('should show export to cloud button', () => {
            cy.visit('/backup');
            cy.contains('Export to Cloud').should('be.visible');
        });

        it('should successfully export to cloud', () => {
            cy.intercept('POST', '**/exports', {
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        filename: 'test-user-1_1234567890.json',
                        message: 'Backup saved successfully'
                    }
                }
            }).as('exportBackup');

            cy.intercept('GET', '**/exports', {
                statusCode: 200,
                body: {
                    success: true,
                    data: []
                }
            });

            cy.visit('/backup');
            cy.contains('Export to Cloud').click();

            cy.wait('@exportBackup');
            cy.contains('Backup saved').should('be.visible');
        });

        it('should list cloud backups', () => {
            cy.intercept('GET', '**/exports', {
                statusCode: 200,
                body: {
                    success: true,
                    data: [
                        {
                            filename: 'test-user-1_1234567890.json',
                            createdAt: '2025-01-21T10:00:00.000Z',
                            size: 1024
                        }
                    ]
                }
            }).as('listBackups');

            cy.visit('/backup');
            cy.wait('@listBackups');
            cy.contains('test-user-1_1234567890.json').should('be.visible');
        });
    });

    describe('Restore', () => {
        it('should open restore dialog when clicking restore', () => {
            cy.intercept('GET', '**/exports', {
                statusCode: 200,
                body: {
                    success: true,
                    data: [
                        {
                            filename: 'backup.json',
                            createdAt: '2025-01-21T10:00:00.000Z',
                            size: 1024
                        }
                    ]
                }
            });

            cy.intercept('GET', '**/exports/backup.json', {
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        accounts: [{ id: '1', name: 'Test', type: 'checking', balance: 100, currency: 'USD', is_active: true, created_at: '', updated_at: '' }],
                        transactions: [],
                        categories: [],
                        exportedAt: '2025-01-21T10:00:00.000Z',
                        version: '1.0.0'
                    }
                }
            });

            cy.visit('/backup');
            cy.get('button[mat-icon-button]').contains('restore').click();

            cy.contains('Restore Backup').should('be.visible');
            cy.contains('Backup Contents').should('be.visible');
            cy.contains('1').should('be.visible'); // 1 account
        });

        it('should show restore mode options', () => {
            cy.intercept('GET', '**/exports', {
                statusCode: 200,
                body: {
                    success: true,
                    data: [{ filename: 'backup.json', createdAt: '2025-01-21T10:00:00.000Z', size: 1024 }]
                }
            });

            cy.intercept('GET', '**/exports/backup.json', {
                statusCode: 200,
                body: {
                    success: true,
                    data: {
                        accounts: [],
                        transactions: [],
                        categories: [],
                        exportedAt: '2025-01-21T10:00:00.000Z',
                        version: '1.0.0'
                    }
                }
            });

            cy.visit('/backup');
            cy.get('button[mat-icon-button]').contains('restore').click();

            cy.contains('Overwrite').should('be.visible');
            cy.contains('Merge').should('be.visible');
        });
    });

    describe('Danger Zone', () => {
        it('should show clear all data button', () => {
            cy.visit('/backup');
            cy.contains('Danger Zone').should('be.visible');
            cy.contains('Clear All Local Data').should('be.visible');
        });
    });
});

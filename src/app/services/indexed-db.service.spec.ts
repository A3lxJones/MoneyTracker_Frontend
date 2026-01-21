import { TestBed } from '@angular/core/testing';
import { IndexedDbService } from './indexed-db.service';
import { Account, Transaction, Category, BackupData } from '../models';

describe('IndexedDbService', () => {
    let service: IndexedDbService;

    beforeEach(() => {
        TestBed.configureTestingModule({});
        service = TestBed.inject(IndexedDbService);
    });

    afterEach(async () => {
        await service.clearAllData();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('Accounts', () => {
        it('should create an account', async () => {
            const account = await service.createAccount({
                name: 'Test Account',
                type: 'checking',
                balance: 1000,
                currency: 'USD',
                is_active: true
            });

            expect(account.id).toBeTruthy();
            expect(account.name).toBe('Test Account');
            expect(account.balance).toBe(1000);
            expect(account.created_at).toBeTruthy();
            expect(account.updated_at).toBeTruthy();
        });

        it('should get an account by id', async () => {
            const created = await service.createAccount({
                name: 'Test Account',
                type: 'savings',
                balance: 500,
                currency: 'USD',
                is_active: true
            });

            const retrieved = await service.getAccount(created.id);
            expect(retrieved).toBeTruthy();
            expect(retrieved?.name).toBe('Test Account');
        });

        it('should get all accounts', async () => {
            await service.createAccount({
                name: 'Account 1',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            await service.createAccount({
                name: 'Account 2',
                type: 'savings',
                balance: 200,
                currency: 'USD',
                is_active: true
            });

            const accounts = await service.getAllAccounts();
            expect(accounts.length).toBe(2);
        });

        it('should update an account', async () => {
            const account = await service.createAccount({
                name: 'Original Name',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            const updated = await service.updateAccount(account.id, { name: 'Updated Name' });
            expect(updated?.name).toBe('Updated Name');
            expect(updated?.balance).toBe(100);
        });

        it('should delete an account', async () => {
            const account = await service.createAccount({
                name: 'To Delete',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            const deleted = await service.deleteAccount(account.id);
            expect(deleted).toBe(true);

            const retrieved = await service.getAccount(account.id);
            expect(retrieved).toBeUndefined();
        });

        it('should get only active accounts', async () => {
            await service.createAccount({
                name: 'Active',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            await service.createAccount({
                name: 'Inactive',
                type: 'savings',
                balance: 200,
                currency: 'USD',
                is_active: false
            });

            const activeAccounts = await service.getActiveAccounts();
            expect(activeAccounts.length).toBe(1);
            expect(activeAccounts[0].name).toBe('Active');
        });
    });

    describe('Categories', () => {
        it('should create a category', async () => {
            const category = await service.createCategory({
                name: 'Test Category',
                type: 'expense',
                color: '#ff0000',
                icon: 'shopping_cart'
            });

            expect(category.id).toBeTruthy();
            expect(category.name).toBe('Test Category');
            expect(category.type).toBe('expense');
        });

        it('should get categories by type', async () => {
            await service.createCategory({
                name: 'Income Cat',
                type: 'income'
            });

            await service.createCategory({
                name: 'Expense Cat',
                type: 'expense'
            });

            const incomeCategories = await service.getCategoriesByType('income');
            expect(incomeCategories.length).toBe(1);
            expect(incomeCategories[0].name).toBe('Income Cat');
        });
    });

    describe('Transactions', () => {
        let testAccount: Account;
        let testCategory: Category;

        beforeEach(async () => {
            testAccount = await service.createAccount({
                name: 'Test Account',
                type: 'checking',
                balance: 1000,
                currency: 'USD',
                is_active: true
            });

            testCategory = await service.createCategory({
                name: 'Test Category',
                type: 'expense'
            });
        });

        it('should create a transaction and update account balance', async () => {
            const transaction = await service.createTransaction({
                account_id: testAccount.id,
                category_id: testCategory.id,
                amount: 100,
                type: 'expense',
                transaction_date: new Date().toISOString()
            });

            expect(transaction.id).toBeTruthy();
            expect(transaction.amount).toBe(100);

            // Check that account balance was updated
            const updatedAccount = await service.getAccount(testAccount.id);
            expect(updatedAccount?.balance).toBe(900); // 1000 - 100
        });

        it('should add to balance for income transactions', async () => {
            const incomeCategory = await service.createCategory({
                name: 'Salary',
                type: 'income'
            });

            await service.createTransaction({
                account_id: testAccount.id,
                category_id: incomeCategory.id,
                amount: 500,
                type: 'income',
                transaction_date: new Date().toISOString()
            });

            const updatedAccount = await service.getAccount(testAccount.id);
            expect(updatedAccount?.balance).toBe(1500); // 1000 + 500
        });

        it('should delete a transaction and revert balance', async () => {
            const transaction = await service.createTransaction({
                account_id: testAccount.id,
                category_id: testCategory.id,
                amount: 100,
                type: 'expense',
                transaction_date: new Date().toISOString()
            });

            // Balance should be 900 after expense
            let account = await service.getAccount(testAccount.id);
            expect(account?.balance).toBe(900);

            // Delete transaction
            await service.deleteTransaction(transaction.id);

            // Balance should be back to 1000
            account = await service.getAccount(testAccount.id);
            expect(account?.balance).toBe(1000);
        });
    });

    describe('Backup/Restore', () => {
        it('should export all data', async () => {
            await service.createAccount({
                name: 'Account 1',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            await service.createCategory({
                name: 'Category 1',
                type: 'expense'
            });

            const backup = await service.exportAllData();

            expect(backup.accounts.length).toBe(1);
            expect(backup.categories.length).toBe(1);
            expect(backup.exportedAt).toBeTruthy();
            expect(backup.version).toBe('1.0.0');
        });

        it('should import data in overwrite mode', async () => {
            // Create some existing data
            await service.createAccount({
                name: 'Existing Account',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            const backupData: BackupData = {
                accounts: [{
                    id: 'imported-1',
                    name: 'Imported Account',
                    type: 'savings',
                    balance: 500,
                    currency: 'USD',
                    is_active: true,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                }],
                transactions: [],
                categories: [],
                exportedAt: new Date().toISOString(),
                version: '1.0.0'
            };

            const result = await service.importData(backupData, 'overwrite');

            expect(result.accountsImported).toBe(1);

            const accounts = await service.getAllAccounts();
            expect(accounts.length).toBe(1);
            expect(accounts[0].name).toBe('Imported Account');
        });

        it('should import data in merge mode', async () => {
            // Create existing account
            const existing = await service.createAccount({
                name: 'Existing Account',
                type: 'checking',
                balance: 100,
                currency: 'USD',
                is_active: true
            });

            const backupData: BackupData = {
                accounts: [{
                    id: 'new-account-1',
                    name: 'New Account',
                    type: 'savings',
                    balance: 500,
                    currency: 'USD',
                    is_active: true,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                }],
                transactions: [],
                categories: [],
                exportedAt: new Date().toISOString(),
                version: '1.0.0'
            };

            const result = await service.importData(backupData, 'merge');

            expect(result.accountsImported).toBe(1);

            const accounts = await service.getAllAccounts();
            expect(accounts.length).toBe(2); // Both existing and new
        });
    });

    describe('Dashboard Summary', () => {
        it('should calculate dashboard summary', async () => {
            const account = await service.createAccount({
                name: 'Main Account',
                type: 'checking',
                balance: 1000,
                currency: 'USD',
                is_active: true
            });

            const incomeCategory = await service.createCategory({
                name: 'Salary',
                type: 'income'
            });

            const expenseCategory = await service.createCategory({
                name: 'Food',
                type: 'expense'
            });

            // Add income transaction for current month
            await service.createTransaction({
                account_id: account.id,
                category_id: incomeCategory.id,
                amount: 500,
                type: 'income',
                transaction_date: new Date().toISOString()
            });

            // Add expense transaction for current month
            await service.createTransaction({
                account_id: account.id,
                category_id: expenseCategory.id,
                amount: 100,
                type: 'expense',
                transaction_date: new Date().toISOString()
            });

            const summary = await service.getDashboardSummary();

            expect(summary.accountCount).toBe(1);
            expect(summary.totalBalance).toBe(1400); // 1000 + 500 - 100
            expect(summary.monthlyIncome).toBe(500);
            expect(summary.monthlyExpense).toBe(100);
        });
    });
});

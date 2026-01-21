import { Injectable } from '@angular/core';
import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { v4 as uuidv4 } from 'uuid';
import {
    Account,
    Transaction,
    Category,
    AppMeta,
    BackupData,
    TransactionFilter
} from '../models';

interface MoneyTrackerDB extends DBSchema {
    accounts: {
        key: string;
        value: Account;
        indexes: { 'by-name': string; 'by-type': string };
    };
    transactions: {
        key: string;
        value: Transaction;
        indexes: {
            'by-account': string;
            'by-category': string;
            'by-date': string;
            'by-type': string;
        };
    };
    categories: {
        key: string;
        value: Category;
        indexes: { 'by-type': string };
    };
    meta: {
        key: string;
        value: AppMeta;
    };
}

const DB_NAME = 'MoneyTrackerDB';
const DB_VERSION = 1;

@Injectable({
    providedIn: 'root'
})
export class IndexedDbService {
    private db: IDBPDatabase<MoneyTrackerDB> | null = null;
    private dbPromise: Promise<IDBPDatabase<MoneyTrackerDB>> | null = null;

    async getDb(): Promise<IDBPDatabase<MoneyTrackerDB>> {
        if (this.db) return this.db;

        if (!this.dbPromise) {
            this.dbPromise = this.initDb();
        }

        this.db = await this.dbPromise;
        return this.db;
    }

    private async initDb(): Promise<IDBPDatabase<MoneyTrackerDB>> {
        return openDB<MoneyTrackerDB>(DB_NAME, DB_VERSION, {
            upgrade(db) {
                // Accounts store
                if (!db.objectStoreNames.contains('accounts')) {
                    const accountStore = db.createObjectStore('accounts', { keyPath: 'id' });
                    accountStore.createIndex('by-name', 'name');
                    accountStore.createIndex('by-type', 'type');
                }

                // Transactions store
                if (!db.objectStoreNames.contains('transactions')) {
                    const transactionStore = db.createObjectStore('transactions', { keyPath: 'id' });
                    transactionStore.createIndex('by-account', 'account_id');
                    transactionStore.createIndex('by-category', 'category_id');
                    transactionStore.createIndex('by-date', 'transaction_date');
                    transactionStore.createIndex('by-type', 'type');
                }

                // Categories store
                if (!db.objectStoreNames.contains('categories')) {
                    const categoryStore = db.createObjectStore('categories', { keyPath: 'id' });
                    categoryStore.createIndex('by-type', 'type');
                }

                // Meta store
                if (!db.objectStoreNames.contains('meta')) {
                    db.createObjectStore('meta', { keyPath: 'key' });
                }
            }
        });
    }

    // ============ ACCOUNTS ============

    async createAccount(account: Omit<Account, 'id' | 'created_at' | 'updated_at'>): Promise<Account> {
        const db = await this.getDb();
        const now = new Date().toISOString();
        const newAccount: Account = {
            ...account,
            id: uuidv4(),
            created_at: now,
            updated_at: now
        };
        await db.put('accounts', newAccount);
        return newAccount;
    }

    async getAccount(id: string): Promise<Account | undefined> {
        const db = await this.getDb();
        return db.get('accounts', id);
    }

    async getAllAccounts(): Promise<Account[]> {
        const db = await this.getDb();
        return db.getAll('accounts');
    }

    async getActiveAccounts(): Promise<Account[]> {
        const accounts = await this.getAllAccounts();
        return accounts.filter(a => a.is_active);
    }

    async updateAccount(id: string, updates: Partial<Account>): Promise<Account | undefined> {
        const db = await this.getDb();
        const existing = await db.get('accounts', id);
        if (!existing) return undefined;

        const updated: Account = {
            ...existing,
            ...updates,
            id,
            updated_at: new Date().toISOString()
        };
        await db.put('accounts', updated);
        return updated;
    }

    async deleteAccount(id: string): Promise<boolean> {
        const db = await this.getDb();
        const existing = await db.get('accounts', id);
        if (!existing) return false;
        await db.delete('accounts', id);
        return true;
    }

    // ============ TRANSACTIONS ============

    async createTransaction(transaction: Omit<Transaction, 'id' | 'created_at' | 'updated_at'>): Promise<Transaction> {
        const db = await this.getDb();
        const now = new Date().toISOString();
        const newTransaction: Transaction = {
            ...transaction,
            id: uuidv4(),
            created_at: now,
            updated_at: now
        };
        await db.put('transactions', newTransaction);

        // Update account balance
        await this.updateAccountBalance(transaction.account_id, transaction.amount, transaction.type);

        return newTransaction;
    }

    async getTransaction(id: string): Promise<Transaction | undefined> {
        const db = await this.getDb();
        return db.get('transactions', id);
    }

    async getAllTransactions(): Promise<Transaction[]> {
        const db = await this.getDb();
        return db.getAll('transactions');
    }

    async getTransactionsByFilter(filter: TransactionFilter): Promise<Transaction[]> {
        let transactions = await this.getAllTransactions();

        if (filter.accountId) {
            transactions = transactions.filter(t => t.account_id === filter.accountId);
        }
        if (filter.categoryId) {
            transactions = transactions.filter(t => t.category_id === filter.categoryId);
        }
        if (filter.type) {
            transactions = transactions.filter(t => t.type === filter.type);
        }
        if (filter.startDate) {
            transactions = transactions.filter(t => t.transaction_date >= filter.startDate!);
        }
        if (filter.endDate) {
            transactions = transactions.filter(t => t.transaction_date <= filter.endDate!);
        }

        return transactions.sort((a, b) =>
            new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
        );
    }

    async getRecentTransactions(limit: number = 10): Promise<Transaction[]> {
        const transactions = await this.getAllTransactions();
        return transactions
            .sort((a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime())
            .slice(0, limit);
    }

    async updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined> {
        const db = await this.getDb();
        const existing = await db.get('transactions', id);
        if (!existing) return undefined;

        // Revert old balance impact
        await this.updateAccountBalance(
            existing.account_id,
            -existing.amount,
            existing.type
        );

        const updated: Transaction = {
            ...existing,
            ...updates,
            id,
            updated_at: new Date().toISOString()
        };
        await db.put('transactions', updated);

        // Apply new balance impact
        await this.updateAccountBalance(updated.account_id, updated.amount, updated.type);

        return updated;
    }

    async deleteTransaction(id: string): Promise<boolean> {
        const db = await this.getDb();
        const existing = await db.get('transactions', id);
        if (!existing) return false;

        // Revert balance impact
        await this.updateAccountBalance(
            existing.account_id,
            -existing.amount,
            existing.type
        );

        await db.delete('transactions', id);
        return true;
    }

    private async updateAccountBalance(accountId: string, amount: number, type: 'income' | 'expense'): Promise<void> {
        const account = await this.getAccount(accountId);
        if (!account) return;

        const adjustment = type === 'income' ? amount : -amount;
        await this.updateAccount(accountId, {
            balance: account.balance + adjustment
        });
    }

    // ============ CATEGORIES ============

    async createCategory(category: Omit<Category, 'id'>): Promise<Category> {
        const db = await this.getDb();
        const newCategory: Category = {
            ...category,
            id: uuidv4()
        };
        await db.put('categories', newCategory);
        return newCategory;
    }

    async getCategory(id: string): Promise<Category | undefined> {
        const db = await this.getDb();
        return db.get('categories', id);
    }

    async getAllCategories(): Promise<Category[]> {
        const db = await this.getDb();
        return db.getAll('categories');
    }

    async getCategoriesByType(type: 'income' | 'expense'): Promise<Category[]> {
        const categories = await this.getAllCategories();
        return categories.filter(c => c.type === type);
    }

    async updateCategory(id: string, updates: Partial<Category>): Promise<Category | undefined> {
        const db = await this.getDb();
        const existing = await db.get('categories', id);
        if (!existing) return undefined;

        const updated: Category = {
            ...existing,
            ...updates,
            id
        };
        await db.put('categories', updated);
        return updated;
    }

    async deleteCategory(id: string): Promise<boolean> {
        const db = await this.getDb();
        const existing = await db.get('categories', id);
        if (!existing) return false;
        await db.delete('categories', id);
        return true;
    }

    // ============ META ============

    async setMeta(key: string, value: string | number | boolean | null): Promise<void> {
        const db = await this.getDb();
        await db.put('meta', { key, value });
    }

    async getMeta(key: string): Promise<string | number | boolean | null | undefined> {
        const db = await this.getDb();
        const meta = await db.get('meta', key);
        return meta?.value;
    }

    async getAllMeta(): Promise<AppMeta[]> {
        const db = await this.getDb();
        return db.getAll('meta');
    }

    // ============ BACKUP / EXPORT ============

    async exportAllData(): Promise<BackupData> {
        const [accounts, transactions, categories] = await Promise.all([
            this.getAllAccounts(),
            this.getAllTransactions(),
            this.getAllCategories()
        ]);

        return {
            accounts,
            transactions,
            categories,
            exportedAt: new Date().toISOString(),
            version: '1.0.0'
        };
    }

    async importData(data: BackupData, mode: 'overwrite' | 'merge' = 'overwrite'): Promise<{
        accountsImported: number;
        transactionsImported: number;
        categoriesImported: number;
    }> {
        const db = await this.getDb();

        if (mode === 'overwrite') {
            // Clear all stores
            await Promise.all([
                db.clear('accounts'),
                db.clear('transactions'),
                db.clear('categories')
            ]);

            // Import all data
            const tx = db.transaction(['accounts', 'transactions', 'categories'], 'readwrite');

            for (const account of data.accounts) {
                await tx.objectStore('accounts').put(account);
            }
            for (const transaction of data.transactions) {
                await tx.objectStore('transactions').put(transaction);
            }
            for (const category of data.categories) {
                await tx.objectStore('categories').put(category);
            }

            await tx.done;

            return {
                accountsImported: data.accounts.length,
                transactionsImported: data.transactions.length,
                categoriesImported: data.categories.length
            };
        } else {
            // Merge mode - update by id using updated_at timestamp comparison
            let accountsImported = 0;
            let transactionsImported = 0;
            let categoriesImported = 0;

            for (const account of data.accounts) {
                const existing = await this.getAccount(account.id);
                if (!existing || new Date(account.updated_at) > new Date(existing.updated_at)) {
                    await db.put('accounts', account);
                    accountsImported++;
                }
            }

            for (const transaction of data.transactions) {
                const existing = await this.getTransaction(transaction.id);
                if (!existing || new Date(transaction.updated_at) > new Date(existing.updated_at)) {
                    await db.put('transactions', transaction);
                    transactionsImported++;
                }
            }

            for (const category of data.categories) {
                const existing = await this.getCategory(category.id);
                if (!existing) {
                    await db.put('categories', category);
                    categoriesImported++;
                }
            }

            return { accountsImported, transactionsImported, categoriesImported };
        }
    }

    async clearAllData(): Promise<void> {
        const db = await this.getDb();
        await Promise.all([
            db.clear('accounts'),
            db.clear('transactions'),
            db.clear('categories'),
            db.clear('meta')
        ]);
    }

    // ============ DASHBOARD HELPERS ============

    async getDashboardSummary(): Promise<{
        totalBalance: number;
        monthlyIncome: number;
        monthlyExpense: number;
        accountCount: number;
    }> {
        const accounts = await this.getActiveAccounts();
        const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
        const accountCount = accounts.length;

        // Get current month transactions
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

        const monthlyTransactions = await this.getTransactionsByFilter({
            startDate: startOfMonth,
            endDate: endOfMonth
        });

        const monthlyIncome = monthlyTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const monthlyExpense = monthlyTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        return { totalBalance, monthlyIncome, monthlyExpense, accountCount };
    }

    // ============ SEED DEFAULT DATA ============

    async seedDefaultCategories(): Promise<void> {
        const existingCategories = await this.getAllCategories();
        if (existingCategories.length > 0) return;

        const defaultCategories: Omit<Category, 'id'>[] = [
            { name: 'Salary', type: 'income', color: '#4caf50', icon: 'payments' },
            { name: 'Freelance', type: 'income', color: '#8bc34a', icon: 'work' },
            { name: 'Investment', type: 'income', color: '#009688', icon: 'trending_up' },
            { name: 'Other Income', type: 'income', color: '#00bcd4', icon: 'attach_money' },
            { name: 'Food & Dining', type: 'expense', color: '#ff9800', icon: 'restaurant' },
            { name: 'Transportation', type: 'expense', color: '#ff5722', icon: 'directions_car' },
            { name: 'Shopping', type: 'expense', color: '#e91e63', icon: 'shopping_cart' },
            { name: 'Entertainment', type: 'expense', color: '#9c27b0', icon: 'movie' },
            { name: 'Bills & Utilities', type: 'expense', color: '#673ab7', icon: 'receipt' },
            { name: 'Healthcare', type: 'expense', color: '#f44336', icon: 'local_hospital' },
            { name: 'Education', type: 'expense', color: '#3f51b5', icon: 'school' },
            { name: 'Other Expense', type: 'expense', color: '#607d8b', icon: 'more_horiz' }
        ];

        for (const category of defaultCategories) {
            await this.createCategory(category);
        }
    }
}

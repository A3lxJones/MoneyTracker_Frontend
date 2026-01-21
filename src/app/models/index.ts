// Account Types
export type AccountType = 'checking' | 'savings' | 'investment' | 'cash' | 'credit_card' | 'other';

export interface Account {
    id: string;
    name: string;
    type: AccountType;
    balance: number;
    currency: string;
    description?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

// Transaction Types
export type TransactionType = 'income' | 'expense';

export interface Transaction {
    id: string;
    account_id: string;
    category_id: string;
    amount: number;
    type: TransactionType;
    description?: string;
    transaction_date: string;
    created_at: string;
    updated_at: string;
}

// Category Types
export interface Category {
    id: string;
    name: string;
    type: TransactionType;
    color?: string;
    icon?: string;
}

// Meta store for app-level metadata
export interface AppMeta {
    key: string;
    value: string | number | boolean | null;
}

// Backup data format (matches backend BackupData interface)
export interface BackupData {
    accounts: Account[];
    transactions: Transaction[];
    categories: Category[];
    exportedAt: string;
    version: string;
}

// Auth types
export interface User {
    id: string;
    email: string;
    name?: string;
    created_at: string;
}

export interface AuthResponse {
    success: boolean;
    data: {
        user: User;
        token: string;
    };
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
    name?: string;
}

// API Response types
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    error?: string;
}

export interface BackupListItem {
    filename: string;
    createdAt: string;
    size: number;
}

export interface BackupUploadResponse {
    filename: string;
    message: string;
}

// Filter types
export interface TransactionFilter {
    accountId?: string;
    categoryId?: string;
    type?: TransactionType;
    startDate?: string;
    endDate?: string;
}

// Summary types
export interface DashboardSummary {
    totalBalance: number;
    monthlyIncome: number;
    monthlyExpense: number;
    accountCount: number;
    recentTransactions: Transaction[];
}

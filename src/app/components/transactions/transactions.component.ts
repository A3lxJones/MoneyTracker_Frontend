import { Component, OnInit, signal, inject, computed } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { IndexedDbService } from '../../services/indexed-db.service';
import { Transaction, Account, Category, TransactionType, TransactionFilter } from '../../models';

@Component({
    selector: 'app-transactions',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatTableModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatSnackBarModule,
        MatProgressSpinnerModule,
        MatMenuModule,
        MatChipsModule,
        MatButtonToggleModule,
        MatPaginatorModule,
        CurrencyPipe,
        DatePipe
    ],
    template: `
    <div class="transactions-container">
      <div class="page-header">
        <h1>Transactions</h1>
        <button mat-raised-button color="primary" (click)="openTransactionDialog()">
          <mat-icon>add</mat-icon>
          Add Transaction
        </button>
      </div>

      <!-- Filters -->
      <mat-card class="filters-card">
        <mat-card-content>
          <div class="filters-row">
            <mat-form-field appearance="outline">
              <mat-label>Account</mat-label>
              <mat-select [(value)]="filterAccount" (selectionChange)="applyFilters()">
                <mat-option value="">All Accounts</mat-option>
                @for (account of accounts(); track account.id) {
                  <mat-option [value]="account.id">{{ account.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Category</mat-label>
              <mat-select [(value)]="filterCategory" (selectionChange)="applyFilters()">
                <mat-option value="">All Categories</mat-option>
                @for (category of categories(); track category.id) {
                  <mat-option [value]="category.id">{{ category.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-button-toggle-group [(value)]="filterType" (change)="applyFilters()">
              <mat-button-toggle value="">All</mat-button-toggle>
              <mat-button-toggle value="income">Income</mat-button-toggle>
              <mat-button-toggle value="expense">Expense</mat-button-toggle>
            </mat-button-toggle-group>

            <button mat-button (click)="clearFilters()">
              <mat-icon>clear</mat-icon>
              Clear
            </button>
          </div>
        </mat-card-content>
      </mat-card>

      @if (isLoading()) {
        <div class="loading-spinner">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else if (transactions().length === 0) {
        <mat-card class="empty-state">
          <mat-icon>receipt_long</mat-icon>
          <h2>No Transactions Yet</h2>
          <p>Add your first transaction to start tracking your finances.</p>
          <button mat-raised-button color="primary" (click)="openTransactionDialog()">
            <mat-icon>add</mat-icon>
            Add Your First Transaction
          </button>
        </mat-card>
      } @else {
        <mat-card>
          <div class="transactions-list">
            @for (transaction of paginatedTransactions(); track transaction.id) {
              <div class="transaction-row">
                <div class="transaction-icon" [style.background]="getCategoryColor(transaction.category_id)">
                  <mat-icon>{{ getCategoryIcon(transaction.category_id) }}</mat-icon>
                </div>
                
                <div class="transaction-details">
                  <span class="transaction-description">
                    {{ transaction.description || getCategoryName(transaction.category_id) }}
                  </span>
                  <span class="transaction-meta">
                    {{ getAccountName(transaction.account_id) }} • {{ transaction.transaction_date | date:'MMM d, y' }}
                  </span>
                </div>

                <div class="transaction-amount" 
                     [class.income]="transaction.type === 'income'"
                     [class.expense]="transaction.type === 'expense'">
                  {{ transaction.type === 'income' ? '+' : '-' }}{{ transaction.amount | currency }}
                </div>

                <button mat-icon-button [matMenuTriggerFor]="transactionMenu">
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #transactionMenu="matMenu">
                  <button mat-menu-item (click)="openTransactionDialog(transaction)">
                    <mat-icon>edit</mat-icon>
                    Edit
                  </button>
                  <button mat-menu-item (click)="deleteTransaction(transaction)">
                    <mat-icon color="warn">delete</mat-icon>
                    <span style="color: #f44336;">Delete</span>
                  </button>
                </mat-menu>
              </div>
            }
          </div>

          <mat-paginator 
            [length]="transactions().length"
            [pageSize]="pageSize"
            [pageIndex]="pageIndex"
            [pageSizeOptions]="[10, 25, 50]"
            (page)="onPageChange($event)">
          </mat-paginator>
        </mat-card>
      }

      <!-- Transaction Dialog -->
      @if (showDialog()) {
        <div class="dialog-overlay" (click)="closeDialog()">
          <mat-card class="transaction-dialog" (click)="$event.stopPropagation()">
            <mat-card-header>
              <mat-card-title>{{ editingTransaction() ? 'Edit Transaction' : 'Add Transaction' }}</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <form [formGroup]="transactionForm">
                <mat-button-toggle-group formControlName="type" class="full-width type-toggle">
                  <mat-button-toggle value="expense" class="expense-toggle">
                    <mat-icon>trending_down</mat-icon>
                    Expense
                  </mat-button-toggle>
                  <mat-button-toggle value="income" class="income-toggle">
                    <mat-icon>trending_up</mat-icon>
                    Income
                  </mat-button-toggle>
                </mat-button-toggle-group>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Amount</mat-label>
                  <input matInput type="number" formControlName="amount" placeholder="0.00">
                  <span matTextPrefix>$&nbsp;</span>
                  @if (transactionForm.get('amount')?.hasError('required')) {
                    <mat-error>Amount is required</mat-error>
                  }
                  @if (transactionForm.get('amount')?.hasError('min')) {
                    <mat-error>Amount must be greater than 0</mat-error>
                  }
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Account</mat-label>
                  <mat-select formControlName="account_id">
                    @for (account of accounts(); track account.id) {
                      <mat-option [value]="account.id">{{ account.name }}</mat-option>
                    }
                  </mat-select>
                  @if (transactionForm.get('account_id')?.hasError('required')) {
                    <mat-error>Account is required</mat-error>
                  }
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Category</mat-label>
                  <mat-select formControlName="category_id">
                    @for (category of filteredCategories(); track category.id) {
                      <mat-option [value]="category.id">
                        <mat-icon [style.color]="category.color">{{ category.icon }}</mat-icon>
                        {{ category.name }}
                      </mat-option>
                    }
                  </mat-select>
                  @if (transactionForm.get('category_id')?.hasError('required')) {
                    <mat-error>Category is required</mat-error>
                  }
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Date</mat-label>
                  <input matInput [matDatepicker]="picker" formControlName="transaction_date">
                  <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
                  <mat-datepicker #picker></mat-datepicker>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Description (optional)</mat-label>
                  <input matInput formControlName="description" placeholder="What was this for?">
                </mat-form-field>
              </form>
            </mat-card-content>
            <mat-card-actions align="end">
              <button mat-button (click)="closeDialog()">Cancel</button>
              <button mat-raised-button color="primary" 
                      (click)="saveTransaction()" 
                      [disabled]="transactionForm.invalid || isSaving()">
                @if (isSaving()) {
                  <mat-spinner diameter="20"></mat-spinner>
                } @else {
                  {{ editingTransaction() ? 'Update' : 'Create' }}
                }
              </button>
            </mat-card-actions>
          </mat-card>
        </div>
      }
    </div>
  `,
    styles: [`
    .transactions-container {
      max-width: 1200px;
      margin: 0 auto;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }

    h1 {
      margin: 0;
      color: #333;
    }

    .filters-card {
      margin-bottom: 24px;
    }

    .filters-row {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      align-items: center;
    }

    .filters-row mat-form-field {
      width: 200px;
    }

    .loading-spinner {
      display: flex;
      justify-content: center;
      padding: 60px;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 60px;
      text-align: center;
    }

    .empty-state mat-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: #ccc;
      margin-bottom: 16px;
    }

    .transactions-list {
      display: flex;
      flex-direction: column;
    }

    .transaction-row {
      display: flex;
      align-items: center;
      padding: 16px;
      border-bottom: 1px solid #eee;
      gap: 16px;
    }

    .transaction-row:last-child {
      border-bottom: none;
    }

    .transaction-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }

    .transaction-details {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .transaction-description {
      font-weight: 500;
      color: #333;
    }

    .transaction-meta {
      font-size: 12px;
      color: #666;
    }

    .transaction-amount {
      font-size: 18px;
      font-weight: 500;
    }

    .transaction-amount.income {
      color: #4caf50;
    }

    .transaction-amount.expense {
      color: #f44336;
    }

    /* Dialog */
    .dialog-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .transaction-dialog {
      width: 100%;
      max-width: 480px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .type-toggle {
      display: flex;
      margin-bottom: 24px;
    }

    .type-toggle mat-button-toggle {
      flex: 1;
    }

    ::ng-deep .type-toggle .expense-toggle.mat-button-toggle-checked {
      background: #ffebee;
      color: #f44336;
    }

    ::ng-deep .type-toggle .income-toggle.mat-button-toggle-checked {
      background: #e8f5e9;
      color: #4caf50;
    }

    @media (max-width: 600px) {
      .filters-row {
        flex-direction: column;
        align-items: stretch;
      }

      .filters-row mat-form-field {
        width: 100%;
      }

      .transaction-row {
        flex-wrap: wrap;
      }
    }
  `]
})
export class TransactionsComponent implements OnInit {
    private indexedDbService = inject(IndexedDbService);
    private snackBar = inject(MatSnackBar);
    private fb = inject(FormBuilder);

    isLoading = signal(true);
    isSaving = signal(false);
    showDialog = signal(false);
    editingTransaction = signal<Transaction | null>(null);
    transactions = signal<Transaction[]>([]);
    accounts = signal<Account[]>([]);
    categories = signal<Category[]>([]);

    // Filters
    filterAccount = '';
    filterCategory = '';
    filterType: '' | TransactionType = '';

    // Pagination
    pageSize = 10;
    pageIndex = 0;

    private accountMap = new Map<string, Account>();
    private categoryMap = new Map<string, Category>();

    transactionForm: FormGroup = this.fb.group({
        type: ['expense' as TransactionType, Validators.required],
        amount: [null, [Validators.required, Validators.min(0.01)]],
        account_id: ['', Validators.required],
        category_id: ['', Validators.required],
        transaction_date: [new Date(), Validators.required],
        description: ['']
    });

    filteredCategories = computed(() => {
        const type = this.transactionForm.get('type')?.value as TransactionType;
        return this.categories().filter(c => c.type === type);
    });

    paginatedTransactions = computed(() => {
        const start = this.pageIndex * this.pageSize;
        return this.transactions().slice(start, start + this.pageSize);
    });

    async ngOnInit() {
        // Listen for type changes to update category filter
        this.transactionForm.get('type')?.valueChanges.subscribe(() => {
            this.transactionForm.patchValue({ category_id: '' });
        });

        await this.loadData();
    }

    private async loadData() {
        this.isLoading.set(true);
        try {
            const [accounts, categories] = await Promise.all([
                this.indexedDbService.getActiveAccounts(),
                this.indexedDbService.getAllCategories()
            ]);

            this.accounts.set(accounts);
            this.categories.set(categories);

            accounts.forEach(a => this.accountMap.set(a.id, a));
            categories.forEach(c => this.categoryMap.set(c.id, c));

            await this.applyFilters();
        } finally {
            this.isLoading.set(false);
        }
    }

    async applyFilters() {
        const filter: TransactionFilter = {};
        if (this.filterAccount) filter.accountId = this.filterAccount;
        if (this.filterCategory) filter.categoryId = this.filterCategory;
        if (this.filterType) filter.type = this.filterType as TransactionType;

        const transactions = await this.indexedDbService.getTransactionsByFilter(filter);
        this.transactions.set(transactions);
        this.pageIndex = 0;
    }

    clearFilters() {
        this.filterAccount = '';
        this.filterCategory = '';
        this.filterType = '';
        this.applyFilters();
    }

    onPageChange(event: PageEvent) {
        this.pageIndex = event.pageIndex;
        this.pageSize = event.pageSize;
    }

    openTransactionDialog(transaction?: Transaction) {
        this.editingTransaction.set(transaction || null);

        if (transaction) {
            this.transactionForm.patchValue({
                type: transaction.type,
                amount: transaction.amount,
                account_id: transaction.account_id,
                category_id: transaction.category_id,
                transaction_date: new Date(transaction.transaction_date),
                description: transaction.description || ''
            });
        } else {
            this.transactionForm.reset({
                type: 'expense',
                amount: null,
                account_id: this.accounts().length > 0 ? this.accounts()[0].id : '',
                category_id: '',
                transaction_date: new Date(),
                description: ''
            });
        }

        this.showDialog.set(true);
    }

    closeDialog() {
        this.showDialog.set(false);
        this.editingTransaction.set(null);
    }

    async saveTransaction() {
        if (this.transactionForm.invalid) return;

        this.isSaving.set(true);
        const formData = this.transactionForm.value;

        // Convert date to ISO string
        const transactionData = {
            ...formData,
            transaction_date: formData.transaction_date.toISOString()
        };

        try {
            if (this.editingTransaction()) {
                await this.indexedDbService.updateTransaction(this.editingTransaction()!.id, transactionData);
                this.snackBar.open('Transaction updated successfully!', 'Close', { duration: 3000 });
            } else {
                await this.indexedDbService.createTransaction(transactionData);
                this.snackBar.open('Transaction created successfully!', 'Close', { duration: 3000 });
            }

            this.closeDialog();
            await this.applyFilters();
        } catch (error) {
            this.snackBar.open('Failed to save transaction', 'Close', { duration: 5000 });
        } finally {
            this.isSaving.set(false);
        }
    }

    async deleteTransaction(transaction: Transaction) {
        if (!confirm('Are you sure you want to delete this transaction?')) {
            return;
        }

        await this.indexedDbService.deleteTransaction(transaction.id);
        await this.applyFilters();
        this.snackBar.open('Transaction deleted', 'Close', { duration: 3000 });
    }

    getAccountName(accountId: string): string {
        return this.accountMap.get(accountId)?.name || 'Unknown Account';
    }

    getCategoryName(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.name || 'Uncategorized';
    }

    getCategoryIcon(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.icon || 'category';
    }

    getCategoryColor(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.color || '#607d8b';
    }
}

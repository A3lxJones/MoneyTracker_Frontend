import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { IndexedDbService } from '../../services/indexed-db.service';
import { BackupService } from '../../services/backup.service';
import { OnlineStatusService } from '../../services/online-status.service';
import { Transaction, Account, Category } from '../../models';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [
        CommonModule,
        RouterLink,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatTableModule,
        MatChipsModule,
        MatProgressSpinnerModule,
        CurrencyPipe,
        DatePipe
    ],
    template: `
    <div class="dashboard-container">
      <h1>Dashboard</h1>

      <!-- Summary Cards -->
      <div class="summary-grid">
        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-icon" style="background: #e3f2fd;">
              <mat-icon style="color: #1976d2;">account_balance</mat-icon>
            </div>
            <div class="summary-info">
              <span class="summary-label">Total Balance</span>
              <span class="summary-value">{{ totalBalance() | currency }}</span>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-icon" style="background: #e8f5e9;">
              <mat-icon style="color: #4caf50;">trending_up</mat-icon>
            </div>
            <div class="summary-info">
              <span class="summary-label">Monthly Income</span>
              <span class="summary-value amount-income">{{ monthlyIncome() | currency }}</span>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-icon" style="background: #ffebee;">
              <mat-icon style="color: #f44336;">trending_down</mat-icon>
            </div>
            <div class="summary-info">
              <span class="summary-label">Monthly Expense</span>
              <span class="summary-value amount-expense">{{ monthlyExpense() | currency }}</span>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-icon" style="background: #f3e5f5;">
              <mat-icon style="color: #9c27b0;">savings</mat-icon>
            </div>
            <div class="summary-info">
              <span class="summary-label">Net This Month</span>
              <span class="summary-value" [class.amount-income]="netMonthly() >= 0" [class.amount-expense]="netMonthly() < 0">
                {{ netMonthly() | currency }}
              </span>
            </div>
          </mat-card-content>
        </mat-card>
      </div>

      <div class="dashboard-grid">
        <!-- Accounts Overview -->
        <mat-card class="accounts-card">
          <mat-card-header>
            <mat-card-title>Accounts</mat-card-title>
            <span class="spacer"></span>
            <button mat-button color="primary" routerLink="/accounts">View All</button>
          </mat-card-header>
          <mat-card-content>
            @if (isLoading()) {
              <div class="loading-spinner">
                <mat-spinner diameter="40"></mat-spinner>
              </div>
            } @else if (accounts().length === 0) {
              <div class="empty-state">
                <mat-icon>account_balance</mat-icon>
                <p>No accounts yet</p>
                <button mat-stroked-button color="primary" routerLink="/accounts">Add Account</button>
              </div>
            } @else {
              <div class="accounts-list">
                @for (account of accounts().slice(0, 5); track account.id) {
                  <div class="account-item">
                    <div class="account-info">
                      <mat-icon>{{ getAccountIcon(account.type) }}</mat-icon>
                      <div>
                        <span class="account-name">{{ account.name }}</span>
                        <span class="account-type">{{ account.type | titlecase }}</span>
                      </div>
                    </div>
                    <span class="account-balance" [class.negative]="account.balance < 0">
                      {{ account.balance | currency:account.currency }}
                    </span>
                  </div>
                }
              </div>
            }
          </mat-card-content>
        </mat-card>

        <!-- Recent Transactions -->
        <mat-card class="transactions-card">
          <mat-card-header>
            <mat-card-title>Recent Transactions</mat-card-title>
            <span class="spacer"></span>
            <button mat-button color="primary" routerLink="/transactions">View All</button>
          </mat-card-header>
          <mat-card-content>
            @if (isLoading()) {
              <div class="loading-spinner">
                <mat-spinner diameter="40"></mat-spinner>
              </div>
            } @else if (recentTransactions().length === 0) {
              <div class="empty-state">
                <mat-icon>receipt_long</mat-icon>
                <p>No transactions yet</p>
                <button mat-stroked-button color="primary" routerLink="/transactions">Add Transaction</button>
              </div>
            } @else {
              <div class="transactions-list">
                @for (transaction of recentTransactions(); track transaction.id) {
                  <div class="transaction-item">
                    <div class="transaction-info">
                      <mat-icon [style.color]="getCategoryColor(transaction.category_id)">
                        {{ getCategoryIcon(transaction.category_id) }}
                      </mat-icon>
                      <div>
                        <span class="transaction-desc">{{ transaction.description || getCategoryName(transaction.category_id) }}</span>
                        <span class="transaction-date">{{ transaction.transaction_date | date:'MMM d, y' }}</span>
                      </div>
                    </div>
                    <span class="transaction-amount" 
                          [class.amount-income]="transaction.type === 'income'"
                          [class.amount-expense]="transaction.type === 'expense'">
                      {{ transaction.type === 'income' ? '+' : '-' }}{{ transaction.amount | currency }}
                    </span>
                  </div>
                }
              </div>
            }
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Backup Status -->
      <mat-card class="backup-status-card">
        <mat-card-content>
          <div class="backup-info">
            <mat-icon [class.status-online]="onlineStatus.isOnline()" 
                      [class.status-offline]="onlineStatus.isOffline()">
              {{ onlineStatus.isOnline() ? 'cloud_done' : 'cloud_off' }}
            </mat-icon>
            <div>
              <span class="backup-label">
                {{ onlineStatus.isOnline() ? 'Online' : 'Offline Mode' }}
              </span>
              <span class="backup-detail">
                @if (backupService.lastBackupAt()) {
                  Last backup: {{ backupService.lastBackupAt() | date:'MMM d, y h:mm a' }}
                } @else {
                  No backups yet
                }
              </span>
            </div>
          </div>
          <button mat-stroked-button color="primary" routerLink="/backup">
            <mat-icon>backup</mat-icon>
            Manage Backups
          </button>
        </mat-card-content>
      </mat-card>
    </div>
  `,
    styles: [`
    .dashboard-container {
      max-width: 1200px;
      margin: 0 auto;
    }

    h1 {
      margin-bottom: 24px;
      color: #333;
    }

    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .summary-card mat-card-content {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
    }

    .summary-icon {
      width: 56px;
      height: 56px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .summary-icon mat-icon {
      font-size: 28px;
      width: 28px;
      height: 28px;
    }

    .summary-info {
      display: flex;
      flex-direction: column;
    }

    .summary-label {
      font-size: 14px;
      color: #666;
    }

    .summary-value {
      font-size: 24px;
      font-weight: 500;
    }

    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 24px;
      margin-bottom: 24px;
    }

    mat-card-header {
      display: flex;
      align-items: center;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .loading-spinner {
      display: flex;
      justify-content: center;
      padding: 40px;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 40px;
      color: #666;
    }

    .empty-state mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }

    .accounts-list, .transactions-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .account-item, .transaction-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px;
      background: #fafafa;
      border-radius: 8px;
    }

    .account-info, .transaction-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .account-info div, .transaction-info div {
      display: flex;
      flex-direction: column;
    }

    .account-name, .transaction-desc {
      font-weight: 500;
    }

    .account-type, .transaction-date {
      font-size: 12px;
      color: #666;
    }

    .account-balance {
      font-weight: 500;
      font-size: 16px;
    }

    .account-balance.negative {
      color: #f44336;
    }

    .transaction-amount {
      font-weight: 500;
    }

    .backup-status-card mat-card-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px;
    }

    .backup-info {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .backup-info div {
      display: flex;
      flex-direction: column;
    }

    .backup-label {
      font-weight: 500;
    }

    .backup-detail {
      font-size: 12px;
      color: #666;
    }

    @media (max-width: 600px) {
      .dashboard-grid {
        grid-template-columns: 1fr;
      }

      .backup-status-card mat-card-content {
        flex-direction: column;
        gap: 16px;
        align-items: flex-start;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
    isLoading = signal(true);
    totalBalance = signal(0);
    monthlyIncome = signal(0);
    monthlyExpense = signal(0);
    netMonthly = computed(() => this.monthlyIncome() - this.monthlyExpense());
    accounts = signal<Account[]>([]);
    recentTransactions = signal<Transaction[]>([]);
    categories = signal<Category[]>([]);

    private categoryMap = new Map<string, Category>();

    constructor(
        private indexedDbService: IndexedDbService,
        public backupService: BackupService,
        public onlineStatus: OnlineStatusService
    ) { }

    async ngOnInit() {
        await this.loadData();
    }

    private async loadData() {
        this.isLoading.set(true);

        try {
            const [summary, accounts, transactions, categories] = await Promise.all([
                this.indexedDbService.getDashboardSummary(),
                this.indexedDbService.getActiveAccounts(),
                this.indexedDbService.getRecentTransactions(10),
                this.indexedDbService.getAllCategories()
            ]);

            this.totalBalance.set(summary.totalBalance);
            this.monthlyIncome.set(summary.monthlyIncome);
            this.monthlyExpense.set(summary.monthlyExpense);
            this.accounts.set(accounts);
            this.recentTransactions.set(transactions);
            this.categories.set(categories);

            // Build category map for quick lookup
            categories.forEach(c => this.categoryMap.set(c.id, c));
        } finally {
            this.isLoading.set(false);
        }
    }

    getAccountIcon(type: string): string {
        const icons: Record<string, string> = {
            checking: 'account_balance',
            savings: 'savings',
            investment: 'trending_up',
            cash: 'payments',
            credit_card: 'credit_card',
            other: 'wallet'
        };
        return icons[type] || 'account_balance';
    }

    getCategoryName(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.name || 'Uncategorized';
    }

    getCategoryIcon(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.icon || 'category';
    }

    getCategoryColor(categoryId: string): string {
        return this.categoryMap.get(categoryId)?.color || '#666';
    }
}

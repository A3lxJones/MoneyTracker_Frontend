import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { IndexedDbService } from '../../services/indexed-db.service';
import { Account, AccountType } from '../../models';

@Component({
    selector: 'app-accounts',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatTableModule,
        MatDialogModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatSlideToggleModule,
        MatSnackBarModule,
        MatProgressSpinnerModule,
        MatMenuModule,
        MatChipsModule,
        CurrencyPipe
    ],
    template: `
    <div class="accounts-container">
      <div class="page-header">
        <h1>Accounts</h1>
        <button mat-raised-button color="primary" (click)="openAccountDialog()">
          <mat-icon>add</mat-icon>
          Add Account
        </button>
      </div>

      @if (isLoading()) {
        <div class="loading-spinner">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else if (accounts().length === 0) {
        <mat-card class="empty-state">
          <mat-icon>account_balance</mat-icon>
          <h2>No Accounts Yet</h2>
          <p>Create your first account to start tracking your finances.</p>
          <button mat-raised-button color="primary" (click)="openAccountDialog()">
            <mat-icon>add</mat-icon>
            Add Your First Account
          </button>
        </mat-card>
      } @else {
        <div class="accounts-grid">
          @for (account of accounts(); track account.id) {
            <mat-card class="account-card" [class.inactive]="!account.is_active">
              <mat-card-header>
                <mat-icon mat-card-avatar [style.background]="getAccountColor(account.type)">
                  {{ getAccountIcon(account.type) }}
                </mat-icon>
                <mat-card-title>{{ account.name }}</mat-card-title>
                <mat-card-subtitle>
                  <mat-chip-set>
                    <mat-chip>{{ account.type | titlecase }}</mat-chip>
                    @if (!account.is_active) {
                      <mat-chip color="warn">Inactive</mat-chip>
                    }
                  </mat-chip-set>
                </mat-card-subtitle>
                <span class="spacer"></span>
                <button mat-icon-button [matMenuTriggerFor]="accountMenu">
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #accountMenu="matMenu">
                  <button mat-menu-item (click)="openAccountDialog(account)">
                    <mat-icon>edit</mat-icon>
                    Edit
                  </button>
                  <button mat-menu-item (click)="toggleAccountStatus(account)">
                    <mat-icon>{{ account.is_active ? 'visibility_off' : 'visibility' }}</mat-icon>
                    {{ account.is_active ? 'Deactivate' : 'Activate' }}
                  </button>
                  <button mat-menu-item (click)="deleteAccount(account)" class="delete-btn">
                    <mat-icon color="warn">delete</mat-icon>
                    <span style="color: #f44336;">Delete</span>
                  </button>
                </mat-menu>
              </mat-card-header>
              
              <mat-card-content>
                <div class="balance-section">
                  <span class="balance-label">Balance</span>
                  <span class="balance-value" [class.negative]="account.balance < 0">
                    {{ account.balance | currency:account.currency }}
                  </span>
                </div>
                @if (account.description) {
                  <p class="account-description">{{ account.description }}</p>
                }
              </mat-card-content>
            </mat-card>
          }
        </div>
      }

      <!-- Account Dialog -->
      @if (showDialog()) {
        <div class="dialog-overlay" (click)="closeDialog()">
          <mat-card class="account-dialog" (click)="$event.stopPropagation()">
            <mat-card-header>
              <mat-card-title>{{ editingAccount() ? 'Edit Account' : 'Add Account' }}</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <form [formGroup]="accountForm">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Account Name</mat-label>
                  <input matInput formControlName="name" placeholder="e.g., Main Checking">
                  @if (accountForm.get('name')?.hasError('required')) {
                    <mat-error>Name is required</mat-error>
                  }
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Account Type</mat-label>
                  <mat-select formControlName="type">
                    @for (type of accountTypes; track type.value) {
                      <mat-option [value]="type.value">{{ type.label }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Initial Balance</mat-label>
                  <input matInput type="number" formControlName="balance" placeholder="0.00">
                  <span matTextPrefix>$&nbsp;</span>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Currency</mat-label>
                  <mat-select formControlName="currency">
                    <mat-option value="USD">USD - US Dollar</mat-option>
                    <mat-option value="EUR">EUR - Euro</mat-option>
                    <mat-option value="GBP">GBP - British Pound</mat-option>
                    <mat-option value="CAD">CAD - Canadian Dollar</mat-option>
                    <mat-option value="AUD">AUD - Australian Dollar</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Description (optional)</mat-label>
                  <textarea matInput formControlName="description" rows="2"></textarea>
                </mat-form-field>

                <mat-slide-toggle formControlName="is_active">Active Account</mat-slide-toggle>
              </form>
            </mat-card-content>
            <mat-card-actions align="end">
              <button mat-button (click)="closeDialog()">Cancel</button>
              <button mat-raised-button color="primary" 
                      (click)="saveAccount()" 
                      [disabled]="accountForm.invalid || isSaving()">
                @if (isSaving()) {
                  <mat-spinner diameter="20"></mat-spinner>
                } @else {
                  {{ editingAccount() ? 'Update' : 'Create' }}
                }
              </button>
            </mat-card-actions>
          </mat-card>
        </div>
      }
    </div>
  `,
    styles: [`
    .accounts-container {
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

    .accounts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 16px;
    }

    .account-card {
      transition: box-shadow 0.2s;
    }

    .account-card:hover {
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }

    .account-card.inactive {
      opacity: 0.7;
    }

    mat-card-header {
      display: flex;
      align-items: flex-start;
    }

    mat-card-header mat-icon[mat-card-avatar] {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 8px;
      color: white;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .balance-section {
      display: flex;
      flex-direction: column;
      margin-top: 16px;
    }

    .balance-label {
      font-size: 12px;
      color: #666;
      text-transform: uppercase;
    }

    .balance-value {
      font-size: 28px;
      font-weight: 500;
      color: #333;
    }

    .balance-value.negative {
      color: #f44336;
    }

    .account-description {
      margin-top: 12px;
      color: #666;
      font-size: 14px;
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

    .account-dialog {
      width: 100%;
      max-width: 480px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    mat-slide-toggle {
      margin-bottom: 16px;
    }
  `]
})
export class AccountsComponent implements OnInit {
    private indexedDbService = inject(IndexedDbService);
    private snackBar = inject(MatSnackBar);
    private fb = inject(FormBuilder);

    isLoading = signal(true);
    isSaving = signal(false);
    showDialog = signal(false);
    editingAccount = signal<Account | null>(null);
    accounts = signal<Account[]>([]);

    accountTypes = [
        { value: 'checking', label: 'Checking' },
        { value: 'savings', label: 'Savings' },
        { value: 'investment', label: 'Investment' },
        { value: 'cash', label: 'Cash' },
        { value: 'credit_card', label: 'Credit Card' },
        { value: 'other', label: 'Other' }
    ];

    accountForm: FormGroup = this.fb.group({
        name: ['', Validators.required],
        type: ['checking', Validators.required],
        balance: [0],
        currency: ['USD'],
        description: [''],
        is_active: [true]
    });

    async ngOnInit() {
        await this.loadAccounts();
    }

    private async loadAccounts() {
        this.isLoading.set(true);
        try {
            const accounts = await this.indexedDbService.getAllAccounts();
            this.accounts.set(accounts);
        } finally {
            this.isLoading.set(false);
        }
    }

    openAccountDialog(account?: Account) {
        this.editingAccount.set(account || null);

        if (account) {
            this.accountForm.patchValue({
                name: account.name,
                type: account.type,
                balance: account.balance,
                currency: account.currency,
                description: account.description || '',
                is_active: account.is_active
            });
        } else {
            this.accountForm.reset({
                name: '',
                type: 'checking',
                balance: 0,
                currency: 'USD',
                description: '',
                is_active: true
            });
        }

        this.showDialog.set(true);
    }

    closeDialog() {
        this.showDialog.set(false);
        this.editingAccount.set(null);
    }

    async saveAccount() {
        if (this.accountForm.invalid) return;

        this.isSaving.set(true);
        const formData = this.accountForm.value;

        try {
            if (this.editingAccount()) {
                await this.indexedDbService.updateAccount(this.editingAccount()!.id, formData);
                this.snackBar.open('Account updated successfully!', 'Close', { duration: 3000 });
            } else {
                await this.indexedDbService.createAccount(formData);
                this.snackBar.open('Account created successfully!', 'Close', { duration: 3000 });
            }

            this.closeDialog();
            await this.loadAccounts();
        } catch (error) {
            this.snackBar.open('Failed to save account', 'Close', { duration: 5000 });
        } finally {
            this.isSaving.set(false);
        }
    }

    async toggleAccountStatus(account: Account) {
        await this.indexedDbService.updateAccount(account.id, { is_active: !account.is_active });
        await this.loadAccounts();
        this.snackBar.open(
            `Account ${account.is_active ? 'deactivated' : 'activated'}`,
            'Close',
            { duration: 3000 }
        );
    }

    async deleteAccount(account: Account) {
        if (!confirm(`Are you sure you want to delete "${account.name}"? This action cannot be undone.`)) {
            return;
        }

        await this.indexedDbService.deleteAccount(account.id);
        await this.loadAccounts();
        this.snackBar.open('Account deleted', 'Close', { duration: 3000 });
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

    getAccountColor(type: string): string {
        const colors: Record<string, string> = {
            checking: '#1976d2',
            savings: '#4caf50',
            investment: '#9c27b0',
            cash: '#ff9800',
            credit_card: '#f44336',
            other: '#607d8b'
        };
        return colors[type] || '#607d8b';
    }
}

import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatRadioModule } from '@angular/material/radio';
import { FormsModule } from '@angular/forms';
import { BackupService } from '../../services/backup.service';
import { IndexedDbService } from '../../services/indexed-db.service';
import { OnlineStatusService } from '../../services/online-status.service';
import { BackupData, BackupListItem } from '../../models';

@Component({
    selector: 'app-backup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatListModule,
        MatSnackBarModule,
        MatProgressSpinnerModule,
        MatProgressBarModule,
        MatDividerModule,
        MatRadioModule,
        DatePipe
    ],
    template: `
    <div class="backup-container">
      <h1>Backup & Settings</h1>

      <!-- Status Card -->
      <mat-card class="status-card">
        <mat-card-header>
          <mat-icon mat-card-avatar 
                    [class.online]="onlineStatus.isOnline()" 
                    [class.offline]="onlineStatus.isOffline()">
            {{ onlineStatus.isOnline() ? 'cloud_done' : 'cloud_off' }}
          </mat-icon>
          <mat-card-title>{{ onlineStatus.isOnline() ? 'Online' : 'Offline Mode' }}</mat-card-title>
          <mat-card-subtitle>
            @if (backupService.lastBackupAt()) {
              Last backup: {{ backupService.lastBackupAt() | date:'medium' }}
            } @else {
              No backups yet
            }
          </mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <div class="data-summary">
            <div class="summary-item">
              <mat-icon>account_balance</mat-icon>
              <span>{{ localDataSummary().accounts }} Accounts</span>
            </div>
            <div class="summary-item">
              <mat-icon>receipt_long</mat-icon>
              <span>{{ localDataSummary().transactions }} Transactions</span>
            </div>
            <div class="summary-item">
              <mat-icon>category</mat-icon>
              <span>{{ localDataSummary().categories }} Categories</span>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Export Section -->
      <mat-card class="action-card">
        <mat-card-header>
          <mat-icon mat-card-avatar>backup</mat-icon>
          <mat-card-title>Export Data</mat-card-title>
          <mat-card-subtitle>Save your data to the cloud or download locally</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <div class="action-buttons">
            <button mat-raised-button color="primary" 
                    (click)="exportToCloud()"
                    [disabled]="isExporting() || !onlineStatus.isOnline()">
              @if (isExporting()) {
                <mat-spinner diameter="20"></mat-spinner>
              } @else {
                <mat-icon>cloud_upload</mat-icon>
              }
              Export to Cloud
            </button>
            
            <button mat-stroked-button (click)="exportToFile()">
              <mat-icon>download</mat-icon>
              Download Local Backup
            </button>
          </div>

          @if (!onlineStatus.isOnline()) {
            <div class="warning-message">
              <mat-icon>warning</mat-icon>
              <span>Cloud backup requires internet connection</span>
            </div>
          }
        </mat-card-content>
      </mat-card>

      <!-- Cloud Backups -->
      <mat-card class="backups-card">
        <mat-card-header>
          <mat-icon mat-card-avatar>folder</mat-icon>
          <mat-card-title>Cloud Backups</mat-card-title>
          <mat-card-subtitle>Your saved backups on the server</mat-card-subtitle>
          <span class="spacer"></span>
          <button mat-icon-button (click)="loadBackups()" [disabled]="!onlineStatus.isOnline()">
            <mat-icon>refresh</mat-icon>
          </button>
        </mat-card-header>
        <mat-card-content>
          @if (isLoadingBackups()) {
            <div class="loading-spinner">
              <mat-spinner diameter="30"></mat-spinner>
            </div>
          } @else if (!onlineStatus.isOnline()) {
            <div class="offline-message">
              <mat-icon>cloud_off</mat-icon>
              <p>Connect to the internet to view cloud backups</p>
            </div>
          } @else if (backups().length === 0) {
            <div class="empty-message">
              <mat-icon>folder_open</mat-icon>
              <p>No cloud backups found</p>
            </div>
          } @else {
            <mat-list>
              @for (backup of backups(); track backup.filename) {
                <mat-list-item>
                  <mat-icon matListItemIcon>description</mat-icon>
                  <span matListItemTitle>{{ backup.filename }}</span>
                  <span matListItemLine>{{ backup.createdAt | date:'medium' }}</span>
                  <button matListItemMeta mat-icon-button 
                          color="primary" 
                          (click)="selectBackupForRestore(backup)">
                    <mat-icon>restore</mat-icon>
                  </button>
                </mat-list-item>
              }
            </mat-list>
          }
        </mat-card-content>
      </mat-card>

      <!-- Restore from File -->
      <mat-card class="action-card">
        <mat-card-header>
          <mat-icon mat-card-avatar>upload_file</mat-icon>
          <mat-card-title>Restore from File</mat-card-title>
          <mat-card-subtitle>Import data from a local backup file</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <input type="file" 
                 accept=".json" 
                 (change)="onFileSelected($event)" 
                 #fileInput 
                 style="display: none;">
          <button mat-stroked-button (click)="fileInput.click()">
            <mat-icon>folder_open</mat-icon>
            Choose Backup File
          </button>
        </mat-card-content>
      </mat-card>

      <!-- Danger Zone -->
      <mat-card class="danger-card">
        <mat-card-header>
          <mat-icon mat-card-avatar color="warn">warning</mat-icon>
          <mat-card-title>Danger Zone</mat-card-title>
          <mat-card-subtitle>Irreversible actions</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <button mat-stroked-button color="warn" (click)="clearAllData()">
            <mat-icon>delete_forever</mat-icon>
            Clear All Local Data
          </button>
        </mat-card-content>
      </mat-card>

      <!-- Restore Confirmation Dialog -->
      @if (showRestoreDialog()) {
        <div class="dialog-overlay" (click)="closeRestoreDialog()">
          <mat-card class="restore-dialog" (click)="$event.stopPropagation()">
            <mat-card-header>
              <mat-icon mat-card-avatar>restore</mat-icon>
              <mat-card-title>Restore Backup</mat-card-title>
              <mat-card-subtitle>Confirm restore operation</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              @if (restorePreview()) {
                <div class="restore-preview">
                  <h3>Backup Contents:</h3>
                  <div class="preview-stats">
                    <div class="stat">
                      <span class="stat-value">{{ restorePreview()!.accountCount }}</span>
                      <span class="stat-label">Accounts</span>
                    </div>
                    <div class="stat">
                      <span class="stat-value">{{ restorePreview()!.transactionCount }}</span>
                      <span class="stat-label">Transactions</span>
                    </div>
                    <div class="stat">
                      <span class="stat-value">{{ restorePreview()!.categoryCount }}</span>
                      <span class="stat-label">Categories</span>
                    </div>
                  </div>
                  <p class="backup-date">
                    Exported: {{ restorePreview()!.exportedAt | date:'medium' }}
                  </p>
                </div>

                <mat-divider></mat-divider>

                <div class="restore-options">
                  <h3>Restore Mode:</h3>
                  <mat-radio-group [(ngModel)]="restoreMode">
                    <mat-radio-button value="overwrite">
                      <strong>Overwrite</strong>
                      <p>Replace all current data with backup data</p>
                    </mat-radio-button>
                    <mat-radio-button value="merge">
                      <strong>Merge</strong>
                      <p>Add new items and update existing by timestamp</p>
                    </mat-radio-button>
                  </mat-radio-group>
                </div>

                <div class="warning-message">
                  <mat-icon>warning</mat-icon>
                  <span>
                    @if (restoreMode === 'overwrite') {
                      This will replace all your current data!
                    } @else {
                      Items with newer timestamps in backup will overwrite local data.
                    }
                  </span>
                </div>
              }
            </mat-card-content>
            <mat-card-actions align="end">
              <button mat-button (click)="closeRestoreDialog()">Cancel</button>
              <button mat-raised-button color="primary" 
                      (click)="confirmRestore()"
                      [disabled]="isRestoring()">
                @if (isRestoring()) {
                  <mat-spinner diameter="20"></mat-spinner>
                } @else {
                  Restore Now
                }
              </button>
            </mat-card-actions>
          </mat-card>
        </div>
      }
    </div>
  `,
    styles: [`
    .backup-container {
      max-width: 800px;
      margin: 0 auto;
    }

    h1 {
      margin-bottom: 24px;
      color: #333;
    }

    mat-card {
      margin-bottom: 24px;
    }

    mat-card-header {
      display: flex;
      align-items: flex-start;
    }

    mat-card-header mat-icon[mat-card-avatar] {
      font-size: 32px;
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #e3f2fd;
      color: #1976d2;
      border-radius: 8px;
    }

    mat-card-header mat-icon[mat-card-avatar].online {
      background: #e8f5e9;
      color: #4caf50;
    }

    mat-card-header mat-icon[mat-card-avatar].offline {
      background: #fff3e0;
      color: #ff9800;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .status-card .data-summary {
      display: flex;
      gap: 24px;
      margin-top: 16px;
    }

    .summary-item {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #666;
    }

    .action-buttons {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }

    .warning-message {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 16px;
      padding: 12px;
      background: #fff3e0;
      border-radius: 8px;
      color: #e65100;
    }

    .loading-spinner, .offline-message, .empty-message {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px;
      color: #666;
    }

    .offline-message mat-icon, .empty-message mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 8px;
      opacity: 0.5;
    }

    .danger-card mat-card-header mat-icon[mat-card-avatar] {
      background: #ffebee;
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

    .restore-dialog {
      width: 100%;
      max-width: 500px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .restore-preview h3 {
      margin: 0 0 16px 0;
      color: #333;
    }

    .preview-stats {
      display: flex;
      gap: 24px;
      justify-content: center;
      margin-bottom: 16px;
    }

    .stat {
      text-align: center;
    }

    .stat-value {
      display: block;
      font-size: 32px;
      font-weight: 500;
      color: #1976d2;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
    }

    .backup-date {
      text-align: center;
      color: #666;
      margin: 0;
    }

    mat-divider {
      margin: 24px 0;
    }

    .restore-options h3 {
      margin: 0 0 16px 0;
      color: #333;
    }

    .restore-options mat-radio-group {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .restore-options mat-radio-button p {
      margin: 4px 0 0 28px;
      font-size: 12px;
      color: #666;
    }

    @media (max-width: 600px) {
      .action-buttons {
        flex-direction: column;
      }

      .status-card .data-summary {
        flex-direction: column;
        gap: 12px;
      }

      .preview-stats {
        flex-direction: column;
        gap: 16px;
      }
    }
  `]
})
export class BackupComponent implements OnInit {
    private snackBar = inject(MatSnackBar);
    private indexedDbService = inject(IndexedDbService);

    backupService = inject(BackupService);
    onlineStatus = inject(OnlineStatusService);

    isExporting = signal(false);
    isLoadingBackups = signal(false);
    isRestoring = signal(false);
    showRestoreDialog = signal(false);

    backups = signal<BackupListItem[]>([]);
    localDataSummary = signal({ accounts: 0, transactions: 0, categories: 0 });

    restorePreview = signal<{
        accountCount: number;
        transactionCount: number;
        categoryCount: number;
        exportedAt: string;
        version: string;
    } | null>(null);

    selectedBackupData = signal<BackupData | null>(null);
    restoreMode: 'overwrite' | 'merge' = 'overwrite';

    async ngOnInit() {
        await this.loadLocalDataSummary();
        if (this.onlineStatus.isOnline()) {
            await this.loadBackups();
        }
    }

    private async loadLocalDataSummary() {
        const [accounts, transactions, categories] = await Promise.all([
            this.indexedDbService.getAllAccounts(),
            this.indexedDbService.getAllTransactions(),
            this.indexedDbService.getAllCategories()
        ]);

        this.localDataSummary.set({
            accounts: accounts.length,
            transactions: transactions.length,
            categories: categories.length
        });
    }

    async loadBackups() {
        this.isLoadingBackups.set(true);
        try {
            this.backupService.listBackups().subscribe({
                next: (backups) => {
                    this.backups.set(backups);
                },
                error: (error) => {
                    this.snackBar.open('Failed to load backups: ' + error.message, 'Close', { duration: 5000 });
                },
                complete: () => {
                    this.isLoadingBackups.set(false);
                }
            });
        } catch (error) {
            this.isLoadingBackups.set(false);
        }
    }

    async exportToCloud() {
        this.isExporting.set(true);
        try {
            const result = await this.backupService.exportToBackend();
            this.snackBar.open(`Backup saved: ${result.filename}`, 'Close', {
                duration: 5000,
                panelClass: ['success-snackbar']
            });
            await this.loadBackups();
        } catch (error: any) {
            this.snackBar.open('Export failed: ' + error.message, 'Close', {
                duration: 5000,
                panelClass: ['error-snackbar']
            });
        } finally {
            this.isExporting.set(false);
        }
    }

    async exportToFile() {
        try {
            await this.backupService.exportToFile();
            this.snackBar.open('Backup file downloaded', 'Close', { duration: 3000 });
        } catch (error: any) {
            this.snackBar.open('Export failed: ' + error.message, 'Close', { duration: 5000 });
        }
    }

    selectBackupForRestore(backup: BackupListItem) {
        this.backupService.downloadBackup(backup.filename).subscribe({
            next: (data) => {
                this.selectedBackupData.set(data);
                this.restorePreview.set(this.backupService.getBackupPreview(data));
                this.showRestoreDialog.set(true);
            },
            error: (error) => {
                this.snackBar.open('Failed to download backup: ' + error.message, 'Close', { duration: 5000 });
            }
        });
    }

    async onFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        if (!input.files?.length) return;

        try {
            const data = await this.backupService.importFromFile(input.files[0]);
            this.selectedBackupData.set(data);
            this.restorePreview.set(this.backupService.getBackupPreview(data));
            this.showRestoreDialog.set(true);
        } catch (error: any) {
            this.snackBar.open('Invalid backup file: ' + error.message, 'Close', { duration: 5000 });
        }

        // Reset input
        input.value = '';
    }

    closeRestoreDialog() {
        this.showRestoreDialog.set(false);
        this.selectedBackupData.set(null);
        this.restorePreview.set(null);
        this.restoreMode = 'overwrite';
    }

    async confirmRestore() {
        const data = this.selectedBackupData();
        if (!data) return;

        this.isRestoring.set(true);
        try {
            const result = await this.backupService.restoreFromBackup(data, this.restoreMode);

            this.snackBar.open(
                `Restored: ${result.accountsImported} accounts, ${result.transactionsImported} transactions, ${result.categoriesImported} categories`,
                'Close',
                { duration: 5000, panelClass: ['success-snackbar'] }
            );

            this.closeRestoreDialog();
            await this.loadLocalDataSummary();
        } catch (error: any) {
            this.snackBar.open('Restore failed: ' + error.message, 'Close', {
                duration: 5000,
                panelClass: ['error-snackbar']
            });
        } finally {
            this.isRestoring.set(false);
        }
    }

    async clearAllData() {
        if (!confirm('Are you sure you want to delete ALL local data? This cannot be undone!')) {
            return;
        }

        if (!confirm('This is your final warning. All accounts, transactions, and categories will be permanently deleted. Continue?')) {
            return;
        }

        await this.indexedDbService.clearAllData();
        await this.indexedDbService.seedDefaultCategories();
        await this.loadLocalDataSummary();

        this.snackBar.open('All data cleared', 'Close', { duration: 3000 });
    }
}

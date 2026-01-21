import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { IndexedDbService } from './indexed-db.service';
import {
    ApiResponse,
    BackupData,
    BackupListItem,
    BackupUploadResponse
} from '../models';

@Injectable({
    providedIn: 'root'
})
export class BackupService {
    private readonly apiUrl = `${environment.apiUrl}/exports`;

    // Reactive state
    public isLoading = signal(false);
    public lastBackupAt = signal<string | null>(null);
    public lastBackupFilename = signal<string | null>(null);
    public backups = signal<BackupListItem[]>([]);

    constructor(
        private http: HttpClient,
        private indexedDbService: IndexedDbService
    ) {
        this.loadMetaFromDb();
    }

    private async loadMetaFromDb(): Promise<void> {
        const lastBackupAt = await this.indexedDbService.getMeta('lastBackupAt') as string;
        const lastBackupFilename = await this.indexedDbService.getMeta('lastBackupFilename') as string;

        if (lastBackupAt) this.lastBackupAt.set(lastBackupAt);
        if (lastBackupFilename) this.lastBackupFilename.set(lastBackupFilename);
    }

    /**
     * Export local IndexedDB data to backend
     */
    async exportToBackend(): Promise<BackupUploadResponse> {
        this.isLoading.set(true);

        try {
            const backupData = await this.indexedDbService.exportAllData();

            const response = await this.http.post<ApiResponse<BackupUploadResponse>>(
                this.apiUrl,
                backupData
            ).toPromise();

            if (response?.success) {
                const now = new Date().toISOString();
                await this.indexedDbService.setMeta('lastBackupAt', now);
                await this.indexedDbService.setMeta('lastBackupFilename', response.data.filename);

                this.lastBackupAt.set(now);
                this.lastBackupFilename.set(response.data.filename);

                return response.data;
            }

            throw new Error('Backup failed');
        } finally {
            this.isLoading.set(false);
        }
    }

    /**
     * List all backups from backend
     */
    listBackups(): Observable<BackupListItem[]> {
        this.isLoading.set(true);

        return this.http.get<ApiResponse<BackupListItem[]>>(this.apiUrl).pipe(
            tap(() => this.isLoading.set(false)),
            map(response => {
                if (response.success) {
                    this.backups.set(response.data);
                    return response.data;
                }
                throw new Error('Failed to list backups');
            }),
            catchError(error => {
                this.isLoading.set(false);
                return this.handleError(error);
            })
        );
    }

    /**
     * Download a specific backup from backend
     */
    downloadBackup(filename: string): Observable<BackupData> {
        this.isLoading.set(true);

        return this.http.get<ApiResponse<BackupData>>(`${this.apiUrl}/${filename}`).pipe(
            tap(() => this.isLoading.set(false)),
            map(response => {
                if (response.success) {
                    return response.data;
                }
                throw new Error('Failed to download backup');
            }),
            catchError(error => {
                this.isLoading.set(false);
                return this.handleError(error);
            })
        );
    }

    /**
     * Restore data from a backup
     */
    async restoreFromBackup(
        backupData: BackupData,
        mode: 'overwrite' | 'merge' = 'overwrite'
    ): Promise<{ accountsImported: number; transactionsImported: number; categoriesImported: number }> {
        this.isLoading.set(true);

        try {
            const result = await this.indexedDbService.importData(backupData, mode);
            return result;
        } finally {
            this.isLoading.set(false);
        }
    }

    /**
     * Get preview of backup data (counts and timestamps)
     */
    getBackupPreview(backupData: BackupData): {
        accountCount: number;
        transactionCount: number;
        categoryCount: number;
        exportedAt: string;
        version: string;
    } {
        return {
            accountCount: backupData.accounts?.length || 0,
            transactionCount: backupData.transactions?.length || 0,
            categoryCount: backupData.categories?.length || 0,
            exportedAt: backupData.exportedAt,
            version: backupData.version
        };
    }

    /**
     * Export to local file (for offline backup)
     */
    async exportToFile(): Promise<void> {
        const backupData = await this.indexedDbService.exportAllData();
        const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `moneytracker_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Import from local file
     */
    async importFromFile(file: File): Promise<BackupData> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const data = JSON.parse(reader.result as string) as BackupData;
                    resolve(data);
                } catch (error) {
                    reject(new Error('Invalid backup file format'));
                }
            };
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    }

    private handleError(error: HttpErrorResponse): Observable<never> {
        let errorMessage = 'An error occurred';

        if (error.error instanceof ErrorEvent) {
            errorMessage = error.error.message;
        } else {
            errorMessage = error.error?.error || error.error?.message || `Error ${error.status}: ${error.statusText}`;
        }

        return throwError(() => new Error(errorMessage));
    }
}

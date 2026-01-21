import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatTabsModule } from '@angular/material/tabs';
import { IndexedDbService } from '../../services/indexed-db.service';
import { Category, TransactionType } from '../../models';

@Component({
    selector: 'app-categories',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatSnackBarModule,
        MatProgressSpinnerModule,
        MatMenuModule,
        MatTabsModule
    ],
    template: `
    <div class="categories-container">
      <div class="page-header">
        <h1>Categories</h1>
        <button mat-raised-button color="primary" (click)="openCategoryDialog()">
          <mat-icon>add</mat-icon>
          Add Category
        </button>
      </div>

      @if (isLoading()) {
        <div class="loading-spinner">
          <mat-spinner diameter="40"></mat-spinner>
        </div>
      } @else {
        <mat-tab-group>
          <mat-tab label="Income">
            <div class="tab-content">
              @if (incomeCategories().length === 0) {
                <div class="empty-state">
                  <mat-icon>trending_up</mat-icon>
                  <p>No income categories yet</p>
                  <button mat-stroked-button color="primary" (click)="openCategoryDialog('income')">
                    Add Income Category
                  </button>
                </div>
              } @else {
                <div class="categories-grid">
                  @for (category of incomeCategories(); track category.id) {
                    <mat-card class="category-card">
                      <mat-card-content>
                        <div class="category-icon" [style.background]="category.color || '#4caf50'">
                          <mat-icon>{{ category.icon || 'category' }}</mat-icon>
                        </div>
                        <span class="category-name">{{ category.name }}</span>
                        <button mat-icon-button [matMenuTriggerFor]="categoryMenu">
                          <mat-icon>more_vert</mat-icon>
                        </button>
                        <mat-menu #categoryMenu="matMenu">
                          <button mat-menu-item (click)="openCategoryDialog(category.type, category)">
                            <mat-icon>edit</mat-icon>
                            Edit
                          </button>
                          <button mat-menu-item (click)="deleteCategory(category)">
                            <mat-icon color="warn">delete</mat-icon>
                            <span style="color: #f44336;">Delete</span>
                          </button>
                        </mat-menu>
                      </mat-card-content>
                    </mat-card>
                  }
                </div>
              }
            </div>
          </mat-tab>

          <mat-tab label="Expense">
            <div class="tab-content">
              @if (expenseCategories().length === 0) {
                <div class="empty-state">
                  <mat-icon>trending_down</mat-icon>
                  <p>No expense categories yet</p>
                  <button mat-stroked-button color="primary" (click)="openCategoryDialog('expense')">
                    Add Expense Category
                  </button>
                </div>
              } @else {
                <div class="categories-grid">
                  @for (category of expenseCategories(); track category.id) {
                    <mat-card class="category-card">
                      <mat-card-content>
                        <div class="category-icon" [style.background]="category.color || '#f44336'">
                          <mat-icon>{{ category.icon || 'category' }}</mat-icon>
                        </div>
                        <span class="category-name">{{ category.name }}</span>
                        <button mat-icon-button [matMenuTriggerFor]="categoryMenu">
                          <mat-icon>more_vert</mat-icon>
                        </button>
                        <mat-menu #categoryMenu="matMenu">
                          <button mat-menu-item (click)="openCategoryDialog(category.type, category)">
                            <mat-icon>edit</mat-icon>
                            Edit
                          </button>
                          <button mat-menu-item (click)="deleteCategory(category)">
                            <mat-icon color="warn">delete</mat-icon>
                            <span style="color: #f44336;">Delete</span>
                          </button>
                        </mat-menu>
                      </mat-card-content>
                    </mat-card>
                  }
                </div>
              }
            </div>
          </mat-tab>
        </mat-tab-group>
      }

      <!-- Category Dialog -->
      @if (showDialog()) {
        <div class="dialog-overlay" (click)="closeDialog()">
          <mat-card class="category-dialog" (click)="$event.stopPropagation()">
            <mat-card-header>
              <mat-card-title>{{ editingCategory() ? 'Edit Category' : 'Add Category' }}</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <form [formGroup]="categoryForm">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Category Name</mat-label>
                  <input matInput formControlName="name" placeholder="e.g., Groceries">
                  @if (categoryForm.get('name')?.hasError('required')) {
                    <mat-error>Name is required</mat-error>
                  }
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Type</mat-label>
                  <mat-select formControlName="type">
                    <mat-option value="income">Income</mat-option>
                    <mat-option value="expense">Expense</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Icon</mat-label>
                  <mat-select formControlName="icon">
                    @for (icon of availableIcons; track icon.value) {
                      <mat-option [value]="icon.value">
                        <mat-icon>{{ icon.value }}</mat-icon>
                        {{ icon.label }}
                      </mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <div class="color-picker">
                  <label>Color</label>
                  <div class="color-options">
                    @for (color of availableColors; track color) {
                      <button type="button" 
                              class="color-option" 
                              [style.background]="color"
                              [class.selected]="categoryForm.get('color')?.value === color"
                              (click)="categoryForm.patchValue({ color: color })">
                        @if (categoryForm.get('color')?.value === color) {
                          <mat-icon>check</mat-icon>
                        }
                      </button>
                    }
                  </div>
                </div>
              </form>
            </mat-card-content>
            <mat-card-actions align="end">
              <button mat-button (click)="closeDialog()">Cancel</button>
              <button mat-raised-button color="primary" 
                      (click)="saveCategory()" 
                      [disabled]="categoryForm.invalid || isSaving()">
                @if (isSaving()) {
                  <mat-spinner diameter="20"></mat-spinner>
                } @else {
                  {{ editingCategory() ? 'Update' : 'Create' }}
                }
              </button>
            </mat-card-actions>
          </mat-card>
        </div>
      }
    </div>
  `,
    styles: [`
    .categories-container {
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

    .tab-content {
      padding: 24px 0;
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

    .categories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 16px;
    }

    .category-card mat-card-content {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
    }

    .category-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }

    .category-name {
      flex: 1;
      font-weight: 500;
      font-size: 16px;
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

    .category-dialog {
      width: 100%;
      max-width: 400px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .color-picker {
      margin-bottom: 16px;
    }

    .color-picker label {
      display: block;
      margin-bottom: 8px;
      color: rgba(0, 0, 0, 0.6);
      font-size: 12px;
    }

    .color-options {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .color-option {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      border: 2px solid transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s;
    }

    .color-option:hover {
      transform: scale(1.1);
    }

    .color-option.selected {
      border-color: #333;
    }

    .color-option mat-icon {
      color: white;
      font-size: 20px;
    }
  `]
})
export class CategoriesComponent implements OnInit {
    private indexedDbService = inject(IndexedDbService);
    private snackBar = inject(MatSnackBar);
    private fb = inject(FormBuilder);

    isLoading = signal(true);
    isSaving = signal(false);
    showDialog = signal(false);
    editingCategory = signal<Category | null>(null);
    incomeCategories = signal<Category[]>([]);
    expenseCategories = signal<Category[]>([]);

    availableIcons = [
        { value: 'payments', label: 'Payments' },
        { value: 'work', label: 'Work' },
        { value: 'trending_up', label: 'Trending Up' },
        { value: 'attach_money', label: 'Money' },
        { value: 'restaurant', label: 'Restaurant' },
        { value: 'directions_car', label: 'Car' },
        { value: 'shopping_cart', label: 'Shopping' },
        { value: 'movie', label: 'Entertainment' },
        { value: 'receipt', label: 'Receipt' },
        { value: 'local_hospital', label: 'Healthcare' },
        { value: 'school', label: 'Education' },
        { value: 'home', label: 'Home' },
        { value: 'flight', label: 'Travel' },
        { value: 'fitness_center', label: 'Fitness' },
        { value: 'pets', label: 'Pets' },
        { value: 'card_giftcard', label: 'Gifts' },
        { value: 'more_horiz', label: 'Other' }
    ];

    availableColors = [
        '#f44336', '#e91e63', '#9c27b0', '#673ab7',
        '#3f51b5', '#2196f3', '#03a9f4', '#00bcd4',
        '#009688', '#4caf50', '#8bc34a', '#cddc39',
        '#ffeb3b', '#ffc107', '#ff9800', '#ff5722',
        '#795548', '#607d8b'
    ];

    categoryForm: FormGroup = this.fb.group({
        name: ['', Validators.required],
        type: ['expense' as TransactionType, Validators.required],
        icon: ['category'],
        color: ['#607d8b']
    });

    async ngOnInit() {
        await this.loadCategories();
    }

    private async loadCategories() {
        this.isLoading.set(true);
        try {
            const [income, expense] = await Promise.all([
                this.indexedDbService.getCategoriesByType('income'),
                this.indexedDbService.getCategoriesByType('expense')
            ]);
            this.incomeCategories.set(income);
            this.expenseCategories.set(expense);
        } finally {
            this.isLoading.set(false);
        }
    }

    openCategoryDialog(type?: TransactionType | string, category?: Category) {
        this.editingCategory.set(category || null);

        if (category) {
            this.categoryForm.patchValue({
                name: category.name,
                type: category.type,
                icon: category.icon || 'category',
                color: category.color || '#607d8b'
            });
        } else {
            this.categoryForm.reset({
                name: '',
                type: type || 'expense',
                icon: 'category',
                color: type === 'income' ? '#4caf50' : '#f44336'
            });
        }

        this.showDialog.set(true);
    }

    closeDialog() {
        this.showDialog.set(false);
        this.editingCategory.set(null);
    }

    async saveCategory() {
        if (this.categoryForm.invalid) return;

        this.isSaving.set(true);
        const formData = this.categoryForm.value;

        try {
            if (this.editingCategory()) {
                await this.indexedDbService.updateCategory(this.editingCategory()!.id, formData);
                this.snackBar.open('Category updated successfully!', 'Close', { duration: 3000 });
            } else {
                await this.indexedDbService.createCategory(formData);
                this.snackBar.open('Category created successfully!', 'Close', { duration: 3000 });
            }

            this.closeDialog();
            await this.loadCategories();
        } catch (error) {
            this.snackBar.open('Failed to save category', 'Close', { duration: 5000 });
        } finally {
            this.isSaving.set(false);
        }
    }

    async deleteCategory(category: Category) {
        if (!confirm(`Are you sure you want to delete "${category.name}"?`)) {
            return;
        }

        await this.indexedDbService.deleteCategory(category.id);
        await this.loadCategories();
        this.snackBar.open('Category deleted', 'Close', { duration: 3000 });
    }
}

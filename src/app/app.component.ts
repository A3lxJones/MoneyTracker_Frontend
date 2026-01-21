import { Component, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from './services/auth.service';
import { OnlineStatusService } from './services/online-status.service';
import { IndexedDbService } from './services/indexed-db.service';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [
        CommonModule,
        RouterOutlet,
        RouterLink,
        RouterLinkActive,
        MatToolbarModule,
        MatButtonModule,
        MatIconModule,
        MatSidenavModule,
        MatListModule,
        MatMenuModule,
        MatTooltipModule
    ],
    template: `
    <mat-sidenav-container class="sidenav-container">
      <mat-sidenav #sidenav mode="side" [opened]="authService.isAuthenticated()" class="sidenav">
        <div class="sidenav-header">
          <mat-icon class="logo-icon">account_balance_wallet</mat-icon>
          <span class="logo-text">MoneyTracker</span>
        </div>
        
        <mat-nav-list>
          <a mat-list-item routerLink="/dashboard" routerLinkActive="active">
            <mat-icon matListItemIcon>dashboard</mat-icon>
            <span matListItemTitle>Dashboard</span>
          </a>
          <a mat-list-item routerLink="/accounts" routerLinkActive="active">
            <mat-icon matListItemIcon>account_balance</mat-icon>
            <span matListItemTitle>Accounts</span>
          </a>
          <a mat-list-item routerLink="/transactions" routerLinkActive="active">
            <mat-icon matListItemIcon>receipt_long</mat-icon>
            <span matListItemTitle>Transactions</span>
          </a>
          <a mat-list-item routerLink="/categories" routerLinkActive="active">
            <mat-icon matListItemIcon>category</mat-icon>
            <span matListItemTitle>Categories</span>
          </a>
          <mat-divider></mat-divider>
          <a mat-list-item routerLink="/backup" routerLinkActive="active">
            <mat-icon matListItemIcon>backup</mat-icon>
            <span matListItemTitle>Backup & Settings</span>
          </a>
        </mat-nav-list>
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar color="primary" *ngIf="authService.isAuthenticated()">
          <button mat-icon-button (click)="sidenav.toggle()">
            <mat-icon>menu</mat-icon>
          </button>
          <span class="toolbar-title">MoneyTracker</span>
          <span class="spacer"></span>
          
          <!-- Online Status Indicator -->
          <div class="online-status" [class.online]="onlineStatus.isOnline()" [class.offline]="onlineStatus.isOffline()">
            <mat-icon [matTooltip]="onlineStatus.isOnline() ? 'Online' : 'Offline - Local mode'">
              {{ onlineStatus.isOnline() ? 'cloud_done' : 'cloud_off' }}
            </mat-icon>
          </div>

          <!-- User Menu -->
          <button mat-icon-button [matMenuTriggerFor]="userMenu">
            <mat-icon>account_circle</mat-icon>
          </button>
          <mat-menu #userMenu="matMenu">
            <div class="user-menu-header" mat-menu-item disabled>
              <strong>{{ authService.user()?.name || authService.user()?.email }}</strong>
            </div>
            <mat-divider></mat-divider>
            <button mat-menu-item (click)="logout()">
              <mat-icon>logout</mat-icon>
              <span>Logout</span>
            </button>
          </mat-menu>
        </mat-toolbar>

        <main class="main-content" [class.no-auth]="!authService.isAuthenticated()">
          <router-outlet></router-outlet>
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
    styles: [`
    .sidenav-container {
      height: 100vh;
    }

    .sidenav {
      width: 250px;
      background: #fafafa;
    }

    .sidenav-header {
      display: flex;
      align-items: center;
      padding: 16px;
      background: #3f51b5;
      color: white;
    }

    .logo-icon {
      font-size: 32px;
      width: 32px;
      height: 32px;
      margin-right: 12px;
    }

    .logo-text {
      font-size: 20px;
      font-weight: 500;
    }

    .toolbar-title {
      margin-left: 8px;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .online-status {
      display: flex;
      align-items: center;
      margin-right: 16px;
    }

    .online-status.online mat-icon {
      color: #4caf50;
    }

    .online-status.offline mat-icon {
      color: #ff9800;
    }

    .main-content {
      padding: 24px;
      min-height: calc(100vh - 64px);
      background: #f5f5f5;
    }

    .main-content.no-auth {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .user-menu-header {
      padding: 8px 16px;
    }

    .active {
      background: rgba(63, 81, 181, 0.1);
    }

    mat-nav-list a.active {
      background: rgba(63, 81, 181, 0.1);
    }
  `]
})
export class AppComponent implements OnInit {
    constructor(
        public authService: AuthService,
        public onlineStatus: OnlineStatusService,
        private indexedDbService: IndexedDbService,
        private router: Router
    ) { }

    async ngOnInit() {
        // Seed default categories on first run
        await this.indexedDbService.seedDefaultCategories();
    }

    logout(): void {
        this.authService.logout();
    }
}

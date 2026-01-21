import { Injectable, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import {
    User,
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    ApiResponse
} from '../models';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private readonly apiUrl = `${environment.apiUrl}/auth`;

    private currentUserSubject = new BehaviorSubject<User | null>(this.getStoredUser());
    public currentUser$ = this.currentUserSubject.asObservable();

    // Signals for reactive state
    public isAuthenticated = signal(this.hasToken());
    public user = signal<User | null>(this.getStoredUser());

    constructor(
        private http: HttpClient,
        private router: Router
    ) {
        // Check token validity on startup
        if (this.hasToken()) {
            this.validateToken();
        }
    }

    private hasToken(): boolean {
        return !!localStorage.getItem(TOKEN_KEY);
    }

    private getStoredUser(): User | null {
        const userJson = localStorage.getItem(USER_KEY);
        return userJson ? JSON.parse(userJson) : null;
    }

    getToken(): string | null {
        return localStorage.getItem(TOKEN_KEY);
    }

    register(request: RegisterRequest): Observable<User> {
        return this.http.post<AuthResponse>(`${this.apiUrl}/register`, request).pipe(
            tap(response => {
                if (response.success) {
                    this.setSession(response.data.token, response.data.user);
                }
            }),
            map(response => response.data.user),
            catchError(this.handleError)
        );
    }

    login(request: LoginRequest): Observable<User> {
        return this.http.post<AuthResponse>(`${this.apiUrl}/login`, request).pipe(
            tap(response => {
                if (response.success) {
                    this.setSession(response.data.token, response.data.user);
                }
            }),
            map(response => response.data.user),
            catchError(this.handleError)
        );
    }

    logout(): void {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        this.currentUserSubject.next(null);
        this.isAuthenticated.set(false);
        this.user.set(null);
        this.router.navigate(['/login']);
    }

    getCurrentUser(): Observable<User> {
        return this.http.get<ApiResponse<User>>(`${this.apiUrl}/me`).pipe(
            tap(response => {
                if (response.success) {
                    this.user.set(response.data);
                    this.currentUserSubject.next(response.data);
                    localStorage.setItem(USER_KEY, JSON.stringify(response.data));
                }
            }),
            map(response => response.data),
            catchError(error => {
                if (error.status === 401) {
                    this.logout();
                }
                return this.handleError(error);
            })
        );
    }

    private validateToken(): void {
        this.getCurrentUser().subscribe({
            error: () => {
                // Token invalid, clear session
                this.logout();
            }
        });
    }

    private setSession(token: string, user: User): void {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.currentUserSubject.next(user);
        this.isAuthenticated.set(true);
        this.user.set(user);
    }

    private handleError(error: HttpErrorResponse): Observable<never> {
        let errorMessage = 'An error occurred';

        if (error.error instanceof ErrorEvent) {
            // Client-side error
            errorMessage = error.error.message;
        } else {
            // Server-side error
            errorMessage = error.error?.error || error.error?.message || `Error ${error.status}: ${error.statusText}`;
        }

        return throwError(() => new Error(errorMessage));
    }
}

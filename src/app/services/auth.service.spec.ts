import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
    let service: AuthService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [HttpClientTestingModule, RouterTestingModule],
            providers: [AuthService]
        });
        service = TestBed.inject(AuthService);
        httpMock = TestBed.inject(HttpTestingController);

        // Clear localStorage before each test
        localStorage.clear();
    });

    afterEach(() => {
        httpMock.verify();
        localStorage.clear();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('login', () => {
        it('should login successfully and store token', () => {
            const mockResponse = {
                success: true,
                data: {
                    user: { id: '1', email: 'test@example.com', name: 'Test User', created_at: new Date().toISOString() },
                    token: 'mock-jwt-token'
                }
            };

            service.login({ email: 'test@example.com', password: 'password123' }).subscribe(user => {
                expect(user.email).toBe('test@example.com');
                expect(localStorage.getItem('auth_token')).toBe('mock-jwt-token');
                expect(service.isAuthenticated()).toBe(true);
            });

            const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({ email: 'test@example.com', password: 'password123' });
            req.flush(mockResponse);
        });

        it('should handle login error', () => {
            service.login({ email: 'test@example.com', password: 'wrong' }).subscribe({
                error: (error) => {
                    expect(error.message).toBe('Invalid credentials');
                }
            });

            const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
            req.flush({ error: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });
        });
    });

    describe('register', () => {
        it('should register successfully and store token', () => {
            const mockResponse = {
                success: true,
                data: {
                    user: { id: '1', email: 'new@example.com', name: 'New User', created_at: new Date().toISOString() },
                    token: 'new-jwt-token'
                }
            };

            service.register({
                email: 'new@example.com',
                password: 'password123',
                name: 'New User'
            }).subscribe(user => {
                expect(user.email).toBe('new@example.com');
                expect(localStorage.getItem('auth_token')).toBe('new-jwt-token');
                expect(service.isAuthenticated()).toBe(true);
            });

            const req = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
            expect(req.request.method).toBe('POST');
            req.flush(mockResponse);
        });
    });

    describe('logout', () => {
        it('should clear token and user on logout', () => {
            // Set up authenticated state
            localStorage.setItem('auth_token', 'test-token');
            localStorage.setItem('auth_user', JSON.stringify({ id: '1', email: 'test@example.com' }));

            service.logout();

            expect(localStorage.getItem('auth_token')).toBeNull();
            expect(localStorage.getItem('auth_user')).toBeNull();
            expect(service.isAuthenticated()).toBe(false);
            expect(service.user()).toBeNull();
        });
    });

    describe('getToken', () => {
        it('should return token from localStorage', () => {
            localStorage.setItem('auth_token', 'stored-token');
            expect(service.getToken()).toBe('stored-token');
        });

        it('should return null when no token stored', () => {
            expect(service.getToken()).toBeNull();
        });
    });

    describe('getCurrentUser', () => {
        it('should fetch and store current user', () => {
            localStorage.setItem('auth_token', 'valid-token');

            const mockResponse = {
                success: true,
                data: { id: '1', email: 'test@example.com', name: 'Test User', created_at: new Date().toISOString() }
            };

            service.getCurrentUser().subscribe(user => {
                expect(user.email).toBe('test@example.com');
                expect(service.user()?.email).toBe('test@example.com');
            });

            const req = httpMock.expectOne(`${environment.apiUrl}/auth/me`);
            expect(req.request.method).toBe('GET');
            req.flush(mockResponse);
        });
    });
});

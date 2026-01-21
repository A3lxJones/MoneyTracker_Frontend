# MoneyTracker Frontend

A browser-only (IndexedDB) Angular frontend for MoneyTracker that provides offline-first finance tracking, JWT-based authentication, and backup/restore functionality using the backend file API.

## Features

- **Offline-First**: All data stored locally in IndexedDB, works without internet
- **JWT Authentication**: Secure login/register against Express backend
- **Cloud Backup**: Export/import data to/from backend server
- **Accounts Management**: Track multiple accounts (checking, savings, credit cards, etc.)
- **Transaction Tracking**: Log income and expenses with categories
- **Dashboard**: Overview of balances, monthly income/expense
- **Categories**: Customizable income and expense categories

## Prerequisites

- Node.js 18+ 
- npm 9+
- Backend server running (see MoneyTracker_Backend)

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm start

# Open in browser
open http://localhost:4200
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start dev server at http://localhost:4200 |
| `npm run build` | Build for production |
| `npm test` | Run unit tests (Karma/Jasmine) |
| `npm run test:ci` | Run tests in CI mode |
| `npm run e2e` | Open Cypress for e2e tests |
| `npm run e2e:headless` | Run e2e tests headlessly |

## Project Structure

```
src/
├── app/
│   ├── components/
│   │   ├── auth/
│   │   │   ├── login/
│   │   │   └── register/
│   │   ├── dashboard/
│   │   ├── accounts/
│   │   ├── transactions/
│   │   ├── categories/
│   │   └── backup/
│   ├── guards/
│   │   └── auth.guard.ts
│   ├── models/
│   │   └── index.ts
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── auth.interceptor.ts
│   │   ├── backup.service.ts
│   │   ├── indexed-db.service.ts
│   │   └── online-status.service.ts
│   ├── app.component.ts
│   ├── app.config.ts
│   └── app.routes.ts
├── environments/
└── styles.scss
```

## IndexedDB Schema

### Object Stores

#### `accounts`
```typescript
{
  id: string;           // UUID
  name: string;
  type: 'checking' | 'savings' | 'investment' | 'cash' | 'credit_card' | 'other';
  balance: number;
  currency: string;
  description?: string;
  is_active: boolean;
  created_at: string;   // ISO date
  updated_at: string;   // ISO date
}
```

#### `transactions`
```typescript
{
  id: string;           // UUID
  account_id: string;
  category_id: string;
  amount: number;
  type: 'income' | 'expense';
  description?: string;
  transaction_date: string;  // ISO date
  created_at: string;
  updated_at: string;
}
```

#### `categories`
```typescript
{
  id: string;           // UUID
  name: string;
  type: 'income' | 'expense';
  color?: string;       // Hex color
  icon?: string;        // Material icon name
}
```

#### `meta`
```typescript
{
  key: string;
  value: string | number | boolean | null;
}
// Keys: lastBackupFilename, lastBackupAt, schemaVersion
```

## API Contract

### Authentication

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "you@example.com",
  "password": "StrongPass123",
  "name": "Alex"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "you@example.com",
      "name": "Alex",
      "created_at": "2025-01-21T00:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "you@example.com",
  "password": "StrongPass123"
}
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer <token>
```

### Backup/Restore

#### Upload Backup
```http
POST /api/exports
Authorization: Bearer <token>
Content-Type: application/json

{
  "accounts": [...],
  "transactions": [...],
  "categories": [...],
  "exportedAt": "2025-01-21T00:00:00.000Z",
  "version": "1.0.0"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "filename": "userId_1642761234567.json",
    "message": "Backup saved successfully"
  }
}
```

#### List Backups
```http
GET /api/exports
Authorization: Bearer <token>
```

Response:
```json
{
  "success": true,
  "data": [
    {
      "filename": "userId_1642761234567.json",
      "createdAt": "2025-01-21T00:00:00.000Z",
      "size": 1024
    }
  ]
}
```

#### Download Backup
```http
GET /api/exports/:filename
Authorization: Bearer <token>
```

Response:
```json
{
  "success": true,
  "data": {
    "accounts": [...],
    "transactions": [...],
    "categories": [...],
    "exportedAt": "2025-01-21T00:00:00.000Z",
    "version": "1.0.0"
  }
}
```

## Backup/Restore Workflow

### Export to Cloud

1. Navigate to **Backup & Settings** page
2. Click **Export to Cloud** button
3. Data is serialized from IndexedDB and uploaded
4. Backup filename and timestamp are saved locally

### Restore from Cloud

1. Navigate to **Backup & Settings** page
2. View list of cloud backups
3. Click restore icon on desired backup
4. Preview shows backup contents (accounts, transactions, categories count)
5. Choose restore mode:
   - **Overwrite**: Replace all local data with backup
   - **Merge**: Add new items, update existing by comparing timestamps
6. Confirm to restore

### Local File Backup

- **Download Local Backup**: Exports IndexedDB to a JSON file
- **Restore from File**: Import a previously downloaded backup file

## Offline Mode

The app detects online/offline status and shows an indicator in the toolbar:

- 🟢 **Online**: Cloud backup available
- 🟠 **Offline**: Local CRUD works, backup will sync when online

All CRUD operations work offline. Data is persisted in IndexedDB.

## Demo Script

A demo script is included to showcase the full backup/restore workflow:

1. Open browser console on the app
2. The demo creates sample accounts and transactions
3. Exports to cloud
4. Clears local data
5. Restores from backup

To run manually, see `src/demo.ts`

## Running Tests

### Unit Tests
```bash
npm test
```

Tests cover:
- `IndexedDbService`: CRUD operations, backup/restore
- `AuthService`: Login, register, token management

### E2E Tests
```bash
# Start the app first
npm start

# In another terminal
npm run e2e
```

E2E tests cover:
- Authentication flows (login, register, guards)
- Account management
- Backup/restore UI

## Configuration

### Environment Variables

Edit `src/environments/environment.ts`:

```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api'  // Backend URL
};
```

### Token Storage

- Token stored in `localStorage` with key `auth_token`
- User profile stored with key `auth_user`
- Token is automatically attached to requests via `AuthInterceptor`

## Troubleshooting

### 401 Errors
- Token may have expired
- App will redirect to login automatically
- Re-login to get a fresh token

### IndexedDB Issues
- Clear browser data if schema changes
- Use "Clear All Local Data" in Backup page

### Backend Connection
- Ensure backend is running on configured URL
- Check CORS settings in backend

## Technologies

- **Angular 19** (Standalone components, Signals)
- **Angular Material** (UI components)
- **idb** (IndexedDB wrapper)
- **RxJS** (Reactive programming)
- **Karma/Jasmine** (Unit testing)
- **Cypress** (E2E testing)

## License

MIT

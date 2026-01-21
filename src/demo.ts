/**
 * MoneyTracker Demo Script
 * 
 * This script demonstrates the full workflow of:
 * 1. Creating sample data in IndexedDB
 * 2. Exporting data to the backend
 * 3. Clearing local data
 * 4. Restoring from backup
 * 
 * Run this in the browser console when logged in.
 */

async function runDemo() {
    console.log('🚀 Starting MoneyTracker Demo...\n');

    // Get service instance (Angular way via injector)
    const appRef = (window as any).ng.getComponent(document.querySelector('app-root'));
    if (!appRef) {
        console.error('❌ Could not access Angular app. Make sure you are on the app page.');
        return;
    }

    // Access services through dependency injection
    const injector = (window as any).ng.getInjector(document.querySelector('app-root'));
    const indexedDbService = injector.get('IndexedDbService' as any);
    const backupService = injector.get('BackupService' as any);

    console.log('📦 Step 1: Creating sample data...\n');

    // Create sample accounts
    const checkingAccount = await indexedDbService.createAccount({
        name: 'Main Checking',
        type: 'checking',
        balance: 5000,
        currency: 'USD',
        description: 'Primary checking account',
        is_active: true
    });
    console.log('✅ Created account:', checkingAccount.name);

    const savingsAccount = await indexedDbService.createAccount({
        name: 'Emergency Fund',
        type: 'savings',
        balance: 10000,
        currency: 'USD',
        description: 'Emergency savings',
        is_active: true
    });
    console.log('✅ Created account:', savingsAccount.name);

    const creditCard = await indexedDbService.createAccount({
        name: 'Visa Credit Card',
        type: 'credit_card',
        balance: -500,
        currency: 'USD',
        description: 'Main credit card',
        is_active: true
    });
    console.log('✅ Created account:', creditCard.name);

    // Get existing categories
    const categories = await indexedDbService.getAllCategories();
    const salaryCategory = categories.find((c: any) => c.name === 'Salary');
    const foodCategory = categories.find((c: any) => c.name === 'Food & Dining');
    const transportCategory = categories.find((c: any) => c.name === 'Transportation');
    const shoppingCategory = categories.find((c: any) => c.name === 'Shopping');

    // Create sample transactions
    const today = new Date();
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);

    if (salaryCategory) {
        await indexedDbService.createTransaction({
            account_id: checkingAccount.id,
            category_id: salaryCategory.id,
            amount: 5000,
            type: 'income',
            description: 'Monthly salary',
            transaction_date: new Date(today.getFullYear(), today.getMonth(), 1).toISOString()
        });
        console.log('✅ Created income transaction: Monthly salary');
    }

    if (foodCategory) {
        await indexedDbService.createTransaction({
            account_id: checkingAccount.id,
            category_id: foodCategory.id,
            amount: 85.50,
            type: 'expense',
            description: 'Grocery shopping',
            transaction_date: new Date(today.getFullYear(), today.getMonth(), 5).toISOString()
        });
        console.log('✅ Created expense transaction: Grocery shopping');

        await indexedDbService.createTransaction({
            account_id: creditCard.id,
            category_id: foodCategory.id,
            amount: 45.00,
            type: 'expense',
            description: 'Dinner at restaurant',
            transaction_date: new Date(today.getFullYear(), today.getMonth(), 10).toISOString()
        });
        console.log('✅ Created expense transaction: Dinner at restaurant');
    }

    if (transportCategory) {
        await indexedDbService.createTransaction({
            account_id: checkingAccount.id,
            category_id: transportCategory.id,
            amount: 50.00,
            type: 'expense',
            description: 'Gas',
            transaction_date: new Date(today.getFullYear(), today.getMonth(), 8).toISOString()
        });
        console.log('✅ Created expense transaction: Gas');
    }

    if (shoppingCategory) {
        await indexedDbService.createTransaction({
            account_id: creditCard.id,
            category_id: shoppingCategory.id,
            amount: 150.00,
            type: 'expense',
            description: 'New clothes',
            transaction_date: new Date(today.getFullYear(), today.getMonth(), 12).toISOString()
        });
        console.log('✅ Created expense transaction: New clothes');
    }

    console.log('\n📊 Current data summary:');
    const summary = await indexedDbService.getDashboardSummary();
    console.log(`   Accounts: ${(await indexedDbService.getAllAccounts()).length}`);
    console.log(`   Transactions: ${(await indexedDbService.getAllTransactions()).length}`);
    console.log(`   Total Balance: $${summary.totalBalance.toFixed(2)}`);
    console.log(`   Monthly Income: $${summary.monthlyIncome.toFixed(2)}`);
    console.log(`   Monthly Expense: $${summary.monthlyExpense.toFixed(2)}`);

    console.log('\n☁️ Step 2: Exporting to backend...\n');

    try {
        const exportResult = await backupService.exportToBackend();
        console.log('✅ Backup saved:', exportResult.filename);
    } catch (error: any) {
        console.error('❌ Export failed:', error.message);
        console.log('   Make sure the backend is running and you are authenticated.');
        return;
    }

    console.log('\n🗑️ Step 3: Clearing local data...\n');
    await indexedDbService.clearAllData();
    await indexedDbService.seedDefaultCategories();

    const afterClear = await indexedDbService.getAllAccounts();
    console.log(`✅ Local data cleared. Accounts remaining: ${afterClear.length}`);

    console.log('\n🔄 Step 4: Restoring from backup...\n');

    try {
        // Get the list of backups
        const backups = await new Promise((resolve, reject) => {
            backupService.listBackups().subscribe({
                next: (data: any) => resolve(data),
                error: (err: any) => reject(err)
            });
        }) as any[];

        if (backups.length === 0) {
            console.log('❌ No backups found to restore');
            return;
        }

        const latestBackup = backups[0];
        console.log(`   Found backup: ${latestBackup.filename}`);

        // Download the backup
        const backupData = await new Promise((resolve, reject) => {
            backupService.downloadBackup(latestBackup.filename).subscribe({
                next: (data: any) => resolve(data),
                error: (err: any) => reject(err)
            });
        });

        // Restore the backup
        const restoreResult = await backupService.restoreFromBackup(backupData, 'overwrite');
        console.log('✅ Restore complete:');
        console.log(`   Accounts restored: ${restoreResult.accountsImported}`);
        console.log(`   Transactions restored: ${restoreResult.transactionsImported}`);
        console.log(`   Categories restored: ${restoreResult.categoriesImported}`);

    } catch (error: any) {
        console.error('❌ Restore failed:', error.message);
        return;
    }

    console.log('\n✨ Demo complete! Refresh the page to see restored data.\n');
}

// Export for use
(window as any).runMoneyTrackerDemo = runDemo;

console.log('MoneyTracker Demo Script loaded.');
console.log('Run: runMoneyTrackerDemo() to start the demo.');

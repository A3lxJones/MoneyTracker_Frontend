import { Injectable, signal, computed, effect } from '@angular/core';

@Injectable({
    providedIn: 'root'
})
export class OnlineStatusService {
    private _isOnline = signal(navigator.onLine);

    public isOnline = this._isOnline.asReadonly();
    public isOffline = computed(() => !this._isOnline());

    constructor() {
        window.addEventListener('online', () => {
            this._isOnline.set(true);
        });

        window.addEventListener('offline', () => {
            this._isOnline.set(false);
        });
    }
}

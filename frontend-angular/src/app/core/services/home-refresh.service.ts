import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class HomeRefreshService {
  private readonly _count = signal(0);
  readonly count = this._count.asReadonly();

  trigger(): void {
    this._count.update((n) => n + 1);
  }
}
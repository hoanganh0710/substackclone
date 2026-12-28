import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiConfigService {
  private readonly platformId = inject(PLATFORM_ID);

  readonly apiOrigin: string = this.resolveApiOrigin();
  readonly apiBaseUrl: string = `${this.apiOrigin}/api`;

  private resolveApiOrigin(): string {
    const fallback = environment.apiOrigin.replace(/\/+$/, '');
    if (!isPlatformBrowser(this.platformId)) {
      return fallback;
    }

    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    return (isLocal ? 'http://localhost:3000' : 'https://api.mikhangduong.id.vn').replace(/\/+$/, '');
  }
}

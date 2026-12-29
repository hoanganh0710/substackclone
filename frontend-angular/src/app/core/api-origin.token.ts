import { InjectionToken } from '@angular/core';
import { resolveApiOrigin } from './api-origin';

export const API_ORIGIN = new InjectionToken<string>('API_ORIGIN', {
  providedIn: 'root',
  factory: () => resolveApiOrigin(),
});


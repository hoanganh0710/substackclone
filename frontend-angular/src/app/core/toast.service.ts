// src/app/core/toast.service.ts
import { Injectable, signal } from '@angular/core';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export interface ConfirmModalConfig {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmClass?: string;
  resolve: (confirmed: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;

  readonly toasts = signal<ToastItem[]>([]);
  readonly confirmModal = signal<ConfirmModalConfig | null>(null);
  readonly authModalOpen = signal<boolean>(false);

  show(message: string, type: ToastType = 'info', durationMs = 3500): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, message, type }]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }

  confirm(config: Omit<ConfirmModalConfig, 'resolve'>): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.confirmModal.set({
        confirmText: 'Xác nhận',
        cancelText: 'Hủy',
        confirmClass: 'bg-red-600 hover:bg-red-700',
        ...config,
        resolve,
      });
    });
  }

  resolveConfirm(confirmed: boolean): void {
    const current = this.confirmModal();
    this.confirmModal.set(null);
    current?.resolve(confirmed);
  }

  openAuthModal(): void {
    this.authModalOpen.set(true);
  }

  closeAuthModal(): void {
    this.authModalOpen.set(false);
  }
}

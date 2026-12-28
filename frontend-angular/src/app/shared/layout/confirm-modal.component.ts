// src/app/shared/layout/confirm-modal.component.ts
import { CommonModule } from '@angular/common';
import { Component, HostListener, inject } from '@angular/core';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (toast.confirmModal(); as cfg) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center space-x-3 text-red-400">
            <div class="w-10 h-10 rounded-full bg-red-950/50 flex items-center justify-center text-xl">
              <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h3 class="text-lg font-bold text-white">{{ cfg.title }}</h3>
          </div>
          <p class="text-sm text-gray-300 leading-relaxed whitespace-pre-line">{{ cfg.message }}</p>
          <div class="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              (click)="toast.resolveConfirm(false)"
              class="bg-cardBg hover:bg-borderDark text-gray-300 px-4 py-2 rounded-lg text-sm font-medium transition border border-borderDark"
            >
              {{ cfg.cancelText || 'Hủy' }}
            </button>
            <button
              type="button"
              (click)="toast.resolveConfirm(true)"
              class="text-white px-5 py-2 rounded-lg text-sm font-semibold transition shadow"
              [class]="cfg.confirmClass || 'bg-red-600 hover:bg-red-700'"
            >
              {{ cfg.confirmText || 'Xác nhận' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmModalComponent {
  readonly toast = inject(ToastService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.toast.confirmModal()) {
      this.toast.resolveConfirm(false);
    }
  }
}

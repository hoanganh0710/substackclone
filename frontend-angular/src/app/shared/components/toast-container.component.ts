import { Component, inject } from '@angular/core';
import { ToastService, ToastType } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="fixed top-16 right-4 z-50 flex flex-col space-y-2 pointer-events-none">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex items-center space-x-3 px-4 py-3 rounded-xl shadow-2xl border text-sm transition-all"
          [class]="getBoxClass(toast.type)"
        >
          <i class="fa-solid text-base" [class]="getIconClass(toast.type)"></i>
          <span class="flex-1 font-medium">{{ toast.message }}</span>
          <button
            type="button"
            (click)="toastService.dismiss(toast.id)"
            class="text-gray-400 hover:text-white ml-2 text-xs"
          >
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  getBoxClass(type: ToastType): string {
    switch (type) {
      case 'success': return 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200';
      case 'error': return 'bg-red-950/95 border-red-500/40 text-red-200';
      case 'warning': return 'bg-amber-950/95 border-amber-500/40 text-amber-200';
      default: return 'bg-sidebarBg/95 border-borderDark text-white';
    }
  }

  getIconClass(type: ToastType): string {
    switch (type) {
      case 'success': return 'fa-circle-check text-emerald-400';
      case 'error': return 'fa-triangle-exclamation text-red-400';
      case 'warning': return 'fa-circle-exclamation text-amber-400';
      default: return 'fa-circle-info text-substackOrange';
    }
  }
}
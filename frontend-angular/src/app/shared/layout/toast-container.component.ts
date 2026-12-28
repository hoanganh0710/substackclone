// src/app/shared/layout/toast-container.component.ts
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed top-16 right-4 z-50 flex flex-col space-y-2 pointer-events-none">
      @for (item of toast.toasts(); track item.id) {
        <div
          class="pointer-events-auto flex items-center space-x-3 px-4 py-3 rounded-xl shadow-2xl border text-sm transition"
          [class.bg-emerald-950/95]="item.type === 'success'"
          [class.border-emerald-500/40]="item.type === 'success'"
          [class.text-emerald-200]="item.type === 'success'"
          [class.bg-red-950/95]="item.type === 'error'"
          [class.border-red-500/40]="item.type === 'error'"
          [class.text-red-200]="item.type === 'error'"
          [class.bg-amber-950/95]="item.type === 'warning'"
          [class.border-amber-500/40]="item.type === 'warning'"
          [class.text-amber-200]="item.type === 'warning'"
          [class.bg-sidebarBg/95]="item.type === 'info'"
          [class.border-borderDark]="item.type === 'info'"
          [class.text-white]="item.type === 'info'"
        >
          <i
            class="fa-solid text-base"
            [class.fa-circle-check]="item.type === 'success'"
            [class.text-emerald-400]="item.type === 'success'"
            [class.fa-triangle-exclamation]="item.type === 'error'"
            [class.text-red-400]="item.type === 'error'"
            [class.fa-circle-exclamation]="item.type === 'warning'"
            [class.text-amber-400]="item.type === 'warning'"
            [class.fa-circle-info]="item.type === 'info'"
            [class.text-substackOrange]="item.type === 'info'"
          ></i>
          <span class="flex-1 font-medium">{{ item.message }}</span>
          <button
            type="button"
            (click)="toast.dismiss(item.id)"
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
  readonly toast = inject(ToastService);
}

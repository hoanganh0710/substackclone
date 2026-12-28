import { CommonModule } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    @if (mobileOpen()) {
      <div class="fixed inset-0 bg-black/60 z-40 md:hidden" (click)="closeMobile.emit()"></div>
    }

    <aside
      class="w-64 flex-shrink-0 p-4 flex flex-col justify-between border-r border-borderDark bg-sidebarBg overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200"
      [class.-translate-x-full]="!mobileOpen()"
      [class.translate-x-0]="mobileOpen()"
      [class.md:translate-x-0]="true"
    >
      <div class="space-y-4">
        <div class="px-3 py-2 bg-borderDark/60 rounded-xl border border-borderDark">
          <p class="text-xs text-gray-400">{{ 'layout.admin_space' | t:undefined:'Không gian quản trị' }}</p>
          <p class="text-sm font-bold text-white flex items-center space-x-2 mt-0.5">
            <i class="fa-solid fa-user-shield text-substackOrange"></i>
            <span>{{ 'layout.admin_panel' | t:undefined:'Admin Control Panel' }}</span>
          </p>
        </div>

        <nav class="space-y-1 text-sm">
          <a
            routerLink="/admin/post-review"
            routerLinkActive="bg-substackOrange text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-list-check w-5"></i>
            <span>{{ 'nav.admin_review' | t:undefined:'Duyệt bài viết' }}</span>
          </a>

          <a
            routerLink="/admin/categories"
            routerLinkActive="bg-substackOrange text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-layer-group w-5"></i>
            <span>{{ 'nav.admin_categories' | t:undefined:'Quản lý danh mục' }}</span>
          </a>

          <a
            routerLink="/admin/reports"
            routerLinkActive="bg-substackOrange text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-flag w-5"></i>
            <span>{{ 'nav.admin_reports' | t:undefined:'Xử lý báo cáo' }}</span>
          </a>

          <a
            routerLink="/admin/users"
            routerLinkActive="bg-substackOrange text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-users-gear w-5"></i>
            <span>{{ 'nav.admin_users' | t:undefined:'Quản lý người dùng' }}</span>
          </a>

          <a
            routerLink="/admin/languages"
            routerLinkActive="bg-substackOrange text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-language w-5"></i>
            <span>{{ 'nav.admin_languages' | t:undefined:'Quản lý ngôn ngữ' }}</span>
          </a>
        </nav>
      </div>

      <div class="pt-4 border-t border-borderDark space-y-2">
        <a
          routerLink="/"
          (click)="closeMobile.emit()"
          class="flex items-center space-x-2 text-xs text-gray-400 hover:text-white px-3 py-2 rounded-lg hover:bg-borderDark transition"
        >
          <i class="fa-solid fa-arrow-left"></i>
          <span>{{ 'nav.back_to_user' | t:undefined:'Quay lại trang người dùng' }}</span>
        </a>
      </div>
    </aside>
  `,
})
export class AdminSidebarComponent {
  readonly mobileOpen = input<boolean>(false);
  readonly closeMobile = output<void>();
}

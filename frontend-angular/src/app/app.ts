// src/app/app.ts
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AdminSidebarComponent } from './shared/layout/admin-sidebar.component';
import { AppBottomNavComponent } from './shared/layout/app-bottom-nav.component';
import { AppHeaderComponent } from './shared/layout/app-header.component';
import { AppSidebarComponent } from './shared/layout/app-sidebar.component';
import { AuthModalComponent } from './shared/layout/auth-modal.component';
import { ConfirmModalComponent } from './shared/layout/confirm-modal.component';
import { ToastContainerComponent } from './shared/layout/toast-container.component';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    AppHeaderComponent,
    AppSidebarComponent,
    AdminSidebarComponent,
    AppBottomNavComponent,
    ToastContainerComponent,
    ConfirmModalComponent,
    AuthModalComponent,
  ],
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  readonly mobileSidebarOpen = signal(false);

  readonly isAdminRoute = computed(() => this.router.url.startsWith('/admin'));
}

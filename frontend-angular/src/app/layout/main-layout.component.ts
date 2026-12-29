import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppHeaderComponent } from '../shared/layout/app-header.component';
import { AppSidebarComponent } from '../shared/layout/app-sidebar.component';
import { AppBottomNavComponent } from '../shared/layout/app-bottom-nav.component';
import { AuthModalComponent } from '../shared/layout/auth-modal.component';
import { ConfirmModalComponent } from '../shared/layout/confirm-modal.component';
import { ToastContainerComponent } from '../shared/layout/toast-container.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    AppHeaderComponent,
    AppSidebarComponent,
    AppBottomNavComponent,
    AuthModalComponent,
    ConfirmModalComponent,
    ToastContainerComponent,
  ],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen flex flex-col relative pb-16 md:pb-0">
      <app-header></app-header>
      <div class="flex flex-1 max-w-7xl mx-auto w-full">
        <app-sidebar></app-sidebar>
        <main class="flex-1 min-w-0">
          <router-outlet></router-outlet>
        </main>
      </div>
      <app-bottom-nav></app-bottom-nav>
      <app-auth-modal></app-auth-modal>
      <app-confirm-modal></app-confirm-modal>
      <app-toast-container></app-toast-container>
    </div>
  `,
})
export class MainLayoutComponent {}

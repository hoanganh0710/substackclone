import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from '../shared/layout/toast-container.component';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, ToastContainerComponent],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen w-full flex items-center justify-center p-4">
      <div class="w-full max-w-md">
        <router-outlet></router-outlet>
      </div>
      <app-toast-container></app-toast-container>
    </div>
  `,
})
export class AuthLayoutComponent {}

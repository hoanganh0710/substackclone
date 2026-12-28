// src/app/shared/layout/auth-modal.component.ts
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, HostListener, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService, AuthUser } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    @if (toast.authModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl text-center">
          <button
            type="button"
            (click)="toast.closeAuthModal()"
            class="absolute top-4 right-4 text-gray-400 hover:text-white text-lg"
          >
            <i class="fa-solid fa-xmark"></i>
          </button>

          <div class="text-substackOrange text-3xl mb-3 inline-block bg-borderDark p-3 rounded-full">
            <i class="fa-solid fa-book-bookmark"></i>
          </div>
          <h3 class="text-lg font-bold text-white mb-1">
            {{ 'layout.auth_title' | t:undefined:'Đăng nhập vào Substack' }}
          </h3>
          <p class="text-xs text-gray-400 mb-6">
            {{ 'layout.auth_subtitle' | t:undefined:'Chưa có tài khoản?' }}
            <a routerLink="/register" (click)="toast.closeAuthModal()" class="text-substackOrange hover:underline">
              {{ 'layout.auth_register_now' | t:undefined:'Đăng ký ngay' }}
            </a>
          </p>

          <form (ngSubmit)="submitLogin()" class="space-y-4 text-left">
            <div>
              <label class="block text-xs text-gray-400 mb-1">
                {{ 'common.email' | t:undefined:'Email' }}
              </label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border border-borderDark rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange"
              />
            </div>

            <div>
              <label class="block text-xs text-gray-400 mb-1">
                {{ 'common.password' | t:undefined:'Mật khẩu' }}
              </label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                placeholder="••••••••"
                class="w-full bg-darkBg border border-borderDark rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange"
              />
            </div>

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg transition text-sm shadow"
            >
              {{ submitting() ? 'Đang đăng nhập...' : ('layout.auth_continue' | t:undefined:'Tiếp tục đăng nhập') }}
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class AuthModalComponent {
  readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  email = '';
  password = '';
  readonly submitting = signal(false);

  @HostListener('window:auth:required')
  onAuthRequired(): void {
    this.toast.openAuthModal();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.toast.authModalOpen()) {
      this.toast.closeAuthModal();
    }
  }

  async submitLogin(): Promise<void> {
    const cleanEmail = this.email.trim().toLowerCase();
    const cleanPass = this.password.trim();
    if (!cleanEmail || !cleanPass) {
      this.toast.show('Vui lòng nhập đầy đủ Email và Mật khẩu.', 'warning');
      return;
    }

    this.submitting.set(true);
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<{
          success?: boolean;
          token?: string;
          refreshToken?: string;
          user?: AuthUser;
          message?: string;
        }>(
          `${origin}/api/auth/login`,
          { email: cleanEmail, password: cleanPass },
          { withCredentials: true },
        ),
      );

      if (!res?.success || !res.token || !res.user) {
        this.toast.show(res?.message || 'Email hoặc mật khẩu không chính xác.', 'error');
        this.password = '';
        return;
      }

      this.auth.setSession({
        token: res.token,
        refreshToken: res.refreshToken,
        user: res.user,
      });
      this.toast.closeAuthModal();
      this.password = '';
      this.toast.show('Đăng nhập thành công!', 'success');

      if (isPlatformBrowser(this.platformId)) {
        const target = Number(res.user.role_id) === 1 ? '/admin/post-review' : '/';
        void this.router.navigate([target]);
      }
    } catch {
      this.toast.show(`Không kết nối được tới máy chủ (${environment.apiOrigin}).`, 'error');
    } finally {
      this.submitting.set(false);
    }
  }
}

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractAuthPayload } from '../../core/auth-session.helper';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';
import { validateFormValues } from '../../core/validators.helper';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="min-h-[calc(100vh-3.5rem)] flex flex-col justify-between p-4">
      <div class="w-full max-w-md mx-auto my-auto py-6">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-substackOrange/10 border border-substackOrange/30 text-substackOrange rounded-2xl flex items-center justify-center mx-auto text-xl">
              <i class="fa-solid fa-arrow-right-to-bracket"></i>
            </div>
            <h1 class="text-2xl font-bold text-white tracking-tight">
              {{ 'login.heading' | t:undefined:'Đăng nhập vào tài khoản' }}
            </h1>
            <p class="text-xs text-gray-400">
              {{ 'login.subheading' | t:undefined:'Tham gia không gian đọc và viết độc lập chất lượng cao' }}
            </p>
          </div>

          @if (hasRedirectNotice()) {
            <div class="p-3 rounded-xl border border-substackOrange/30 bg-substackOrange/10 text-[11px] text-orange-200 flex items-center space-x-2">
              <i class="fa-solid fa-lock"></i>
              <span>{{ 'login.redirect_notice' | t:undefined:'Vui lòng đăng nhập để tiếp tục.' }}</span>
            </div>
          }

          @if (alertTitle()) {
            <div
              class="p-4 rounded-xl border text-xs space-y-1"
              [class.bg-red-950/60]="alertLevel() === 'danger'"
              [class.border-red-500/50]="alertLevel() === 'danger'"
              [class.text-red-200]="alertLevel() === 'danger'"
              [class.bg-amber-950/60]="alertLevel() === 'warning'"
              [class.border-amber-500/50]="alertLevel() === 'warning'"
              [class.text-amber-200]="alertLevel() === 'warning'"
            >
              <div class="flex items-center space-x-2 font-bold">
                <i
                  class="fa-solid"
                  [class.fa-ban]="alertLevel() === 'danger'"
                  [class.text-red-400]="alertLevel() === 'danger'"
                  [class.fa-triangle-exclamation]="alertLevel() === 'warning'"
                  [class.text-amber-400]="alertLevel() === 'warning'"
                ></i>
                <span>{{ alertTitle() }}</span>
              </div>
              <div class="leading-relaxed">{{ alertDesc() }}</div>
            </div>
          }

          <form (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">
                {{ 'auth.email' | t:undefined:'Địa chỉ Email' }}
              </label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                autocomplete="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                [class.border-red-500]="errors()['email']"
                [class.border-borderDark]="!errors()['email']"
              />
              @if (errors()['email']) {
                <p class="text-red-400 text-xs mt-1">{{ errors()['email'] }}</p>
              }
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-xs font-semibold text-gray-300">
                  {{ 'auth.password' | t:undefined:'Mật khẩu' }}
                </label>
                <button
                  type="button"
                  (click)="onForgotPassword()"
                  class="text-xs text-substackOrange hover:underline"
                >
                  {{ 'login.forgot' | t:undefined:'Quên mật khẩu?' }}
                </button>
              </div>
              <div class="relative">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  [(ngModel)]="password"
                  name="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                  [class.border-red-500]="errors()['password']"
                  [class.border-borderDark]="!errors()['password']"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                  [title]="'login.hide_password' | t:undefined:'Hiện/Ẩn mật khẩu'"
                >
                  <i
                    class="fa-regular"
                    [class.fa-eye-slash]="showPassword()"
                    [class.text-substackOrange]="showPassword()"
                    [class.fa-eye]="!showPassword()"
                  ></i>
                </button>
              </div>
              @if (errors()['password']) {
                <p class="text-red-400 text-xs mt-1">{{ errors()['password'] }}</p>
              }
            </div>

            <div class="flex items-center justify-between text-xs text-gray-400 pt-1">
              <label class="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  [(ngModel)]="rememberMe"
                  name="rememberMe"
                  class="rounded bg-darkBg border-borderDark text-substackOrange accent-substackOrange"
                />
                <span>{{ 'login.remember' | t:undefined:'Ghi nhớ đăng nhập' }}</span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm"
            >
              @if (submitting()) {
                <i class="fa-solid fa-circle-notch fa-spin mr-2"></i>
                {{ 'login.submitting' | t:undefined:'Đang đăng nhập...' }}
              } @else {
                {{ 'login.submit' | t:undefined:'Đăng nhập ngay' }}
              }
            </button>
          </form>

          <p class="text-center text-xs text-gray-400 pt-2 border-t border-borderDark">
            {{ 'auth.no_account' | t:undefined:'Chưa có tài khoản?' }}
            <a routerLink="/register" class="text-substackOrange font-semibold hover:underline ml-1">
              {{ 'auth.register_now' | t:undefined:'Đăng ký ngay' }}
            </a>
          </p>
        </div>
      </div>

      <footer class="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-4">
        {{ 'auth.footer' | t:undefined:'Substack Clone © 2026. Mọi quyền được bảo lưu.' }}
      </footer>
    </div>
  `,
})
export class LoginPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);

  email = '';
  password = '';
  rememberMe = true;

  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly alertTitle = signal('');
  readonly alertDesc = signal('');
  readonly alertLevel = signal<'warning' | 'danger'>('warning');
  readonly hasRedirectNotice = signal(
    Boolean(this.route.snapshot.queryParamMap.get('returnUrl') || this.route.snapshot.queryParamMap.get('redirect')),
  );

  onForgotPassword(): void {
    this.toast.show(
      this.i18n.t('login.forgot_toast', undefined, 'Vui lòng liên hệ quản trị viên để đặt lại mật khẩu.'),
      'info',
    );
  }

  private setAlert(title: string, desc: string, level: 'warning' | 'danger' = 'warning'): void {
    this.alertTitle.set(title);
    this.alertDesc.set(desc);
    this.alertLevel.set(level);
  }

  async onSubmit(): Promise<void> {
    this.alertTitle.set('');
    const formErrors = validateFormValues(
      { email: this.email, password: this.password },
      {
        email: { required: true, email: true, noHtml: true },
        password: { required: true, minLength: 6, noHtml: true },
      },
      this.i18n,
    );
    this.errors.set(formErrors);
    if (Object.keys(formErrors).length > 0) return;

    this.submitting.set(true);
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<unknown>(
          `${origin}/api/auth/login`,
          { email: this.email.trim().toLowerCase(), password: this.password },
          { withCredentials: true },
        ),
      );

      const { token, refreshToken, user } = extractAuthPayload(res);
      if (!token || !user) {
        this.setAlert(
          this.i18n.t('login.error_wrong_title', undefined, 'Sai thông tin đăng nhập'),
          this.i18n.t('login.error_wrong_desc', undefined, 'Email hoặc mật khẩu không chính xác.'),
          'warning',
        );
        this.password = '';
        return;
      }

      this.auth.setSession({ token, refreshToken, user });
      this.toast.show(
        this.i18n.t('login.welcome_back', { name: user.display_name || this.email }, `Chào mừng ${user.display_name || this.email} trở lại!`),
        'success',
      );

      if (isPlatformBrowser(this.platformId)) {
        const returnUrl =
          this.route.snapshot.queryParamMap.get('returnUrl') ||
          this.route.snapshot.queryParamMap.get('redirect');
        const fallback = Number(user.role_id) === 1 ? '/admin/post-review' : '/';
        void this.router.navigateByUrl(returnUrl || fallback);
      }
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status > 0) {
        const level: 'warning' | 'danger' = err.status === 403 ? 'danger' : 'warning';
        const msg = err.error?.message || this.i18n.t('login.error_wrong_desc', undefined, 'Email hoặc mật khẩu không chính xác.');
        this.setAlert(
          level === 'danger'
            ? this.i18n.t('login.banned_title', undefined, 'Tài khoản bị hạn chế')
            : this.i18n.t('login.error_wrong_title', undefined, 'Đăng nhập thất bại'),
          msg,
          level,
        );
        this.password = '';
      } else {
        this.setAlert('Lỗi kết nối', `Không kết nối được tới máy chủ (${environment.apiOrigin}).`, 'danger');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}

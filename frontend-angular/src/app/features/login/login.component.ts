import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { I18nService } from '../../core/i18n.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';
import { ValidatorsService } from '../../core/validators.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen flex flex-col justify-between p-4">
      <header class="max-w-4xl mx-auto w-full flex items-center justify-between py-4">
        <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2">
          <i class="fa-solid fa-book-bookmark"></i>
          <span class="text-white text-base tracking-tight font-extrabold">Substack</span>
        </a>
        <div class="flex items-center space-x-3 text-xs">
          <span>{{ 'auth.no_account' | t:undefined:'Chưa có tài khoản?' }}</span>
          <a routerLink="/register" class="text-substackOrange font-semibold hover:underline">
            {{ 'auth.register_now' | t:undefined:'Đăng ký ngay' }}
          </a>
        </div>
      </header>

      <main class="w-full max-w-md mx-auto my-auto py-6">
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

          @if (hasRedirect()) {
            <div class="p-3 rounded-xl border border-substackOrange/30 bg-substackOrange/10 text-[11px] text-orange-200 flex items-center space-x-2">
              <i class="fa-solid fa-lock"></i>
              <span>{{ 'login.redirect_notice' | t:undefined:'Vui lòng đăng nhập để tiếp tục.' }}</span>
            </div>
          }

          @if (errorAlert(); as alert) {
            <div
              class="p-4 rounded-xl border text-xs space-y-1"
              [class.bg-red-950/60]="alert.level === 'danger'"
              [class.border-red-500/50]="alert.level === 'danger'"
              [class.text-red-200]="alert.level === 'danger'"
              [class.bg-amber-950/60]="alert.level !== 'danger'"
              [class.border-amber-500/50]="alert.level !== 'danger'"
              [class.text-amber-200]="alert.level !== 'danger'"
            >
              <div class="flex items-center space-x-2 font-bold">
                <i class="fa-solid" [class.fa-ban]="alert.level === 'danger'" [class.text-red-400]="alert.level === 'danger'" [class.fa-triangle-exclamation]="alert.level !== 'danger'" [class.text-amber-400]="alert.level !== 'danger'"></i>
                <span>{{ alert.title }}</span>
              </div>
              <div class="leading-relaxed">{{ alert.desc }}</div>
            </div>
          }

          <form (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">
                {{ 'auth.email' | t:undefined:'Địa chỉ Email' }}
              </label>
              <input
                type="text"
                [(ngModel)]="email"
                name="emailInput"
                autocomplete="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                [class.border-red-500]="fieldErrors()['emailInput']"
                [class.border-borderDark]="!fieldErrors()['emailInput']"
              />
              @if (fieldErrors()['emailInput']) {
                <p class="text-[11px] text-red-400 mt-1">{{ fieldErrors()['emailInput'] }}</p>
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
                  name="passwordInput"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                  [class.border-red-500]="fieldErrors()['passwordInput']"
                  [class.border-borderDark]="!fieldErrors()['passwordInput']"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                >
                  <i class="fa-regular" [class.fa-eye]="!showPassword()" [class.fa-eye-slash]="showPassword()" [class.text-substackOrange]="showPassword()"></i>
                </button>
              </div>
              @if (fieldErrors()['passwordInput']) {
                <p class="text-[11px] text-red-400 mt-1">{{ fieldErrors()['passwordInput'] }}</p>
              }
            </div>

            <div class="flex items-center justify-between text-xs text-gray-400 pt-1">
              <label class="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" [(ngModel)]="rememberMe" name="rememberMe" class="rounded bg-darkBg border-borderDark text-substackOrange" />
                <span>{{ 'login.remember' | t:undefined:'Ghi nhớ đăng nhập' }}</span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm"
            >
              @if (loading()) {
                <i class="fa-solid fa-circle-notch fa-spin mr-2"></i>
                <span>{{ 'login.submitting' | t:undefined:'Đang đăng nhập...' }}</span>
              } @else {
                <span>{{ 'login.submit' | t:undefined:'Đăng nhập ngay' }}</span>
              }
            </button>
          </form>
        </div>
      </main>

      <footer class="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-4">
        {{ 'auth.footer' | t:undefined:'Substack Clone © 2026. Mọi quyền được bảo lưu.' }}
      </footer>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly validators = inject(ValidatorsService);
  private readonly layout = inject(LayoutStateService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  email = '';
  password = '';
  rememberMe = true;

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly hasRedirect = signal(false);
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly errorAlert = signal<{ title: string; desc: string; level: 'warning' | 'danger' } | null>(null);

  ngOnInit(): void {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    this.hasRedirect.set(Boolean(this.layout.sanitizeRedirect(redirect)));
  }

  onForgotPassword(): void {
    this.toast.show(
      this.i18n.t('login.forgot_toast', undefined, 'Vui lòng liên hệ quản trị viên để đặt lại mật khẩu.'),
      'info',
    );
  }

  async onSubmit(): Promise<void> {
    const errors = this.validators.validateForm(
      { emailInput: this.email, passwordInput: this.password },
      {
        emailInput: { required: true, email: true, noHtml: true },
        passwordInput: { required: true, minLength: 6, noHtml: true },
      },
    );
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    this.errorAlert.set(null);
    this.loading.set(true);

    const normalizedEmail = this.email.trim().toLowerCase();
    const rawPassword = this.password.trim();

    try {
      const res = await firstValueFrom(
        this.http.post<any>(
          `${this.apiOrigin}/api/auth/login`,
          { email: normalizedEmail, password: rawPassword },
          { withCredentials: true },
        ),
      );

      if (!res?.success || !res?.token) {
        const level: 'warning' | 'danger' = res?.status === 403 ? 'danger' : 'warning';
        this.fieldErrors.set({
          passwordInput: this.i18n.t('login.error_wrong_password', undefined, 'Mật khẩu không chính xác'),
        });
        this.errorAlert.set({
          title:
            level === 'danger'
              ? this.i18n.t('login.banned_title', undefined, 'Tài khoản bị khóa')
              : this.i18n.t('login.error_wrong_title', undefined, 'Đăng nhập thất bại'),
          desc:
            res?.message ||
            this.i18n.t('login.error_wrong_desc', undefined, 'Email hoặc mật khẩu không đúng.'),
          level,
        });
        this.password = '';
        return;
      }

      this.layout.saveSession(res.user, res.token, res.refreshToken);
      this.toast.show(
        this.i18n.t(
          'login.welcome_back',
          { name: res.user?.display_name || normalizedEmail },
          `Chào mừng trở lại, ${res.user?.display_name || normalizedEmail}!`,
        ),
        'success',
      );

      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const target = this.layout.resolvePostLoginRedirect(res.user, redirect);
      if (isPlatformBrowser(this.platformId)) {
        await this.router.navigateByUrl(target);
      }
    } catch {
      this.errorAlert.set({
        title: 'Lỗi kết nối',
        desc: `Không kết nối được tới máy chủ (${this.apiOrigin}).`,
        level: 'danger',
      });
    } finally {
      this.loading.set(false);
    }
  }
}

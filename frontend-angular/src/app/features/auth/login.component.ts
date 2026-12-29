import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { I18nService } from '../../core/services/i18n.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen flex flex-col justify-between p-4">
      <header class="max-w-4xl mx-auto w-full flex items-center justify-between py-4">
        <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2">
          <i class="fa-solid fa-book-bookmark"></i>
          <span class="text-white text-base tracking-tight font-extrabold">Substack</span>
        </a>
        <div class="flex items-center space-x-3 text-xs">
          <span>{{ 'auth.no_account' | t:'Chưa có tài khoản?' }}</span>
          <a routerLink="/register" class="text-substackOrange font-semibold hover:underline">
            {{ 'auth.register_now' | t:'Đăng ký ngay' }}
          </a>
        </div>
      </header>

      <main class="w-full max-w-md mx-auto my-auto py-6">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-substackOrange/10 border border-substackOrange/30 text-substackOrange rounded-2xl flex items-center justify-center mx-auto text-xl">
              <i class="fa-solid fa-arrow-right-to-bracket"></i>
            </div>
            <h1 class="text-2xl font-bold text-white tracking-tight">{{ 'login.heading' | t:'Đăng nhập vào tài khoản' }}</h1>
            <p class="text-xs text-gray-400">{{ 'login.subheading' | t:'Tham gia không gian đọc và viết độc lập chất lượng cao' }}</p>
          </div>

          @if (redirectParam()) {
            <div class="flex p-3 rounded-xl border border-substackOrange/30 bg-substackOrange/10 text-[11px] text-orange-200 items-center space-x-2">
              <i class="fa-solid fa-lock"></i>
              <span>{{ 'login.redirect_notice' | t:'Vui lòng đăng nhập để tiếp tục.' }}</span>
            </div>
          }

          @if (errorBox()) {
            <div
              class="p-4 rounded-xl border text-xs space-y-1"
              [class]="errorBox()!.level === 'danger'
                ? 'bg-red-950/60 border-red-500/50 text-red-200'
                : 'bg-amber-950/60 border-amber-500/50 text-amber-200'"
            >
              <div class="flex items-center space-x-2 font-bold">
                <i class="fa-solid" [class]="errorBox()!.level === 'danger' ? 'fa-ban text-red-400' : 'fa-triangle-exclamation text-amber-400'"></i>
                <span>{{ errorBox()!.title }}</span>
              </div>
              <div class="leading-relaxed">{{ errorBox()!.desc }}</div>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">{{ 'auth.email' | t:'Địa chỉ Email' }}</label>
              <input
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="text-[11px] text-rose-400 mt-1">Vui lòng nhập email hợp lệ.</p>
              }
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-xs font-semibold text-gray-300">{{ 'auth.password' | t:'Mật khẩu' }}</label>
                <button type="button" (click)="forgotPassword()" class="text-xs text-substackOrange hover:underline">
                  {{ 'login.forgot' | t:'Quên mật khẩu?' }}
                </button>
              </div>
              <div class="relative">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                >
                  <i class="fa-regular" [class]="showPassword() ? 'fa-eye-slash text-substackOrange' : 'fa-eye'"></i>
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="text-[11px] text-rose-400 mt-1">Mật khẩu tối thiểu 6 ký tự.</p>
              }
            </div>

            <div class="flex items-center justify-between text-xs text-gray-400 pt-1">
              <label class="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" formControlName="rememberMe" class="rounded bg-darkBg border-borderDark text-substackOrange" />
                <span>{{ 'login.remember' | t:'Ghi nhớ đăng nhập' }}</span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm"
            >
              @if (loading()) {
                <i class="fa-solid fa-circle-notch fa-spin mr-2"></i>{{ 'login.submitting' | t:'Đang đăng nhập...' }}
              } @else {
                {{ 'login.submit' | t:'Đăng nhập ngay' }}
              }
            </button>
          </form>
        </div>
      </main>

      <footer class="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-4">
        {{ 'auth.footer' | t:'Substack Clone © 2026. Mọi quyền được bảo lưu.' }}
      </footer>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rememberMe: [true],
  });

  showPassword = signal(false);
  loading = signal(false);
  redirectParam = signal<string | null>(null);
  errorBox = signal<{ title: string; desc: string; level: 'warning' | 'danger' } | null>(null);

  ngOnInit(): void {
    this.redirectParam.set(this.route.snapshot.queryParamMap.get('redirect'));
  }

  forgotPassword(): void {
    this.toast.show(this.i18n.t('login.forgot_toast', undefined, 'Vui lòng liên hệ quản trị viên để khôi phục mật khẩu.'), 'info');
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.errorBox.set(null);
    this.loading.set(true);

    try {
      const res = await this.auth.login(email, password);
      if (!res.success) {
        this.errorBox.set({
          title: this.i18n.t('login.error_wrong_title', undefined, 'Đăng nhập thất bại'),
          desc: res.message || this.i18n.t('login.error_wrong_desc', undefined, 'Email hoặc mật khẩu không chính xác.'),
          level: 'warning',
        });
        this.form.controls.password.setValue('');
        return;
      }

      this.toast.show(
        this.i18n.t('login.welcome_back', { name: res.user?.display_name || email }, `Chào mừng ${res.user?.display_name || email}!`),
        'success'
      );
      this.router.navigateByUrl(this.auth.resolvePostLoginRedirect(this.redirectParam()));
    } catch (err: any) {
      const status = err?.status;
      const msg = err?.error?.message;
      if (status === 401 || status === 403) {
        const isBanned = status === 403;
        this.errorBox.set({
          title: isBanned
            ? this.i18n.t('login.banned_title', undefined, 'Tài khoản bị hạn chế')
            : this.i18n.t('login.error_wrong_title', undefined, 'Sai thông tin đăng nhập'),
          desc: msg || this.i18n.t('login.error_wrong_desc', undefined, 'Email hoặc mật khẩu không chính xác.'),
          level: isBanned ? 'danger' : 'warning',
        });
        this.form.controls.password.setValue('');
      } else {
        this.errorBox.set({
          title: 'Lỗi kết nối',
          desc: 'Không kết nối được tới máy chủ.',
          level: 'danger',
        });
      }
    } finally {
      this.loading.set(false);
    }
  }
}
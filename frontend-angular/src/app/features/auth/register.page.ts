import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractAuthPayload } from '../../core/auth-session.helper';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="min-h-[calc(100vh-3.5rem)] flex flex-col justify-between p-4">
      <div class="w-full max-w-md mx-auto my-auto py-6">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-substackOrange/10 border border-substackOrange/30 text-substackOrange rounded-2xl flex items-center justify-center mx-auto text-xl">
              <i class="fa-solid fa-user-plus"></i>
            </div>
            <h1 class="text-2xl font-bold text-white tracking-tight">
              {{ 'register.heading' | t:undefined:'Tạo tài khoản mới' }}
            </h1>
            <p class="text-xs text-gray-400">
              {{ 'register.subheading' | t:undefined:'Bắt đầu hành trình đọc & viết bài trên Substack' }}
            </p>
          </div>

          @if (errorMsg()) {
            <div class="p-3.5 bg-red-950/60 border border-red-500/50 text-red-200 rounded-xl text-xs space-y-1">
              <div class="flex items-center space-x-2 font-bold">
                <i class="fa-solid fa-circle-exclamation text-red-400"></i>
                <span>{{ 'register.error_title' | t:undefined:'Thông tin chưa hợp lệ' }}</span>
              </div>
              <div class="leading-relaxed">
                {{ errorMsg() }}
                @if (isExistingEmail()) {
                  <a routerLink="/login" class="underline font-semibold text-substackOrange ml-1">
                    Đăng nhập ngay
                  </a>
                }
              </div>
            </div>
          }

          <form (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">
                {{ 'register.email_label' | t:undefined:'Địa chỉ Email *' }}
              </label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">
                {{ 'register.password_label' | t:undefined:'Mật khẩu (tối thiểu 8 ký tự) *' }}
              </label>
              <div class="relative">
                <input
                  [type]="showPass1() ? 'text' : 'password'"
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  name="password"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button
                  type="button"
                  (click)="showPass1.set(!showPass1())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                >
                  <i
                    class="fa-regular"
                    [class.fa-eye-slash]="showPass1()"
                    [class.text-substackOrange]="showPass1()"
                    [class.fa-eye]="!showPass1()"
                  ></i>
                </button>
              </div>

              <div class="mt-2 space-y-1">
                <div class="w-full bg-darkBg h-1.5 rounded-full overflow-hidden border border-borderDark">
                  <div
                    class="h-full transition-all duration-300"
                    [style.width]="strength().width"
                    [ngClass]="strength().barClass"
                  ></div>
                </div>
                <p class="text-[10px]" [ngClass]="strength().textClass">
                  {{ 'register.strength_label' | t:undefined:'Độ bảo mật:' }} {{ strength().label }}
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">
                {{ 'register.confirm_label' | t:undefined:'Xác nhận mật khẩu *' }}
              </label>
              <div class="relative">
                <input
                  [type]="showPass2() ? 'text' : 'password'"
                  [(ngModel)]="confirmPassword"
                  name="confirmPassword"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button
                  type="button"
                  (click)="showPass2.set(!showPass2())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                >
                  <i
                    class="fa-regular"
                    [class.fa-eye-slash]="showPass2()"
                    [class.text-substackOrange]="showPass2()"
                    [class.fa-eye]="!showPass2()"
                  ></i>
                </button>
              </div>
            </div>

            <div class="pt-1">
              <label class="flex items-start space-x-2 text-xs text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  [(ngModel)]="terms"
                  name="terms"
                  class="mt-0.5 rounded bg-darkBg border-borderDark text-substackOrange accent-substackOrange"
                />
                <span class="leading-relaxed">
                  {{ 'register.terms_prefix' | t:undefined:'Tôi đồng ý với' }}
                  <a href="#" class="text-substackOrange hover:underline">{{ 'register.terms_link' | t:undefined:'Điều khoản dịch vụ' }}</a>
                  {{ 'register.terms_and' | t:undefined:'và' }}
                  <a href="#" class="text-substackOrange hover:underline">{{ 'register.privacy_link' | t:undefined:'Chính sách quyền riêng tư' }}</a>
                  {{ 'register.terms_suffix' | t:undefined:'của nền tảng Substack.' }}
                </span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm flex items-center justify-center space-x-2"
            >
              @if (submitting()) {
                <i class="fa-solid fa-spinner fa-spin mr-1"></i>
                <span>Đang tạo tài khoản...</span>
              } @else {
                <span>{{ 'register.submit' | t:undefined:'Tiếp tục thiết lập hồ sơ' }}</span>
                <i class="fa-solid fa-arrow-right text-xs"></i>
              }
            </button>
          </form>

          <p class="text-center text-xs text-gray-400 pt-2 border-t border-borderDark">
            {{ 'auth.has_account' | t:undefined:'Đã có tài khoản?' }}
            <a routerLink="/login" class="text-substackOrange font-semibold hover:underline ml-1">
              {{ 'auth.login_now' | t:undefined:'Đăng nhập' }}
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
export class RegisterPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  email = '';
  readonly password = signal('');
  confirmPassword = '';
  terms = false;

  readonly showPass1 = signal(false);
  readonly showPass2 = signal(false);
  readonly submitting = signal(false);
  readonly errorMsg = signal('');
  readonly isExistingEmail = signal(false);

  readonly strength = computed(() => {
    const val = this.password();
    if (!val) {
      return {
        width: '0%',
        barClass: 'bg-red-500',
        textClass: 'text-gray-500',
        label: this.i18n.t('register.strength_empty', undefined, 'Chưa nhập'),
      };
    }
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    if (score <= 1) {
      return {
        width: '25%',
        barClass: 'bg-red-500',
        textClass: 'text-red-400',
        label: this.i18n.t('register.strength_weak', undefined, 'Yếu'),
      };
    }
    if (score === 2) {
      return {
        width: '50%',
        barClass: 'bg-amber-500',
        textClass: 'text-amber-400',
        label: this.i18n.t('register.strength_medium', undefined, 'Trung bình'),
      };
    }
    if (score === 3) {
      return {
        width: '75%',
        barClass: 'bg-blue-500',
        textClass: 'text-blue-400',
        label: this.i18n.t('register.strength_good', undefined, 'Khá tốt'),
      };
    }
    return {
      width: '100%',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-400',
      label: this.i18n.t('register.strength_strong', undefined, 'Rất mạnh!'),
    };
  });

  async onSubmit(): Promise<void> {
    this.errorMsg.set('');
    this.isExistingEmail.set(false);

    const cleanEmail = this.email.trim().toLowerCase();
    const pass = this.password();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      this.errorMsg.set('Địa chỉ email không hợp lệ.');
      return;
    }
    if (pass.length < 8) {
      this.errorMsg.set('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    if (pass !== this.confirmPassword) {
      this.errorMsg.set(this.i18n.t('validation.passwordMismatch', undefined, 'Mật khẩu xác nhận không trùng khớp.'));
      return;
    }
    if (!this.terms) {
      this.errorMsg.set(this.i18n.t('auth.terms_required', undefined, 'Vui lòng đồng ý với Điều khoản dịch vụ.'));
      return;
    }

    this.submitting.set(true);
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<unknown>(`${origin}/api/auth/register`, {
          email: cleanEmail,
          password: pass,
        }),
      );

      const { token, refreshToken, user } = extractAuthPayload(res);
      if (token && user) {
        this.auth.setSession({ token, refreshToken, user });
      }
      if (isPlatformBrowser(this.platformId)) {
        sessionStorage.setItem('pending_register_email', cleanEmail);
      }

      void this.router.navigate(['/onboarding'], { queryParams: { step: 'verify' } });
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status > 0) {
        const msg = err.error?.message || 'Không thể đăng ký tài khoản.';
        this.isExistingEmail.set(err.status === 400 && /đã được đăng ký|đã được sử dụng/i.test(msg));
        this.errorMsg.set(msg);
      } else {
        this.errorMsg.set(`Không kết nối được tới ${environment.apiOrigin} hoặc máy chủ phản hồi chậm.`);
      }
    } finally {
      this.submitting.set(false);
    }
  }
}

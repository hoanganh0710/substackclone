import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { LangSwitcherComponent } from '../../shared/components/lang-switcher.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pass = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return pass && confirm && pass !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, LangSwitcherComponent, TranslatePipe],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen flex flex-col justify-between p-4">
      <header class="max-w-4xl mx-auto w-full flex items-center justify-between gap-3 py-4">
        <div class="flex items-center space-x-3">
          <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2">
            <i class="fa-solid fa-book-bookmark"></i>
            <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
          </a>
          <app-lang-switcher />
        </div>
        <div class="flex items-center space-x-2 text-xs">
          <span class="hidden sm:inline">{{ 'auth.has_account' | t:(isEn() ? 'Already have an account?' : 'Đã có tài khoản?') }}</span>
          <a routerLink="/login" class="text-substackOrange font-semibold hover:underline whitespace-nowrap">
            {{ 'auth.login_now' | t:(isEn() ? 'Sign in now' : 'Đăng nhập') }}
          </a>
        </div>
      </header>

      <main class="w-full max-w-md mx-auto my-auto py-6">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-substackOrange/10 border border-substackOrange/30 text-substackOrange rounded-2xl flex items-center justify-center mx-auto text-xl">
              <i class="fa-solid fa-user-plus"></i>
            </div>
            <h1 class="text-2xl font-bold text-white tracking-tight">{{ 'register.heading' | t:(isEn() ? 'Create a new account' : 'Tạo tài khoản mới') }}</h1>
            <p class="text-xs text-gray-400">{{ 'register.subheading' | t:(isEn() ? 'Start your reading and writing journey on Substack' : 'Bắt đầu hành trình đọc & viết bài trên Substack') }}</p>
          </div>

          @if (errorMsg()) {
            <div class="p-3.5 bg-red-950/60 border border-red-500/50 text-red-200 rounded-xl text-xs space-y-1">
              <div class="flex items-center space-x-2 font-bold">
                <i class="fa-solid fa-circle-exclamation text-red-400"></i>
                <span>{{ 'register.error_title' | t:(isEn() ? 'Invalid information' : 'Thông tin chưa hợp lệ') }}</span>
              </div>
              <div class="leading-relaxed">
                {{ errorMsg() }}
                @if (isExistingEmail()) {
                  <a routerLink="/login" class="underline font-semibold text-substackOrange ml-1">
                    {{ isEn() ? 'Sign in now' : 'Đăng nhập ngay' }}
                  </a>
                }
              </div>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">{{ 'register.email_label' | t:(isEn() ? 'Email Address *' : 'Địa chỉ Email *') }}</label>
              <input type="email" formControlName="email" placeholder="name@example.com" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">{{ 'register.password_label' | t:(isEn() ? 'Password (min 8 characters) *' : 'Mật khẩu (tối thiểu 8 ký tự) *') }}</label>
              <div class="relative">
                <input
                  [type]="showPass1() ? 'text' : 'password'"
                  formControlName="password"
                  (input)="passwordValue.set(form.controls.password.value)"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button type="button" (click)="showPass1.set(!showPass1())" class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm">
                  <i class="fa-regular" [class]="showPass1() ? 'fa-eye-slash text-substackOrange' : 'fa-eye'"></i>
                </button>
              </div>

              <div class="mt-2 space-y-1">
                <div class="w-full bg-darkBg h-1.5 rounded-full overflow-hidden border border-borderDark">
                  <div class="h-full transition-all duration-300" [style.width]="strength().width" [class]="strength().barClass"></div>
                </div>
                <p class="text-[10px]" [class]="strength().textClass">
                  {{ isEn() ? 'Strength:' : 'Độ bảo mật:' }} {{ strength().label }}
                </p>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1.5">{{ 'register.confirm_label' | t:(isEn() ? 'Confirm Password *' : 'Xác nhận mật khẩu *') }}</label>
              <div class="relative">
                <input
                  [type]="showPass2() ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button type="button" (click)="showPass2.set(!showPass2())" class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm">
                  <i class="fa-regular" [class]="showPass2() ? 'fa-eye-slash text-substackOrange' : 'fa-eye'"></i>
                </button>
              </div>
              @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
                <p class="text-[11px] text-rose-400 mt-1">
                  {{ isEn() ? 'Passwords do not match.' : 'Mật khẩu xác nhận không trùng khớp.' }}
                </p>
              }
            </div>

            <div class="pt-1">
              <label class="flex items-start space-x-2 text-xs text-gray-400 cursor-pointer">
                <input type="checkbox" formControlName="terms" class="mt-0.5 rounded bg-darkBg border-borderDark text-substackOrange" />
                <span class="leading-relaxed">
                  @if (isEn()) {
                    I agree to the <span class="text-substackOrange">Terms of Service</span> and <span class="text-substackOrange">Privacy Policy</span> of the Substack platform.
                  } @else {
                    Tôi đồng ý với <span class="text-substackOrange">Điều khoản dịch vụ</span> và <span class="text-substackOrange">Chính sách quyền riêng tư</span> của nền tảng Substack.
                  }
                </span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm flex items-center justify-center space-x-2"
            >
              @if (loading()) {
                <i class="fa-solid fa-spinner fa-spin mr-2"></i>
                <span>{{ isEn() ? 'Creating account...' : 'Đang tạo tài khoản...' }}</span>
              } @else {
                <span>{{ 'register.submit' | t:(isEn() ? 'Continue to profile setup' : 'Tiếp tục thiết lập hồ sơ') }}</span>
                <i class="fa-solid fa-arrow-right text-xs"></i>
              }
            </button>
          </form>
        </div>
      </main>

      <footer class="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-4">
        {{ 'auth.footer' | t:(isEn() ? 'Substack Clone © 2026. All rights reserved.' : 'Substack Clone © 2026. Mọi quyền được bảo lưu.') }}
      </footer>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  form = this.fb.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(8)]],
      terms: [false, [Validators.requiredTrue]],
    },
    { validators: passwordMatchValidator }
  );

  passwordValue = signal('');
  showPass1 = signal(false);
  showPass2 = signal(false);
  loading = signal(false);
  errorMsg = signal('');
  isExistingEmail = signal(false);

  strength = computed(() => {
    const val = this.passwordValue();
    const en = this.isEn();
    if (!val) {
      return {
        width: '0%',
        barClass: 'bg-red-500',
        textClass: 'text-gray-500',
        label: en ? 'Not entered' : 'Chưa nhập',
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
        label: en ? 'Weak' : 'Yếu',
      };
    }
    if (score === 2) {
      return {
        width: '50%',
        barClass: 'bg-amber-500',
        textClass: 'text-amber-400',
        label: en ? 'Fair' : 'Trung bình',
      };
    }
    if (score === 3) {
      return {
        width: '75%',
        barClass: 'bg-blue-500',
        textClass: 'text-blue-400',
        label: en ? 'Strong' : 'Khá tốt',
      };
    }
    return {
      width: '100%',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-400',
      label: en ? 'Very strong!' : 'Rất mạnh!',
    };
  });

  async onSubmit(): Promise<void> {
    const en = this.isEn();
    this.errorMsg.set('');
    this.isExistingEmail.set(false);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.controls.terms.invalid) {
        this.errorMsg.set(
          en ? 'Please agree to the Terms of Service.' : 'Vui lòng đồng ý với Điều khoản dịch vụ.'
        );
      } else if (this.form.hasError('mismatch')) {
        this.errorMsg.set(
          en ? 'Passwords do not match.' : 'Mật khẩu xác nhận không trùng khớp.'
        );
      } else {
        this.errorMsg.set(
          en
            ? 'Please enter a valid email and a password of at least 8 characters.'
            : 'Vui lòng nhập email hợp lệ và mật khẩu tối thiểu 8 ký tự.'
        );
      }
      return;
    }

    const { email, password } = this.form.getRawValue();
    const cleanEmail = email.trim().toLowerCase();
    this.loading.set(true);

    try {
      const data = await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/auth/register`, { email: cleanEmail, password })
      );
      if (!data?.success) {
        this.errorMsg.set(
          data?.message || (en ? 'Could not create account.' : 'Không thể đăng ký tài khoản.')
        );
        return;
      }

      if (data.token || data.user) {
        this.auth.setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
      }
      sessionStorage.setItem('pending_register_email', cleanEmail);
      this.router.navigate(['/onboarding'], { queryParams: { step: 'verify' } });
    } catch (err: any) {
      const rawMsg = String(err?.error?.message || '');
      const exists =
        err?.status === 400 &&
        /đã được đăng ký|đã được sử dụng|already (registered|in use|exists)/i.test(rawMsg);
      this.isExistingEmail.set(exists);

      if (
        exists &&
        en &&
        /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(rawMsg)
      ) {
        this.errorMsg.set('This email is already registered.');
      } else {
        this.errorMsg.set(
          rawMsg || (en ? 'Could not connect to the server.' : 'Không kết nối được tới máy chủ.')
        );
      }
    } finally {
      this.loading.set(false);
    }
  }
}
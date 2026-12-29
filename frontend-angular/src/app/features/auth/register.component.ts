import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex flex-col justify-between p-4 bg-darkBg text-gray-200">
      <header class="max-w-4xl mx-auto w-full flex items-center justify-between py-4">
        <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2">
          <i class="fa-solid fa-book-bookmark"></i>
          <span class="text-white text-base tracking-tight font-extrabold">Substack</span>
        </a>
        <div class="flex items-center space-x-3 text-xs">
          <span>Đã có tài khoản?</span>
          <a routerLink="/login" class="text-substackOrange font-semibold hover:underline">Đăng nhập</a>
        </div>
      </header>

      <main class="w-full max-w-md mx-auto my-auto py-6">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-substackOrange/10 border border-substackOrange/30 text-substackOrange rounded-2xl flex items-center justify-center mx-auto text-xl">
              <i class="fa-solid fa-user-plus"></i>
            </div>
            <h1 class="text-2xl font-bold text-white tracking-tight">Tạo tài khoản mới</h1>
            <p class="text-xs text-gray-400">Bắt đầu hành trình đọc &amp; viết bài trên Substack</p>
          </div>

          @if (errorMsg()) {
            <div class="p-3.5 bg-red-950/60 border border-red-500/50 text-red-200 rounded-xl text-xs space-y-1">
              <div class="flex items-center space-x-2 font-bold">
                <i class="fa-solid fa-circle-exclamation text-red-400"></i>
                <span>Thông tin chưa hợp lệ</span>
              </div>
              <div class="leading-relaxed">
                {{ errorMsg() }}
                @if (errorIsExisting()) {
                  <a routerLink="/login" class="underline font-semibold text-substackOrange ml-1">Đăng nhập ngay</a>
                }
              </div>
            </div>
          }

          <form (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
            <div>
              <label for="regEmail" class="block text-xs font-semibold text-gray-300 mb-1.5">Địa chỉ Email *</label>
              <input
                id="regEmail"
                name="regEmail"
                type="email"
                [(ngModel)]="email"
                placeholder="name@example.com"
                class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
              />
            </div>

            <div>
              <label for="regPassword" class="block text-xs font-semibold text-gray-300 mb-1.5">Mật khẩu (tối thiểu 8 ký tự) *</label>
              <div class="relative">
                <input
                  id="regPassword"
                  name="regPassword"
                  [type]="showPass() ? 'text' : 'password'"
                  [(ngModel)]="password"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button
                  type="button"
                  (click)="showPass.set(!showPass())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                  title="Hiện/ẩn mật khẩu"
                >
                  <i class="fa-regular" [class.fa-eye-slash]="showPass()" [class.text-substackOrange]="showPass()" [class.fa-eye]="!showPass()"></i>
                </button>
              </div>
              <div class="mt-2 space-y-1">
                <div class="w-full bg-darkBg h-1.5 rounded-full overflow-hidden border border-borderDark">
                  <div class="h-full transition-all duration-300" [style.width.%]="strength().percent" [class]="strength().barClass"></div>
                </div>
                <p class="text-[10px]" [class]="strength().textClass">Độ bảo mật: {{ strength().label }}</p>
              </div>
            </div>

            <div>
              <label for="regConfirmPassword" class="block text-xs font-semibold text-gray-300 mb-1.5">Xác nhận mật khẩu *</label>
              <div class="relative">
                <input
                  id="regConfirmPassword"
                  name="regConfirmPassword"
                  [type]="showConfirmPass() ? 'text' : 'password'"
                  [(ngModel)]="confirmPassword"
                  placeholder="••••••••"
                  class="w-full bg-darkBg border border-borderDark rounded-xl pl-4 pr-11 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
                <button
                  type="button"
                  (click)="showConfirmPass.set(!showConfirmPass())"
                  class="absolute right-3.5 top-3 text-gray-400 hover:text-white text-sm"
                  title="Hiện/ẩn mật khẩu"
                >
                  <i class="fa-regular" [class.fa-eye-slash]="showConfirmPass()" [class.text-substackOrange]="showConfirmPass()" [class.fa-eye]="!showConfirmPass()"></i>
                </button>
              </div>
            </div>

            <div class="pt-1">
              <label class="flex items-start space-x-2 text-xs text-gray-400 cursor-pointer">
                <input type="checkbox" name="regTerms" [(ngModel)]="acceptedTerms" class="mt-0.5 rounded bg-darkBg border-borderDark text-substackOrange" />
                <span class="leading-relaxed">
                  Tôi đồng ý với
                  <a routerLink="/terms" class="text-substackOrange hover:underline">Điều khoản dịch vụ</a>
                  và
                  <a routerLink="/privacy" class="text-substackOrange hover:underline">Chính sách quyền riêng tư</a>
                  của nền tảng Substack.
                </span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl transition shadow-lg text-xs sm:text-sm flex items-center justify-center space-x-2"
            >
              @if (submitting()) {
                <i class="fa-solid fa-spinner fa-spin mr-2"></i>
                <span>Đang tạo tài khoản...</span>
              } @else {
                <span>Tiếp tục thiết lập hồ sơ</span>
                <i class="fa-solid fa-arrow-right text-xs"></i>
              }
            </button>
          </form>
        </div>
      </main>

      <footer class="max-w-4xl mx-auto w-full text-center text-xs text-gray-500 py-4">
        Substack Clone © 2026. Mọi quyền được bảo lưu.
      </footer>
    </div>
  `,
})
export class RegisterComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  email = '';
  password = '';
  confirmPassword = '';
  acceptedTerms = false;

  readonly showPass = signal(false);
  readonly showConfirmPass = signal(false);
  readonly submitting = signal(false);
  readonly errorMsg = signal('');
  readonly errorIsExisting = signal(false);

  readonly strength = computed(() => {
    const val = this.password || '';
    if (!val) return { percent: 0, label: 'Chưa nhập', barClass: 'bg-red-500', textClass: 'text-gray-500' };

    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    if (score <= 1) return { percent: 25, label: 'Yếu', barClass: 'bg-red-500', textClass: 'text-red-400' };
    if (score === 2) return { percent: 50, label: 'Trung bình', barClass: 'bg-amber-500', textClass: 'text-amber-400' };
    if (score === 3) return { percent: 75, label: 'Khá tốt', barClass: 'bg-blue-500', textClass: 'text-blue-400' };
    return { percent: 100, label: 'Rất mạnh!', barClass: 'bg-emerald-500', textClass: 'text-emerald-400' };
  });

  async onSubmit(): Promise<void> {
    this.errorMsg.set('');
    this.errorIsExisting.set(false);

    const cleanEmail = this.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      this.errorMsg.set('Địa chỉ email không hợp lệ.');
      return;
    }
    if (this.password.length < 8) {
      this.errorMsg.set('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.errorMsg.set('Mật khẩu xác nhận không trùng khớp.');
      return;
    }
    if (!this.acceptedTerms) {
      this.errorMsg.set('Vui lòng đồng ý với Điều khoản dịch vụ.');
      return;
    }

    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiOrigin}/api/auth/register`, {
          email: cleanEmail,
          password: this.password,
        }),
      );

      if (!res?.success) {
        const msg = res?.message || 'Không thể đăng ký tài khoản.';
        this.errorMsg.set(msg);
        this.errorIsExisting.set(/đã được đăng ký|đã được sử dụng/i.test(msg));
        return;
      }

      if (isPlatformBrowser(this.platformId)) {
        if (res.token) localStorage.setItem('auth_token', res.token);
        if (res.user) localStorage.setItem('auth_user', JSON.stringify(res.user));
        sessionStorage.setItem('pending_register_email', cleanEmail);
      }

      void this.router.navigate(['/onboarding'], { queryParams: { step: 'verify' } });
    } catch (err: any) {
      const msg = err?.error?.message || `Không kết nối được tới ${this.apiOrigin} hoặc máy chủ phản hồi chậm.`;
      this.errorMsg.set(msg);
      this.errorIsExisting.set(err?.status === 400 && /đã được đăng ký|đã được sử dụng/i.test(msg));
    } finally {
      this.submitting.set(false);
    }
  }
}

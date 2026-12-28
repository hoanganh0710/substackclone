import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { extractAuthPayload } from '../../core/auth-session.helper';
import { AuthService } from '../../core/auth.service';

interface TopicItem {
  id: number;
  label: string;
}

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-[calc(100vh-3.5rem)] flex flex-col justify-between pb-24">
      <div class="w-full pt-7 pb-2 px-4 flex flex-col items-center gap-3">
        <button
          type="button"
          (click)="goHome()"
          title="Trang chủ Substack"
          class="w-11 h-11 rounded-2xl bg-cardBg border border-borderDark text-substackOrange text-xl flex items-center justify-center hover:border-substackOrange/60 hover:scale-105 transition shadow-md"
        >
          <i class="fa-solid fa-book-bookmark"></i>
        </button>

        <div class="flex items-center gap-2 text-[11px] text-gray-500">
          <span
            class="h-1.5 w-8 rounded-full transition-all"
            [ngClass]="step() <= 1.5 ? 'bg-substackOrange' : 'bg-substackOrange/50'"
          ></span>
          <span
            class="h-1.5 w-8 rounded-full transition-all"
            [ngClass]="step() === 2 ? 'bg-substackOrange' : step() > 2 ? 'bg-substackOrange/50' : 'bg-borderDark'"
          ></span>
          <span
            class="h-1.5 w-8 rounded-full transition-all"
            [ngClass]="step() >= 3 ? 'bg-substackOrange' : 'bg-borderDark'"
          ></span>
        </div>
      </div>

      <main class="w-full flex-1 flex flex-col items-center justify-center px-4 py-5">
        <!-- Step 1: Email -->
        @if (step() === 1) {
          <div class="w-full max-w-md text-center space-y-5">
            <div class="space-y-1.5">
              <h2 class="text-2xl font-bold text-white tracking-tight">Xác nhận địa chỉ email</h2>
              <p class="text-xs text-gray-400">
                Đã có tài khoản?
                <span class="text-substackOrange cursor-pointer hover:underline font-medium ml-1" (click)="goToLogin()">
                  Đăng nhập ngay
                </span>
              </p>
            </div>

            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 text-left space-y-4 shadow-2xl">
              <div>
                <label class="text-xs text-gray-400 block mb-1.5 font-medium">Địa chỉ email</label>
                <input
                  type="email"
                  [(ngModel)]="email"
                  placeholder="name@example.com"
                  class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
              </div>

              <label class="flex items-start space-x-2.5 text-xs text-gray-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  [(ngModel)]="termsAccepted"
                  class="mt-0.5 rounded bg-darkBg border-borderDark cursor-pointer accent-substackOrange"
                />
                <span class="leading-relaxed">
                  Tôi đồng ý với <a href="#" class="text-substackOrange hover:underline">Điều khoản dịch vụ</a> và
                  <a href="#" class="text-substackOrange hover:underline">Chính sách thu thập dữ liệu người dùng</a> của Substack.
                </span>
              </label>

              @if (emailError()) {
                <p class="text-xs text-rose-400 font-medium">{{ emailError() }}</p>
              }
            </div>
          </div>
        }

        <!-- Step 1.5: OTP Verify -->
        @if (step() === 1.5) {
          <div class="w-full max-w-md text-center space-y-5">
            <div class="space-y-2">
              <div class="w-12 h-12 rounded-2xl bg-substackOrange/15 border border-substackOrange/30 text-substackOrange flex items-center justify-center mx-auto text-xl">
                <i class="fa-regular fa-envelope"></i>
              </div>
              <h2 class="text-2xl font-bold text-white tracking-tight">Kiểm tra hộp thư</h2>
              <p class="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
                Mã xác thực 6 chữ số đã được gửi tới <strong class="text-gray-100 font-semibold">{{ email }}</strong>.
              </p>
            </div>

            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 space-y-5 shadow-2xl">
              <div class="flex items-center justify-center gap-2 sm:gap-2.5" (paste)="onOtpPaste($event)">
                @for (digit of otpDigits(); track $index; let i = $index) {
                  @if (i === 3) {
                    <span class="text-gray-600 font-bold select-none">–</span>
                  }
                  <input
                    type="text"
                    inputmode="numeric"
                    maxlength="1"
                    [value]="digit"
                    (input)="onOtpInput($event, i)"
                    (keydown)="onOtpKeydown($event, i)"
                    class="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold rounded-xl bg-darkBg border border-borderDark text-white focus:outline-none focus:border-substackOrange transition"
                  />
                }
              </div>

              <div class="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-borderDark/70">
                <button type="button" (click)="goToStep(1)" class="hover:text-white transition flex items-center gap-1">
                  <i class="fa-solid fa-arrow-left text-[10px]"></i>
                  <span>Đổi email</span>
                </button>
                <button
                  type="button"
                  [disabled]="resendSeconds() > 0"
                  (click)="resendOtp()"
                  class="text-substackOrange hover:underline font-semibold disabled:opacity-50 disabled:no-underline"
                >
                  {{ resendSeconds() > 0 ? 'Gửi lại (' + resendSeconds() + 's)' : 'Gửi lại mã' }}
                </button>
              </div>

              @if (otpError()) {
                <p class="text-xs text-rose-400 font-medium text-center bg-rose-950/40 border border-rose-500/30 rounded-xl py-2 px-3">
                  {{ otpError() }}
                </p>
              }
              @if (otpSuccess()) {
                <p class="text-xs text-emerald-400 font-medium text-center bg-emerald-950/40 border border-emerald-500/30 rounded-xl py-2 px-3">
                  {{ otpSuccess() }}
                </p>
              }
            </div>
          </div>
        }

        <!-- Step 2: Topics -->
        @if (step() === 2) {
          <div class="w-full max-w-xl text-center space-y-5">
            <div class="space-y-1.5">
              <h2 class="text-2xl font-bold text-white tracking-tight">Chọn 3 chủ đề bạn quan tâm</h2>
              <p class="text-xs text-gray-400">Chúng tôi sẽ đề xuất những bản tin Substack phù hợp nhất với sở thích của bạn.</p>
            </div>

            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 flex flex-wrap gap-2.5 justify-center max-h-72 overflow-y-auto shadow-2xl">
              @for (topic of topics; track topic.id) {
                <button
                  type="button"
                  (click)="toggleTopic(topic.id)"
                  class="px-3.5 py-2 rounded-full border text-xs transition"
                  [class.bg-substackOrange]="selectedTopicIds().includes(topic.id)"
                  [class.text-white]="selectedTopicIds().includes(topic.id)"
                  [class.border-substackOrange]="selectedTopicIds().includes(topic.id)"
                  [class.text-gray-300]="!selectedTopicIds().includes(topic.id)"
                  [class.border-borderDark]="!selectedTopicIds().includes(topic.id)"
                  [class.hover:border-substackOrange]="!selectedTopicIds().includes(topic.id)"
                >
                  {{ topic.label }}
                </button>
              }
            </div>
            <p class="text-xs text-gray-400">Chọn ít nhất 3 chủ đề để tiếp tục.</p>
          </div>
        }

        <!-- Step 3: Profile -->
        @if (step() === 3) {
          <div class="w-full max-w-md text-center space-y-5">
            <div class="space-y-1.5">
              <h2 class="text-2xl font-bold text-white tracking-tight">Hoàn thiện hồ sơ của bạn</h2>
              <p class="text-xs text-gray-400">Tên hiển thị, handle và tiểu sử giúp độc giả nhận ra bạn.</p>
            </div>

            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 text-left space-y-4 shadow-2xl">
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Tên hiển thị *</label>
                <input
                  type="text"
                  [(ngModel)]="displayName"
                  class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
              </div>

              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Handle *</label>
                <div class="flex items-center bg-darkBg border border-borderDark rounded-xl px-3 focus-within:border-substackOrange transition">
                  <span class="text-gray-500 text-xs font-mono">&#64;</span>
                  <input
                    type="text"
                    [(ngModel)]="handle"
                    placeholder="your_handle"
                    class="w-full bg-transparent border-none px-2 py-2.5 text-sm text-white focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Tiểu sử</label>
                <textarea
                  [(ngModel)]="bio"
                  rows="2"
                  class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange resize-none leading-relaxed"
                ></textarea>
              </div>

              <div>
                <label class="text-xs text-gray-400 block mb-2 font-medium">Ảnh đại diện</label>
                <div class="flex items-center space-x-4">
                  <div class="w-14 h-14 rounded-full bg-darkBg border border-borderDark overflow-hidden flex items-center justify-center">
                    @if (avatarDataUrl()) {
                      <img [src]="avatarDataUrl()" alt="Avatar preview" class="w-full h-full object-cover" />
                    } @else {
                      <i class="fa-regular fa-user text-xl text-gray-500"></i>
                    }
                  </div>
                  <input
                    #avatarInput
                    type="file"
                    accept="image/*"
                    class="hidden"
                    (change)="onAvatarSelected($event)"
                  />
                  <button
                    type="button"
                    (click)="avatarInput.click()"
                    class="px-3 py-1.5 bg-sidebarBg hover:bg-borderDark border border-borderDark rounded-xl text-xs text-gray-300 font-medium transition"
                  >
                    <i class="fa-solid fa-arrow-up-from-bracket mr-1"></i> Tải ảnh lên
                  </button>
                </div>
              </div>

              @if (profileError()) {
                <p class="text-xs text-rose-400 font-medium">{{ profileError() }}</p>
              }
            </div>
          </div>
        }

        <!-- Step 4: Done -->
        @if (step() === 4) {
          <div class="w-full max-w-md text-center space-y-4">
            <div class="w-16 h-16 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-2xl mb-2 shadow-lg">
              <i class="fa-solid fa-check"></i>
            </div>
            <h2 class="text-2xl font-bold text-white">Bạn đã hoàn tất!</h2>
            <p class="text-xs text-gray-400 leading-relaxed">
              Chào mừng bạn gia nhập cộng đồng Substack. Đang chuyển bạn về trang chủ...
            </p>
          </div>
        }
      </main>

      <footer class="fixed bottom-0 left-0 right-0 bg-darkBg/95 border-t border-borderDark/80 py-3.5 px-4 z-40 backdrop-blur-md">
        <div class="max-w-md mx-auto w-full">
          <button
            type="button"
            [disabled]="isContinueDisabled() || loading()"
            (click)="handleContinue()"
            class="w-full font-semibold py-3 px-6 rounded-xl transition text-sm shadow flex items-center justify-center space-x-2"
            [ngClass]="
              isContinueDisabled() || loading()
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-substackOrange hover:bg-substackOrangeHover text-white cursor-pointer'
            "
          >
            @if (loading()) {
              <i class="fa-solid fa-spinner fa-spin mr-1"></i>
            }
            <span>{{ continueLabel() }}</span>
          </button>
        </div>
      </footer>
    </div>
  `,
})
export class OnboardingPage implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly topics: TopicItem[] = [
    { id: 1, label: 'Văn hóa & Đời sống' },
    { id: 2, label: 'Công nghệ & Phần mềm' },
    { id: 3, label: 'Trí tuệ nhân tạo (AI)' },
    { id: 4, label: 'Kinh doanh & Khởi nghiệp' },
    { id: 5, label: 'Tài chính cá nhân' },
    { id: 6, label: 'Thiết kế UI/UX' },
    { id: 7, label: 'Khoa học & Kỹ thuật' },
    { id: 8, label: 'Triết học & Tư duy' },
  ];

  readonly step = signal<number>(1);
  readonly loading = signal(false);

  email = '';
  termsAccepted = true;
  readonly emailError = signal('');

  readonly otpDigits = signal<string[]>(['', '', '', '', '', '']);
  readonly otpError = signal('');
  readonly otpSuccess = signal('');
  readonly resendSeconds = signal(0);
  private resendTimer: ReturnType<typeof setInterval> | null = null;

  readonly selectedTopicIds = signal<number[]>([]);

  displayName = '';
  handle = '';
  bio = 'Yêu thích đọc sách và cập nhật tin tức công nghệ trên Substack.';
  readonly avatarDataUrl = signal<string | null>(null);
  readonly profileError = signal('');

  ngOnInit(): void {
    const user = this.auth.getUser();
    if (isPlatformBrowser(this.platformId)) {
      this.email = (sessionStorage.getItem('pending_register_email') || user?.email || '').trim().toLowerCase();
    } else {
      this.email = (user?.email || '').trim().toLowerCase();
    }
    if (user?.display_name) this.displayName = user.display_name;
    if (user?.handle) this.handle = user.handle;
    if (user?.bio) this.bio = user.bio;

    const stepParam = this.route.snapshot.queryParamMap.get('step');
    if (stepParam === 'verify' && this.email) this.step.set(1.5);
    else if (stepParam === 'profile' && this.email) this.step.set(3);
  }

  ngOnDestroy(): void {
    if (this.resendTimer) clearInterval(this.resendTimer);
  }

  isContinueDisabled(): boolean {
    if (this.step() === 1) return !this.termsAccepted;
    if (this.step() === 2) return this.selectedTopicIds().length < 3;
    return false;
  }

  continueLabel(): string {
    if (this.loading()) return 'Đang xử lý...';
    if (this.step() === 1) return 'Continue';
    if (this.step() === 1.5) return 'Xác nhận mã & Tiếp tục';
    if (this.step() === 2) {
      const count = this.selectedTopicIds().length;
      return count >= 3 ? 'Continue' : `Chọn thêm ${3 - count} chủ đề nữa`;
    }
    if (this.step() === 3) return 'Hoàn tất thiết lập';
    return 'Bắt đầu khám phá ngay';
  }

  goHome(): void {
    void this.router.navigate(['/']);
  }

  goToLogin(): void {
    void this.router.navigate(['/login']);
  }

  goToStep(next: number): void {
    this.step.set(next);
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  toggleTopic(id: number): void {
    this.selectedTopicIds.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  onOtpInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    input.value = digit;
    this.otpDigits.update((arr) => {
      const copy = [...arr];
      copy[index] = digit;
      return copy;
    });
    if (digit && index < 5) {
      const next = input.parentElement?.querySelectorAll('input')[index + 1] as HTMLInputElement | undefined;
      next?.focus();
    }
  }

  onOtpKeydown(event: KeyboardEvent, index: number): void {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Backspace' && !input.value && index > 0) {
      const prev = input.parentElement?.querySelectorAll('input')[index - 1] as HTMLInputElement | undefined;
      if (prev) {
        prev.focus();
        prev.value = '';
        this.otpDigits.update((arr) => {
          const copy = [...arr];
          copy[index - 1] = '';
          return copy;
        });
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      void this.handleContinue();
    }
  }

  onOtpPaste(event: ClipboardEvent): void {
    const text = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    event.preventDefault();
    this.otpDigits.set(Array.from({ length: 6 }, (_, i) => text[i] || ''));
  }

  private startCooldown(sec = 60): void {
    if (this.resendTimer) clearInterval(this.resendTimer);
    this.resendSeconds.set(sec);
    this.resendTimer = setInterval(() => {
      const next = this.resendSeconds() - 1;
      if (next <= 0) {
        this.resendSeconds.set(0);
        if (this.resendTimer) clearInterval(this.resendTimer);
      } else {
        this.resendSeconds.set(next);
      }
    }, 1000);
  }

  async resendOtp(): Promise<void> {
    if (this.resendSeconds() > 0 || !this.email) return;
    this.otpError.set('');
    this.otpSuccess.set('');
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<{ success?: boolean; message?: string }>(`${origin}/api/auth/resend-otp`, {
          email: this.email,
        }),
      );
      if (res?.success) {
        this.otpSuccess.set(res.message || 'Mã xác nhận mới đã được gửi vào email của bạn!');
        this.startCooldown(60);
      } else {
        this.otpError.set(res?.message || 'Không gửi lại được mã OTP.');
      }
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) {
        this.otpError.set('Backend chưa mở route gửi lại mã, hãy quay lại đăng ký để cấp OTP mới.');
      } else {
        this.otpError.set('Không kết nối được máy chủ gửi mail.');
      }
    }
  }

  async onAvatarSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !isPlatformBrowser(this.platformId)) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 256 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.avatarDataUrl.set(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  async handleContinue(): Promise<void> {
    if (this.step() === 1) {
      this.emailError.set('');
      const clean = this.email.trim().toLowerCase();
      if (!clean || !clean.includes('@')) {
        this.emailError.set('Vui lòng điền địa chỉ email hợp lệ.');
        return;
      }
      this.email = clean;
      if (isPlatformBrowser(this.platformId)) {
        sessionStorage.setItem('pending_register_email', clean);
      }
      this.goToStep(1.5);
      return;
    }

    if (this.step() === 1.5) {
      await this.verifyOtp();
      return;
    }

    if (this.step() === 2) {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('preferred_category_ids', JSON.stringify(this.selectedTopicIds()));
      }
      this.goToStep(3);
      return;
    }

    if (this.step() === 3) {
      await this.saveProfile();
      return;
    }

    void this.router.navigate(['/']);
  }

  private async verifyOtp(): Promise<void> {
    this.otpError.set('');
    this.otpSuccess.set('');
    const otp = this.otpDigits().join('').trim();
    if (!/^\d{6}$/.test(otp)) {
      this.otpError.set('Vui lòng nhập đầy đủ mã xác nhận 6 số.');
      return;
    }
    this.loading.set(true);
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<unknown>(`${origin}/api/auth/verify-email`, {
          email: this.email,
          otp,
        }),
      );
      const { token, refreshToken, user } = extractAuthPayload(res);
      if (token && user) this.auth.setSession({ token, refreshToken, user });
      if (isPlatformBrowser(this.platformId)) {
        sessionStorage.setItem('email_verified', 'true');
      }
      this.goToStep(2);
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.otpError.set(err.error?.message || 'Mã xác nhận không hợp lệ.');
      } else {
        this.otpError.set('Không kết nối được máy chủ xác thực.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  private async saveProfile(): Promise<void> {
    this.profileError.set('');
    const cleanHandle = this.handle.replace(/^@/, '').trim().toLowerCase();
    const cleanName = this.displayName.trim();
    if (!this.email) return void this.profileError.set('Thiếu địa chỉ email.');
    if (!cleanName) return void this.profileError.set('Vui lòng điền tên hiển thị.');
    if (!cleanHandle || !/^[a-z0-9_]+$/.test(cleanHandle)) {
      return void this.profileError.set('Handle chỉ gồm chữ thường, số và dấu gạch dưới (_).');
    }

    const avatarUrl = this.avatarDataUrl() || `https://i.pravatar.cc/150?u=${cleanHandle}`;
    this.loading.set(true);
    try {
      const origin = environment.apiOrigin.replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<unknown>(`${origin}/api/auth/onboarding`, {
          email: this.email,
          display_name: cleanName,
          handle: cleanHandle,
          bio: this.bio.trim(),
          avatar_url: avatarUrl,
          category_ids: this.selectedTopicIds(),
        }),
      );
      const { token, refreshToken, user } = extractAuthPayload(res);
      if (token || user) {
        this.auth.setSession({
          token: token || this.auth.getToken(),
          refreshToken: refreshToken || undefined,
          user: user || {
            id:this.auth.getUser()?.id ?? 0,
            email: this.email,
            display_name: cleanName,
            handle: cleanHandle,
            bio: this.bio.trim(),
            avatar_url: avatarUrl,
            role_id: 3,
          },
        });
      }
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('onboarding_completed', 'true');
        sessionStorage.removeItem('pending_register_email');
        sessionStorage.removeItem('email_verified');
      }
      this.goToStep(4);
      setTimeout(() => void this.router.navigate(['/']), 400);
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.profileError.set(err.error?.message || 'Lỗi khi lưu hồ sơ vào cơ sở dữ liệu.');
      } else {
        this.profileError.set('Không kết nối được Backend hoặc dữ liệu quá lớn.');
      }
    } finally {
      this.loading.set(false);
    }
  }
}

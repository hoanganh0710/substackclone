import { Component, ElementRef, OnDestroy, OnInit, computed, inject, signal, viewChildren } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

const ONBOARDING_TOPICS = [
  { id: 1, name: 'Văn hóa & Đời sống' },
  { id: 2, name: 'Công nghệ & Phần mềm' },
  { id: 3, name: 'Trí tuệ nhân tạo (AI)' },
  { id: 4, name: 'Kinh doanh & Khởi nghiệp' },
  { id: 5, name: 'Tài chính cá nhân' },
  { id: 6, name: 'Thiết kế UI/UX' },
  { id: 7, name: 'Khoa học & Kỹ thuật' },
  { id: 8, name: 'Triết học & Tư duy' },
];

@Component({
  selector: 'app-onboarding',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="bg-darkBg text-gray-200 min-h-screen flex flex-col justify-between pb-24">
      <header class="w-full pt-7 pb-2 px-4 flex flex-col items-center gap-3">
        <a routerLink="/" title="Trang chủ Substack" class="w-11 h-11 rounded-2xl bg-cardBg border border-borderDark text-substackOrange text-xl flex items-center justify-center hover:border-substackOrange/60 hover:scale-105 transition shadow-md">
          <i class="fa-solid fa-book-bookmark"></i>
        </a>

        <div class="flex items-center gap-2 text-[11px] text-gray-500">
          <span class="h-1.5 w-8 rounded-full transition-all" [class]="step() <= 1.5 ? 'bg-substackOrange' : 'bg-substackOrange/50'"></span>
          <span class="h-1.5 w-8 rounded-full transition-all" [class]="step() === 2 ? 'bg-substackOrange' : step() > 2 ? 'bg-substackOrange/50' : 'bg-borderDark'"></span>
          <span class="h-1.5 w-8 rounded-full transition-all" [class]="step() >= 3 ? 'bg-substackOrange' : 'bg-borderDark'"></span>
        </div>
      </header>

      <main class="w-full flex-1 flex flex-col items-center justify-center px-4 py-5">
        <!-- STEP 1: EMAIL -->
        @if (step() === 1) {
          <div class="w-full max-w-md text-center space-y-5">
            <div class="space-y-1.5">
              <h2 class="text-2xl font-bold text-white tracking-tight">Xác nhận địa chỉ email</h2>
              <p class="text-xs text-gray-400">
                Đã có tài khoản?
                <a routerLink="/login" class="text-substackOrange hover:underline font-medium">Đăng nhập ngay</a>
              </p>
            </div>
            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 text-left space-y-4 shadow-2xl">
              <div>
                <label class="text-xs text-gray-400 block mb-1.5 font-medium">Địa chỉ email</label>
                <input type="email" [(ngModel)]="email" placeholder="name@example.com" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-substackOrange transition" />
              </div>
              <label class="flex items-start space-x-2.5 text-xs text-gray-400 cursor-pointer select-none">
                <input type="checkbox" [(ngModel)]="termsAccepted" class="mt-0.5 rounded bg-darkBg border-borderDark accent-substackOrange" />
                <span class="leading-relaxed">
                  Tôi đồng ý với <span class="text-substackOrange">Điều khoản dịch vụ</span> và <span class="text-substackOrange">Chính sách thu thập dữ liệu người dùng</span> của Substack.
                </span>
              </label>
              @if (emailError()) {
                <p class="text-xs text-rose-400 font-medium">{{ emailError() }}</p>
              }
            </div>
          </div>
        }

        <!-- STEP 1.5: XÁC THỰC OTP -->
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
                    #otpBox
                    type="text"
                    inputmode="numeric"
                    maxlength="1"
                    class="otp-digit"
                    [value]="digit"
                    (input)="onOtpInput(i, $event)"
                    (keydown)="onOtpKeydown(i, $event)"
                  />
                }
              </div>

              <div class="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-borderDark/70">
                <button type="button" (click)="goToStep(1)" class="hover:text-white transition flex items-center gap-1">
                  <i class="fa-solid fa-arrow-left text-[10px]"></i><span>Đổi email</span>
                </button>
                <button type="button" [disabled]="resendSeconds() > 0" (click)="resendOtp()" class="text-substackOrange hover:underline font-semibold disabled:opacity-50 disabled:no-underline">
                  {{ resendSeconds() > 0 ? 'Gửi lại (' + resendSeconds() + 's)' : 'Gửi lại mã' }}
                </button>
              </div>

              @if (otpError()) {
                <p class="text-xs text-rose-400 font-medium text-center bg-rose-950/40 border border-rose-500/30 rounded-xl py-2 px-3">{{ otpError() }}</p>
              }
              @if (otpSuccess()) {
                <p class="text-xs text-emerald-400 font-medium text-center bg-emerald-950/40 border border-emerald-500/30 rounded-xl py-2 px-3">{{ otpSuccess() }}</p>
              }
            </div>
          </div>
        }

        <!-- STEP 2: CHỌN CHỦ ĐỀ -->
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
                  [class]="selectedTopicIds().includes(topic.id)
                    ? 'bg-substackOrange text-white border-substackOrange'
                    : 'border-borderDark text-gray-300 hover:border-substackOrange'"
                >
                  {{ topic.name }}
                </button>
              }
            </div>
            <p class="text-xs text-gray-400">Chọn ít nhất 3 chủ đề để tiếp tục.</p>
          </div>
        }

        <!-- STEP 3: HỒ SƠ -->
        @if (step() === 3) {
          <div class="w-full max-w-md text-center space-y-5">
            <div class="space-y-1.5">
              <h2 class="text-2xl font-bold text-white tracking-tight">Hoàn thiện hồ sơ của bạn</h2>
              <p class="text-xs text-gray-400">Tên hiển thị, handle và tiểu sử giúp độc giả nhận ra bạn.</p>
            </div>
            <div class="bg-cardBg/95 border border-borderDark rounded-2xl p-6 text-left space-y-4 shadow-2xl">
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Tên hiển thị *</label>
                <input type="text" [(ngModel)]="displayName" placeholder="Tên của bạn" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange transition" />
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Handle *</label>
                <div class="flex items-center bg-darkBg border border-borderDark rounded-xl px-3 focus-within:border-substackOrange transition">
                  <span class="text-gray-500 text-xs font-mono">&#64;</span>
                  <input type="text" [(ngModel)]="handle" placeholder="your_handle" class="w-full bg-transparent border-none px-2 py-2.5 text-sm text-white focus:outline-none font-mono" />
                </div>
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Tiểu sử</label>
                <textarea [(ngModel)]="bio" rows="2" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange resize-none leading-relaxed"></textarea>
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-2 font-medium">Ảnh đại diện</label>
                <div class="flex items-center space-x-4">
                  <div class="w-14 h-14 rounded-full bg-darkBg border border-borderDark overflow-hidden flex items-center justify-center">
                    @if (avatarDataUrl()) {
                      <img [src]="avatarDataUrl()" class="w-full h-full object-cover" />
                    } @else {
                      <i class="fa-regular fa-user text-xl text-gray-500"></i>
                    }
                  </div>
                  <label class="px-3 py-1.5 bg-sidebarBg hover:bg-borderDark border border-borderDark rounded-xl text-xs text-gray-300 font-medium cursor-pointer transition">
                    <i class="fa-solid fa-arrow-up-from-bracket mr-1"></i> Tải ảnh lên
                    <input type="file" accept="image/*" class="hidden" (change)="onAvatarSelected($event)" />
                  </label>
                </div>
              </div>
              @if (profileError()) {
                <p class="text-xs text-rose-400 font-medium">{{ profileError() }}</p>
              }
            </div>
          </div>
        }

        <!-- STEP 4: HOÀN TẤT -->
        @if (step() === 4) {
          <div class="w-full max-w-md text-center space-y-4">
            <div class="w-16 h-16 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-2xl mb-2 shadow-lg">
              <i class="fa-solid fa-check"></i>
            </div>
            <h2 class="text-2xl font-bold text-white">Bạn đã hoàn tất!</h2>
            <p class="text-xs text-gray-400 leading-relaxed">Chào mừng bạn gia nhập cộng đồng Substack. Đang chuyển bạn về trang chủ...</p>
          </div>
        }
      </main>

      <footer class="fixed bottom-0 left-0 right-0 bg-darkBg/95 border-t border-borderDark/80 py-3.5 px-4 z-40 backdrop-blur-md">
        <div class="max-w-md mx-auto w-full">
          <button
            type="button"
            [disabled]="!canContinue() || busy()"
            (click)="handleContinue()"
            class="w-full font-semibold py-3 px-6 rounded-xl transition text-sm flex items-center justify-center space-x-2"
            [class]="canContinue() && !busy()
              ? 'bg-substackOrange hover:bg-substackOrangeHover text-white shadow-lg cursor-pointer'
              : 'bg-gray-700 text-gray-400 cursor-not-allowed'"
          >
            @if (busy()) {
              <i class="fa-solid fa-spinner fa-spin mr-2"></i>
            }
            <span>{{ continueLabel() }}</span>
          </button>
        </div>
      </footer>
    </div>
  `,
})
export class OnboardingComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;
  private readonly otpBoxes = viewChildren<ElementRef<HTMLInputElement>>('otpBox');
  private resendTimer: ReturnType<typeof setInterval> | null = null;

  readonly topics = ONBOARDING_TOPICS;

  step = signal<number>(1);
  busy = signal(false);

  email = '';
  termsAccepted = true;
  emailError = signal('');

  otpDigits = signal<string[]>(['', '', '', '', '', '']);
  otpError = signal('');
  otpSuccess = signal('');
  resendSeconds = signal(0);

  selectedTopicIds = signal<number[]>([]);

  displayName = '';
  handle = '';
  bio = 'Yêu thích đọc sách và cập nhật tin tức công nghệ trên Substack.';
  avatarDataUrl = signal<string | null>(null);
  profileError = signal('');

  canContinue = computed(() => {
    if (this.step() === 1) return this.termsAccepted;
    if (this.step() === 2) return this.selectedTopicIds().length >= 3;
    return true;
  });

  continueLabel = computed(() => {
    switch (this.step()) {
      case 1: return this.busy() ? 'Đang xác thực...' : 'Continue';
      case 1.5: return this.busy() ? 'Đang xác thực OTP...' : 'Xác nhận mã & Tiếp tục';
      case 2: {
        const left = 3 - this.selectedTopicIds().length;
        return left > 0 ? `Chọn thêm ${left} chủ đề nữa` : 'Continue';
      }
      case 3: return this.busy() ? 'Đang lưu hồ sơ...' : 'Hoàn tất thiết lập';
      default: return 'Bắt đầu khám phá ngay';
    }
  });

  ngOnInit(): void {
    const user = this.auth.currentUser();
    this.email = (sessionStorage.getItem('pending_register_email') || user?.email || '').trim().toLowerCase();
    if (user?.display_name) this.displayName = user.display_name;
    if (user?.handle) this.handle = user.handle;
    if (user?.bio) this.bio = user.bio;

    const stepParam = this.route.snapshot.queryParamMap.get('step');
    if (stepParam === 'verify' && this.email) this.goToStep(1.5);
    else if (stepParam === 'profile' && this.email) this.goToStep(3);
  }

  ngOnDestroy(): void {
    if (this.resendTimer) clearInterval(this.resendTimer);
  }

  goToStep(next: number): void {
    this.step.set(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (next === 1.5) {
      setTimeout(() => this.otpBoxes()[0]?.nativeElement?.focus(), 60);
    }
  }

  onOtpInput(idx: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    input.value = digit;
    this.otpDigits.update((arr) => {
      const copy = [...arr];
      copy[idx] = digit;
      return copy;
    });
    if (digit && idx < 5) {
      this.otpBoxes()[idx + 1]?.nativeElement?.focus();
    }
  }

  onOtpKeydown(idx: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits()[idx] && idx > 0) {
      this.otpDigits.update((arr) => {
        const copy = [...arr];
        copy[idx - 1] = '';
        return copy;
      });
      this.otpBoxes()[idx - 1]?.nativeElement?.focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.handleContinue();
    }
  }

  onOtpPaste(event: ClipboardEvent): void {
    const text = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    event.preventDefault();
    const filled = Array.from({ length: 6 }, (_, i) => text[i] || '');
    this.otpDigits.set(filled);
    this.otpBoxes()[Math.min(text.length, 6) - 1]?.nativeElement?.focus();
  }

  toggleTopic(id: number): void {
    this.selectedTopicIds.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
    );
  }

  private startCooldown(sec = 60): void {
    if (this.resendTimer) clearInterval(this.resendTimer);
    this.resendSeconds.set(sec);
    this.resendTimer = setInterval(() => {
      this.resendSeconds.update((v) => {
        if (v <= 1) {
          if (this.resendTimer) clearInterval(this.resendTimer);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }

  async resendOtp(): Promise<void> {
    if (this.resendSeconds() > 0 || !this.email) return;
    this.otpError.set('');
    this.otpSuccess.set('');
    try {
      const res = await firstValueFrom(this.http.post<any>(`${this.apiBase}/auth/resend-otp`, { email: this.email }));
      if (!res?.success) {
        this.otpError.set(res?.message || 'Không gửi lại được mã OTP.');
        return;
      }
      this.otpSuccess.set(res?.message || 'Mã xác nhận mới đã được gửi vào email của bạn!');
      this.startCooldown(60);
    } catch (err: any) {
      this.otpError.set(
        err?.status === 404
          ? 'Backend chưa mở route gửi lại mã, hãy quay lại đăng ký để cấp OTP mới.'
          : (err?.error?.message || 'Không kết nối được máy chủ gửi mail.')
      );
    }
  }

  private compressImageToDataUrl(file: File, maxSize = 256, quality = 0.78): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas context unavailable'));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = String(reader.result || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async onAvatarSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      this.avatarDataUrl.set(await this.compressImageToDataUrl(file, 256, 0.78));
    } catch {}
  }

  async handleContinue(): Promise<void> {
    if (this.step() === 1) {
      const cleanEmail = this.email.trim().toLowerCase();
      this.emailError.set('');
      if (!cleanEmail || !cleanEmail.includes('@')) {
        this.emailError.set('Vui lòng điền địa chỉ email hợp lệ.');
        return;
      }
      this.email = cleanEmail;
      sessionStorage.setItem('pending_register_email', cleanEmail);
      this.goToStep(1.5);
    } else if (this.step() === 1.5) {
      await this.verifyOtp();
    } else if (this.step() === 2) {
      localStorage.setItem('preferred_category_ids', JSON.stringify(this.selectedTopicIds()));
      this.goToStep(3);
    } else if (this.step() === 3) {
      await this.submitProfile();
    } else {
      this.finishAndGoHome();
    }
  }

  private async verifyOtp(): Promise<void> {
    const otp = this.otpDigits().join('').trim();
    this.otpError.set('');
    this.otpSuccess.set('');
    if (!/^\d{6}$/.test(otp)) {
      this.otpError.set('Vui lòng nhập đầy đủ mã xác nhận 6 số.');
      const firstEmpty = this.otpDigits().findIndex((d) => !d);
      if (firstEmpty >= 0) this.otpBoxes()[firstEmpty]?.nativeElement?.focus();
      return;
    }

    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/auth/verify-email`, { email: this.email, otp })
      );
      if (!data?.success) {
        this.otpError.set(data?.message || 'Mã xác nhận không hợp lệ.');
        return;
      }
      if (data.token || data.user) {
        this.auth.setSession({ token: data.token, refreshToken: data.refreshToken, user: data.user });
      }
      this.goToStep(2);
    } catch (err: any) {
      this.otpError.set(err?.error?.message || 'Không kết nối được máy chủ xác thực.');
    } finally {
      this.busy.set(false);
    }
  }

  private async submitProfile(): Promise<void> {
    const display_name = this.displayName.trim();
    const handle = this.handle.replace(/^@/, '').trim().toLowerCase();
    const bio = this.bio.trim();
    this.profileError.set('');

    if (!this.email) return this.profileError.set('Thiếu địa chỉ email.');
    if (!display_name) return this.profileError.set('Vui lòng điền tên hiển thị.');
    if (!handle || !/^[a-z0-9_]+$/.test(handle)) {
      return this.profileError.set('Handle chỉ gồm chữ thường, số và dấu gạch dưới (_).');
    }

    const category_ids = JSON.parse(localStorage.getItem('preferred_category_ids') || '[]');
    const avatar_url = this.avatarDataUrl() || `https://i.pravatar.cc/150?u=${handle}`;

    this.busy.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/auth/onboarding`, {
          email: this.email,
          display_name,
          handle,
          bio,
          avatar_url,
          category_ids,
        })
      );
      if (!data?.success) {
        this.profileError.set(data?.message || 'Lỗi khi lưu hồ sơ vào cơ sở dữ liệu.');
        return;
      }
      this.auth.setSession({
        token: data.token,
        refreshToken: data.refreshToken,
        user: data.user || { email: this.email, display_name, handle, bio, avatar_url, role_id: 3 },
      });
      this.goToStep(4);
      setTimeout(() => this.finishAndGoHome(), 400);
    } catch (err: any) {
      this.profileError.set(err?.error?.message || 'Không kết nối được Backend hoặc dữ liệu quá lớn.');
    } finally {
      this.busy.set(false);
    }
  }

  private finishAndGoHome(): void {
    sessionStorage.removeItem('pending_register_email');
    this.router.navigateByUrl('/');
  }
}
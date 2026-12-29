import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { LayoutStateService } from '../../core/layout-state.service';

const TOPICS = [
  { id: 1, label: 'Văn hóa & Đời sống' },
  { id: 2, label: 'Công nghệ & Phần mềm' },
  { id: 3, label: 'Trí tuệ nhân tạo (AI)' },
  { id: 4, label: 'Kinh doanh & Khởi nghiệp' },
  { id: 5, label: 'Tài chính cá nhân' },
  { id: 6, label: 'Thiết kế UI/UX' },
  { id: 7, label: 'Khoa học & Kỹ thuật' },
  { id: 8, label: 'Triết học & Tư duy' },
];

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="bg-darkBg text-gray-200 font-sans antialiased min-h-screen flex flex-col justify-between pb-24">
      <header class="w-full pt-7 pb-2 px-4 flex flex-col items-center gap-3">
        <a
          routerLink="/"
          title="Trang chủ Substack"
          class="w-11 h-11 rounded-2xl bg-cardBg border border-borderDark text-substackOrange text-xl flex items-center justify-center hover:border-substackOrange/60 hover:scale-105 transition shadow-md"
        >
          <i class="fa-solid fa-book-bookmark"></i>
        </a>

        <div class="flex items-center gap-2 text-[11px] text-gray-500">
          <span class="h-1.5 w-8 rounded-full transition-all" [class.bg-substackOrange]="step() <= 1.5" [class.bg-substackOrange/50]="step() > 1.5"></span>
          <span class="h-1.5 w-8 rounded-full transition-all" [class.bg-substackOrange]="step() === 2" [class.bg-substackOrange/50]="step() > 2" [class.bg-borderDark]="step() < 2"></span>
          <span class="h-1.5 w-8 rounded-full transition-all" [class.bg-substackOrange]="step() >= 3" [class.bg-borderDark]="step() < 3"></span>
        </div>
      </header>

      <main class="w-full flex-1 flex flex-col items-center justify-center px-4 py-5">
        <!-- Step 1: Email -->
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
                <input
                  type="email"
                  [(ngModel)]="email"
                  placeholder="name@example.com"
                  class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-substackOrange transition"
                />
              </div>
              <label class="flex items-start space-x-2.5 text-xs text-gray-400 cursor-pointer select-none">
                <input type="checkbox" [(ngModel)]="termsAccepted" class="mt-0.5 rounded bg-darkBg border-borderDark accent-substackOrange" />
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

        <!-- Step 1.5: OTP -->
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
                @for (digit of otpDigits(); track $index) {
                  @if ($index === 3) {
                    <span class="text-gray-600 font-bold select-none">–</span>
                  }
                  <input
                    type="text"
                    inputmode="numeric"
                    maxlength="1"
                    [ngModel]="digit"
                    (ngModelChange)="onOtpInput($index, $event)"
                    class="w-11 h-14 text-center text-xl font-bold tabular-nums rounded-xl bg-darkBg border border-borderDark text-white focus:outline-none focus:border-substackOrange transition"
                  />
                }
              </div>

              <div class="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-borderDark/70">
                <button type="button" (click)="goToStep(1)" class="hover:text-white transition flex items-center gap-1">
                  <i class="fa-solid fa-arrow-left text-[10px]"></i><span>Đổi email</span>
                </button>
                <button
                  type="button"
                  [disabled]="resendSeconds() > 0"
                  (click)="resendOtp()"
                  class="text-substackOrange hover:underline font-semibold disabled:opacity-50 disabled:no-underline"
                >
                  {{ resendSeconds() > 0 ? ('Gửi lại (' + resendSeconds() + 's)') : 'Gửi lại mã' }}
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
                  [class.bg-substackOrange]="selectedTopicIds().has(topic.id)"
                  [class.text-white]="selectedTopicIds().has(topic.id)"
                  [class.border-substackOrange]="selectedTopicIds().has(topic.id)"
                  [class.border-borderDark]="!selectedTopicIds().has(topic.id)"
                  [class.text-gray-300]="!selectedTopicIds().has(topic.id)"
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
                <input type="text" [(ngModel)]="displayName" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange" />
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Handle *</label>
                <div class="flex items-center bg-darkBg border border-borderDark rounded-xl px-3 focus-within:border-substackOrange">
                  <span class="text-gray-500 text-xs font-mono">@</span>
                  <input type="text" [(ngModel)]="handle" placeholder="your_handle" class="w-full bg-transparent border-none px-2 py-2.5 text-sm text-white focus:outline-none font-mono" />
                </div>
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-1 font-medium">Tiểu sử</label>
                <textarea [(ngModel)]="bio" rows="2" class="w-full bg-darkBg border border-borderDark rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange resize-none"></textarea>
              </div>
              <div>
                <label class="text-xs text-gray-400 block mb-2 font-medium">Ảnh đại diện</label>
                <div class="flex items-center space-x-4">
                  <div class="w-14 h-14 rounded-full bg-darkBg border border-borderDark overflow-hidden flex items-center justify-center">
                    @if (avatarDataUrl()) {
                      <img [src]="avatarDataUrl()" alt="Avatar" class="w-full h-full object-cover" />
                    } @else {
                      <i class="fa-regular fa-user text-xl text-gray-500"></i>
                    }
                  </div>
                  <input #avatarInput type="file" accept="image/*" class="hidden" (change)="onAvatarSelected($event)" />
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
            <p class="text-xs text-gray-400 leading-relaxed">Chào mừng bạn gia nhập cộng đồng Substack. Đang chuyển bạn về trang chủ...</p>
          </div>
        }
      </main>

      <footer class="fixed bottom-0 left-0 right-0 bg-darkBg/95 border-t border-borderDark/80 py-3.5 px-4 z-40 backdrop-blur-md">
        <div class="max-w-md mx-auto w-full">
          <button
            type="button"
            [disabled]="!canContinue() || loading()"
            (click)="handleContinue()"
            class="w-full font-semibold py-3 px-6 rounded-xl transition text-sm shadow-lg flex items-center justify-center space-x-2"
            [class.bg-substackOrange]="canContinue()"
            [class.hover:bg-substackOrangeHover]="canContinue()"
            [class.text-white]="canContinue()"
            [class.bg-gray-700]="!canContinue()"
            [class.text-gray-400]="!canContinue()"
            [class.cursor-not-allowed]="!canContinue() || loading()"
          >
            @if (loading()) {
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
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly layout = inject(LayoutStateService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly topics = TOPICS;
  readonly step = signal<1 | 1.5 | 2 | 3 | 4>(1);
  readonly loading = signal(false);
  readonly otpDigits = signal<string[]>(['', '', '', '', '', '']);
  readonly selectedTopicIds = signal<Set<number>>(new Set());
  readonly avatarDataUrl = signal<string | null>(null);
  readonly resendSeconds = signal(0);

  readonly emailError = signal('');
  readonly otpError = signal('');
  readonly otpSuccess = signal('');
  readonly profileError = signal('');

  email = '';
  termsAccepted = true;
  displayName = '';
  handle = '';
  bio = 'Yêu thích đọc sách và cập nhật tin tức công nghệ trên Substack.';

  private resendInterval: ReturnType<typeof setInterval> | null = null;

  readonly canContinue = computed(() => {
    const s = this.step();
    if (s === 1) return this.termsAccepted;
    if (s === 2) return this.selectedTopicIds().size >= 3;
    return true;
  });

  readonly continueLabel = computed(() => {
    const s = this.step();
    if (s === 1) return 'Continue';
    if (s === 1.5) return 'Xác nhận mã & Tiếp tục';
    if (s === 2) {
      const rem = 3 - this.selectedTopicIds().size;
      return rem <= 0 ? 'Continue' : `Chọn thêm ${rem} chủ đề nữa`;
    }
    if (s === 3) return 'Hoàn tất thiết lập';
    return 'Bắt đầu khám phá ngay';
  });

  ngOnInit(): void {
  if (!isPlatformBrowser(this.platformId)) return;

  const authUser = (this.layout.currentUser() ?? null) as Record<string, unknown> | null;
  const userEmail = typeof authUser?.['email'] === 'string' ? authUser['email'] : '';
  const pendingEmail = sessionStorage.getItem('pending_register_email') || userEmail;

  if (pendingEmail) this.email = pendingEmail.trim().toLowerCase();
  if (typeof authUser?.['display_name'] === 'string') {
    this.displayName = authUser['display_name'];
  }
  if (typeof authUser?.['handle'] === 'string') {
    this.handle = authUser['handle'];
  }
  if (typeof authUser?.['bio'] === 'string') {
    this.bio = authUser['bio'];
  }

  const stepParam = this.route.snapshot.queryParamMap.get('step');
  if (stepParam === 'verify' && this.email) this.goToStep(1.5);
  else if (stepParam === 'profile' && this.email) this.goToStep(3);
}


  ngOnDestroy(): void {
    if (this.resendInterval) clearInterval(this.resendInterval);
  }

  goToStep(s: 1 | 1.5 | 2 | 3 | 4): void {
    this.step.set(s);
    if (isPlatformBrowser(this.platformId)) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onOtpInput(idx: number, val: string): void {
    const digit = String(val || '').replace(/\D/g, '').slice(-1);
    const next = [...this.otpDigits()];
    next[idx] = digit;
    this.otpDigits.set(next);
  }

  onOtpPaste(e: ClipboardEvent): void {
    const text = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < text.length; i++) next[i] = text[i];
    this.otpDigits.set(next);
  }

  toggleTopic(id: number): void {
    const next = new Set(this.selectedTopicIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedTopicIds.set(next);
  }

  async onAvatarSelected(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await this.compressImage(file, 256, 0.78);
      this.avatarDataUrl.set(dataUrl);
    } catch {
      // ignore
    }
  }

  private compressImage(file: File, maxSize: number, quality: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async handleContinue(): Promise<void> {
    const s = this.step();
    if (s === 1) {
      this.emailError.set('');
      const normalized = this.email.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        this.emailError.set('Vui lòng điền địa chỉ email hợp lệ.');
        return;
      }
      this.email = normalized;
      if (isPlatformBrowser(this.platformId)) sessionStorage.setItem('pending_register_email', normalized);
      this.goToStep(1.5);
    } else if (s === 1.5) {
      await this.verifyOtp();
    } else if (s === 2) {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('preferred_category_ids', JSON.stringify(Array.from(this.selectedTopicIds())));
      }
      this.goToStep(3);
    } else if (s === 3) {
      await this.saveProfile();
    } else if (s === 4) {
      void this.router.navigateByUrl('/');
    }
  }

  private async verifyOtp(): Promise<void> {
    this.otpError.set('');
    this.otpSuccess.set('');
    const otp = this.otpDigits().join('');
    if (!/^\d{6}$/.test(otp)) {
      this.otpError.set('Vui lòng nhập đầy đủ mã xác nhận 6 số.');
      return;
    }

    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiOrigin}/api/auth/verify-email`, { email: this.email, otp }),
      );
      if (!res?.success) {
        this.otpError.set(res?.message || 'Mã xác nhận không hợp lệ.');
        return;
      }
      if (res.user || res.token) this.layout.saveSession(res.user, res.token);
      if (isPlatformBrowser(this.platformId)) sessionStorage.setItem('email_verified', 'true');
      this.goToStep(2);
    } catch (err: any) {
      this.otpError.set(err?.error?.message || 'Không kết nối được máy chủ xác thực. Vui lòng thử lại.');
    } finally {
      this.loading.set(false);
    }
  }

  async resendOtp(): Promise<void> {
    if (this.resendSeconds() > 0 || !this.email) return;
    this.otpError.set('');
    this.otpSuccess.set('');
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiOrigin}/api/auth/resend-otp`, { email: this.email }),
      );
      this.otpSuccess.set(res?.message || 'Mã xác nhận mới đã được gửi vào email của bạn!');
      this.startCooldown(60);
    } catch (err: any) {
      this.otpError.set(err?.error?.message || 'Không gửi lại được mã OTP.');
    }
  }

  private startCooldown(sec: number): void {
    if (this.resendInterval) clearInterval(this.resendInterval);
    this.resendSeconds.set(sec);
    this.resendInterval = setInterval(() => {
      const next = this.resendSeconds() - 1;
      this.resendSeconds.set(Math.max(0, next));
      if (next <= 0 && this.resendInterval) clearInterval(this.resendInterval);
    }, 1000);
  }

  private async saveProfile(): Promise<void> {
    this.profileError.set('');
    const display_name = this.displayName.trim();
    const handle = this.handle.replace(/^@/, '').trim().toLowerCase();
    const bio = this.bio.trim();
    if (!this.email) return this.profileError.set('Thiếu địa chỉ email.');
    if (!display_name) return this.profileError.set('Vui lòng điền tên hiển thị.');
    if (!handle || !/^[a-z0-9_]+$/.test(handle)) {
      return this.profileError.set('Handle chỉ gồm chữ thường, số và dấu gạch dưới (_).');
    }

    this.loading.set(true);
    const avatar_url = this.avatarDataUrl() || `https://i.pravatar.cc/150?u=${handle}`;
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiOrigin}/api/auth/onboarding`, {
          email: this.email,
          display_name,
          handle,
          bio,
          avatar_url,
          category_ids: Array.from(this.selectedTopicIds()),
        }),
      );
      if (!res?.success) {
        this.profileError.set(res?.message || 'Lỗi khi lưu hồ sơ vào cơ sở dữ liệu.');
        return;
      }
      this.layout.saveSession(res.user || { email: this.email, display_name, handle, bio, avatar_url, role_id: 3 }, res.token);
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('onboarding_completed', 'true');
        sessionStorage.removeItem('pending_register_email');
        sessionStorage.removeItem('email_verified');
      }
      this.goToStep(4);
      setTimeout(() => void this.router.navigateByUrl('/'), 400);
    } catch (err: any) {
      this.profileError.set(err?.error?.message || 'Không kết nối được Backend hoặc dữ liệu quá lớn.');
    } finally {
      this.loading.set(false);
    }
  }
}

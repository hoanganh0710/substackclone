import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService, AuthUser } from '../../core/auth.service';
import { ShellLang } from '../shell-layout/shell-layout.component';

interface AuthResponse {
  success?: boolean;
  message?: string;
  token?: string;
  access_token?: string;
  data?: {
    token?: string;
    access_token?: string;
    user?: AuthUser;
  };
  user?: AuthUser;
}

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (open) {
      <div
        class="fixed inset-0 z-[10000] flex items-center justify-center p-4 pointer-events-none"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="fixed inset-0 bg-black/75 backdrop-blur-sm pointer-events-auto"
          (click)="closeModal()"
        ></div>

        <div
          class="relative z-10 pointer-events-auto w-full max-w-md bg-sidebarBg border border-borderDark rounded-2xl p-6 space-y-4 shadow-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div>
              <h3 class="text-base font-bold text-white">
                {{ mode === 'register'
                  ? (lang === 'en' ? 'Create your Substack account' : 'Tạo tài khoản Substack')
                  : (lang === 'en' ? 'Sign in to Substack' : 'Đăng nhập vào Substack') }}
              </h3>
              <p class="text-xs text-gray-400 mt-0.5">
                @if (mode === 'login') {
                  {{ lang === 'en' ? "Don't have an account?" : 'Chưa có tài khoản?' }}
                  <button
                    type="button"
                    (click)="switchMode('register')"
                    class="text-substackOrange hover:underline font-semibold ml-1"
                  >
                    {{ lang === 'en' ? 'Sign up now' : 'Đăng ký ngay' }}
                  </button>
                } @else {
                  {{ lang === 'en' ? 'Already have an account?' : 'Đã có tài khoản?' }}
                  <button
                    type="button"
                    (click)="switchMode('login')"
                    class="text-substackOrange hover:underline font-semibold ml-1"
                  >
                    {{ lang === 'en' ? 'Sign in' : 'Đăng nhập' }}
                  </button>
                }
              </p>
            </div>
            <button
              type="button"
              (click)="closeModal()"
              class="text-gray-400 hover:text-white p-1"
              aria-label="Close"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <form (ngSubmit)="submit()" class="space-y-3 text-xs">
            @if (mode === 'register') {
              <div>
                <label class="block text-gray-400 mb-1">
                  {{ lang === 'en' ? 'Display name' : 'Tên hiển thị' }}
                </label>
                <input
                  type="text"
                  [(ngModel)]="displayName"
                  name="displayName"
                  required
                  class="w-full bg-darkBg border border-borderDark focus:border-substackOrange rounded-xl px-3.5 py-2.5 text-white focus:outline-none"
                />
              </div>
            }

            <div>
              <label class="block text-gray-400 mb-1">Email</label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                required
                autocomplete="email"
                class="w-full bg-darkBg border border-borderDark focus:border-substackOrange rounded-xl px-3.5 py-2.5 text-white focus:outline-none"
              />
            </div>

            <div>
              <label class="block text-gray-400 mb-1">
                {{ lang === 'en' ? 'Password' : 'Mật khẩu' }}
              </label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                required
                autocomplete="current-password"
                class="w-full bg-darkBg border border-borderDark focus:border-substackOrange rounded-xl px-3.5 py-2.5 text-white focus:outline-none"
              />
            </div>

            @if (errorMessage) {
              <p class="text-rose-400 text-xs">{{ errorMessage }}</p>
            }

            <button
              type="submit"
              [disabled]="submitting"
              class="w-full py-2.5 rounded-xl bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white font-bold transition cursor-pointer"
            >
              @if (submitting) {
                ...
              } @else if (mode === 'register') {
                {{ lang === 'en' ? 'Create account' : 'Tạo tài khoản' }}
              } @else {
                {{ lang === 'en' ? 'Continue to sign in' : 'Tiếp tục đăng nhập' }}
              }
            </button>
          </form>
        </div>
      </div>
    }
  `,
})
export class AuthModalComponent implements OnChanges {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  @Input() open = false;
  @Input() initialMode: 'login' | 'register' = 'login';
  @Input() lang: ShellLang = 'vi';

  @Output() closed = new EventEmitter<void>();
  @Output() authenticated = new EventEmitter<AuthUser | null>();

  mode: 'login' | 'register' = 'login';
  displayName = '';
  email = '';
  password = '';
  submitting = false;
  errorMessage = '';

  private getApiOrigin(): string {
    const env = environment as { apiOrigin?: string; apiBaseUrl?: string };
    return (
      (env.apiOrigin || '').trim() ||
      (env.apiBaseUrl || '').replace(/\/api\/?$/, '').trim() ||
      'http://127.0.0.1:3000'
    ).replace(/\/+$/, '');
  }

  private getApiBaseUrl(): string {
    const env = environment as { apiOrigin?: string; apiBaseUrl?: string };
    return (
      (env.apiBaseUrl || '').trim() || `${this.getApiOrigin()}/api`
    ).replace(/\/+$/, '');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialMode'] && this.initialMode) {
      this.mode = this.initialMode;
    }
    if (changes['open'] && this.open) {
      this.errorMessage = '';
      this.submitting = false;
    }
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode = next;
    this.errorMessage = '';
  }

  closeModal(): void {
    if (this.submitting) return;
    this.errorMessage = '';
    this.closed.emit();
  }

  async submit(): Promise<void> {
    const trimmedEmail = this.email.trim();
    if (!trimmedEmail || !this.password) {
      this.errorMessage =
        this.lang === 'en'
          ? 'Please enter both email and password.'
          : 'Vui lòng nhập đầy đủ email và mật khẩu.';
      return;
    }

    this.submitting = true;
    this.errorMessage = '';

    const origin = this.getApiOrigin();
    const baseUrl = this.getApiBaseUrl();
    const endpoint = this.mode === 'register' ? `${baseUrl}/auth/register` : `${baseUrl}/auth/login`;
    const payload =
      this.mode === 'register'
        ? {
            display_name: this.displayName.trim() || trimmedEmail.split('@')[0],
            email: trimmedEmail,
            password: this.password,
          }
        : {
            email: trimmedEmail,
            password: this.password,
          };

    try {
      const res = await firstValueFrom(this.http.post<AuthResponse>(endpoint, payload));
      const token =
        res?.token ||
        res?.access_token ||
        res?.data?.token ||
        res?.data?.access_token ||
        '';
      const user = res?.user || res?.data?.user || null;

      if (token) {
        try {
          localStorage.setItem('auth_token', token);
          if (user) {
            localStorage.setItem('auth_user', JSON.stringify(user));
          }
        } catch {
          // Bỏ qua lỗi storage
        }
      }

      await this.auth.login(trimmedEmail, this.password);

      this.password = '';
      this.authenticated.emit(user ?? this.auth.currentUser());
      this.closed.emit();
    } catch (err: any) {
      if (err?.status === 0) {
        this.errorMessage =
          this.lang === 'en'
            ? `Cannot connect to server (${origin}).`
            : `Không kết nối được tới máy chủ (${origin}).`;
      } else {
        this.errorMessage =
          err?.error?.message ||
          (this.lang === 'en' ? 'Authentication failed.' : 'Xác thực thất bại.');
      }
    } finally {
      this.submitting = false;
    }
  }
}

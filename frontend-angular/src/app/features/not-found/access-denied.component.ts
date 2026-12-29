import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-access-denied',
  imports: [RouterLink],
  template: `
    <div class="min-h-screen bg-darkBg text-gray-200 flex flex-col items-center justify-center p-6 text-center">
      <div class="w-20 h-20 bg-red-900/30 border border-red-500/40 rounded-full flex items-center justify-center text-red-400 text-3xl mb-6 shadow-xl">
        <i class="fa-solid fa-shield-halved"></i>
      </div>

      <h1 class="text-2xl sm:text-3xl font-bold text-white mb-3">
        {{ requiredRole() === 'admin' ? 'Khu vực dành riêng cho Quản trị viên' : 'Chưa có quyền truy cập trang tác giả' }}
      </h1>

      <p class="text-sm text-gray-400 max-w-lg mb-8 leading-relaxed">
        Vai trò hiện tại của bạn là <strong class="text-white uppercase">{{ auth.role() }}</strong>.
        @if (requiredRole() === 'admin') {
          Vui lòng đăng nhập bằng tài khoản Admin để truy cập bảng điều khiển quản trị.
        } @else {
          Bạn cần nâng cấp lên vai trò Blogger (hoặc Admin) tại trang hồ sơ cá nhân để quản lý bài viết và ghi chú.
        }
      </p>

      <div class="flex flex-wrap gap-3 justify-center">
        <a routerLink="/" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-sm font-medium px-6 py-2.5 rounded-lg transition shadow">
          <i class="fa-solid fa-house mr-2"></i>Quay về Trang chủ
        </a>
        @if (requiredRole() === 'blogger' && auth.isLoggedIn()) {
          <a routerLink="/profile" [queryParams]="{ handle: auth.currentUser()?.handle }" class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-sm font-medium px-6 py-2.5 rounded-lg transition">
            <i class="fa-regular fa-user mr-2"></i>Về trang hồ sơ
          </a>
        }
      </div>
    </div>
  `,
})
export class AccessDeniedComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  requiredRole = signal<'admin' | 'blogger'>('admin');

  ngOnInit(): void {
    const req = this.route.snapshot.queryParamMap.get('required');
    this.requiredRole.set(req === 'blogger' ? 'blogger' : 'admin');
  }
}
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  template: `
    <main class="flex-1 flex flex-col items-center justify-center p-6 text-center min-h-[calc(100vh-3.5rem)]">
      <div class="max-w-md space-y-6">
        <div class="relative inline-block">
          <span class="text-8xl sm:text-9xl font-black text-borderDark tracking-widest select-none">404</span>
          <div class="absolute inset-0 flex items-center justify-center text-substackOrange text-4xl">
            <i class="fa-solid fa-compass-drafting animate-bounce"></i>
          </div>
        </div>

        <div class="space-y-2">
          <h1 class="text-2xl sm:text-3xl font-extrabold text-white">
            {{ 'notfound.title' | t:undefined:'Trang bạn tìm không tồn tại' }}
          </h1>
          <p class="text-xs sm:text-sm text-gray-400 leading-relaxed">
            {{ 'notfound.desc' | t:undefined:'Đường dẫn có thể đã bị thay đổi, bài viết đã bị gỡ bỏ hoặc bạn đã nhập sai địa chỉ URL trên trình duyệt.' }}
          </p>
        </div>

        <div class="flex flex-wrap gap-3 justify-center pt-2">
          <a
            routerLink="/"
            class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-6 py-2.5 rounded-xl transition shadow flex items-center space-x-2"
          >
            <i class="fa-solid fa-house"></i>
            <span>{{ 'notfound.home' | t:undefined:'Về Trang chủ' }}</span>
          </a>
          <a
            routerLink="/search"
            class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-5 py-2.5 rounded-xl transition flex items-center space-x-2"
          >
            <i class="fa-solid fa-magnifying-glass"></i>
            <span>{{ 'notfound.search' | t:undefined:'Tìm kiếm bài viết' }}</span>
          </a>
        </div>
      </div>
    </main>
  `,
})
export class NotFoundComponent {}

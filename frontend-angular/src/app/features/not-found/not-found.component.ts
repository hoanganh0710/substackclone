import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="flex-1 min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
      <div class="max-w-md space-y-6">
        <div class="relative inline-block">
          <span class="text-8xl sm:text-9xl font-black text-borderDark tracking-widest select-none">404</span>
          <div class="absolute inset-0 flex items-center justify-center text-substackOrange text-4xl">
            <i class="fa-solid fa-compass-drafting animate-bounce"></i>
          </div>
        </div>

        <div class="space-y-2">
          <h1 class="text-2xl sm:text-3xl font-extrabold text-white">
            {{ 'notfound.title' | t:'Trang bạn tìm không tồn tại' }}
          </h1>
          <p class="text-xs sm:text-sm text-gray-400 leading-relaxed">
            {{ 'notfound.desc' | t:'Đường dẫn có thể đã bị thay đổi, bài viết đã bị gỡ bỏ hoặc bạn đã nhập sai địa chỉ URL trên trình duyệt.' }}
          </p>
        </div>

        <div class="flex flex-wrap gap-3 justify-center pt-2">
          <a routerLink="/" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-6 py-2.5 rounded-xl transition shadow flex items-center space-x-2">
            <i class="fa-solid fa-house"></i>
            <span>{{ 'notfound.home' | t:'Về Trang chủ' }}</span>
          </a>
          <a routerLink="/search" class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-5 py-2.5 rounded-xl transition flex items-center space-x-2">
            <i class="fa-solid fa-magnifying-glass"></i>
            <span>{{ 'notfound.search' | t:'Tìm kiếm bài viết' }}</span>
          </a>
        </div>
      </div>
    </div>
  `,
})
export class NotFoundComponent {}
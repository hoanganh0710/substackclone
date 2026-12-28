import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav class="md:hidden fixed bottom-0 left-0 right-0 bg-sidebarBg border-t border-borderDark flex items-center justify-around py-2 px-1 z-40 text-xs">
      <a
        routerLink="/"
        [routerLinkActiveOptions]="{ exact: true }"
        routerLinkActive="text-substackOrange"
        class="flex flex-col items-center py-1 px-2 text-gray-400"
      >
        <i class="fa-solid fa-house text-base"></i>
        <span class="text-[10px] mt-1">{{ 'nav.home' | t:undefined:'Trang chủ' }}</span>
      </a>

      <a
        routerLink="/publications"
        routerLinkActive="text-substackOrange"
        class="flex flex-col items-center py-1 px-2 text-gray-400"
      >
        <i class="fa-solid fa-layer-group text-base"></i>
        <span class="text-[10px] mt-1">{{ 'nav.publications_short' | t:undefined:'Kênh' }}</span>
      </a>

      @if (auth.getRole() === 'blogger' || auth.getRole() === 'admin') {
        <a
          routerLink="/post-editor"
          [queryParams]="{ new: 'true' }"
          routerLinkActive="text-substackOrange"
          class="flex flex-col items-center py-1 px-2 text-gray-400"
        >
          <div class="w-8 h-8 rounded-full bg-substackOrange text-white flex items-center justify-center -mt-3 shadow-lg">
            <i class="fa-solid fa-plus text-sm"></i>
          </div>
          <span class="text-[10px] mt-0.5">{{ 'nav.create' | t:undefined:'Viết bài' }}</span>
        </a>
      } @else {
        <a
          routerLink="/search"
          routerLinkActive="text-substackOrange"
          class="flex flex-col items-center py-1 px-2 text-gray-400"
        >
          <i class="fa-solid fa-magnifying-glass text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.explore' | t:undefined:'Khám phá' }}</span>
        </a>
      }

      <a
        routerLink="/tag"
        [queryParams]="{ slug: 'trending' }"
        routerLinkActive="text-substackOrange"
        class="flex flex-col items-center py-1 px-2 text-gray-400"
      >
        <i class="fa-solid fa-hashtag text-base"></i>
        <span class="text-[10px] mt-1">{{ 'nav.tags' | t:undefined:'Chủ đề' }}</span>
      </a>

      @if (auth.isLoggedIn() && auth.user()?.handle) {
        <a
          routerLink="/profile"
          [queryParams]="{ handle: auth.user()?.handle }"
          routerLinkActive="text-substackOrange"
          class="flex flex-col items-center py-1 px-2 text-gray-400"
        >
          <i class="fa-regular fa-user text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.profile' | t:undefined:'Hồ sơ' }}</span>
        </a>
      } @else {
        <button
          type="button"
          (click)="toast.openAuthModal()"
          class="flex flex-col items-center py-1 px-2 text-gray-400"
        >
          <i class="fa-regular fa-user text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.profile' | t:undefined:'Hồ sơ' }}</span>
        </button>
      }
    </nav>
  `,
})
export class AppBottomNavComponent {
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);
}

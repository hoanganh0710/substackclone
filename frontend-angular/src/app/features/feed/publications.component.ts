import { ChangeDetectorRef, Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { PUBLIC_FALLBACK } from '../../core/interceptors/auth.interceptor';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

const PUB_META_KEY = 'publication_category_meta_v1';
const PUB_CATEGORIES = [
  { slug: 'cong-nghe-phan-mem', name: 'Công nghệ & Phần mềm', name_en: 'Technology & Software' },
  { slug: 'tri-tue-nhan-tao', name: 'Trí tuệ nhân tạo (AI)', name_en: 'Artificial Intelligence (AI)' },
  { slug: 'kinh-doanh-startup', name: 'Kinh doanh & Startup', name_en: 'Business & Startup' },
  { slug: 'tai-chinh-ca-nhan', name: 'Tài chính cá nhân', name_en: 'Personal Finance' },
  { slug: 'thiet-ke-ui-ux', name: 'Thiết kế UI/UX', name_en: 'UI/UX Design' },
  { slug: 'van-hoa-doi-song', name: 'Văn hóa & Đời sống', name_en: 'Culture & Lifestyle' },
];

@Component({
  selector: 'app-publications',
  imports: [RouterLink, FormsModule, TranslatePipe],
  template: `
    <div class="max-w-5xl mx-auto w-full space-y-6 py-2">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-sidebarBg border border-borderDark rounded-2xl p-5">
        <div>
          <h1 class="text-xl font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-layer-group text-substackOrange"></i>
            <span>{{ 'pub.heading' | t:(isEn() ? 'Publications' : 'Kênh xuất bản (Publications)') }}</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">{{ 'pub.heading_desc' | t:(isEn() ? 'Manage your own newsletter/publication and follow subscriptions.' : 'Khám phá các kênh theo lĩnh vực, quản lý bản tin riêng và theo dõi các kênh bạn đã đăng ký.') }}</p>
        </div>
        <button type="button" (click)="openModal()" class="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold transition shadow flex items-center gap-2">
          <i class="fa-solid fa-plus"></i><span>{{ 'pub.create_btn' | t:(isEn() ? 'Create publication' : 'Tạo kênh mới') }}</span>
        </button>
      </div>

      <!-- Tabs -->
      <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold overflow-x-auto">
        <button type="button" (click)="activeTab.set('all')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class]="activeTab() === 'all' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'">
          <i class="fa-regular fa-compass"></i>
          <span>{{ i18n.t('pub.tab_explore', undefined, isEn() ? 'Explore' : 'Khám phá') }}</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400 tabular-nums">{{ explorePool().length }}</span>
        </button>
        <button type="button" (click)="activeTab.set('subscribed')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class]="activeTab() === 'subscribed' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'">
          <i class="fa-regular fa-bell"></i>
          <span>{{ i18n.t('pub.tab_subscribed', undefined, isEn() ? 'Subscribed' : 'Đang đăng ký') }}</span>
          <span class="bg-substackOrange/20 text-substackOrange px-2 py-0.5 rounded-full text-xs tabular-nums">{{ subscribedCount() }}</span>
        </button>
        <button type="button" (click)="activeTab.set('mine')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class]="activeTab() === 'mine' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'">
          <i class="fa-solid fa-pen-nib"></i>
          <span>{{ i18n.t('pub.tab_mine', undefined, isEn() ? 'My publications' : 'Kênh của tôi') }}</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400 tabular-nums">{{ mineCount() }}</span>
        </button>
      </div>

      <!-- Filter & Search -->
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            (click)="activeCategory.set('all')"
            class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap transition"
            [class]="activeCategory() === 'all' ? 'bg-substackOrange text-white border-substackOrange' : 'bg-sidebarBg text-gray-300 border-borderDark hover:border-substackOrange'"
          >
            {{ i18n.t('common.all_categories', undefined, isEn() ? 'All categories' : 'Tất cả lĩnh vực') }}
          </button>
          @for (cat of categories; track cat.slug) {
            <button
              type="button"
              (click)="activeCategory.set(cat.slug)"
              class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap transition"
              [class]="activeCategory() === cat.slug ? 'bg-substackOrange text-white border-substackOrange' : 'bg-sidebarBg text-gray-300 border-borderDark hover:border-substackOrange'"
            >
              {{ getCategoryName(cat.slug) }}
            </button>
          }
        </div>
        <div class="relative w-full sm:w-80">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500 text-xs"></i>
          <input
            type="text"
            [(ngModel)]="searchKeyword"
            (ngModelChange)="searchSignal.set($event)"
            [placeholder]="i18n.t('pub.search_placeholder', undefined, isEn() ? 'Search by channel name, category or slug...' : 'Tìm theo tên kênh, lĩnh vực hoặc slug...')"
            class="bg-sidebarBg border border-borderDark rounded-xl pl-8 pr-3.5 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange w-full"
          />
        </div>
      </div>

      <!-- Grid -->
      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl h-52 animate-pulse"></div>
          }
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (pub of filteredPublications(); track pub.id) {
            @let isSub = isSubscribed(pub.id);
            @let owner = isOwner(pub);

            <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden flex flex-col">
              @if (pub.cover_url) {
                <img [src]="pub.cover_url" alt="" referrerpolicy="no-referrer" (click)="openDetail(pub)" class="w-full h-24 object-cover border-b border-borderDark cursor-pointer" />
              } @else {
                <div (click)="openDetail(pub)" class="w-full h-16 bg-gradient-to-r from-substackOrange/20 to-cardBg border-b border-borderDark cursor-pointer"></div>
              }

              <div class="p-4 flex-1 flex flex-col space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div (click)="openDetail(pub)" class="flex items-center gap-3 min-w-0 cursor-pointer group">
                    @if (pub.logo_url) {
                      <img [src]="pub.logo_url" alt="" referrerpolicy="no-referrer" class="w-11 h-11 rounded-xl object-cover border border-borderDark flex-shrink-0 bg-darkBg" />
                    } @else {
                      <span class="w-11 h-11 rounded-xl bg-cardBg border border-borderDark text-substackOrange font-bold text-sm flex items-center justify-center flex-shrink-0">
                        {{ (pub.name || 'P').slice(0, 2).toUpperCase() }}
                      </span>
                    }
                    <div class="min-w-0">
                      <h3 class="text-sm font-bold text-white group-hover:text-substackOrange transition truncate">{{ pub.name }}</h3>
                      <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span class="px-2 py-0.5 rounded-md bg-substackOrange/15 border border-substackOrange/30 text-substackOrange text-[10px] font-semibold">
                          {{ getCategoryName(inferCategorySlug(pub)) }}
                        </span>
                        <span class="text-[11px] text-gray-400 truncate">/{{ pub.slug }}</span>
                      </div>
                    </div>
                  </div>

                  @if (!owner) {
                    <button
                      type="button"
                      (click)="toggleSubscription(pub)"
                      class="px-3 py-1.5 rounded-full text-[11px] font-bold transition flex-shrink-0"
                      [class]="isSub ? 'bg-cardBg border border-borderDark text-gray-200 hover:bg-borderDark' : 'bg-substackOrange hover:bg-substackOrangeHover text-white'"
                    >
                      <i class="fa-solid mr-1 text-[10px]" [class]="isSub ? 'fa-check' : 'fa-bell'"></i>
                      {{
                        isSub
                          ? i18n.t('pub.subscribed', undefined, isEn() ? 'Subscribed' : 'Đã đăng ký')
                          : i18n.t('pub.subscribe', undefined, isEn() ? 'Subscribe' : 'Đăng ký')
                      }}
                    </button>
                  } @else {
                    <span class="px-2.5 py-1 rounded-full bg-cardBg border border-borderDark text-[10px] text-gray-400 font-semibold flex-shrink-0">
                      {{ isEn() ? 'Your channel' : 'Kênh của bạn' }}
                    </span>
                  }
                </div>

                <p class="text-xs text-gray-300 line-clamp-2 flex-1">
                  {{ pub.description || i18n.t('pub.no_desc', undefined, isEn() ? 'No description for this publication yet.' : 'Chưa có mô tả cho kênh này.') }}
                </p>

                <div class="pt-3 border-t border-borderDark flex items-center justify-between text-[11px] text-gray-400">
                  <div class="flex items-center gap-3">
                    <span>
                      <strong class="text-white tabular-nums">{{ pub.subscribers_count || 0 }}</strong>
                      {{ i18n.t('pub.subscribers_label', undefined, isEn() ? 'subscribers' : 'người theo dõi') }}
                    </span>
                    <span>•</span>
                    <button type="button" (click)="openDetail(pub)" class="hover:text-substackOrange transition">
                      <strong class="text-white tabular-nums">{{ pub.posts_count || 0 }}</strong>
                      {{ i18n.t('pub.posts_label', undefined, isEn() ? 'posts' : 'bài viết') }}
                    </button>
                  </div>
                  @if (owner) {
                    <div class="flex items-center gap-2">
                      <button type="button" (click)="openModal(pub)" class="text-gray-300 hover:text-substackOrange" [title]="isEn() ? 'Edit' : 'Sửa'"><i class="fa-solid fa-pen"></i></button>
                      <button type="button" (click)="deleteTarget.set(pub)" class="text-gray-300 hover:text-rose-400" [title]="isEn() ? 'Delete' : 'Xóa'"><i class="fa-solid fa-trash"></i></button>
                    </div>
                  }
                </div>
              </div>
            </div>
          } @empty {
            <div class="col-span-full bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-2">
              <i class="fa-solid fa-layer-group text-3xl text-gray-600"></i>
              <p class="text-sm font-bold text-white">{{ i18n.t('pub.empty_title', undefined, isEn() ? 'No matching publications' : 'Chưa có kênh phù hợp') }}</p>
              <p class="text-xs text-gray-400">{{ i18n.t('pub.empty_desc', undefined, isEn() ? 'Try another category, keyword, or create a new publication.' : 'Thử đổi lĩnh vực, từ khóa hoặc tạo kênh xuất bản mới.') }}</p>
            </div>
          }
        </div>
      }
    </div>

    <!-- Modal Tạo / Sửa kênh -->
    @if (modalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-solid text-substackOrange" [class]="editId ? 'fa-pen' : 'fa-layer-group'"></i>
              <span>
                {{
                  editId
                    ? (isEn() ? 'Edit publication' : 'Sửa kênh xuất bản')
                    : i18n.t('pub.modal_create_title', undefined, isEn() ? 'Create new publication' : 'Tạo kênh xuất bản mới')
                }}
              </span>
            </h3>
            <button type="button" (click)="modalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <form (ngSubmit)="submitPublication()" class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-400 mb-1">{{ i18n.t('pub.field_name', undefined, isEn() ? 'Publication name *' : 'Tên kênh *') }}</label>
                <input type="text" [(ngModel)]="formName" name="formName" (ngModelChange)="onNameChange($event)" required [placeholder]="isEn() ? 'e.g. Backend Engineering Notes' : 'VD: Góc Kỹ Thuật Backend'" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
              </div>
              <div>
                <label class="block text-gray-400 mb-1">{{ i18n.t('pub.field_category', undefined, isEn() ? 'Primary category' : 'Lĩnh vực chính') }}</label>
                <select [(ngModel)]="formCategorySlug" name="formCategorySlug" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                  @for (cat of categories; track cat.slug) {
                    <option [value]="cat.slug">{{ getCategoryName(cat.slug) }}</option>
                  }
                </select>
              </div>
            </div>

            <div>
              <label class="block text-gray-400 mb-1">{{ i18n.t('pub.field_slug', undefined, 'Slug *') }}</label>
              <input type="text" [(ngModel)]="formSlug" name="formSlug" required [placeholder]="isEn() ? 'e.g. backend-engineering-notes' : 'VD: goc-ky-thuat-backend'" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">{{ i18n.t('pub.field_desc', undefined, isEn() ? 'Description' : 'Mô tả') }}</label>
              <textarea [(ngModel)]="formDescription" name="formDescription" rows="3" [placeholder]="isEn() ? 'Short introduction about this publication...' : 'Giới thiệu ngắn về nội dung kênh...'" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <label class="text-gray-400">{{ i18n.t('pub.field_logo', undefined, isEn() ? 'Channel logo' : 'Logo kênh') }}</label>
                  <label class="px-2 py-0.5 rounded-lg bg-cardBg hover:bg-borderDark border border-borderDark text-[11px] text-substackOrange font-semibold cursor-pointer">
                    <i class="fa-solid fa-upload mr-1"></i>Upload
                    <input type="file" accept="image/*" class="hidden" (change)="onUploadImage($event, 'logo')" />
                  </label>
                </div>
                <input type="text" [(ngModel)]="formLogoUrl" name="formLogoUrl" [placeholder]="isEn() ? 'https://... or uploaded image' : 'https://... hoặc ảnh đã upload'" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
                @if (formLogoUrl.trim()) {
                  <div class="flex items-center gap-2 pt-0.5">
                    <img [src]="formLogoUrl.trim()" alt="" class="w-10 h-10 rounded-xl object-cover border border-borderDark bg-darkBg" />
                    <button type="button" (click)="formLogoUrl = ''" class="text-[11px] text-gray-500 hover:text-rose-400">{{ isEn() ? 'Remove logo' : 'Xóa logo' }}</button>
                  </div>
                }
              </div>

              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <label class="text-gray-400">{{ i18n.t('pub.field_cover', undefined, isEn() ? 'Cover image' : 'Ảnh bìa (Cover)') }}</label>
                  <label class="px-2 py-0.5 rounded-lg bg-cardBg hover:bg-borderDark border border-borderDark text-[11px] text-substackOrange font-semibold cursor-pointer">
                    <i class="fa-solid fa-upload mr-1"></i>Upload
                    <input type="file" accept="image/*" class="hidden" (change)="onUploadImage($event, 'cover')" />
                  </label>
                </div>
                <input type="text" [(ngModel)]="formCoverUrl" name="formCoverUrl" [placeholder]="isEn() ? 'https://... or uploaded image' : 'https://... hoặc ảnh đã upload'" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
                @if (formCoverUrl.trim()) {
                  <div class="flex items-center gap-2 pt-0.5">
                    <img [src]="formCoverUrl.trim()" alt="" class="w-16 h-10 rounded-lg object-cover border border-borderDark bg-darkBg" />
                    <button type="button" (click)="formCoverUrl = ''" class="text-[11px] text-gray-500 hover:text-rose-400">{{ isEn() ? 'Remove cover' : 'Xóa bìa' }}</button>
                  </div>
                }
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-borderDark">
              <button type="button" (click)="modalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg border border-borderDark text-gray-300">{{ i18n.t('common.cancel', undefined, isEn() ? 'Cancel' : 'Hủy') }}</button>
              <button type="submit" [disabled]="saving()" class="px-5 py-2 rounded-xl bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold">{{ i18n.t('pub.save_btn', undefined, isEn() ? 'Save publication' : 'Lưu kênh') }}</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Chi tiết kênh -->
    @if (detailOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-borderDark">
            <h3 class="text-sm font-bold text-white truncate">{{ detailData()?.publication?.name || i18n.t('pub.detail_title', undefined, isEn() ? 'Publication details' : 'Chi tiết kênh') }}</h3>
            <button type="button" (click)="detailOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-5 overflow-y-auto space-y-4 text-xs">
            @if (detailLoading()) {
              <div class="py-8 text-center text-gray-400">{{ isEn() ? 'Loading publication posts...' : 'Đang tải bài viết của kênh...' }}</div>
            } @else if (detailData()) {
              @let pub = detailData()!.publication;
              @let detailPosts = detailData()!.posts;
              @if (pub.cover_url) {
                <img [src]="pub.cover_url" alt="" referrerpolicy="no-referrer" class="w-full h-32 object-cover rounded-xl border border-borderDark" />
              }
              <div class="flex items-center gap-3 pb-4 border-b border-borderDark">
                <div class="min-w-0">
                  <h4 class="text-base font-bold text-white truncate">{{ pub.name }}</h4>
                  <p class="text-[11px] text-gray-400">
                    <span class="text-substackOrange font-semibold">{{ getCategoryName(inferCategorySlug(pub)) }}</span>
                    • /{{ pub.slug }} • {{ isEn() ? 'Owner:' : 'Chủ kênh:' }}
                    <span class="text-gray-200">{{ pub.owner_name || (isEn() ? 'Author' : 'Tác giả') }}</span>
                  </p>
                  <p class="text-[11px] text-gray-400 mt-0.5">
                    <strong class="text-white">{{ pub.subscribers_count || 0 }}</strong> {{ i18n.t('pub.subscribers_label', undefined, isEn() ? 'subscribers' : 'người theo dõi') }} •
                    <strong class="text-white">{{ detailPosts.length }}</strong> {{ i18n.t('pub.posts_label', undefined, isEn() ? 'posts' : 'bài viết') }}
                  </p>
                </div>
              </div>
              @if (pub.description) {
                <p class="text-gray-300 leading-relaxed">{{ pub.description }}</p>
              }
              <div class="space-y-2.5">
                <h5 class="text-[11px] font-bold uppercase tracking-wider text-gray-400">{{ isEn() ? 'Published posts' : 'Bài viết đã xuất bản' }}</h5>
                @for (p of detailPosts; track p.id) {
                  <a [routerLink]="['/post', p.slug || p.id]" (click)="detailOpen.set(false)" class="flex items-center gap-3 p-3 rounded-xl bg-darkBg border border-borderDark hover:border-substackOrange transition">
                    @if (p.thumbnail_url || p.cover_image) {
                      <img [src]="p.thumbnail_url || p.cover_image" referrerpolicy="no-referrer" class="w-16 h-12 rounded-lg object-cover flex-shrink-0" />
                    } @else {
                      <div class="w-16 h-12 rounded-lg bg-cardBg flex items-center justify-center text-gray-500 flex-shrink-0"><i class="fa-regular fa-newspaper"></i></div>
                    }
                    <div class="min-w-0 flex-1">
                      <p class="font-bold text-white text-xs truncate">{{ p.title }}</p>
                      <p class="text-[11px] text-gray-500 mt-0.5">{{ formatDate(p.published_at || p.created_at) }}</p>
                    </div>
                    <i class="fa-solid fa-chevron-right text-gray-600 text-[10px]"></i>
                  </a>
                } @empty {
                  <div class="bg-darkBg border border-borderDark rounded-xl p-6 text-center text-gray-500">
                    {{ isEn() ? 'This publication has no published posts yet.' : 'Kênh này chưa có bài viết đã xuất bản.' }}
                  </div>
                }
              </div>
            } @else {
              <div class="py-8 text-center text-rose-400">{{ isEn() ? 'Could not load posts for this publication.' : 'Không tải được danh sách bài viết của kênh.' }}</div>
            }
          </div>
        </div>
      </div>
    }

    <!-- Modal xác nhận xóa -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
          <h3 class="text-base font-bold text-white">{{ isEn() ? 'Confirm delete publication' : 'Xác nhận xóa kênh' }}</h3>
          <p class="text-xs text-gray-300">
            {{ isEn() ? 'Are you sure you want to delete' : 'Bạn có chắc muốn xóa kênh' }}
            <strong class="text-white">"{{ deleteTarget().name }}"</strong>?
          </p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" (click)="deleteTarget.set(null)" class="px-4 py-2 bg-cardBg border border-borderDark text-gray-300 text-xs rounded-xl">{{ i18n.t('common.cancel', undefined, isEn() ? 'Cancel' : 'Hủy') }}</button>
            <button type="button" (click)="confirmDelete()" class="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl">{{ isEn() ? 'Delete' : 'Xóa' }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PublicationsComponent implements OnInit {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  readonly categories = PUB_CATEGORIES;
  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  activeTab = signal<'all' | 'subscribed' | 'mine'>('all');
  activeCategory = signal<string>('all');
  searchKeyword = '';
  searchSignal = signal('');

  loading = signal(true);
  publications = signal<any[]>([]);
  subscribedIds = signal<Set<string>>(new Set());

  modalOpen = signal(false);
  saving = signal(false);
  editId = '';
  formName = '';
  formSlug = '';
  formCategorySlug = 'cong-nghe-phan-mem';
  formDescription = '';
  formLogoUrl = '';
  formCoverUrl = '';

  detailOpen = signal(false);
  detailLoading = signal(false);
  detailData = signal<{ publication: any; posts: any[] } | null>(null);
  deleteTarget = signal<any>(null);

  explorePool = computed(() => {
    const me = this.auth.currentUser();
    const list = this.publications();
    if (!me) return list;
    const others = list.filter((p: any) => String(p.owner_id) !== String(me.id));
    return others.length > 0 ? others : list;
  });

  subscribedCount = computed(() =>
    this.publications().filter((p: any) => this.subscribedIds().has(String(p.id))).length
  );

  mineCount = computed(() => {
    const me = this.auth.currentUser();
    if (!me) return 0;
    return this.publications().filter((p: any) => String(p.owner_id) === String(me.id)).length;
  });

  filteredPublications = computed(() => {
    const me = this.auth.currentUser();
    let list =
      this.activeTab() === 'subscribed'
        ? this.publications().filter((p: any) => this.subscribedIds().has(String(p.id)))
        : this.activeTab() === 'mine'
          ? me
            ? this.publications().filter((p: any) => String(p.owner_id) === String(me.id))
            : []
          : this.explorePool();

    if (this.activeCategory() !== 'all') {
      list = list.filter((p: any) => this.inferCategorySlug(p) === this.activeCategory());
    }

    const kw = this.searchSignal().trim().toLowerCase();
    if (kw) {
      list = list.filter((p: any) => {
        const catName = this.getCategoryName(this.inferCategorySlug(p)).toLowerCase();
        return (
          String(p.name || '').toLowerCase().includes(kw) ||
          String(p.slug || '').toLowerCase().includes(kw) ||
          String(p.description || '').toLowerCase().includes(kw) ||
          catName.includes(kw)
        );
      });
    }
    return list;
  });

  ngOnInit(): void {
    this.loadPublications();
  }

  async loadPublications(): Promise<void> {
    this.loading.set(true);
    try {
      const json = await firstValueFrom(
        this.http.get<any>(`${this.apiBase}/publications`, {
          context: new HttpContext().set(PUBLIC_FALLBACK, true),
        })
      );
      const list: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      this.publications.set(list);
      this.subscribedIds.set(new Set(list.filter((p: any) => Boolean(p.is_subscribed)).map((p: any) => String(p.id))));

      if (this.auth.isLoggedIn()) {
        try {
          const subsJson = await firstValueFrom(this.http.get<any>(`${this.apiBase}/subscriptions/me`));
          const subs: any[] = Array.isArray(subsJson) ? subsJson : Array.isArray(subsJson?.data) ? subsJson.data : [];
          if (subs.length > 0) {
            this.subscribedIds.set(new Set(subs.map((s: any) => String(s.publication_id ?? s.id))));
          }
        } catch {}
      }
    } catch (err: any) {
      this.toast.show(
        err?.error?.message || (this.isEn() ? 'Could not load publications.' : 'Không tải được danh sách kênh xuất bản.'),
        'error'
      );
      this.publications.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  isSubscribed(pubId: any): boolean {
    return this.subscribedIds().has(String(pubId));
  }

  isOwner(pub: any): boolean {
    const me = this.auth.currentUser();
    return Boolean(me && String(pub?.owner_id) === String(me.id));
  }

  async toggleSubscription(pub: any): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: '/publications' } });
      return;
    }
    const key = String(pub.id);
    const currentlySub = this.subscribedIds().has(key);
    try {
      if (currentlySub) {
        await firstValueFrom(this.http.delete(`${this.apiBase}/publications/${encodeURIComponent(key)}/subscribe`));
      } else {
        await firstValueFrom(
          this.http.post(`${this.apiBase}/publications/${encodeURIComponent(key)}/subscribe`, {
            user_id: this.auth.currentUser()?.id,
          })
        );
      }
      this.subscribedIds.update((set) => {
        const next = new Set(set);
        if (currentlySub) next.delete(key);
        else next.add(key);
        return next;
      });
      pub.subscribers_count = Math.max(0, Number(pub.subscribers_count || 0) + (currentlySub ? -1 : 1));
      this.toast.show(
        this.isEn()
          ? (currentlySub ? 'Unsubscribed from publication.' : 'Subscribed to publication!')
          : (currentlySub ? 'Đã hủy đăng ký kênh.' : 'Đã đăng ký kênh!'),
        'success'
      );
    } catch (err: any) {
      this.toast.show(
        err?.error?.message || (this.isEn() ? 'Could not update subscription.' : 'Không cập nhật được đăng ký kênh.'),
        'error'
      );
    }
  }

  openModal(pub?: any): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: '/publications' } });
      return;
    }
    if (pub) {
      this.editId = String(pub.id);
      this.formName = pub.name || '';
      this.formSlug = pub.slug || '';
      this.formDescription = pub.description || '';
      this.formLogoUrl = pub.logo_url || '';
      this.formCoverUrl = pub.cover_url || '';
      this.formCategorySlug = this.inferCategorySlug(pub);
    } else {
      this.editId = '';
      this.formName = '';
      this.formSlug = '';
      this.formDescription = '';
      this.formLogoUrl = '';
      this.formCoverUrl = '';
      this.formCategorySlug = 'cong-nghe-phan-mem';
    }
    this.modalOpen.set(true);
  }

  onNameChange(name: string): void {
    if (!this.editId) this.formSlug = this.toSlug(name);
  }

  async onUploadImage(event: Event, kind: 'logo' | 'cover'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.show(
        this.isEn() ? 'Please select a valid image file.' : 'Vui lòng chọn file ảnh hợp lệ.',
        'warning'
      );
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.toast.show(
        this.isEn() ? 'Image must be 5MB or smaller.' : 'Ảnh tối đa 5MB.',
        'warning'
      );
      input.value = '';
      return;
    }

    try {
      const maxDim = kind === 'logo' ? 300 : 960;
      const dataUrl = await this.compressImageToDataUrl(file, maxDim, 0.8);
      if (kind === 'logo') this.formLogoUrl = dataUrl;
      else this.formCoverUrl = dataUrl;
      this.cdr.detectChanges();
      this.toast.show(
        this.isEn()
          ? (kind === 'logo' ? 'Logo loaded.' : 'Cover image loaded.')
          : (kind === 'logo' ? 'Đã tải logo.' : 'Đã tải ảnh bìa.'),
        'success'
      );
    } catch (err: any) {
      this.toast.show(
        err?.message || (this.isEn() ? 'Image upload failed.' : 'Upload ảnh thất bại.'),
        'error'
      );
    } finally {
      input.value = '';
    }
  }

  private compressImageToDataUrl(file: File, maxSize: number, quality: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > height && width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context unavailable.'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const mime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
          resolve(canvas.toDataURL(mime, quality));
        };
        img.onerror = () =>
          reject(new Error(this.isEn() ? 'Could not read image.' : 'Không đọc được file ảnh.'));
        img.src = String(reader.result || '');
      };
      reader.onerror = () =>
        reject(new Error(this.isEn() ? 'Could not read file.' : 'Không đọc được file ảnh.'));
      reader.readAsDataURL(file);
    });
  }

  async submitPublication(): Promise<void> {
    const me = this.auth.currentUser();
    if (!me) return;

    const name = this.formName.trim();
    const slug = this.formSlug.trim() || this.toSlug(name);
    if (!name || !slug) {
      this.toast.show(
        this.isEn() ? 'Please enter publication name and slug.' : 'Vui lòng nhập tên kênh và slug.',
        'warning'
      );
      return;
    }

    const payload = {
      owner_id: me.id,
      name,
      slug,
      description: this.formDescription.trim(),
      logo_url: this.formLogoUrl.trim() || null,
      cover_url: this.formCoverUrl.trim() || null,
    };

    this.saving.set(true);
    try {
      const res = await firstValueFrom(
        this.editId
          ? this.http.put<any>(`${this.apiBase}/publications/${encodeURIComponent(this.editId)}`, payload)
          : this.http.post<any>(`${this.apiBase}/publications`, payload)
      );
      const savedId = this.editId || res?.data?.id || res?.id;
      if (savedId) this.saveCategoryMeta(String(savedId), this.formCategorySlug);
      this.modalOpen.set(false);
      this.toast.show(
        this.isEn()
          ? (this.editId ? 'Publication updated.' : 'Publication created.')
          : (this.editId ? 'Đã cập nhật kênh.' : 'Đã tạo kênh mới.'),
        'success'
      );
      await this.loadPublications();
    } catch (err: any) {
      this.toast.show(
        err?.error?.message || (this.isEn() ? 'Could not save publication.' : 'Không lưu được kênh xuất bản.'),
        'error'
      );
    } finally {
      this.saving.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleteTarget.set(null);

    try {
      await firstValueFrom(this.http.delete(`${this.apiBase}/publications/${encodeURIComponent(String(target.id))}`));
      this.toast.show(this.isEn() ? 'Publication deleted.' : 'Đã xóa kênh.', 'success');
      await this.loadPublications();
    } catch (err: any) {
      this.toast.show(
        err?.error?.message || (this.isEn() ? 'Could not delete publication.' : 'Không thể xóa kênh.'),
        'error'
      );
    }
  }

  async openDetail(pub: any): Promise<void> {
    this.detailOpen.set(true);
    this.detailLoading.set(true);
    this.detailData.set(null);
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiBase}/publications/${encodeURIComponent(String(pub.id))}/posts`, {
          context: new HttpContext().set(PUBLIC_FALLBACK, true),
        })
      );
      if (res?.data) {
        this.detailData.set({
          publication: res.data.publication || pub,
          posts: Array.isArray(res.data.posts) ? res.data.posts : [],
        });
      }
    } catch {
      this.detailData.set(null);
    } finally {
      this.detailLoading.set(false);
    }
  }

  private readCategoryMeta(): Record<string, string> {
    try {
      return JSON.parse(localStorage.getItem(PUB_META_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  private saveCategoryMeta(pubId: string, slug: string): void {
    const meta = this.readCategoryMeta();
    meta[pubId] = slug;
    localStorage.setItem(PUB_META_KEY, JSON.stringify(meta));
  }

  inferCategorySlug(pub: any): string {
    const saved = pub?.category_slug || pub?.category?.slug || this.readCategoryMeta()[String(pub?.id)];
    if (saved && PUB_CATEGORIES.some((c) => c.slug === saved)) return saved;

    const text = `${pub?.name || ''} ${pub?.description || ''}`.toLowerCase();
    if (/ai|llm|agent|model|machine learning|trí tuệ/.test(text)) return 'tri-tue-nhan-tao';
    if (/startup|doanh nghiệp|kinh doanh|product|growth/.test(text)) return 'kinh-doanh-startup';
    if (/tài chính|đầu tư|chứng khoán|ngân sách/.test(text)) return 'tai-chinh-ca-nhan';
    if (/ui|ux|design|figma|thiết kế/.test(text)) return 'thiet-ke-ui-ux';
    if (/văn hóa|đời sống|sách|du lịch|lifestyle/.test(text)) return 'van-hoa-doi-song';
    return 'cong-nghe-phan-mem';
  }

  getCategoryName(slug: string): string {
    const found = PUB_CATEGORIES.find((c) => c.slug === slug);
    if (!found) return this.isEn() ? 'Technology & Software' : 'Công nghệ & Phần mềm';
    return this.isEn() ? found.name_en : found.name;
  }

  private toSlug(str: string): string {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}
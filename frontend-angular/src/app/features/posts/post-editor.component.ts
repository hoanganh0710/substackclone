import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { PostsService } from '../../core/services/posts.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

interface LocalDraft {
  id: string;
  title: string;
  slug: string;
  language_id: string;
  category_slug: string;
  publication_id: string;
  content_html: string;
  tag_ids: number[];
  updated_at: string;
}

const FALLBACK_LANGUAGES = [
  { id: 1, code: 'vi', name_vi: 'Tiếng Việt', name_en: 'Vietnamese', is_active: true },
  { id: 2, code: 'en', name_vi: 'Tiếng Anh', name_en: 'English', is_active: true },
];

const CATEGORY_EN_MAP: Record<string, string> = {
  'cong-nghe-ai': 'Technology & AI',
  'cong-nghe-phan-mem': 'Technology & Software',
  'lap-trinh-ky-thuat-phan-mem': 'Programming & Software Engineering',
  'ha-tang-cloud-devops': 'Infrastructure, Cloud & DevOps',
  'thiet-ke-san-pham-ux': 'Design, Product & UX',
  'thiet-ke-ui-ux': 'UI/UX Design',
  'kinh-te-tai-chinh-khoi-nghiep': 'Business, Finance & Startups',
  'khoa-hoc-giao-duc': 'Science & Education',
  'xa-hoi-phap-luat-chinh-sach': 'Society, Law & Policy',
  'van-hoa-doi-song-goc-nhin': 'Culture, Lifestyle & Perspectives',
  'van-hoa-doi-song': 'Culture & Lifestyle',
  'tri-tue-nhan-tao': 'Artificial Intelligence (AI)',
  'tri-tue-nhan-tao-ai': 'Artificial Intelligence (AI)',
  'kinh-doanh-startup': 'Business & Startup',
  'tai-chinh-ca-nhan': 'Personal Finance',
};

const TAG_EN_MAP: Record<string, string> = {
  'cong-nghe': 'Technology',
  ai: 'AI',
  'ai-llm': 'AI & LLM',
  'nodejs-nestjs': 'Node.js & NestJS',
  'database-sql': 'Database & SQL',
  'frontend-ui': 'Frontend & UI',
  'cloud-devops': 'Cloud & DevOps',
  'bao-mat': 'Security',
  'kiem-duyet-noi-dung': 'Content Moderation',
  'san-pham': 'Product',
  'khoi-nghiep': 'Startups',
  'kinh-te-vi-mo': 'Macroeconomics',
  'an-sinh-xa-hoi': 'Society & Welfare',
  'su-nghiep-hoc-tap': 'Career & Study',
};

@Component({
  selector: 'app-post-editor',
  imports: [RouterLink, FormsModule, TranslatePipe],
  template: `
    <div class="max-w-4xl mx-auto w-full space-y-6 py-2">
      <!-- Top Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div class="flex items-center space-x-3">
          <a routerLink="/my-posts" class="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-borderDark transition" title="Quay lại">
            <i class="fa-solid fa-arrow-left"></i>
          </a>
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-white tracking-tight">
              @if (editingPostData()) {
                Chỉnh sửa: {{ editingPostData().title }}
              } @else {
                {{ 'editor.new_post_title' | t:'Soạn bài viết mới' }}
              }
            </h1>
            <p class="text-xs text-gray-400">
              @if (editingPostData()) {
                Trạng thái: <span class="uppercase font-bold text-substackOrange">{{ editingPostData().status }}</span>
              } @else {
                {{ 'editor.status_unsaved' | t:'Trạng thái hiện tại: Chưa lưu' }}
              }
            </p>
          </div>
        </div>

        <div class="flex items-center flex-wrap gap-2">
          <button type="button" (click)="saveLocalDraft(true)" class="bg-darkBg hover:bg-cardBg border border-borderDark text-gray-300 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center space-x-1.5">
            <i class="fa-regular fa-bookmark"></i>
            <span>{{ 'editor.save_local_draft' | t:'Lưu nháp máy' }}</span>
          </button>
          <button type="button" [disabled]="saving()" (click)="savePost('draft')" class="bg-cardBg hover:bg-borderDark border border-borderDark disabled:opacity-50 text-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center space-x-1.5">
            <i class="fa-regular fa-floppy-disk"></i>
            <span>{{ 'editor.save_draft' | t:'Lưu nháp' }}</span>
          </button>
          <button type="button" [disabled]="saving()" (click)="savePost('pending')" class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center space-x-1.5">
            <i class="fa-solid fa-paper-plane"></i>
            <span>{{ editingPostData()?.status === 'rejected' ? ('editor.resubmit_review' | t:'Gửi duyệt lại') : ('editor.submit_review' | t:'Gửi duyệt bài') }}</span>
          </button>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-3 bg-sidebarBg border border-borderDark rounded-2xl p-1.5 text-xs">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" (click)="switchPageTab('write')" class="px-4 py-2 rounded-xl transition flex items-center space-x-1.5" [class]="pageTab() === 'write' ? 'bg-substackOrange text-white font-semibold' : 'text-gray-300 hover:bg-cardBg hover:text-white font-medium'">
            <i class="fa-solid fa-pen-nib"></i><span>{{ 'editor.tab_write' | t:'Soạn thảo' }}</span>
          </button>
          <button type="button" (click)="switchPageTab('preview')" class="px-4 py-2 rounded-xl transition flex items-center space-x-1.5" [class]="pageTab() === 'preview' ? 'bg-substackOrange text-white font-semibold' : 'text-gray-300 hover:bg-cardBg hover:text-white font-medium'">
            <i class="fa-regular fa-eye"></i><span>{{ 'editor.tab_preview' | t:'Xem trước bài' }}</span>
          </button>
          <button type="button" (click)="switchPageTab('drafts')" class="px-4 py-2 rounded-xl transition flex items-center space-x-1.5" [class]="pageTab() === 'drafts' ? 'bg-substackOrange text-white font-semibold' : 'text-gray-300 hover:bg-cardBg hover:text-white font-medium'">
            <i class="fa-regular fa-folder-open"></i><span>{{ 'editor.tab_drafts' | t:'Bản nháp' }}</span>
            <span class="bg-darkBg border border-borderDark text-[10px] px-1.5 py-0.5 rounded-full tabular-nums">{{ localDrafts().length }}</span>
          </button>
        </div>
        <div class="px-3 text-[11px] text-gray-400 tabular-nums">
          {{ wordStats().words }} từ • ~{{ wordStats().minutes }} phút đọc
        </div>
      </div>

      <!-- Banner bị từ chối -->
      @if (editingPostData()?.status === 'rejected') {
        <div class="p-4 bg-rose-950/50 border border-rose-500/50 rounded-2xl space-y-2 text-xs">
          <div class="flex items-center space-x-2 text-rose-400 font-bold">
            <i class="fa-solid fa-circle-exclamation text-base"></i>
            <span>{{ 'editor.rejected_banner_title' | t:'Bài viết này đã bị Ban quản trị từ chối phê duyệt' }}</span>
          </div>
          <p class="text-gray-200 leading-relaxed italic bg-darkBg/60 p-3 rounded-xl border border-rose-900/30">
            {{ editingPostData().rejection_reason || editingPostData().reject_reason || 'Bài viết bị từ chối kiểm duyệt.' }}
          </p>
          <p class="text-rose-300">Vui lòng điều chỉnh lại tiêu đề, nội dung hoặc gỡ bỏ các yếu tố vi phạm trước khi bấm "Gửi duyệt lại".</p>
        </div>
      }

      <!-- TAB 1: SOẠN THẢO -->
      @if (pageTab() === 'write') {
        <div class="space-y-5">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">{{ 'editor.title_label' | t:'Tiêu đề bài viết *' }}</label>
            <input
              type="text"
              [(ngModel)]="title"
              (ngModelChange)="onTitleChange($event)"
              placeholder="Nhập tiêu đề ấn tượng và rõ nghĩa..."
              class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl px-4 py-3.5 text-base sm:text-lg font-bold text-white placeholder-gray-500 focus:outline-none shadow transition"
            />
          </div>

          <div class="flex items-center space-x-2 text-xs text-gray-400 bg-sidebarBg p-2.5 rounded-xl border border-borderDark">
            <span class="font-mono text-gray-500">Slug:</span>
            <span class="text-gray-500">/</span>
            <input type="text" [(ngModel)]="slug" placeholder="duong-dan-bai-viet" class="flex-1 bg-transparent border-none text-substackOrange font-mono text-xs focus:outline-none" />
            <button type="button" (click)="slug = generateSlug(title)" class="text-gray-400 hover:text-white text-xs" title="Tạo lại từ tiêu đề">
              <i class="fa-solid fa-rotate"></i>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
            <div>
              <label class="block text-gray-400 font-semibold mb-1">Ngôn ngữ bài viết *</label>
              <select [(ngModel)]="selectedLanguageId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                @for (l of languages(); track l.id) {
                  <option [value]="l.id + ''">{{ getLanguageLabel(l) }}</option>
                }
              </select>
            </div>

            <div>
              <label class="block text-gray-400 font-semibold mb-1">Chuyên mục *</label>
              <select [(ngModel)]="selectedCategorySlug" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                @for (c of categories(); track c.id) {
                  <option [value]="c.slug || (c.id + '')">{{ getCategoryLabel(c) }}</option>
                }
              </select>
            </div>

            <div>
              <label class="block text-gray-400 font-semibold mb-1">Kênh xuất bản (Publication)</label>
              <select [(ngModel)]="selectedPublicationId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                <option value="">{{ i18n.currentLang() === 'en' ? 'None (Default)' : 'Không (Mặc định)' }}</option>
                @for (p of publications(); track p.id) {
                  <option [value]="p.id + ''">{{ p.name }}{{ p.slug ? ' (/' + p.slug + ')' : '' }}</option>
                }
              </select>
            </div>
          </div>

          <!-- Tags -->
          <div class="bg-sidebarBg p-4 rounded-2xl border border-borderDark space-y-2">
            <label class="block text-xs font-bold uppercase tracking-wider text-gray-400">Gắn thẻ chủ đề (chọn nhiều)</label>
            <div class="flex flex-wrap gap-2 text-xs">
              @for (t of tags(); track t.id) {
                <label class="flex items-center space-x-1.5 px-3 py-1.5 bg-cardBg border border-borderDark rounded-xl cursor-pointer hover:border-substackOrange transition">
                  <input type="checkbox" [checked]="selectedTagIds().includes(t.id)" (change)="toggleTag(t.id, $any($event.target).checked)" class="rounded text-substackOrange bg-darkBg border-borderDark" />
                  <span class="text-gray-300"># {{ getTagLabel(t) }}</span>
                </label>
              } @empty {
                <span class="text-xs text-gray-500">Không có thẻ chủ đề nào.</span>
              }
            </div>
          </div>

          <!-- Khung soạn thảo WYSIWYG -->
          <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-md">
            <div class="flex items-center justify-between border-b border-borderDark p-2 bg-cardBg/60 text-xs flex-wrap gap-2">
              <div class="flex items-center space-x-1 flex-wrap">
                <button type="button" (click)="insertTag('<b>', '</b>')" class="p-1.5 px-2.5 hover:bg-borderDark rounded text-gray-300 font-bold" title="In đậm">B</button>
                <button type="button" (click)="insertTag('<i>', '</i>')" class="p-1.5 px-2.5 hover:bg-borderDark rounded text-gray-300 italic font-serif" title="In nghiêng">I</button>
                <span class="text-gray-600">|</span>
                <button type="button" (click)="insertTag('<h3>', '</h3>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300 font-bold" title="Tiêu đề H3">H3</button>
                <button type="button" (click)="insertTag('<blockquote>', '</blockquote>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300" title="Trích dẫn"><i class="fa-solid fa-quote-left"></i></button>
                <button type="button" (click)="insertTag('<code>', '</code>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300 font-mono" title="Mã code">&lt;/&gt;</button>
                <button type="button" (click)="insertTag('<p>', '</p>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300" title="Đoạn văn">P</button>
                <span class="text-gray-600">|</span>
                <button type="button" (click)="insertImagePrompt()" class="p-1.5 px-2.5 hover:bg-borderDark rounded text-substackOrange font-semibold flex items-center space-x-1" title="Chèn ảnh từ URL">
                  <i class="fa-regular fa-image"></i>
                  <span>Chèn ảnh</span>
                </button>
              </div>

              <div class="flex space-x-1 bg-darkBg p-0.5 rounded-lg border border-borderDark">
                <button type="button" (click)="switchEditorMode('edit')" class="px-3 py-1 rounded-md font-medium transition" [class]="editorMode() === 'edit' ? 'bg-substackOrange text-white' : 'text-gray-400 hover:text-white'">
                  <i class="fa-solid fa-pen mr-1"></i> Soạn thảo
                </button>
                <button type="button" (click)="switchEditorMode('preview')" class="px-3 py-1 rounded-md font-medium transition" [class]="editorMode() === 'preview' ? 'bg-substackOrange text-white' : 'text-gray-400 hover:text-white'">
                  <i class="fa-regular fa-eye mr-1"></i> Xem trước
                </button>
              </div>
            </div>

            @if (editorMode() === 'edit') {
              <div class="p-4">
                <div
                  #editorDiv
                  contenteditable="true"
                  (input)="onEditorInput()"
                  (paste)="onEditorPaste($event)"
                  data-placeholder="Viết nội dung bài viết hoặc dán trực tiếp từ VnExpress / Kenh14 (tự giữ in đậm, chia đoạn và ảnh)..."
                  class="w-full min-h-[340px] max-h-[680px] overflow-y-auto bg-transparent border-none text-sm text-gray-200 focus:outline-none leading-relaxed font-sans article-body
                         empty:before:content-[attr(data-placeholder)] empty:before:text-gray-500 empty:before:pointer-events-none
                         [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-white [&_h1]:mt-5 [&_h1]:mb-2
                         [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-4 [&_h2]:mb-2
                         [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-white [&_h3]:mt-4 [&_h3]:mb-2
                         [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-white [&_h4]:mt-3 [&_h4]:mb-1.5
                         [&_p]:mb-3 [&_p]:leading-7
                         [&_b]:text-white [&_b]:font-bold
                         [&_strong]:text-white [&_strong]:font-bold
                         [&_i]:italic [&_em]:italic
                         [&_blockquote]:border-l-4 [&_blockquote]:border-substackOrange [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-300 [&_blockquote]:my-3
                         [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6
                         [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-3
                         [&_table]:block [&_table]:overflow-x-auto"
                ></div>
              </div>
            } @else {
              <div class="p-6 min-h-[300px] bg-darkBg/50 article-body">
                <div
                  class="text-gray-200 leading-relaxed space-y-4
                         [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-white [&_h1]:mt-6 [&_h1]:mb-3
                         [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-5 [&_h2]:mb-2
                         [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-white [&_h3]:mt-4 [&_h3]:mb-2
                         [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-white [&_h4]:mt-3 [&_h4]:mb-1.5
                         [&_p]:mb-4 [&_p]:leading-7
                         [&_b]:text-white [&_b]:font-bold
                         [&_strong]:text-white [&_strong]:font-bold
                         [&_i]:italic [&_em]:italic
                         [&_blockquote]:border-l-4 [&_blockquote]:border-substackOrange [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-300 [&_blockquote]:my-4
                         [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6
                         [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-4
                         [&_table]:block [&_table]:overflow-x-auto"
                  [innerHTML]="previewSafeHtml()"
                ></div>
              </div>
            }
          </div>
        </div>
      }

      <!-- TAB 2: XEM TRƯỚC TOÀN BÀI -->
      @if (pageTab() === 'preview') {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div class="flex items-center justify-between border-b border-borderDark pb-3 text-xs text-gray-400">
            <span class="font-semibold text-substackOrange uppercase tracking-wider">Bản xem trước bài viết</span>
            <button type="button" (click)="switchPageTab('write')" class="text-gray-300 hover:text-white underline">Quay lại soạn thảo</button>
          </div>
          <div class="space-y-4">
            <div class="space-y-2">
              @if (currentCategoryLabel()) {
                <span class="inline-block bg-substackOrange/15 border border-substackOrange/40 text-substackOrange text-[11px] font-semibold px-2.5 py-0.5 rounded-full">{{ currentCategoryLabel() }}</span>
              }
              <h2 class="text-2xl sm:text-3xl font-extrabold text-white leading-snug">{{ title.trim() || 'Bài viết chưa có tiêu đề' }}</h2>
              <div class="flex items-center space-x-2 text-xs text-gray-400">
                <span>{{ auth.currentUser()?.display_name || 'Tác giả' }}</span>
                <span>•</span>
                <span class="font-mono text-gray-500">/{{ slug.trim() || 'duong-dan-bai-viet' }}</span>
              </div>
            </div>
            <div
              class="article-body text-gray-200 leading-relaxed space-y-4
                     [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-white [&_h1]:mt-6 [&_h1]:mb-3
                     [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-5 [&_h2]:mb-2
                     [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-white [&_h3]:mt-4 [&_h3]:mb-2
                     [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-white [&_h4]:mt-3 [&_h4]:mb-1.5
                     [&_p]:mb-4 [&_p]:leading-7
                     [&_b]:text-white [&_b]:font-bold
                     [&_strong]:text-white [&_strong]:font-bold
                     [&_i]:italic [&_em]:italic
                     [&_blockquote]:border-l-4 [&_blockquote]:border-substackOrange [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-300 [&_blockquote]:my-4
                     [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6
                     [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-4
                     [&_table]:block [&_table]:overflow-x-auto"
              [innerHTML]="previewSafeHtml()"
            ></div>
            @if (chosenTags().length > 0) {
              <div class="flex flex-wrap gap-2 pt-3 border-t border-borderDark">
                @for (t of chosenTags(); track t.id) {
                  <span class="px-3 py-1 rounded-full text-xs font-semibold bg-cardBg text-substackOrange border border-borderDark">#{{ getTagLabel(t) }}</span>
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- TAB 3: BẢN NHÁP LƯU MÁY -->
      @if (pageTab() === 'drafts') {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-4 shadow-sm">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div>
              <h2 class="text-sm font-bold text-white">Bản nháp lưu trên trình duyệt</h2>
              <p class="text-xs text-gray-400">Dùng để khôi phục nhanh nếu bạn chưa muốn gửi lên máy chủ.</p>
            </div>
            <button type="button" (click)="saveLocalDraft(true)" class="bg-cardBg hover:bg-borderDark border border-borderDark text-xs text-white px-3 py-1.5 rounded-xl transition">+ Lưu bản hiện tại</button>
          </div>
          <div class="space-y-3 text-xs">
            @for (d of localDrafts(); track d.id) {
              <div class="bg-darkBg border border-borderDark rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="font-bold text-white truncate">{{ d.title }}</p>
                  <p class="text-[11px] text-gray-500">Cập nhật: {{ formatDate(d.updated_at) }}</p>
                </div>
                <div class="flex items-center gap-2 flex-shrink-0">
                  <button type="button" (click)="loadLocalDraft(d)" class="px-3 py-1.5 rounded-lg bg-substackOrange text-white font-semibold hover:bg-substackOrangeHover">Mở</button>
                  <button type="button" (click)="deleteLocalDraft(d.id)" class="px-2.5 py-1.5 rounded-lg bg-cardBg border border-borderDark text-rose-400 hover:bg-borderDark">Xóa</button>
                </div>
              </div>
            } @empty {
              <p class="text-gray-500 py-4 text-center">Chưa có bản nháp nào trên trình duyệt.</p>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class PostEditorComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  private readonly postsService = inject(PostsService);
  private readonly toast = inject(ToastService);
  private readonly sanitize = inject(SanitizeService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');
  private readonly apiBase = `${this.apiOrigin}/api`;
  private readonly localDraftsKey = 'substack_editor_local_drafts_v1';
  private readonly editorRef = viewChild<ElementRef<HTMLDivElement>>('editorDiv');

  pageTab = signal<'write' | 'preview' | 'drafts'>('write');
  editorMode = signal<'edit' | 'preview'>('edit');
  saving = signal(false);

  editingPostId: string | null = null;
  editingPostData = signal<any>(null);

  languages = signal<any[]>([]);
  categories = signal<any[]>([]);
  tags = signal<{ id: number; name: string; name_vi?: string; name_en?: string; slug: string }[]>([]);
  publications = signal<any[]>([]);
  selectedTagIds = signal<number[]>([]);
  localDrafts = signal<LocalDraft[]>([]);

  title = '';
  slug = '';
  selectedLanguageId = '';
  selectedCategorySlug = '';
  selectedPublicationId = '';
  contentValue = '';
  contentSignal = signal('');

  wordStats = computed(() => {
    const plain = this.contentSignal().replace(/<[^>]*>?/gm, ' ').trim();
    const words = plain ? plain.split(/\s+/).length : 0;
    return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
  });

  previewSafeHtml = computed<SafeHtml>(() => {
    const raw = this.contentSignal().trim();
    if (!raw) return this.sanitize.toSafeHtml('<p>Chưa có nội dung xem trước.</p>');
    const hasHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
    const prepared = hasHtml
      ? raw
      : `<p>${raw
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n{2,}/g, '</p><p>')
          .replace(/\n/g, '<br />')}</p>`;
    return this.sanitize.toSafeHtml(prepared);
  });

  chosenTags = computed(() => {
    const chosen = new Set(this.selectedTagIds());
    return this.tags().filter((t) => chosen.has(t.id));
  });

  ngOnInit(): void {
    this.localDrafts.set(this.readLocalDrafts());
    this.initData();
  }

  private async initData(): Promise<void> {
    await Promise.all([
      this.loadLanguages(),
      this.loadCategories(),
      this.loadTags(),
      this.loadPublications(),
    ]);
    await this.checkEditMode();
  }

  switchPageTab(tab: 'write' | 'preview' | 'drafts'): void {
    this.pageTab.set(tab);
    if (tab === 'write' && this.editorMode() === 'edit') {
      this.syncContentToEditor(this.contentValue);
    }
  }

  switchEditorMode(mode: 'edit' | 'preview'): void {
    this.editorMode.set(mode);
    if (mode === 'edit') {
      this.syncContentToEditor(this.contentValue);
    }
  }

  onEditorInput(): void {
    const html = this.editorRef()?.nativeElement.innerHTML ?? '';
    this.contentValue = html;
    this.contentSignal.set(html);
  }

  private syncContentToEditor(html: string): void {
    setTimeout(() => {
      const el = this.editorRef()?.nativeElement;
      if (el) el.innerHTML = html || '';
    });
  }

  private async fetchListWithFallback(urls: string[]): Promise<any[]> {
    for (const url of urls) {
      try {
        const json = await firstValueFrom(this.http.get<any>(url));
        const rows = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
        if (rows.length > 0) return rows;
      } catch {}
    }
    return [];
  }

  private async loadLanguages(): Promise<void> {
    const rows = await this.fetchListWithFallback([`${this.apiBase}/languages`, `${this.apiOrigin}/languages`]);
    const list = (rows.length > 0 ? rows : FALLBACK_LANGUAGES).filter((l) => l.is_active !== false);
    this.languages.set(list);
    if (!this.editingPostId) {
      const uiLang = this.i18n.currentLang().slice(0, 2);
      const matched = list.find((l) => String(l.code || '').toLowerCase() === uiLang) || list[0];
      if (matched) this.selectedLanguageId = String(matched.id);
    }
  }

  private async loadCategories(): Promise<void> {
    const rows = await this.fetchListWithFallback([`${this.apiBase}/categories`, `${this.apiOrigin}/categories`]);
    const list = rows.filter((c) => c.is_active !== false && c.is_active !== 0);
    this.categories.set(list);
    if (!this.selectedCategorySlug && list[0]) {
      this.selectedCategorySlug = String(list[0].slug || list[0].id);
    }
  }

  private async loadTags(): Promise<void> {
    const rows = await this.fetchListWithFallback([`${this.apiBase}/tags`, `${this.apiOrigin}/tags`]);
    this.tags.set(
      rows
        .map((t) => ({
          id: Number(t.id),
          name: String(t.name || t.slug || ''),
          name_vi: t.name_vi || undefined,
          name_en: t.name_en || undefined,
          slug: String(t.slug || ''),
        }))
        .filter((t) => Number.isInteger(t.id) && t.id > 0 && t.name)
    );
  }

  private async loadPublications(): Promise<void> {
    const me = this.auth.currentUser();
    if (!me) return;
    try {
      const json = await firstValueFrom(this.http.get<any>(`${this.apiBase}/publications`));
      const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      this.publications.set(rows.filter((p: any) => !p.owner_id || String(p.owner_id) === String(me.id)));
    } catch {}
  }

  private async checkEditMode(): Promise<void> {
    const idParam = this.route.snapshot.queryParamMap.get('id');
    if (!idParam) return;
    this.editingPostId = idParam;

    try {
      const res = await firstValueFrom(this.postsService.getMine());
      const rows: any[] = res?.success && Array.isArray(res.data) ? res.data : [];
      const post = rows.find((p) => String(p.id) === String(idParam));
      if (!post) return;

      this.editingPostData.set(post);
      this.title = post.title || '';
      this.slug = post.slug || '';
      this.contentValue = post.content_html ?? post.content ?? '';
      this.contentSignal.set(this.contentValue);
      this.syncContentToEditor(this.contentValue);
      if (post.language_id) this.selectedLanguageId = String(post.language_id);
      if (post.category?.slug || post.category_slug) {
        this.selectedCategorySlug = String(post.category?.slug || post.category_slug);
      } else if (post.category_id) {
        const match = this.categories().find((c) => Number(c.id) === Number(post.category_id));
        if (match) this.selectedCategorySlug = String(match.slug || match.id);
      }
      this.selectedPublicationId = post.publication_id ? String(post.publication_id) : '';
      this.selectedTagIds.set(
        Array.isArray(post.tags)
          ? post.tags.map((t: any) => Number(typeof t === 'object' ? t.id : t)).filter((n: number) => Number.isInteger(n) && n > 0)
          : []
      );
    } catch {}
  }

  onTitleChange(val: string): void {
    if (!this.editingPostId) this.slug = this.generateSlug(val);
  }

  generateSlug(text: string): string {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  toggleTag(tagId: number, checked: boolean): void {
    this.selectedTagIds.update((list) =>
      checked ? (list.includes(tagId) ? list : [...list, tagId]) : list.filter((id) => id !== tagId)
    );
  }

  onEditorPaste(event: ClipboardEvent): void {
    const html = event.clipboardData?.getData('text/html');
    if (!html) return;

    const cleaned = this.cleanPastedHtml(html);
    if (!cleaned) return;

    event.preventDefault();
    document.execCommand('insertHTML', false, cleaned);
    this.onEditorInput();
    this.toast.show('Đã giữ nguyên định dạng và ảnh từ nội dung vừa dán.', 'success');
  }

  private cleanPastedHtml(rawHtml: string): string {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    doc
      .querySelectorAll('script, style, meta, link, noscript, iframe, svg')
      .forEach((el) => el.remove());

    const allowedTags = new Set([
      'P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U',
      'H1', 'H2', 'H3', 'H4',
      'UL', 'OL', 'LI',
      'BLOCKQUOTE', 'CODE', 'PRE',
      'FIGURE', 'FIGCAPTION', 'IMG', 'A',
    ]);

    const walk = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.textContent || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return '';

      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();

      if (tag === 'IMG') {
        const src = el.getAttribute('data-src') || el.getAttribute('src') || '';
        if (!src || src.startsWith('data:image/gif')) return '';
        const alt = (el.getAttribute('alt') || 'Ảnh minh họa').replace(/"/g, '&quot;');
        return `<img src="${src.replace(/"/g, '&quot;')}" alt="${alt}" referrerpolicy="no-referrer" loading="lazy" style="max-width:100%;height:auto;border-radius:12px;" />`;
      }

      if (tag === 'BR') return '<br />';

      const inner = Array.from(el.childNodes).map(walk).join('');
      if (!inner.trim()) return '';

      if (!allowedTags.has(tag)) {
        if (['DIV', 'SECTION', 'ARTICLE', 'HEADER'].includes(tag)) {
          return `<p>${inner.trim()}</p>`;
        }
        return inner;
      }

      const lower = tag.toLowerCase();
      if (lower === 'a') {
        const href = el.getAttribute('href') || '';
        return href
          ? `<a href="${href.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${inner}</a>`
          : inner;
      }
      return `<${lower}>${inner}</${lower}>`;
    };

    return Array.from(doc.body.childNodes).map(walk).join('').trim();
  }

  insertTag(open: string, _close: string): void {
    const el = this.editorRef()?.nativeElement;
    if (!el) return;
    el.focus();

    if (open === '<b>') document.execCommand('bold');
    else if (open === '<i>') document.execCommand('italic');
    else if (open === '<h3>') document.execCommand('formatBlock', false, 'h3');
    else if (open === '<blockquote>') document.execCommand('formatBlock', false, 'blockquote');
    else if (open === '<p>') document.execCommand('formatBlock', false, 'p');
    else if (open === '<code>') {
      const sel = window.getSelection()?.toString() || 'code';
      document.execCommand('insertHTML', false, `<code>${sel}</code>`);
    }
    this.onEditorInput();
  }

  insertImagePrompt(): void {
    const url = window.prompt('Dán URL ảnh cần chèn (https://...):');
    if (!url || !url.trim()) return;
    const safeUrl = url.trim().replace(/"/g, '&quot;');
    const el = this.editorRef()?.nativeElement;
    el?.focus();
    document.execCommand(
      'insertHTML',
      false,
      `<p><img src="${safeUrl}" alt="Ảnh minh họa" referrerpolicy="no-referrer" loading="lazy" style="max-width:100%;height:auto;border-radius:12px;" /></p>`
    );
    this.onEditorInput();
  }

  private readLocalDrafts(): LocalDraft[] {
    try {
      const raw = JSON.parse(localStorage.getItem(this.localDraftsKey) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  saveLocalDraft(showNotice = false): void {
    if (!this.title.trim() && !this.contentValue.trim()) {
      if (showNotice) this.toast.show('Chưa có nội dung để lưu nháp.', 'warning');
      return;
    }
    const draft: LocalDraft = {
      id: this.editingPostId ? `edit-${this.editingPostId}` : 'new-draft',
      title: this.title.trim() || 'Bản nháp chưa đặt tên',
      slug: this.slug.trim() || this.generateSlug(this.title),
      language_id: this.selectedLanguageId,
      category_slug: this.selectedCategorySlug,
      publication_id: this.selectedPublicationId,
      content_html: this.contentValue.trim(),
      tag_ids: [...this.selectedTagIds()],
      updated_at: new Date().toISOString(),
    };
    const next = [draft, ...this.readLocalDrafts().filter((d) => d.id !== draft.id)].slice(0, 10);
    localStorage.setItem(this.localDraftsKey, JSON.stringify(next));
    this.localDrafts.set(next);
    if (showNotice) this.toast.show('Đã lưu bản nháp trên máy.', 'success');
  }

  loadLocalDraft(draft: LocalDraft): void {
    this.title = draft.title || '';
    this.slug = draft.slug || '';
    if (draft.language_id) this.selectedLanguageId = draft.language_id;
    if (draft.category_slug) this.selectedCategorySlug = draft.category_slug;
    this.selectedPublicationId = draft.publication_id || '';
    this.contentValue = draft.content_html || '';
    this.contentSignal.set(this.contentValue);
    this.selectedTagIds.set(Array.isArray(draft.tag_ids) ? draft.tag_ids.map(Number).filter((n) => n > 0) : []);
    this.switchPageTab('write');
    this.toast.show('Đã khôi phục bản nháp.', 'info');
  }

  deleteLocalDraft(draftId: string): void {
    const next = this.readLocalDrafts().filter((d) => d.id !== draftId);
    localStorage.setItem(this.localDraftsKey, JSON.stringify(next));
    this.localDrafts.set(next);
  }

  async savePost(newStatus: 'draft' | 'pending'): Promise<void> {
    if (!this.title.trim()) {
      this.switchPageTab('write');
      this.toast.show('Vui lòng nhập tiêu đề bài viết.', 'warning');
      return;
    }
    if (!this.contentValue.trim()) {
      this.switchPageTab('write');
      this.toast.show('Vui lòng nhập nội dung bài viết.', 'warning');
      return;
    }

    const langObj = this.languages().find((l) => String(l.id) === this.selectedLanguageId);
    const catObj = this.categories().find((c) => String(c.slug || c.id) === this.selectedCategorySlug);

    const payload = {
      title: this.title.trim(),
      slug: this.slug.trim() || this.generateSlug(this.title),
      content_html: this.contentValue.trim(),
      language_id: langObj ? Number(langObj.id) : null,
      original_language: langObj ? String(langObj.code || '').toLowerCase() : null,
      category_id: catObj ? Number(catObj.id) : null,
      publication_id: this.selectedPublicationId ? Number(this.selectedPublicationId) : null,
      tag_ids: this.selectedTagIds(),
      status: newStatus,
    };

    this.saving.set(true);
    try {
      const res = await firstValueFrom(
        this.editingPostId
          ? this.postsService.updatePost(this.editingPostId, payload)
          : this.postsService.createPost(payload)
      );
      this.toast.show(
        res?.message || (newStatus === 'pending' ? 'Đã gửi bài viết chờ kiểm duyệt.' : 'Đã lưu bản nháp.'),
        'success'
      );
      this.router.navigate(['/my-posts']);
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể lưu bài viết.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  getLanguageLabel(l: any): string {
    const code = String(l.code || '').toLowerCase();
    const isEn = this.i18n.currentLang() === 'en';
    const name = isEn
      ? (l.name_en || (code === 'en' ? 'English' : code === 'vi' ? 'Vietnamese' : l.name || code))
      : (l.name_vi || l.name || (code === 'en' ? 'Tiếng Anh' : code === 'vi' ? 'Tiếng Việt' : code));
    return `${name} (${code.toUpperCase()})`;
  }

  getCategoryLabel(c: any): string {
    if (this.i18n.currentLang() === 'en') {
      if (c.name_en) return String(c.name_en);
      return CATEGORY_EN_MAP[this.generateSlug(c.slug || '')] || CATEGORY_EN_MAP[this.generateSlug(c.name || '')] || c.name;
    }
    return String(c.name_vi || c.name || c.slug || '');
  }

  getTagLabel(t: { name: string; name_vi?: string; name_en?: string; slug: string }): string {
    if (this.i18n.currentLang() === 'en') {
      if (t.name_en) return t.name_en;
      return TAG_EN_MAP[this.generateSlug(t.slug || t.name)] || t.name;
    }
    return t.name_vi || t.name || t.slug;
  }

  currentCategoryLabel(): string {
    const cat = this.categories().find((c) => String(c.slug || c.id) === this.selectedCategorySlug);
    return cat ? this.getCategoryLabel(cat) : '';
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}
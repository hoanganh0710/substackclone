import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ScreenRow {
  index: number;
  title: string;
  file: string;
  route: string;
  queryParams?: Record<string, string>;
  role: string;
  description: string;
  icon: string;
  badgeTone: 'public' | 'blogger' | 'admin';
}

@Component({
  selector: 'app-screens',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="min-h-screen flex flex-col justify-between p-4 sm:p-8 bg-darkBg text-gray-200">
      <div class="max-w-6xl mx-auto w-full space-y-8">
        <header class="bg-sidebarBg border border-borderDark rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-2">
              <div class="inline-flex items-center space-x-2 text-substackOrange bg-substackOrange/10 px-3 py-1 rounded-full text-xs font-bold border border-substackOrange/20">
                <i class="fa-solid fa-layer-group"></i>
                <span>SƠ ĐỒ GIAO DIỆN HỆ THỐNG</span>
              </div>
              <h1 class="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">Mục Lục Giao Diện Màn Hình</h1>
              <p class="text-xs sm:text-sm text-gray-400 max-w-2xl leading-relaxed">
                Danh sách màn hình của dự án Substack Blog đã ánh xạ sang Angular routes.
              </p>
            </div>
            <div class="bg-cardBg border border-borderDark rounded-2xl p-5 text-center min-w-[200px] shadow-lg flex-shrink-0">
              <div class="text-xs text-gray-400 uppercase tracking-wider font-semibold">Tiến độ hoàn thiện</div>
              <div class="text-3xl font-extrabold text-emerald-400 my-1">{{ totalScreens }} / {{ totalScreens }}</div>
              <div class="w-full bg-darkBg h-2 rounded-full overflow-hidden border border-borderDark">
                <div class="bg-emerald-500 h-full w-full"></div>
              </div>
              <div class="text-[11px] text-emerald-400 font-medium mt-1.5 flex items-center justify-center space-x-1">
                <i class="fa-solid fa-circle-check"></i>
                <span>Đã hoàn thành 100%</span>
              </div>
            </div>
          </div>
        </header>

        @for (group of groups; track group.title) {
          <section class="space-y-3">
            <div class="flex items-center space-x-2 text-white font-bold text-base sm:text-lg">
              <span class="w-2.5 h-2.5 rounded-full" [class]="group.dotClass"></span>
              <h2>{{ group.title }}</h2>
              <span class="text-xs text-gray-500 font-normal">({{ group.rows.length }} màn hình)</span>
            </div>

            <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                      <th class="p-3.5 w-12 text-center">#</th>
                      <th class="p-3.5">Màn hình</th>
                      <th class="p-3.5">File gốc</th>
                      <th class="p-3.5">Vai trò</th>
                      <th class="p-3.5">Mô tả tóm tắt</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-borderDark">
                    @for (row of group.rows; track row.index) {
                      <tr class="hover:bg-cardBg/40 transition">
                        <td class="p-3.5 text-center font-bold text-gray-500">{{ row.index }}</td>
                        <td class="p-3.5">
                          <a [routerLink]="row.route" [queryParams]="row.queryParams || null" class="font-bold text-white hover:text-substackOrange transition flex items-center space-x-2">
                            <i [class]="row.icon"></i>
                            <span>{{ row.title }}</span>
                          </a>
                        </td>
                        <td class="p-3.5 font-mono text-gray-400">{{ row.file }}</td>
                        <td class="p-3.5">
                          <span
                            class="px-2 py-0.5 rounded border font-medium"
                            [class.bg-darkBg]="row.badgeTone === 'public'"
                            [class.border-borderDark]="row.badgeTone === 'public'"
                            [class.text-emerald-400]="row.badgeTone === 'public'"
                            [class.bg-substackOrange/20]="row.badgeTone === 'blogger'"
                            [class.border-substackOrange/40]="row.badgeTone === 'blogger'"
                            [class.text-substackOrange]="row.badgeTone === 'blogger'"
                            [class.bg-rose-950/60]="row.badgeTone === 'admin'"
                            [class.border-rose-500/40]="row.badgeTone === 'admin'"
                            [class.text-rose-400]="row.badgeTone === 'admin'"
                          >
                            {{ row.role }}
                          </span>
                        </td>
                        <td class="p-3.5 text-gray-300">{{ row.description }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        }
      </div>

      <footer class="max-w-6xl mx-auto w-full text-center text-xs text-gray-500 pt-8 pb-4">
        Substack Clone © 2026.
      </footer>
    </div>
  `,
})
export class ScreensComponent {
  readonly groups: Array<{ title: string; dotClass: string; rows: ScreenRow[] }> = [
    {
      title: '1. Nhóm Public & Tài khoản (Độc giả & Khách)',
      dotClass: 'bg-substackOrange',
      rows: [
        { index: 1, title: 'Trang chủ Substack', file: 'index.html', route: '/', role: 'Tất cả vai trò', description: 'Danh sách bài published theo ngôn ngữ, lọc theo thẻ, phân trang.', icon: 'fa-solid fa-house text-substackOrange', badgeTone: 'public' },
        { index: 2, title: 'Chi tiết bài viết', file: 'post-detail.html', route: '/post-detail', queryParams: { slug: 'kien-truc-he-thong-phan-tan-hien-dai' }, role: 'Tất cả vai trò', description: 'Chi tiết bài, theo dõi tác giả, cảm xúc, báo cáo, bình luận cây.', icon: 'fa-regular fa-file-lines text-substackOrange', badgeTone: 'public' },
        { index: 3, title: 'Tìm kiếm & Khám phá', file: 'search.html', route: '/search', role: 'Tất cả vai trò', description: 'Tìm theo từ khóa, chip tag, danh mục, sắp xếp.', icon: 'fa-solid fa-magnifying-glass text-substackOrange', badgeTone: 'public' },
        { index: 4, title: 'Xu hướng theo lĩnh vực', file: 'tag.html', route: '/tag', queryParams: { slug: 'trending' }, role: 'Tất cả vai trò', description: 'Bảng xếp hạng theo lượt xem, lọc theo lĩnh vực.', icon: 'fa-solid fa-hashtag text-substackOrange', badgeTone: 'public' },
        { index: 5, title: 'Đăng nhập', file: 'login.html', route: '/login', role: 'Guest & Người dùng', description: 'Email, mật khẩu, hiện/ẩn mật khẩu, xử lý lỗi & ban.', icon: 'fa-solid fa-arrow-right-to-bracket text-substackOrange', badgeTone: 'public' },
        { index: 6, title: 'Đăng ký', file: 'register.html', route: '/register', role: 'Guest', description: 'Đăng ký tài khoản, đo độ mạnh mật khẩu, điều hướng onboarding.', icon: 'fa-solid fa-user-plus text-substackOrange', badgeTone: 'public' },
        { index: 7, title: 'Thiết lập ban đầu', file: 'onboarding.html', route: '/onboarding', role: 'Người dùng mới', description: 'Chọn chủ đề, xác nhận email, cập nhật hồ sơ.', icon: 'fa-solid fa-compass text-substackOrange', badgeTone: 'public' },
        { index: 8, title: 'Hồ sơ cá nhân', file: 'profile.html', route: '/profile', role: 'Tất cả vai trò', description: 'Hồ sơ theo handle, tab Bài viết/Ghi chú, sửa hồ sơ.', icon: 'fa-regular fa-user text-substackOrange', badgeTone: 'public' },
        { index: 9, title: 'Không tìm thấy trang (404)', file: '404.html', route: '/404', role: 'Tất cả vai trò', description: 'Giao diện lỗi chuẩn.', icon: 'fa-solid fa-triangle-exclamation text-substackOrange', badgeTone: 'public' },
      ],
    },
    {
      title: '2. Nhóm Tác Giả & Sáng Tạo Nội Dung (Blogger)',
      dotClass: 'bg-substackOrange',
      rows: [
        { index: 10, title: 'Bài viết của tôi', file: 'my-posts.html', route: '/my-posts', role: 'Blogger, Admin', description: 'Quản lý bài viết theo trạng thái, xem lý do từ chối.', icon: 'fa-regular fa-newspaper text-substackOrange', badgeTone: 'blogger' },
        { index: 11, title: 'Trình soạn thảo bài viết', file: 'post-editor.html', route: '/post-editor', queryParams: { new: 'true' }, role: 'Blogger, Admin', description: 'Tạo/sửa bài viết, lưu nháp, xem trước, gửi duyệt.', icon: 'fa-solid fa-pen-to-square text-substackOrange', badgeTone: 'blogger' },
        { index: 12, title: 'Ghi chú của tôi', file: 'my-notes.html', route: '/my-notes', role: 'Blogger, Admin', description: 'Đăng, sửa, xóa ghi chú cá nhân.', icon: 'fa-regular fa-note-sticky text-substackOrange', badgeTone: 'blogger' },
      ],
    },
    {
      title: '3. Nhóm Quản Trị Hệ Thống (Admin)',
      dotClass: 'bg-rose-500',
      rows: [
        { index: 13, title: 'Duyệt bài viết', file: 'admin/post-review.html', route: '/admin/post-review', role: 'Chỉ Admin', description: 'Hàng đợi bài pending, duyệt/từ chối.', icon: 'fa-solid fa-list-check text-rose-400', badgeTone: 'admin' },
        { index: 14, title: 'Xử lý báo cáo vi phạm', file: 'admin/reports.html', route: '/admin/reports', role: 'Chỉ Admin', description: 'Lọc báo cáo và xử lý vi phạm.', icon: 'fa-solid fa-flag text-rose-400', badgeTone: 'admin' },
        { index: 15, title: 'Quản lý người dùng', file: 'admin/users.html', route: '/admin/users', role: 'Chỉ Admin', description: 'Tìm kiếm, phân quyền, ban/unban.', icon: 'fa-solid fa-users-gear text-rose-400', badgeTone: 'admin' },
        { index: 16, title: 'Quản lý ngôn ngữ', file: 'admin/languages.html', route: '/admin/languages', role: 'Chỉ Admin', description: 'Quản lý danh sách ngôn ngữ hệ thống.', icon: 'fa-solid fa-language text-rose-400', badgeTone: 'admin' },
      ],
    },
  ];

  readonly totalScreens = this.groups.reduce((acc, g) => acc + g.rows.length, 0);
}

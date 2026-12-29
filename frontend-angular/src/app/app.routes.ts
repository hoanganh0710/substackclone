import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { roleGuard } from './core/role.guard';
import { AuthLayoutComponent } from './layout/auth-layout.component';
import { MainLayoutComponent } from './layout/main-layout.component';

export const routes: Routes = [
  // Auth & onboarding (không có header / sidebar)
  {
    path: '',
    component: AuthLayoutComponent,
    children: [
      {
        path: 'login',
        title: 'Đăng nhập',
        loadComponent: () =>
          import('./features/auth/login.page').then((m) => m.LoginPage),
      },
      {
        path: 'register',
        title: 'Đăng ký',
        loadComponent: () =>
          import('./features/auth/register.page').then((m) => m.RegisterPage),
      },
      {
        path: 'onboarding',
        title: 'Thiết lập hồ sơ',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/auth/onboarding.page').then((m) => m.OnboardingPage),
      },
    ],
  },

  // Main app shell (có header / sidebar / bottom-nav)
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      // Trang công khai / khám phá
      {
        path: '',
        pathMatch: 'full',
        title: 'Substack - Khám phá',
        loadComponent: () =>
          import('./features/feed/home-feed.page').then((m) => m.HomeFeedPage),
      },
      {
        path: 'search',
        title: 'Tìm kiếm',
        loadComponent: () =>
          import('./features/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'publications',
        title: 'Ấn phẩm',
        loadComponent: () =>
          import('./features/publications/publications.page').then((m) => m.PublicationsPage),
      },
      {
        path: 'tag',
        title: 'Chủ đề',
        loadComponent: () =>
          import('./features/tag/tag.page').then((m) => m.TagPage),
      },
      {
        path: 'post-detail',
        title: 'Chi tiết bài viết',
        loadComponent: () =>
          import('./features/posts/post-detail.page').then((m) => m.PostDetailPage),
      },
      {
        path: 'profile',
        title: 'Hồ sơ',
        loadComponent: () =>
          import('./features/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'screens',
        title: 'Màn hình',
        loadComponent: () =>
          import('./features/screens/screens.page').then((m) => m.ScreensPage),
      },

      // Khu vực tác giả (blogger / admin)
      {
        path: 'my-posts',
        title: 'Bài viết của tôi',
        canActivate: [roleGuard],
        data: { roles: ['blogger', 'admin'] },
        loadComponent: () =>
          import('./features/author/my-posts.page').then((m) => m.MyPostsPage),
      },
      {
        path: 'my-notes',
        title: 'Ghi chú của tôi',
        canActivate: [roleGuard],
        data: { roles: ['blogger', 'admin'] },
        loadComponent: () =>
          import('./features/author/my-notes.page').then((m) => m.MyNotesPage),
      },
      {
        path: 'post-editor',
        title: 'Soạn thảo bài viết',
        canActivate: [roleGuard],
        data: { roles: ['blogger', 'admin'] },
        loadComponent: () =>
          import('./features/author/post-editor.page').then((m) => m.PostEditorPage),
      },

      // Khu vực quản trị (admin)
      {
        path: 'admin',
        title: 'Quản trị',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'post-review' },
          {
            path: 'post-review',
            title: 'Duyệt bài viết',
            loadComponent: () =>
              import('./features/admin/post-review.page').then((m) => m.PostReviewPage),
          },
          {
            path: 'categories',
            title: 'Danh mục',
            loadComponent: () =>
              import('./features/admin/categories.page').then((m) => m.CategoriesPage),
          },
          {
            path: 'reports',
            title: 'Báo cáo vi phạm',
            loadComponent: () =>
              import('./features/admin/reports.page').then((m) => m.ReportsPage),
          },
          {
            path: 'users',
            title: 'Người dùng',
            loadComponent: () =>
              import('./features/admin/users.page').then((m) => m.UsersPage),
          },
          {
            path: 'languages',
            title: 'Ngôn ngữ',
            loadComponent: () =>
              import('./features/admin/languages.page').then((m) => m.LanguagesPage),
          },
        ],
      },

      // Fallback 404
      {
        path: '404',
        title: 'Không tìm thấy trang',
        loadComponent: () =>
          import('./features/errors/not-found.page').then((m) => m.NotFoundPage),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/errors/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];

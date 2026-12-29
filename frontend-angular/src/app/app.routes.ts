import { Routes } from '@angular/router';
import { adminGuard, bloggerGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  // Các trang độc lập không dùng layout
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'onboarding',
    loadComponent: () => import('./features/auth/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: 'access-denied',
    loadComponent: () => import('./features/not-found/access-denied.component').then((m) => m.AccessDeniedComponent),
  },

  // Khu vực Quản trị Admin
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./shared/layouts/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      { path: '', redirectTo: 'post-review', pathMatch: 'full' },
      {
        path: 'post-review',
        loadComponent: () => import('./features/admin/post-review.component').then((m) => m.PostReviewComponent),
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/admin/categories.component').then((m) => m.CategoriesComponent),
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/admin/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/admin/users.component').then((m) => m.UsersComponent),
      },
      {
        path: 'languages',
        loadComponent: () => import('./features/admin/languages.component').then((m) => m.LanguagesComponent),
      },
    ],
  },
  

  // Khu vực người dùng & tác giả
  {
    path: '',
    loadComponent: () => import('./shared/layouts/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/feed/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'search',
        loadComponent: () => import('./features/feed/search.component').then((m) => m.SearchComponent),
      },
      {
        path: 'publications',
        loadComponent: () => import('./features/feed/publications.component').then((m) => m.PublicationsComponent),
      },
      {
        path: 'tag',
        loadComponent: () => import('./features/feed/tag.component').then((m) => m.TagComponent),
      },
      {
        path: 'post/:id',
        loadComponent: () => import('./features/posts/post-detail.component').then((m) => m.PostDetailComponent),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/user/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'my-posts',
        canActivate: [bloggerGuard],
        loadComponent: () => import('./features/posts/my-posts.component').then((m) => m.MyPostsComponent),
      },
      {
        path: 'my-notes',
        canActivate: [bloggerGuard],
        loadComponent: () => import('./features/user/my-notes.component').then((m) => m.MyNotesComponent),
      },
      {
        path: 'post-editor',
        canActivate: [bloggerGuard],
        loadComponent: () => import('./features/posts/post-editor.component').then((m) => m.PostEditorComponent),
      },
      {
        path: '**',
        loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
      },
      {
  path: 'users',
  loadComponent: () => import('./features/admin/users.component').then((m) => m.UsersComponent),
},
    ],
  },
];
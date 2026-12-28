import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UserRow {
  id: number | string;
  handle: string;
  display_name?: string;
  email?: string;
  role_id?: number;
  is_active?: boolean;
}

@Component({
  selector: 'app-users-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight">Quản lý người dùng</h1>
        <p class="text-xs text-gray-400 mt-1">Danh sách tài khoản thành viên trên hệ thống.</p>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-cardBg border-b border-borderDark text-gray-400 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-3">Người dùng</th>
              <th class="px-4 py-3">Email</th>
              <th class="px-4 py-3 text-center">Role ID</th>
              <th class="px-4 py-3 text-center">Trạng thái</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borderDark">
            @for (u of users(); track u.id) {
              <tr>
                <td class="px-4 py-3">
                  <div class="font-bold text-white">{{ u.display_name || u.handle }}</div>
                  <div class="text-[11px] text-gray-400">&#64;{{ u.handle }}</div>
                </td>
                <td class="px-4 py-3 text-gray-300">{{ u.email || '-' }}</td>
                <td class="px-4 py-3 text-center tabular-nums">{{ u.role_id ?? '-' }}</td>
                <td class="px-4 py-3 text-center">
                  <span
                    class="px-2.5 py-1 rounded-full text-[10px] font-bold border"
                    [class]="u.is_active !== false
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                      : 'bg-gray-800 border-borderDark text-gray-400'"
                  >
                    {{ u.is_active !== false ? 'Hoạt động' : 'Đã khóa' }}
                  </span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="px-4 py-8 text-center text-gray-400">Chưa có người dùng nào.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </main>
  `,
})
export class UsersPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${(environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '')}/api`;

  readonly users = signal<UserRow[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: UserRow[] } | UserRow[]>(`${this.apiBase}/users`));
      this.users.set(Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));
    } catch {
      this.users.set([]);
    }
  }
}

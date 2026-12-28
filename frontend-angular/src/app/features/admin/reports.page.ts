import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReportRow {
  id: number | string;
  target_type: string;
  target_id: number | string;
  reason: string;
  status: string;
  created_at?: string;
}

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight">Báo cáo vi phạm</h1>
        <p class="text-xs text-gray-400 mt-1">Theo dõi và xử lý các báo cáo bài viết / bình luận từ người dùng.</p>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-cardBg border-b border-borderDark text-gray-400 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-3">Đối tượng</th>
              <th class="px-4 py-3">Lý do</th>
              <th class="px-4 py-3 text-center">Trạng thái</th>
              <th class="px-4 py-3 text-right">Xử lý</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borderDark">
            @for (r of reports(); track r.id) {
              <tr>
                <td class="px-4 py-3 font-mono text-gray-300">{{ r.target_type }} #{{ r.target_id }}</td>
                <td class="px-4 py-3 text-white">{{ r.reason }}</td>
                <td class="px-4 py-3 text-center uppercase text-[10px] font-bold">{{ r.status }}</td>
                <td class="px-4 py-3 text-right">
                  <button
                    type="button"
                    (click)="resolveReport(r.id)"
                    class="px-3 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 font-semibold"
                  >
                    Đánh dấu xong
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="px-4 py-8 text-center text-gray-400">Chưa có báo cáo vi phạm nào.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </main>
  `,
})
export class ReportsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${(environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '')}/api`;

  readonly reports = signal<ReportRow[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: ReportRow[] } | ReportRow[]>(`${this.apiBase}/reports`));
      this.reports.set(Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));
    } catch {
      this.reports.set([]);
    }
  }

  async resolveReport(id: number | string): Promise<void> {
    try {
      await firstValueFrom(this.http.patch(`${this.apiBase}/reports/${encodeURIComponent(String(id))}`, { status: 'resolved' }));
      this.reports.set(this.reports().map((x: ReportRow) => (x.id === id ? { ...x, status: 'resolved' } : x)));
    } catch {
      // bỏ qua lỗi
    }
  }
}

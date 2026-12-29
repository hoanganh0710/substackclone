import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface FeedQuery {
  feed?: string;
  q?: string;
  seen?: (string | number)[];
  lang?: string;
  strictLang?: boolean;
  categoryIds?: number[];
}

@Injectable({ providedIn: 'root' })
export class PostsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiOrigin.replace(/\/+$/, '')}/api/posts`;

  private getActiveLang(lang?: string): string {
    const raw = lang || localStorage.getItem('lang') || localStorage.getItem('i18n_lang') || 'vi';
    return String(raw).toLowerCase().slice(0, 2);
  }

  getFeed({ feed = 'for_you', q = '', seen = [], lang, strictLang = true, categoryIds }: FeedQuery = {}): Observable<any> {
    let params = new HttpParams()
      .set('lang', this.getActiveLang(lang))
      .set('strict_lang', strictLang ? '1' : '0');
    if (categoryIds && categoryIds.length > 0) params = params.set('categoryIds', categoryIds.join(','));

    if (feed) params = params.set('feed', feed);
    if (q) params = params.set('q', q);
    if (seen.length > 0) params = params.set('seen', seen.join(','));
    
    

    return this.http.get<any>(this.baseUrl, { params });
  }

  

  getPublished({ q = '', lang, strictLang = true }: Omit<FeedQuery, 'feed' | 'seen'> = {}): Observable<any> {
    let params = new HttpParams()
      .set('lang', this.getActiveLang(lang))
      .set('strict_lang', strictLang ? '1' : '0');
    if (q) params = params.set('q', q);

    return this.http.get<any>(this.baseUrl, { params });
  }

  createPost(payload: Record<string, any>): Observable<any> {
    return this.http.post<any>(this.baseUrl, payload);
  }

  updatePost(id: string | number, payload: Record<string, any>): Observable<any> {
    return this.http.patch<any>(`${this.baseUrl}/${id}`, payload);
  }

  deletePost(id: string | number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/${id}`);
  }

  deleteComment(postId: string | number, commentId: string | number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/${postId}/comments/${commentId}`);
  }

  getMine(status = ''): Observable<any> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<any>(`${this.baseUrl}/mine`, { params });
  }

  getAdminReview(status = 'pending'): Observable<any> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<any>(`${this.baseUrl}/admin/review`, { params });
  }

  approvePost(id: string | number): Observable<any> {
    return this.http.patch<any>(`${this.baseUrl}/${id}/approve`, {});
  }

  rejectPost(id: string | number, rejection_reason: string): Observable<any> {
    return this.http.patch<any>(`${this.baseUrl}/${id}/reject`, {
      rejection_reason,
      reject_reason: rejection_reason,
    });
  }
}
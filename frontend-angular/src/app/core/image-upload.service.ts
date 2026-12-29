import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { I18nService } from './i18n.service';

export interface ImageUploadOptions {
  maxSizeMB?: number;
}

export interface UploadedImageResult {
  url: string;
  dataUrl?: string;
}

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const DEFAULT_MAX_MB = 2;

@Injectable({ providedIn: 'root' })
export class ImageUploadService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly apiOrigin = this.resolveApiOrigin();

  private resolveApiOrigin(): string {
    const env = environment as { apiOrigin?: string; apiBaseUrl?: string };
    const raw =
      (env.apiOrigin || '').trim() ||
      (env.apiBaseUrl || '').replace(/\/api\/?$/, '').trim() ||
      'http://localhost:3000';
    return raw.replace(/\/+$/, '');
  }

  validateFile(file: File | null | undefined, options: ImageUploadOptions = {}): void {
    const maxSizeMB = options.maxSizeMB ?? DEFAULT_MAX_MB;
    if (!file) {
      throw new Error(
        this.i18n.t('upload.read_error', {}, 'Không đọc được tệp ảnh, vui lòng thử lại'),
      );
    }

    const typeOk =
      ACCEPTED_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!typeOk) {
      throw new Error(
        this.i18n.t('upload.invalid_type', {}, 'Chỉ chấp nhận ảnh PNG, JPG hoặc WEBP'),
      );
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      throw new Error(
        this.i18n.t(
          'upload.too_large',
          { max: maxSizeMB },
          `Ảnh vượt quá dung lượng tối đa ${maxSizeMB}MB`,
        ),
      );
    }
  }

  readFileAsDataUrl(file: File, options: ImageUploadOptions = {}): Promise<string> {
    this.validateFile(file, options);
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () =>
        reject(
          new Error(
            this.i18n.t('upload.read_error', {}, 'Không đọc được tệp ảnh, vui lòng thử lại'),
          ),
        );
      reader.readAsDataURL(file);
    });
  }

  async uploadImage(
    file: File,
    options: ImageUploadOptions & { endpoint?: string } = {},
  ): Promise<UploadedImageResult> {
    this.validateFile(file, options);
    const dataUrl = await this.readFileAsDataUrl(file, options);
    const formData = new FormData();
    formData.append('file', file);

    const endpoint = options.endpoint || '/api/uploads/image';
    const res = await firstValueFrom(
      this.http.post<{ url?: string; data?: { url?: string } }>(
        `${this.apiOrigin}${endpoint}`,
        formData,
      ),
    );
    const url = res?.url || res?.data?.url || dataUrl;
    return { url, dataUrl };
  }
}

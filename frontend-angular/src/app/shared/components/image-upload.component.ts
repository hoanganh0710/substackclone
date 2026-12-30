import { Component, ElementRef, inject, input, model, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function compressImage(file: File, maxWidth = 1200, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Không xử lý được tệp ảnh, vui lòng thử lại'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      // Ưu tiên webp để nhẹ nhất, fallback sang jpeg
      let dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(dataUrl);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được tệp ảnh, vui lòng thử lại'));
    };

    img.src = objectUrl;
  });
}

export async function readImageFile(
  file: File | undefined | null,
  maxSizeMB = 2,
  maxWidth = 1200,
): Promise<string> {
  if (!file) {
    throw new Error('Không đọc được tệp ảnh, vui lòng thử lại');
  }
  const typeOk =
    ACCEPTED_IMAGE_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!typeOk) {
    throw new Error('Chỉ chấp nhận ảnh PNG, JPG hoặc WEBP');
  }
  if (file.size > maxSizeMB * 1024 * 1024) {
    throw new Error(`Ảnh vượt quá dung lượng tối đa ${maxSizeMB}MB`);
  }

  return compressImage(file, maxWidth, 0.8);
}

@Component({
  selector: 'app-image-upload',
  template: `
    <div class="space-y-2">
      <div
        class="relative border-2 border-borderDark overflow-hidden bg-darkBg flex items-center justify-center text-gray-500 text-2xl"
        [class]="shape() === 'cover' ? 'w-full max-w-md aspect-video rounded-xl' : 'w-24 h-24 rounded-full'"
      >
        @if (value()) {
          <img
            [src]="value()"
            [alt]="i18n.t('upload.preview_alt', undefined, 'Ảnh xem trước')"
            class="w-full h-full object-cover"
          />
        } @else {
          <i [class]="shape() === 'cover' ? 'fa-regular fa-image' : 'fa-regular fa-user'"></i>
        }

        @if (uploading()) {
          <div class="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-1.5 text-white text-xs backdrop-blur-[1px]">
            <i class="fa-solid fa-circle-notch fa-spin text-lg text-substackOrange"></i>
            <span class="text-[11px] font-medium">Đang xử lý...</span>
          </div>
        }
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          [disabled]="uploading()"
          (click)="triggerFileInput()"
          class="bg-cardBg hover:bg-borderDark disabled:opacity-50 disabled:cursor-not-allowed border border-borderDark text-gray-200 text-xs font-semibold px-4 py-2 rounded-xl transition flex items-center space-x-1.5"
        >
          @if (uploading()) {
            <i class="fa-solid fa-circle-notch fa-spin text-substackOrange"></i>
            <span>Đang tải ảnh lên...</span>
          } @else {
            <i class="fa-solid fa-arrow-up-from-bracket"></i>
            <span>{{ i18n.t('upload.choose', undefined, 'Tải ảnh lên') }}</span>
          }
        </button>

        @if (value() && !uploading()) {
          <button
            type="button"
            (click)="clearImage()"
            class="bg-cardBg hover:bg-rose-950/60 border border-borderDark text-gray-400 hover:text-rose-400 text-xs font-semibold px-4 py-2 rounded-xl transition flex items-center space-x-1.5"
          >
            <i class="fa-regular fa-trash-can"></i>
            <span>{{ i18n.t('upload.remove', undefined, 'Xóa ảnh') }}</span>
          </button>
        }
      </div>

      <input
        #fileInput
        type="file"
        accept="image/png,image/jpeg,image/webp"
        [disabled]="uploading()"
        class="hidden"
        (change)="onFileSelected($event)"
      />

      <p class="text-[10px] text-gray-500">
        {{ i18n.t('upload.hint', { max: maxSizeMB() }, 'PNG, JPG hoặc WEBP, tối đa ' + maxSizeMB() + 'MB (tự động nén cho nhanh)') }}
      </p>

      @if (errorMsg()) {
        <p class="text-red-500 text-xs mt-1 flex items-center space-x-1 font-medium" aria-live="polite">
          <i class="fa-solid fa-circle-exclamation text-[11px]"></i>
          <span>{{ errorMsg() }}</span>
        </p>
      } @else if (statusMsg()) {
        <p class="text-emerald-400 text-xs mt-1 flex items-center space-x-1 font-medium" aria-live="polite">
          <i class="fa-solid fa-circle-check text-[11px]"></i>
          <span>{{ statusMsg() }}</span>
        </p>
      }
    </div>
  `,
})
export class ImageUploadComponent {
  readonly i18n = inject(I18nService);

  value = model<string>('');
  shape = input<'circle' | 'cover'>('circle');
  maxSizeMB = input<number>(2);

  uploading = signal(false);
  errorMsg = signal('');
  statusMsg = signal('');
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  triggerFileInput(): void {
    if (this.uploading()) return;
    this.fileInput()?.nativeElement.click();
  }

  async onFileSelected(event: Event): Promise<void> {
    if (this.uploading()) return;

    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    this.errorMsg.set('');
    this.statusMsg.set('');
    this.uploading.set(true);

    try {
      const maxWidth = this.shape() === 'cover' ? 1200 : 512;
      const dataUrl = await readImageFile(file, this.maxSizeMB(), maxWidth);
      this.value.set(dataUrl);
      this.statusMsg.set('Đã tải ảnh lên thành công.');
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Không đọc được tệp ảnh, vui lòng thử lại');
    } finally {
      this.uploading.set(false);
      inputEl.value = '';
    }
  }

  clearImage(): void {
    if (this.uploading()) return;
    this.errorMsg.set('');
    this.statusMsg.set('');
    const el = this.fileInput()?.nativeElement;
    if (el) el.value = '';
    this.value.set('');
  }
}
import { Component, ElementRef, inject, input, model, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function readImageFile(file: File | undefined | null, maxSizeMB = 2): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Không đọc được tệp ảnh, vui lòng thử lại'));
      return;
    }
    const typeOk = ACCEPTED_IMAGE_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!typeOk) {
      reject(new Error('Chỉ chấp nhận ảnh PNG, JPG hoặc WEBP'));
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      reject(new Error(`Ảnh vượt quá dung lượng tối đa ${maxSizeMB}MB`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh, vui lòng thử lại'));
    reader.readAsDataURL(file);
  });
}

@Component({
  selector: 'app-image-upload',
  template: `
    <div class="space-y-2">
      <div
        class="border-2 border-borderDark overflow-hidden bg-darkBg flex items-center justify-center text-gray-500 text-2xl"
        [class]="shape() === 'cover' ? 'w-full max-w-md aspect-video rounded-xl' : 'w-24 h-24 rounded-full'"
      >
        @if (value()) {
          <img [src]="value()" [alt]="i18n.t('upload.preview_alt', undefined, 'Ảnh xem trước')" class="w-full h-full object-cover" />
        } @else {
          <i [class]="shape() === 'cover' ? 'fa-regular fa-image' : 'fa-regular fa-user'"></i>
        }
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          (click)="fileInput.click()"
          class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-4 py-2 rounded-xl transition flex items-center space-x-1.5"
        >
          <i class="fa-solid fa-arrow-up-from-bracket"></i>
          <span>{{ i18n.t('upload.choose', undefined, 'Tải ảnh lên') }}</span>
        </button>

        @if (value()) {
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
        class="hidden"
        (change)="onFileSelected($event)"
      />

      <p class="text-[10px] text-gray-500">
        {{ i18n.t('upload.hint', { max: maxSizeMB() }, 'PNG, JPG hoặc WEBP, tối đa ' + maxSizeMB() + 'MB') }}
      </p>

      @if (errorMsg()) {
        <p class="text-red-500 text-xs mt-1 flex items-center space-x-1 font-medium" aria-live="polite">
          <i class="fa-solid fa-circle-exclamation text-[11px]"></i>
          <span>{{ errorMsg() }}</span>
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

  errorMsg = signal('');
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  async onFileSelected(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;
    this.errorMsg.set('');

    try {
      const dataUrl = await readImageFile(file, this.maxSizeMB());
      this.value.set(dataUrl);
    } catch (err: any) {
      this.errorMsg.set(err?.message || 'Không đọc được tệp ảnh, vui lòng thử lại');
      inputEl.value = '';
    }
  }

  clearImage(): void {
    this.errorMsg.set('');
    const el = this.fileInput()?.nativeElement;
    if (el) el.value = '';
    this.value.set('');
  }
}
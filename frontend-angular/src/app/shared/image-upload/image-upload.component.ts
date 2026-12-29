import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '../../core/i18n.service';

export type ImageUploadShape = 'circle' | 'cover';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const DEFAULT_MAX_MB = 2;

@Component({
  selector: 'app-image-upload',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="image-upload-root space-y-2">
      <div
        class="image-upload-preview border-2 border-borderDark overflow-hidden bg-darkBg flex items-center justify-center text-gray-500 text-2xl"
        [ngClass]="previewClass()"
      >
        @if (currentValue()) {
          <img
            [src]="currentValue()"
            [alt]="t('upload.preview_alt', 'Ảnh xem trước')"
            class="w-full h-full object-cover"
          />
        } @else {
          <i [class]="placeholderIcon()"></i>
        }
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          (click)="pickFile()"
          class="image-upload-pick bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-4 py-2 rounded-xl transition flex items-center space-x-1.5"
        >
          <i class="fa-solid fa-arrow-up-from-bracket"></i>
          <span>{{ t('upload.choose', 'Tải ảnh lên') }}</span>
        </button>

        @if (currentValue()) {
          <button
            type="button"
            (click)="removeImage()"
            class="image-upload-remove bg-cardBg hover:bg-rose-950/60 border border-borderDark text-gray-400 hover:text-rose-400 text-xs font-semibold px-4 py-2 rounded-xl transition flex items-center space-x-1.5"
          >
            <i class="fa-regular fa-trash-can"></i>
            <span>{{ t('upload.remove', 'Xóa ảnh') }}</span>
          </button>
        }
      </div>

      <input
        #fileInput
        type="file"
        accept="image/png,image/jpeg,image/webp"
        class="hidden"
        (change)="onFileChange($event)"
      />

      <p class="text-[10px] text-gray-500">
        {{ hintText() }}
      </p>

      @if (errorMessage()) {
        <p
          class="field-error text-red-500 text-xs mt-1 flex items-center space-x-1 font-medium"
          aria-live="polite"
          [attr.data-for]="name()"
        >
          <i class="fa-solid fa-circle-exclamation text-[11px]"></i>
          <span>{{ errorMessage() }}</span>
        </p>
      }
    </div>
  `,
})
export class ImageUploadComponent {
  private readonly i18n = inject(I18nService);
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;

  readonly shape = input<ImageUploadShape>('circle');
  readonly maxSizeMB = input<number>(DEFAULT_MAX_MB);
  readonly name = input<string>('imageUpload');
  readonly url = input<string>('');
  readonly valueChange = output<string>();

  readonly currentValue = signal<string>('');
  readonly errorMessage = signal<string>('');

  readonly previewClass = computed(() =>
    this.shape() === 'cover'
      ? 'w-full max-w-md aspect-video rounded-xl'
      : 'w-24 h-24 rounded-full',
  );

  readonly placeholderIcon = computed(() =>
    this.shape() === 'cover' ? 'fa-regular fa-image' : 'fa-regular fa-user',
  );

  readonly hintText = computed(() => {
    const max = this.maxSizeMB() || DEFAULT_MAX_MB;
    return this.i18n.t('upload.hint', { max }, `PNG, JPG hoặc WEBP, tối đa ${max}MB`);
  });

  constructor() {
    effect(() => {
      this.currentValue.set(this.url() || '');
    });
  }

  t(key: string, fallback: string): string {
    return this.i18n.t(key, undefined, fallback);
  }

  static readFile(file: File | null | undefined, maxSizeMB = DEFAULT_MAX_MB): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Không đọc được tệp ảnh, vui lòng thử lại'));
        return;
      }
      const typeOk =
        ACCEPTED_TYPES.includes(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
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

  pickFile(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.fileInputRef?.nativeElement.click();
  }

  removeImage(): void {
    this.errorMessage.set('');
    if (this.fileInputRef?.nativeElement) {
      this.fileInputRef.nativeElement.value = '';
    }
    this.setValue('', true);
  }

  onFileChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    const file = inputEl?.files?.[0];
    if (!file) return;

    this.errorMessage.set('');
    const maxMB = this.maxSizeMB() || DEFAULT_MAX_MB;

    ImageUploadComponent.readFile(file, maxMB)
      .then((dataUrl) => {
        this.setValue(dataUrl, true);
      })
      .catch((err: unknown) => {
        const fallback = this.i18n.t('upload.read_error', undefined, 'Không đọc được tệp ảnh, vui lòng thử lại');
        this.errorMessage.set(err instanceof Error ? err.message : fallback);
        if (inputEl) inputEl.value = '';
      });
  }

  setValue(value: string, notify = false): void {
    const clean = value || '';
    this.currentValue.set(clean);
    if (notify) {
      this.valueChange.emit(clean);
    }
  }

  clearError(): void {
    this.errorMessage.set('');
  }
}

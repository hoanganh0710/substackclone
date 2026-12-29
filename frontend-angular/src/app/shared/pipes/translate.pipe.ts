
import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';

@Pipe({
  name: 't',
  pure: false, // Tự cập nhật template ngay khi đổi ngôn ngữ
})
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(key: string, fallback = '', params?: Record<string, string | number>): string {
    return this.i18n.t(key, params, fallback);
  }
}
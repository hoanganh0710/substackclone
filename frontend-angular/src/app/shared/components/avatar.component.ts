import { Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-avatar',
  template: `
    @if (src() && !imgError()) {
      <img
        [src]="src()"
        [alt]="name() || handle() || 'User'"
        (error)="imgError.set(true)"
        [class]="sizeClass() + ' rounded-full object-cover border border-borderDark flex-shrink-0'"
      />
    } @else {
      <span
        [class]="sizeClass() + ' ' + textClass() + ' rounded-full bg-cardBg border border-borderDark text-gray-200 font-bold flex items-center justify-center flex-shrink-0 select-none'"
      >
        {{ initials() }}
      </span>
    }
  `,
})
export class AvatarComponent {
  src = input<string | null | undefined>('');
  name = input<string | null | undefined>('');
  handle = input<string | null | undefined>('');
  sizeClass = input('w-10 h-10');
  textClass = input('text-xs');

  imgError = signal(false);

  initials = computed(() => {
    const clean = String(this.name() || this.handle() || '').trim();
    if (!clean) return 'U';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  });
}
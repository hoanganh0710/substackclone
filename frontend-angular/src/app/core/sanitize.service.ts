import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'EM', 'U', 'H2', 'H3',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG',
]);

const DROP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META',
  'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION',
  'SVG', 'MATH', 'VIDEO', 'AUDIO', 'SOURCE', 'TRACK', 'CANVAS', 'NOSCRIPT',
]);

const NORMALIZE_TAGS: Record<string, string> = {
  B: 'STRONG',
  I: 'EM',
  DIV: 'P',
  SECTION: 'P',
  ARTICLE: 'P',
  FIGURE: 'P',
  FIGCAPTION: 'P',
};

@Injectable({ providedIn: 'root' })
export class SanitizeService {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  isSafeHttpUrl(url: string | null | undefined): boolean {
    if (!url) return false;
    const value = String(url).trim();
    if (!value || /[\u0000-\u0020]/.test(value)) return false;
    try {
      const base = this.isBrowser ? window.location.href : 'https://mikhangduong.id.vn';
      const parsed = new URL(value, base);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  isSafeImageSrc(src: string | null | undefined): boolean {
    if (!src) return false;
    const value = String(src).trim();
    if (this.isSafeHttpUrl(value)) return true;
    return /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value);
  }

  private cleanInto(sourceNode: Node, targetParent: HTMLElement, doc: Document): void {
    for (const node of Array.from(sourceNode.childNodes || [])) {
      if (node.nodeType === 3) {
        targetParent.appendChild(doc.createTextNode(node.nodeValue || ''));
        continue;
      }
      if (node.nodeType !== 1) continue;

      const elNode = node as Element;
      const originalTag = elNode.tagName.toUpperCase();
      if (DROP_TAGS.has(originalTag)) continue;

      const tag = NORMALIZE_TAGS[originalTag] || originalTag;
      if (!ALLOWED_TAGS.has(tag)) {
        this.cleanInto(elNode, targetParent, doc);
        continue;
      }

      if (tag === 'IMG') {
        const src = elNode.getAttribute('src') || '';
        if (!this.isSafeImageSrc(src)) continue;
        const img = doc.createElement('img');
        img.setAttribute('src', src.trim());
        img.setAttribute('alt', (elNode.getAttribute('alt') || '').trim().slice(0, 300));
        img.setAttribute('loading', 'lazy');
        targetParent.appendChild(img);
        continue;
      }

      if (tag === 'A') {
        const href = elNode.getAttribute('href') || '';
        if (!this.isSafeHttpUrl(href)) {
          this.cleanInto(elNode, targetParent, doc);
          continue;
        }
        const link = doc.createElement('a');
        link.setAttribute('href', href.trim());
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        this.cleanInto(elNode, link, doc);
        targetParent.appendChild(link);
        continue;
      }

      if (tag === 'BR') {
        targetParent.appendChild(doc.createElement('br'));
        continue;
      }

      const cleanEl = doc.createElement(tag.toLowerCase());
      this.cleanInto(elNode, cleanEl, doc);
      if (tag !== 'IMG' && !cleanEl.textContent?.trim() && !cleanEl.querySelector('img')) {
        continue;
      }
      targetParent.appendChild(cleanEl);
    }
  }

  private fallbackStripHtml(raw: string): string {
    return raw
      .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(['"])\s*javascript:[\s\S]*?\2/gi, '$1="#"');
  }

  html(input: string | null | undefined): string {
    if (input === null || input === undefined || input === '') return '';
    const raw = String(input);

    if (!this.isBrowser || typeof DOMParser === 'undefined') {
      return this.fallbackStripHtml(raw);
    }

    const parser = new DOMParser();
    const parsed = parser.parseFromString(`<body>${raw}</body>`, 'text/html');
    const doc = document.implementation.createHTMLDocument('');
    const container = doc.createElement('div');
    this.cleanInto(parsed.body, container, doc);
    return container.innerHTML;
  }

  trustHtml(input: string | null | undefined): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(this.html(input));
  }

  text(input: string | null | undefined): string {
    if (input === null || input === undefined || input === '') return '';
    const spaced = String(input)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|h2|h3|li|blockquote|ul|ol)>/gi, ' ');
    const cleaned = this.html(spaced);
    if (!cleaned) return '';

    if (!this.isBrowser || typeof DOMParser === 'undefined') {
      return cleaned.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    const doc = document.implementation.createHTMLDocument('');
    const div = doc.createElement('div');
    div.innerHTML = cleaned;
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  }

  isEmpty(input: string | null | undefined): boolean {
    return this.text(input).length === 0;
  }
}

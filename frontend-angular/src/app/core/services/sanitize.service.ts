import { Injectable, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Injectable({ providedIn: 'root' })
export class SanitizeService {
  private readonly domSanitizer = inject(DomSanitizer);

  private readonly allowedTags = new Set([
    'P', 'BR', 'STRONG', 'EM', 'U', 'H2', 'H3',
    'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG',
    'CODE', 'PRE',
  ]);

  private readonly dropTags = new Set([
    'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META',
    'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION',
    'SVG', 'MATH', 'VIDEO', 'AUDIO', 'SOURCE', 'TRACK', 'CANVAS', 'NOSCRIPT',
  ]);

  private readonly normalizeTags: Record<string, string> = {
    B: 'STRONG',
    I: 'EM',
    DIV: 'P',
    SECTION: 'P',
    ARTICLE: 'P',
    FIGURE: 'P',
    FIGCAPTION: 'P',
  };

  isSafeHttpUrl(url: string | null | undefined): boolean {
    if (!url) return false;
    const value = String(url).trim();
    if (!value || /[\u0000-\u0020]/.test(value)) return false;
    try {
      const parsed = new URL(value, window.location.href);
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

  private cleanInto(sourceNode: Node, targetParent: Node, doc: Document): void {
    Array.from(sourceNode.childNodes || []).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        targetParent.appendChild(doc.createTextNode(node.nodeValue ?? ''));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const element = node as Element;
      const originalTag = element.tagName;
      if (this.dropTags.has(originalTag)) return;

      const tag = this.normalizeTags[originalTag] || originalTag;
      if (!this.allowedTags.has(tag)) {
        this.cleanInto(element, targetParent, doc);
        return;
      }

      if (tag === 'IMG') {
        const src = element.getAttribute('src') || '';
        if (!this.isSafeImageSrc(src)) return;
        const img = doc.createElement('img');
        img.setAttribute('src', src.trim());
        img.setAttribute('alt', (element.getAttribute('alt') || '').trim().slice(0, 300));
        img.setAttribute('loading', 'lazy');
        targetParent.appendChild(img);
        return;
      }

      if (tag === 'A') {
        const href = element.getAttribute('href') || '';
        if (!this.isSafeHttpUrl(href)) {
          this.cleanInto(element, targetParent, doc);
          return;
        }
        const link = doc.createElement('a');
        link.setAttribute('href', href.trim());
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        this.cleanInto(element, link, doc);
        targetParent.appendChild(link);
        return;
      }

      if (tag === 'BR') {
        targetParent.appendChild(doc.createElement('br'));
        return;
      }

      const el = doc.createElement(tag.toLowerCase());
      this.cleanInto(element, el, doc);
      if (!el.textContent?.trim() && !el.querySelector('img')) return;
      targetParent.appendChild(el);
    });
  }

  html(input: string | null | undefined): string {
    if (!input) return '';
    const parser = new DOMParser();
    const parsed = parser.parseFromString(`<body>${String(input)}</body>`, 'text/html');
    const doc = document.implementation.createHTMLDocument('');
    const container = doc.createElement('div');
    this.cleanInto(parsed.body, container, doc);
    return container.innerHTML;
  }

  toSafeHtml(input: string | null | undefined): SafeHtml {
    return this.domSanitizer.bypassSecurityTrustHtml(this.html(input));
  }

  text(input: string | null | undefined): string {
    if (!input) return '';
    const spaced = String(input)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|h2|h3|li|blockquote|ul|ol|pre)>/gi, ' ');
    const clean = this.html(spaced);
    if (!clean) return '';
    const doc = document.implementation.createHTMLDocument('');
    const div = doc.createElement('div');
    div.innerHTML = clean;
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  }

  isEmpty(input: string | null | undefined): boolean {
    return this.text(input).length === 0;
  }
}
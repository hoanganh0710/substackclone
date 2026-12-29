import { Injectable, inject } from '@angular/core';
import { I18nService } from './i18n.service';

export interface RuleOption<T = unknown> {
  value?: T;
  message?: string;
}

export interface PatternRule {
  regex: RegExp;
  message?: string;
}

export interface FieldRules {
  required?: boolean | RuleOption<boolean>;
  noHtml?: boolean | RuleOption<boolean>;
  minLength?: number | RuleOption<number>;
  maxLength?: number | RuleOption<number>;
  email?: boolean | RuleOption<boolean>;
  pattern?: RegExp | PatternRule;
  custom?: (value: string, formValues: Record<string, unknown>) => string | boolean | null;
}

const HTML_TAG_REGEX = /<[a-z!/][\s\S]*>/i;
const HTML_CHARS_REGEX = /[<>]/;
const DANGEROUS_ATTR_REGEX = /(?:javascript:|onerror=|onload=|onclick=|onmouseover=)/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable({ providedIn: 'root' })
export class ValidatorsService {
  private readonly i18n = inject(I18nService);

  hasHtml(str: unknown): boolean {
    if (typeof str !== 'string' || !str) return false;
    return (
      HTML_TAG_REGEX.test(str) ||
      HTML_CHARS_REGEX.test(str) ||
      DANGEROUS_ATTR_REGEX.test(str)
    );
  }

  private getMsg(key: string, params: Record<string, string | number>, fallback: string): string {
    return this.i18n.t(key, params, fallback);
  }

  validateValue(
    value: unknown,
    rules: FieldRules,
    formValues: Record<string, unknown> = {},
  ): string | null {
    const strVal = value === null || value === undefined ? '' : String(value).trim();

    if (rules.required) {
      if (!strVal) {
        return typeof rules.required === 'object' && rules.required.message
          ? rules.required.message
          : this.getMsg('validation.required', {}, 'Trường này không được để trống');
      }
    }

    if (!strVal && !rules.required) return null;

    if (rules.noHtml !== false && rules.noHtml) {
      if (this.hasHtml(value)) {
        return typeof rules.noHtml === 'object' && rules.noHtml.message
          ? rules.noHtml.message
          : this.getMsg('validation.noHtml', {}, 'Không được nhập thẻ HTML');
      }
    }

    const min =
      typeof rules.minLength === 'object' ? rules.minLength.value : rules.minLength;
    if (min !== undefined && min !== null && strVal.length < min) {
      return typeof rules.minLength === 'object' && rules.minLength.message
        ? rules.minLength.message
        : this.getMsg('validation.minLength', { min }, `Vui lòng nhập tối thiểu ${min} ký tự`);
    }

    const max =
      typeof rules.maxLength === 'object' ? rules.maxLength.value : rules.maxLength;
    if (max !== undefined && max !== null && strVal.length > max) {
      return typeof rules.maxLength === 'object' && rules.maxLength.message
        ? rules.maxLength.message
        : this.getMsg('validation.maxLength', { max }, `Vui lòng không nhập quá ${max} ký tự`);
    }

    if (rules.email && !EMAIL_REGEX.test(strVal)) {
      return typeof rules.email === 'object' && rules.email.message
        ? rules.email.message
        : this.getMsg('validation.email', {}, 'Địa chỉ email không đúng định dạng');
    }

    const rawPattern = rules.pattern;
    const isPatternObj =
      rawPattern !== null &&
      typeof rawPattern === 'object' &&
      'regex' in rawPattern;
    const pattern = rawPattern instanceof RegExp
      ? rawPattern
      : isPatternObj
        ? rawPattern.regex
        : null;
    const patternMessage = isPatternObj ? rawPattern.message : undefined;

    if (pattern && !pattern.test(strVal)) {
      return patternMessage || this.getMsg('validation.pattern', {}, 'Định dạng không hợp lệ');
    }

    if (typeof rules.custom === 'function') {
      const res = rules.custom(strVal, formValues);
      if (typeof res === 'string' && res) return res;
      if (res === false) {
        return this.getMsg('validation.custom', {}, 'Giá trị không hợp lệ');
      }
    }

    return null;
  }

  validateForm(
    values: Record<string, unknown>,
    rulesMap: Record<string, FieldRules>,
  ): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const [key, rules] of Object.entries(rulesMap)) {
      const err = this.validateValue(values[key], rules, values);
      if (err) errors[key] = err;
    }
    return errors;
  }
}

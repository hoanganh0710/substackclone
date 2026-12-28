import { I18nService } from './i18n.service';

const HTML_TAG_REGEX = /<[a-z!/][\s\S]*>/i;
const HTML_CHARS_REGEX = /[<>]/;
const DANGEROUS_ATTR_REGEX = /(?:javascript:|onerror=|onload=|onclick=|onmouseover=)/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RuleMessage {
  message?: string;
}

export interface FieldValidationRules {
  required?: boolean | RuleMessage;
  noHtml?: boolean | RuleMessage;
  minLength?: number | { value: number; message?: string };
  maxLength?: number | { value: number; message?: string };
  email?: boolean | RuleMessage;
  pattern?: RegExp | { regex: RegExp; message?: string };
  custom?: (value: string, formValues: Record<string, unknown>) => string | boolean | null | undefined;
}

export function hasHtml(value: unknown): boolean {
  if (typeof value !== 'string' || !value) return false;
  return (
    HTML_TAG_REGEX.test(value) ||
    HTML_CHARS_REGEX.test(value) ||
    DANGEROUS_ATTR_REGEX.test(value)
  );
}

function resolveMsg(
  i18n: I18nService | null | undefined,
  key: string,
  params: Record<string, string | number>,
  fallback: string,
): string {
  if (i18n) {
    return i18n.t(key, params, fallback);
  }
  let out = fallback;
  for (const [k, v] of Object.entries(params)) {
    out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }
  return out;
}

export function validateValue(
  value: unknown,
  rules: FieldValidationRules,
  formValues: Record<string, unknown> = {},
  i18n?: I18nService | null,
): string | null {
  const rawStr = value === null || value === undefined ? '' : String(value);
  const strVal = rawStr.trim();

  if (rules.required && !strVal) {
    return typeof rules.required === 'object' && rules.required.message
      ? rules.required.message
      : resolveMsg(i18n, 'validation.required', {}, 'Trường này không được để trống');
  }

  if (!strVal && !rules.required) {
    return null;
  }

  if (rules.noHtml !== false && (rules.noHtml || rules.noHtml === undefined)) {
    if (rules.noHtml && hasHtml(rawStr)) {
      return typeof rules.noHtml === 'object' && rules.noHtml.message
        ? rules.noHtml.message
        : resolveMsg(i18n, 'validation.noHtml', {}, 'Không được nhập thẻ HTML');
    }
  }

  const min = typeof rules.minLength === 'object' ? rules.minLength.value : rules.minLength;
  if (min !== undefined && min !== null && strVal.length < min) {
    return typeof rules.minLength === 'object' && rules.minLength.message
      ? rules.minLength.message
      : resolveMsg(i18n, 'validation.minLength', { min }, `Vui lòng nhập tối thiểu ${min} ký tự`);
  }

  const max = typeof rules.maxLength === 'object' ? rules.maxLength.value : rules.maxLength;
  if (max !== undefined && max !== null && strVal.length > max) {
    return typeof rules.maxLength === 'object' && rules.maxLength.message
      ? rules.maxLength.message
      : resolveMsg(i18n, 'validation.maxLength', { max }, `Vui lòng không nhập quá ${max} ký tự`);
  }

  if (rules.email && !EMAIL_REGEX.test(strVal)) {
    return typeof rules.email === 'object' && rules.email.message
      ? rules.email.message
      : resolveMsg(i18n, 'validation.email', {}, 'Địa chỉ email không đúng định dạng');
  }

  const patternRule =
    rules.pattern && !(rules.pattern instanceof RegExp) ? rules.pattern : null;
  const pattern = rules.pattern instanceof RegExp ? rules.pattern : (patternRule?.regex ?? null);
  if (pattern && !pattern.test(strVal)) {
    return patternRule?.message
      ? patternRule.message
      : resolveMsg(i18n, 'validation.pattern', {}, 'Định dạng không hợp lệ');
  }

  if (typeof rules.custom === 'function') {
    const res = rules.custom(strVal, formValues);
    if (typeof res === 'string' && res) return res;
    if (res === false) {
      return resolveMsg(i18n, 'validation.custom', {}, 'Giá trị không hợp lệ');
    }
  }

  return null;
}

export function validateFormValues(
  values: Record<string, unknown>,
  rulesMap: Record<string, FieldValidationRules>,
  i18n?: I18nService | null,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [key, rules] of Object.entries(rulesMap)) {
    const err = validateValue(values[key], rules, values, i18n);
    if (err) errors[key] = err;
  }
  return errors;
}

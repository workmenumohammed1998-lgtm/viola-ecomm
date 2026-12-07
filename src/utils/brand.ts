/**
 * Central brand constants for Viola (فيولا) — Viola Natural Products Company.
 * Keeping these in one place guarantees a single source of truth for the
 * storefront, the admin dashboard, the PWA manifests and meta tags.
 */
export const BRAND = {
  name: 'فيولا',
  fullName: 'شركة فيولا للمنتجات الطبيعية',
  shortTagline: 'منتجات تجميل وعناية بالبشرة',
  tagline: 'جمالك .. بلمسة من الطبيعة',
  altTagline: 'جمالك يبدأ من الطبيعة',
  thankYou: 'شكراً لك ♡',
  latin: 'Viola Natural Products Company',
  description:
    'شركة فيولا للمنتجات الطبيعية — منتجات تجميل وعناية بالبشرة والجسم والشعر والعطور بمستخلصات طبيعية فاخرة.',
  email: 'info@viola.ps',
  phone: '+970 599 123 456',
  instagram: '@viola.ps',
  website: 'www.viola.ps',
  address: 'فلسطين — توصيل لكافة المناطق والمحافظات',
  logo: '/viola-logo.png',
} as const

/** Resolve a persisted store name, defaulting to Viola if unset or legacy. */
export function resolveStoreName(value?: string | null): string {
  if (
    !value ||
    value.includes('MZ') ||
    value.includes('إلكترونيات') ||
    value.includes('فيولا') ||
    value.includes('Borno') ||
    value.includes('للهدايا')
  ) {
    return BRAND.fullName
  }
  return value.trim() ? String(value) : BRAND.fullName
}

/**
 * Fallback image for products with no uploaded photo.
 * Uses the Viola brand mark (/viola-icon.svg).
 */
export const PRODUCT_PLACEHOLDER = '/viola-logo.png'

/** Category placeholder with a soft pink & burgundy Viola botanical motif. */
const categorySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FBF5F6"/>
      <stop offset="1" stop-color="#F7E3EA"/>
    </linearGradient>
    <linearGradient id="acc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#B2456E"/>
      <stop offset="1" stop-color="#DF7396"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <circle cx="400" cy="270" r="115" fill="#FFFFFF" stroke="#EED5DF" stroke-width="3"/>
  <path d="M400 205 C420 245, 420 295, 400 330 C380 295, 380 245, 400 205 Z" fill="#C99E82" opacity="0.85"/>
  <path d="M400 330 C445 310, 470 275, 455 240 C430 255, 412 290, 400 330 Z" fill="url(#acc)" opacity="0.88"/>
  <path d="M400 330 C355 310, 330 275, 345 240 C370 255, 388 290, 400 330 Z" fill="url(#acc)" opacity="0.88"/>
  <text x="400" y="455" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="bold" font-size="24" letter-spacing="10" fill="#B2456E">VIOLA</text>
</svg>`

export const CATEGORY_PLACEHOLDER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(categorySvg)}`

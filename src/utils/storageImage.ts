/** Use Supabase image transformations for public Storage images. */
export function optimizeStorageImageUrl(value: string, width: number, quality = 78): string {
  if (!value || !value.includes('/storage/v1/object/public/') || value.includes('/storage/v1/render/image/')) return value
  const marker = '/storage/v1/object/public/'
  const markerIndex = value.indexOf(marker)
  const origin = value.slice(0, markerIndex)
  const pathAndQuery = value.slice(markerIndex + marker.length)
  const [path, query] = pathAndQuery.split('?')
  const params = new URLSearchParams(query || '')
  params.set('width', String(Math.max(80, Math.round(width))))
  params.set('quality', String(Math.max(40, Math.min(90, quality))))
  params.set('resize', 'contain')
  return `${origin}/storage/v1/render/image/public/${path}?${params.toString()}`
}

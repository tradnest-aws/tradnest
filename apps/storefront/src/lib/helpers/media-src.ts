const PLACEHOLDER = "/images/placeholder.svg"

const encodePathSegment = (segment: string): string => {
  if (!segment) return segment
  try {
    return encodeURIComponent(decodeURIComponent(segment))
  } catch {
    return encodeURIComponent(segment)
  }
}

export const storefrontMediaSrc = (
  url?: string | null,
  fallback = PLACEHOLDER
): string => {
  if (!url?.trim()) return fallback
  try {
    const parsed = new URL(url, "http://storefront.local")
    parsed.pathname = parsed.pathname.split("/").map(encodePathSegment).join("/")
    if (parsed.hostname === "storefront.local") {
      return `${parsed.pathname}${parsed.search}`
    }
    return parsed.toString()
  } catch {
    return fallback
  }
}

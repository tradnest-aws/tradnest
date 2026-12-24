export const resolveStorefrontRevalidateUrl = (raw: string): string => {
  const trimmed = raw.trim()
  if (!trimmed) {
    return trimmed
  }
  try {
    const url = new URL(trimmed)
    if (url.pathname === "/api/revalidate" || url.pathname.endsWith("/api/revalidate")) {
      url.pathname = url.pathname.replace(/\/+$/, "") || "/api/revalidate"
      return url.toString().replace(/\/$/, "")
    }
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/api/revalidate`
    return url.toString().replace(/\/$/, "")
  } catch {
    const base = trimmed.replace(/\/+$/, "")
    if (base.endsWith("/api/revalidate")) {
      return base
    }
    return `${base}/api/revalidate`
  }
}

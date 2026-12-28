type PublicOriginInput = {
  configuredBaseUrl?: string
  forwardedHost?: string | null
  forwardedProto?: string | null
  host?: string | null
  fallbackOrigin: string
}

const hostName = (host: string) => host.split(':')[0]?.toLowerCase() ?? ''

const isLoopbackHost = (host: string) => {
  const name = hostName(host)
  return name === 'localhost' || name === '127.0.0.1' || name === '::1'
}

/** Production marketplace domain. Staging must keep links on the EC2 origin. */
const isMarketplacePublicHost = (host: string) => {
  const name = hostName(host)
  return name === 'aztrade.co.il' || name.endsWith('.aztrade.co.il')
}

const isStagingSafeHost = (host: string) =>
  !isLoopbackHost(host) && !isMarketplacePublicHost(host)

export function resolvePublicOrigin({
  configuredBaseUrl,
  forwardedHost,
  forwardedProto,
  host,
  fallbackOrigin,
}: PublicOriginInput): string {
  const configured = configuredBaseUrl?.trim().replace(/\/$/, '')
  if (configured) {
    try {
      if (isStagingSafeHost(new URL(configured).host)) {
        return configured
      }
    } catch {
      // ignore malformed NEXT_PUBLIC_BASE_URL
    }
  }

  const proto = forwardedProto?.split(',')[0]?.trim() || 'http'
  const forwarded = forwardedHost?.split(',')[0]?.trim()
  if (forwarded && isStagingSafeHost(forwarded)) {
    return `${proto}://${forwarded}`
  }

  const requestHost = host?.split(',')[0]?.trim()
  if (requestHost && isStagingSafeHost(requestHost)) {
    return `${proto}://${requestHost}`
  }

  return fallbackOrigin.replace(/\/$/, '')
}

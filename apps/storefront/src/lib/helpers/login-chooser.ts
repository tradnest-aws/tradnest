import { BUYER_LOGIN_PATH } from "@/lib/helpers/locale-path"

type QueryValue = string | string[] | undefined
type Query = Record<string, QueryValue>

const flag = (query: Query, key: string): boolean => {
  const value = query[key]
  const raw = Array.isArray(value) ? value[0] : value
  return raw === "true"
}

export const sessionRequiredLoginPath = `${BUYER_LOGIN_PATH}?sessionRequired=true`

export const shouldSkipLoginChooser = (query: Query): boolean =>
  flag(query, "sessionRequired") || flag(query, "sessionExpired")

export const buyerLoginHref = (query: Query = {}): string => {
  const params = new URLSearchParams()
  if (flag(query, "sessionRequired")) {
    params.set("sessionRequired", "true")
  }
  if (flag(query, "sessionExpired")) {
    params.set("sessionExpired", "true")
  }
  const qs = params.toString()
  return qs ? `${BUYER_LOGIN_PATH}?${qs}` : BUYER_LOGIN_PATH
}

export const resolveLoginChooserDestination = (query: Query): string | null => {
  if (!shouldSkipLoginChooser(query)) {
    return null
  }
  return buyerLoginHref(query)
}

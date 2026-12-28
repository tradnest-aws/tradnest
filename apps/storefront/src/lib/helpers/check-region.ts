import { listRegions } from "../data/regions"

const defaultStorefrontLocale = () =>
  (process.env.NEXT_PUBLIC_DEFAULT_REGION || "il").toLowerCase()

export const checkRegion = async (locale: string) => {
  const code = locale.toLowerCase()
  if (code === defaultStorefrontLocale()) {
    return true
  }

  try {
    const regions = await listRegions()
    const countries = (regions ?? [])
      .flatMap((region) => (region.countries ?? []).map((country) => country.iso_2))
      .filter((iso): iso is string => Boolean(iso))
      .map((iso) => iso.toLowerCase())

    return countries.includes(code)
  } catch {
    return false
  }
}

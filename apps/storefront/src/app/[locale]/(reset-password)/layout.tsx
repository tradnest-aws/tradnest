import { AuthChrome } from "@/components/marketplace/AuthChrome"
import { Footer } from "@/components/organisms"
import { checkRegion } from "@/lib/helpers/check-region"
import { redirect } from "next/navigation"

export default async function ResetPasswordLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode
  params: Promise<{ locale: string }>
}>) {
  const { locale } = await params
  const regionCheck = await checkRegion(locale)

  if (!regionCheck) {
    return redirect("/")
  }

  return (
    <>
      <AuthChrome locale={locale}>{children}</AuthChrome>
      <Footer />
    </>
  )
}

import { LoginChooser } from "@/components/molecules/LoginChooser/LoginChooser"
import { retrieveCustomer } from "@/lib/data/customer"
import { resolveLoginChooserDestination } from "@/lib/helpers/login-chooser"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Login",
  robots: { index: false, follow: false },
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sessionRequired?: string; sessionExpired?: string }>
}) {
  const user = await retrieveCustomer()

  if (user) {
    redirect("/user")
  }

  const destination = resolveLoginChooserDestination(await searchParams)
  if (destination) {
    redirect(destination)
  }

  return <LoginChooser />
}

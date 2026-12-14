export const hasConnectedBusinessAccount = (
  customer: { company_name?: string | null } | null | undefined
) => Boolean(customer?.company_name?.trim())

import { Button, Input, Label, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { useRouteModal } from "@components/modals"
import { variantsQueryKeys } from "@hooks/api/products"
import { useCurrentSeller } from "@hooks/api/sellers"
import { queryClient } from "@lib/query-client"
import { fetchQuery } from "@lib/client/client"

export const VariantPriceField = ({
  productId,
  variantId,
}: {
  productId: string
  variantId: string
}) => {
  const { t } = useTranslation()
  const { handleSuccess } = useRouteModal()
  const { currency_code } = useCurrentSeller()
  const [amount, setAmount] = useState("")
  const [currency, setCurrency] = useState(currency_code || "ils")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchQuery(
      `/vendor/products/${productId}/variants/${variantId}/price`,
      { method: "GET" },
    )
      .then((data: { amount: number | null; currency_code: string }) => {
        if (cancelled) return
        setCurrency(data.currency_code || currency_code || "ils")
        if (typeof data.amount === "number") {
          setAmount(String(data.amount))
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [productId, variantId, currency_code])

  const savePrice = async () => {
    const parsed = Number(amount)
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error(t("fields.price"))
      return
    }
    setIsSaving(true)
    try {
      await fetchQuery(
        `/vendor/products/${productId}/variants/${variantId}/price`,
        { method: "POST", body: { amount: parsed } },
      )
      toast.success(t("actions.save"))
      await queryClient.invalidateQueries({ queryKey: variantsQueryKeys.lists() })
      handleSuccess()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("general.unknownError"))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-y-2" data-testid="variant-price-field">
      <Label>{t("fields.price")}</Label>
      <div className="flex items-center gap-x-2">
        <Input
          type="number"
          min={0}
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          data-testid="variant-price-input"
        />
        <span className="text-ui-fg-subtle txt-compact-small uppercase">{currency}</span>
        <Button
          type="button"
          size="small"
          isLoading={isSaving}
          onClick={savePrice}
          data-testid="variant-price-save"
        >
          {t("actions.save")}
        </Button>
      </div>
    </div>
  )
}

import {
    CartLineItemDTO,
    CartWorkflowDTO,
    ShippingOptionDTO,
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SellerDTO } from "@mercurjs/types"
import { sellerCartShippingError } from "../utils/seller-cart-shipping"

type ValidateSellerCartShippingStepInput = {
    cart: Omit<CartWorkflowDTO, "items"> & {
        items: (CartLineItemDTO & {
            offer?: {
                id: string
                seller_id?: string
                shipping_profile_id?: string | null
            } | null
        })[]
    }
    shippingOptions: (ShippingOptionDTO & {
        seller?: SellerDTO | null
    })[]
}

export const validateSellerCartShippingStep = createStep(
    "validate-seller-shipping",
    (input: ValidateSellerCartShippingStepInput) => {
        const message = sellerCartShippingError({
            items: input.cart.items,
            shipping_methods: input.cart.shipping_methods,
            shippingOptions: input.shippingOptions,
        })

        if (message) {
            throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
        }

        return new StepResponse(void 0)
    }
)

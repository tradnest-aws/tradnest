import { SingleProductSeller } from "@/types/product"
import { SellerAvatar } from "../SellerAvatar/SellerAvatar"

export const CartItemsHeader = ({
  seller,
}: {
  seller: SingleProductSeller
}) => {
  return (
    <div className="border rounded-sm p-4 flex gap-4 items-center">
      <SellerAvatar photo={seller.photo} size={32} alt={seller.name} />
      <p className="uppercase heading-xs">{seller.name}</p>
    </div>
  )
}

import { SingleProductImage } from "@/types/product"
import Image from "next/image"
import { storefrontMediaSrc } from "@/lib/helpers/media-src"

export const GalleryCarouselItem = ({
  image,
}: {
  image: SingleProductImage
}) => {
  return (
    <Image
      key={image.id}
      src={storefrontMediaSrc(image.url)}
      alt={image.alt}
      width={700}
      height={700}
    />
  )
}

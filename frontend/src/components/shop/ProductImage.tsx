import type { Product } from '../../lib/shop'
import { CategoryIcon } from './CategoryIcon'

/** Product photo, or a calm placeholder drawn from the category icon until a photo is uploaded. */
export function ProductImage({ product, className = '' }: { product: Product; className?: string }) {
  if (product.image_url) {
    return <img src={product.image_url} alt="" loading="lazy" className={`aspect-square w-full rounded-2xl bg-white object-contain ${className}`} />
  }
  return (
    <div className={`grid aspect-square w-full place-items-center rounded-2xl bg-primary-50 text-primary ${className}`} aria-hidden="true">
      <CategoryIcon icon={product.category?.icon} className="size-[34%] opacity-80" strokeWidth={1.1} />
    </div>
  )
}

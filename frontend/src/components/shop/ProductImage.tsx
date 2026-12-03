import { useState } from 'react'
import { packagingSpec } from '../../lib/packaging'
import type { Product } from '../../lib/shop'
import { PackageArt } from './PackageArt'

/**
 * Product photo; until one is uploaded (or when it fails to load), a packaging illustration drawn
 * from the product's unit and name, captioned so it is not mistaken for a photo.
 */
/**
 * caption: "overlay" puts the caption on the image (catalogue, product page); "below" prints it
 * under small thumbnails (cart), where an overlay would cover the drawing.
 */
export function ProductImage({ product, className = '', caption = 'overlay' }: { product: Product; className?: string; caption?: 'overlay' | 'below' }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (product.image_url && failed !== product.image_url) {
    return (
      <img
        src={product.image_url}
        alt=""
        loading="lazy"
        onError={() => setFailed(product.image_url)}
        className={`aspect-square w-full rounded-2xl bg-white object-contain ${className}`}
      />
    )
  }
  if (caption === 'below') {
    return (
      <div>
        <div className={`aspect-square w-full overflow-hidden rounded-2xl bg-primary-50 ${className}`}>
          <PackageArt spec={packagingSpec(product)} name={product.name} className="size-full" decorative />
        </div>
        <p data-illustration-caption className="mt-1 text-[0.68rem] leading-tight text-ink-soft">Ilustrasi kemasan</p>
      </div>
    )
  }
  return <PackageIllustration product={product} className={className} />
}

/** The illustration in the image box, with its caption. */
export function PackageIllustration({ product, className = '', children }: { product: Product; className?: string; children?: React.ReactNode }) {
  return (
    <div className={`@container relative aspect-square w-full overflow-hidden rounded-2xl bg-primary-50 ${className}`}>
      {/* The drawing leaves the bottom strip to the caption, so the caption never covers the package. */}
      <div className="absolute inset-x-[3%] top-[2%] bottom-[15%]">
        {children ?? <PackageArt spec={packagingSpec(product)} name={product.name} className="size-full" decorative />}
      </div>
      <p data-illustration-caption className="@max-[9rem]:sr-only absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[0.68rem] font-medium text-ink-soft">
        Ilustrasi kemasan
      </p>
    </div>
  )
}

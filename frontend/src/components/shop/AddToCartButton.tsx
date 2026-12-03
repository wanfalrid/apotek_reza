import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { errorMessage } from '../../lib/api'
import { useMe } from '../../lib/auth'
import { useAddToCart, type Product } from '../../lib/shop'
import { Spinner } from '../ui/Spinner'

type Props = { product: Product; quantity?: number; className?: string; compact?: boolean }

/** Add to cart for customers; a sign-in link for guests; nothing for staff accounts. */
export function AddToCartButton({ product, quantity = 1, className = '', compact }: Props) {
  const { data: user } = useMe()
  const add = useAddToCart()
  const location = useLocation()
  const [done, setDone] = useState(false)

  if (!product.in_stock) {
    return (
      <span className={`inline-flex min-h-11 items-center text-[0.9rem] font-semibold text-ink-mute ${className}`}>Stok habis</span>
    )
  }
  if (user && user.role !== 'customer') return null
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return (
      <Link
        to={`/masuk?next=${next}`}
        className={`btn btn-ghost ${compact ? 'min-h-10 w-full px-3 text-center text-[0.85rem] whitespace-normal' : ''} ${className}`}
      >
        {compact ? 'Masuk untuk beli' : 'Masuk untuk membeli'}
      </Link>
    )
  }

  const onClick = () =>
    add.mutate(
      { product_id: product.id, quantity },
      {
        onSuccess: () => {
          setDone(true)
          window.setTimeout(() => setDone(false), 1800)
        },
      },
    )

  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        disabled={add.isPending}
        className={`btn btn-primary w-full disabled:opacity-70 ${compact ? 'min-h-10 px-4 text-[0.88rem]' : ''}`}
      >
        {add.isPending && <Spinner className="size-4" />}
        {done ? 'Masuk keranjang' : '+ Keranjang'}
      </button>
      <p aria-live="polite" className="mt-1.5 text-[0.8rem] text-accent-700 empty:hidden">
        {add.isError ? errorMessage(add.error) : ''}
      </p>
    </div>
  )
}

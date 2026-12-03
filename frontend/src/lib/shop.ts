import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import { useMe } from './auth'

export type Golongan = 'bebas' | 'bebas_terbatas' | 'keras'

export type Category = {
  id: number
  name: string
  slug: string
  description: string | null
  icon: string | null
  products_count?: number
}

export type Product = {
  id: number
  name: string
  slug: string
  category?: Category
  golongan: Golongan | null
  golongan_label: string | null
  requires_prescription: boolean
  price: number
  stock: number
  in_stock: boolean
  unit: string
  image_url: string | null
  description?: string | null
  dosage?: string | null
  warnings?: string | null
}

export type Paginated<T> = {
  data: T[]
  meta: { current_page: number; last_page: number; total: number; per_page: number }
}

export type CartItem = { id: number; quantity: number; line_total: number; product: Product }
export type Cart = { data: CartItem[]; meta: { items_count: number; subtotal: number; requires_prescription: boolean } }

export type DeliveryQuote = { distance_km: number; within_radius: boolean; radius_km: number; fee: number | null }

export type Address = {
  id: number
  label: string
  recipient_name: string
  phone: string
  address_line: string
  notes: string | null
  latitude: number
  longitude: number
  is_default: boolean
  delivery: DeliveryQuote
}

export type PrescriptionStatus = 'menunggu' | 'disetujui' | 'ditolak'

export type Prescription = {
  id: number
  original_name: string
  mime: string
  size: number
  is_pdf: boolean
  patient_note: string | null
  status: PrescriptionStatus
  status_label: string
  review_note: string | null
  reviewed_at: string | null
  created_at: string
  /**
   * Same-origin, session-protected. Link to it with rel="noopener" only: "noreferrer" strips the
   * Referer header, Sanctum then no longer sees an SPA request, and the owner gets a 401.
   */
  file_url: string
}

export type OrderStatus =
  | 'menunggu_verifikasi_resep'
  | 'menunggu_pembayaran'
  | 'diproses'
  | 'siap_diambil'
  | 'siap_diantar'
  | 'sedang_diantar'
  | 'selesai'
  | 'dibatalkan'

export type PaymentMethod = 'midtrans' | 'cod' | 'bayar_di_apotek'
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'expired' | 'cancelled'

/** 'snap' = real Midtrans popup; 'simulation' = local stand-in when no keys are configured. */
export type OpenPayment = {
  id: number
  mode: 'snap' | 'simulation'
  snap_token: string
  redirect_url: string | null
  expires_at: string | null
  client_key?: string
  snap_js?: string
}

export type PayResult = {
  mode: 'snap' | 'simulation' | 'offline'
  payment_id: number
  snap_token: string | null
  redirect_url: string | null
  client_key?: string
  snap_js?: string
  order: Order
}

export type Order = {
  code: string
  status: OrderStatus
  status_label: string
  fulfillment: 'ambil' | 'antar'
  fulfillment_label: string
  recipient_name: string | null
  recipient_phone: string | null
  address_line: string | null
  address_notes: string | null
  latitude: number | null
  longitude: number | null
  distance_km: number | null
  subtotal: number
  shipping_fee: number
  total: number
  requires_prescription: boolean
  can_be_paid: boolean
  can_cancel: boolean
  payment_method: PaymentMethod | null
  payment_method_label: string | null
  payment_status: PaymentStatus | null
  payment_status_label: string | null
  paid_at: string | null
  payment_due_at: string | null
  /** Owner only: methods available right now, and an online payment that can be resumed. */
  payment_methods?: { value: PaymentMethod; label: string }[]
  open_payment?: OpenPayment | null
  courier?: { id: number; name: string } | null
  courier_id: number | null
  delivery_started_at: string | null
  delivered_at: string | null
  proof_url: string | null
  /** Staff and the assigned courier. */
  customer?: { name: string; phone: string | null }
  next_statuses?: { value: OrderStatus; label: string }[]
  payments?: {
    method: PaymentMethod
    method_label: string
    status: PaymentStatus
    status_label: string
    amount: number
    reference: string | null
    payment_type: string | null
    needs_refund: boolean
    paid_at: string | null
  }[]
  notes: string | null
  created_at: string
  items_count?: number
  items?: {
    product_id: number | null
    product_name: string
    unit: string
    golongan: Golongan | null
    requires_prescription: boolean
    price: number
    quantity: number
    line_total: number
  }[]
  prescription?: Prescription | null
  history?: { status: OrderStatus; status_label: string; note: string | null; at: string }[]
}

export type StoreInfo = {
  name: string
  address: string
  latitude: number
  longitude: number
  delivery_radius_km: number
  shipping_flat: number
  shipping_per_km: number
  maps_url: string | null
  coordinates_confirmed: boolean
  whatsapp: string | null
  sia_number: string | null
  sipa_number: string | null
  pharmacist_name: string
  /** Index 0 = Minggu … 6 = Sabtu; null = tutup. */
  opening_hours: ({ open: string; close: string } | null)[]
  opening_hours_confirmed: boolean
}

export type CheckoutPreview = {
  items_count: number
  subtotal: number
  shipping_fee: number
  total: number
  requires_prescription: boolean
  delivery: DeliveryQuote | null
  issues: string[]
}

/* ---------- catalogue (public) ---------- */

export function useStore() {
  return useQuery({
    queryKey: ['store'],
    queryFn: async () => (await api.get<{ data: StoreInfo }>('/store')).data.data,
    staleTime: 10 * 60_000,
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<{ data: Category[] }>('/categories')).data.data,
    staleTime: 10 * 60_000,
  })
}

export type ProductFilters = { q?: string; kategori?: string; golongan?: string; resep?: string; urut?: string; page?: number }

export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: ['products', filters],
    queryFn: async () => (await api.get<Paginated<Product>>('/products', { params: filters })).data,
    placeholderData: keepPreviousData,
  })
}

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await api.get<{ data: Product }>(`/products/${slug}`)).data.data,
    enabled: !!slug,
  })
}

/* ---------- cart (customers) ---------- */

const cartKey = ['cart'] as const

/** The cart only exists for signed-in customers; for everyone else this stays idle. */
export function useCart() {
  const { data: user } = useMe()
  return useQuery({
    queryKey: cartKey,
    queryFn: async () => (await api.get<Cart>('/cart')).data,
    enabled: user?.role === 'customer',
  })
}

export function useAddToCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { product_id: number; quantity?: number }) => (await api.post<Cart>('/cart', input)).data,
    onSuccess: (cart) => qc.setQueryData(cartKey, cart),
  })
}

export function useUpdateCartItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, quantity }: { id: number; quantity: number }) => (await api.patch<Cart>(`/cart/${id}`, { quantity })).data,
    onSuccess: (cart) => qc.setQueryData(cartKey, cart),
  })
}

export function useRemoveCartItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => (await api.delete<Cart>(`/cart/${id}`)).data,
    onSuccess: (cart) => qc.setQueryData(cartKey, cart),
  })
}

/* ---------- addresses, prescriptions, checkout, orders ---------- */

export function useAddresses(enabled = true) {
  return useQuery({
    queryKey: ['addresses'],
    queryFn: async () => (await api.get<{ data: Address[] }>('/addresses')).data.data,
    enabled,
  })
}

export type AddressInput = Omit<Address, 'id' | 'delivery' | 'is_default'> & { is_default?: boolean }

export function useCreateAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: AddressInput) => (await api.post<{ data: Address }>('/addresses', input)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  })
}

export function useDeleteAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => api.delete(`/addresses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  })
}

export function quoteDelivery(latitude: number, longitude: number) {
  return api.post<{ data: DeliveryQuote }>('/delivery/quote', { latitude, longitude }).then((r) => r.data.data)
}

export function usePrescriptions(enabled = true) {
  return useQuery({
    queryKey: ['prescriptions'],
    queryFn: async () => (await api.get<{ data: Prescription[] }>('/prescriptions')).data.data,
    enabled,
  })
}

export function useUploadPrescription() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, patient_note }: { file: File; patient_note?: string }) => {
      const body = new FormData()
      body.append('file', file)
      if (patient_note) body.append('patient_note', patient_note)
      return (await api.post<{ data: Prescription }>('/prescriptions', body)).data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
  })
}

export function useCheckoutPreview(input: { fulfillment: 'ambil' | 'antar'; address_id?: number | null }, enabled: boolean) {
  return useQuery({
    queryKey: ['checkout-preview', input],
    queryFn: async () => (await api.post<{ data: CheckoutPreview }>('/checkout/preview', input)).data.data,
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function usePlaceOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { fulfillment: 'ambil' | 'antar'; address_id?: number | null; prescription_id?: number | null; notes?: string }) =>
      (await api.post<{ data: Order }>('/checkout', input)).data.data,
    onSuccess: (order) => {
      qc.setQueryData(['order', order.code], order)
      qc.invalidateQueries({ queryKey: cartKey })
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}

export function useOrders(page = 1, enabled = true) {
  return useQuery({
    queryKey: ['orders', page],
    queryFn: async () => (await api.get<Paginated<Order>>('/orders', { params: { page } })).data,
    enabled,
  })
}

/** `pollMs`: how often to re-check while the order is still moving (the realtime fallback). */
export function useOrder(code: string | undefined, pollMs?: number) {
  return useQuery({
    queryKey: ['order', code],
    queryFn: async () => (await api.get<{ data: Order }>(`/orders/${code}`)).data.data,
    enabled: !!code,
    refetchInterval: (q) => {
      const status = q.state.data?.status
      return pollMs && status && status !== 'selesai' && status !== 'dibatalkan' ? pollMs : false
    },
  })
}

export type LatLngPoint = { latitude: number; longitude: number }
export type CourierPosition = LatLngPoint & { accuracy_m: number | null; recorded_at: string; distance_remaining_km: number | null }
export type Tracking = {
  status: OrderStatus
  courier: { name: string } | null
  store: LatLngPoint
  destination: LatLngPoint | null
  /** Only while the order is "sedang_diantar". */
  location: CourierPosition | null
  delivery_started_at: string | null
  delivered_at: string | null
}

export function useTracking(code: string, enabled: boolean, pollMs: number | false) {
  return useQuery({
    queryKey: ['tracking', code],
    queryFn: async () => (await api.get<{ data: Tracking }>(`/orders/${code}/tracking`)).data.data,
    enabled,
    refetchInterval: pollMs,
  })
}

function useOrderUpdate() {
  const qc = useQueryClient()
  return (order: Order) => {
    qc.setQueryData(['order', order.code], order)
    qc.invalidateQueries({ queryKey: ['orders'] })
    qc.invalidateQueries({ queryKey: ['staff-orders'] })
  }
}

export function usePayOrder(code: string) {
  const update = useOrderUpdate()
  return useMutation({
    mutationFn: async (method: PaymentMethod) => (await api.post<{ data: PayResult }>(`/orders/${code}/pay`, { method })).data.data,
    onSuccess: (result) => update(result.order),
  })
}

export function useCancelOrder(code: string) {
  const update = useOrderUpdate()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (reason?: string) => (await api.post<{ data: Order }>(`/orders/${code}/cancel`, { reason })).data.data,
    onSuccess: (order) => {
      update(order)
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}

export function useSimulatePayment() {
  const update = useOrderUpdate()
  return useMutation({
    mutationFn: async ({ paymentId, result }: { paymentId: number; result: 'success' | 'failure' }) =>
      (await api.post<{ data: Order }>(`/payments/${paymentId}/simulate`, { result })).data.data,
    onSuccess: update,
  })
}

/*
| Staff (apoteker, admin)
*/
export type StaffOrderFilters = { status?: OrderStatus | ''; aktif?: boolean; q?: string; page?: number }

export function useStaffOrders(filters: StaffOrderFilters) {
  return useQuery({
    queryKey: ['staff-orders', filters],
    queryFn: async () =>
      (
        await api.get<Paginated<Order>>('/staff/orders', {
          params: { status: filters.status || undefined, aktif: filters.aktif ? 1 : undefined, q: filters.q || undefined, page: filters.page },
        })
      ).data,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })
}

export function useReviewPrescription(code: string) {
  const update = useOrderUpdate()
  return useMutation({
    mutationFn: async (input: { decision: 'approve' | 'reject'; note?: string }) =>
      (await api.post<{ data: Order }>(`/staff/orders/${code}/prescription-review`, input)).data.data,
    onSuccess: update,
  })
}

export function useAdvanceOrder(code: string) {
  const update = useOrderUpdate()
  return useMutation({
    mutationFn: async (input: { status: OrderStatus; note?: string }) => (await api.post<{ data: Order }>(`/staff/orders/${code}/status`, input)).data.data,
    onSuccess: update,
  })
}

export function useStaffCancelOrder(code: string) {
  const update = useOrderUpdate()
  return useMutation({
    mutationFn: async (note: string) => (await api.post<{ data: Order }>(`/staff/orders/${code}/cancel`, { note })).data.data,
    onSuccess: update,
  })
}

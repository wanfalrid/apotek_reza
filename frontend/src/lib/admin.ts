import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Golongan, OrderStatus, PrescriptionStatus } from './shop'

export type AdminDashboard = {
  revenue_today: number
  revenue_month: number
  orders_today: number
  orders_by_status: { status: OrderStatus; label: string; count: number }[]
  prescriptions_waiting: number
  consultations_waiting: number | null
  refunds_needed: number
  low_stock_threshold: number
  low_stock: { id: number; name: string; stock: number; unit: string }[]
  low_stock_count: number
}

export function useAdminDashboard() {
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => (await api.get<{ data: AdminDashboard }>('/admin/dashboard')).data.data,
    refetchInterval: 60_000,
  })
}

/*
| Categories
*/
export type AdminCategory = {
  id: number
  name: string
  slug: string
  description: string | null
  icon: string | null
  sort_order: number
  is_active: boolean
  products_count: number
}

export const CATEGORY_ICONS = [
  { value: 'tablet', label: 'Kapsul / obat' },
  { value: 'prescription', label: 'Resep' },
  { value: 'vitamin', label: 'Vitamin' },
  { value: 'device', label: 'Alat kesehatan' },
  { value: 'care', label: 'Perawatan' },
  { value: 'baby', label: 'Ibu & anak' },
] as const

export function useAdminCategories() {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: async () => (await api.get<{ data: AdminCategory[] }>('/admin/categories')).data.data,
  })
}

export type CategoryInput = Partial<Pick<AdminCategory, 'name' | 'slug' | 'description' | 'icon' | 'sort_order' | 'is_active'>>

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: CategoryInput & { id?: number }) =>
      id
        ? (await api.patch<{ data: AdminCategory }>(`/admin/categories/${id}`, body)).data.data
        : (await api.post<{ data: AdminCategory }>('/admin/categories', body)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
    },
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => api.delete(`/admin/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'categories'] }),
  })
}

/*
| Products
*/
export type AdminProduct = {
  id: number
  name: string
  slug: string
  category: { id: number; name: string } | null
  category_id: number
  golongan: Golongan | null
  requires_prescription: boolean
  price: number
  stock: number
  unit: string
  is_active: boolean
  image_url: string | null
  updated_at: string
  description?: string | null
  dosage?: string | null
  warnings?: string | null
}

export type AdminProductFilters = {
  q?: string
  category_id?: number | ''
  golongan?: Golongan | 'none' | ''
  status?: 'aktif' | 'nonaktif' | ''
  stok?: 'menipis' | 'habis' | ''
  sort?: 'name' | 'price' | 'stock' | 'updated_at'
  dir?: 'asc' | 'desc'
  page?: number
}

type ProductPage = { data: AdminProduct[]; meta: { current_page: number; last_page: number; total: number; low_stock_threshold: number } }

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null))

export function useAdminProducts(filters: AdminProductFilters) {
  return useQuery({
    queryKey: ['admin', 'products', filters],
    queryFn: async () => (await api.get<ProductPage>('/admin/products', { params: clean(filters) })).data,
    placeholderData: keepPreviousData,
  })
}

export function useAdminProduct(id: number | undefined) {
  return useQuery({
    queryKey: ['admin', 'product', id],
    queryFn: async () => (await api.get<{ data: AdminProduct }>(`/admin/products/${id}`)).data.data,
    enabled: !!id,
  })
}

function invalidateProducts(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['admin', 'products'] })
  qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] })
  qc.invalidateQueries({ queryKey: ['products'] })
  qc.invalidateQueries({ queryKey: ['product'] })
}

/** Multipart, because of the photo. */
export function useSaveProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: FormData }) =>
      id
        ? (await api.post<{ data: AdminProduct }>(`/admin/products/${id}/update`, body)).data.data
        : (await api.post<{ data: AdminProduct }>('/admin/products', body)).data.data,
    onSuccess: (p) => {
      qc.setQueryData(['admin', 'product', p.id], p)
      invalidateProducts(qc)
    },
  })
}

/** Quick edits from the table (stock, active). */
export function usePatchProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: number; stock?: number; is_active?: boolean }) =>
      (await api.patch<{ data: AdminProduct }>(`/admin/products/${id}/update`, body)).data.data,
    onSuccess: () => invalidateProducts(qc),
  })
}

export function useDeleteProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => api.delete(`/admin/products/${id}`),
    onSuccess: () => invalidateProducts(qc),
  })
}

/*
| Prescriptions (read only)
*/
export type AdminPrescription = {
  id: number
  customer: string | null
  original_name: string
  status: PrescriptionStatus
  status_label: string
  review_note: string | null
  reviewer: string | null
  reviewed_at: string | null
  created_at: string
  orders: string[]
  file_url: string
}

export function useAdminPrescriptions(status: PrescriptionStatus | '', page: number) {
  return useQuery({
    queryKey: ['admin', 'prescriptions', status, page],
    queryFn: async () =>
      (
        await api.get<{ data: AdminPrescription[]; meta: { current_page: number; last_page: number; total: number } }>('/admin/prescriptions', {
          params: clean({ status, page }),
        })
      ).data,
    placeholderData: keepPreviousData,
  })
}

/*
| Reports
*/
export type SalesReport = {
  from: string
  to: string
  totals: { orders: number; subtotal: number; shipping: number; total: number; average: number }
  days: { date: string; orders: number; subtotal: number; shipping: number; total: number }[]
  products: { product_name: string; unit: string; quantity: number; revenue: number }[]
}

export function useSalesReport(from: string, to: string) {
  return useQuery({
    queryKey: ['admin', 'report', from, to],
    queryFn: async () => (await api.get<{ data: SalesReport }>('/admin/reports/sales', { params: { from, to } })).data.data,
    enabled: !!from && !!to && from <= to,
    placeholderData: keepPreviousData,
  })
}

/*
| Settings
*/
export type OpeningHours = ({ open: string; close: string } | null)[]

export type StoreSettings = {
  address: string
  maps_url: string | null
  latitude: number
  longitude: number
  delivery_radius_km: number
  shipping_flat: number
  shipping_per_km: number
  whatsapp: string | null
  sia_number: string | null
  sipa_number: string | null
  pharmacist_name: string
  low_stock_threshold: number
  opening_hours: OpeningHours
  coordinates_confirmed: boolean
  opening_hours_confirmed: boolean
}

export function useStoreSettings() {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => (await api.get<{ data: StoreSettings }>('/admin/settings')).data.data,
  })
}

export function useSaveStoreSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Omit<StoreSettings, 'coordinates_confirmed' | 'opening_hours_confirmed'>) =>
      (await api.put<{ data: StoreSettings }>('/admin/settings', body)).data.data,
    onSuccess: (s) => {
      qc.setQueryData(['admin', 'settings'], s)
      qc.invalidateQueries({ queryKey: ['store'] })
    },
  })
}

/*
| Couriers
*/
export type Courier = { id: number; name: string; phone: string | null; active_deliveries: number }

export function useCouriers(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'couriers'],
    queryFn: async () => (await api.get<{ data: Courier[] }>('/admin/couriers')).data.data,
    enabled,
    staleTime: 30_000,
  })
}

export function useAssignCourier(code: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (courierId: number) => (await api.post(`/admin/orders/${code}/courier`, { courier_id: courierId })).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-orders'] })
      qc.invalidateQueries({ queryKey: ['admin', 'couriers'] })
      qc.invalidateQueries({ queryKey: ['order', code] })
    },
  })
}

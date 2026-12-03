import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Order } from './shop'

export function useCourierOrders() {
  return useQuery({
    queryKey: ['kurir', 'orders'],
    queryFn: async () => (await api.get<{ data: Order[] }>('/kurir/orders')).data.data,
    refetchInterval: 30_000,
  })
}

export function useCourierOrder(code: string | undefined) {
  return useQuery({
    queryKey: ['kurir', 'order', code],
    queryFn: async () => (await api.get<{ data: Order }>(`/kurir/orders/${code}`)).data.data,
    enabled: !!code,
  })
}

function useUpdate() {
  const qc = useQueryClient()
  return (order: Order) => {
    qc.setQueryData(['kurir', 'order', order.code], order)
    qc.invalidateQueries({ queryKey: ['kurir', 'orders'] })
  }
}

export function useStartDelivery(code: string) {
  const update = useUpdate()
  return useMutation({
    mutationFn: async () => (await api.post<{ data: Order }>(`/kurir/orders/${code}/start`)).data.data,
    onSuccess: update,
  })
}

export function useCompleteDelivery(code: string) {
  const update = useUpdate()
  return useMutation({
    mutationFn: async ({ photo, cashCollected }: { photo: File | null; cashCollected: boolean }) => {
      const body = new FormData()
      if (photo) body.append('photo', photo)
      body.append('cash_collected', cashCollected ? '1' : '0')
      return (await api.post<{ data: Order }>(`/kurir/orders/${code}/complete`, body)).data.data
    },
    onSuccess: update,
  })
}

export function sendLocation(code: string, p: { latitude: number; longitude: number; accuracy: number | null }) {
  return api.post(`/kurir/orders/${code}/location`, p)
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import { useUserNotifications, useRealtimeConnected } from './echo'

export type AppNotification = { id: string; title: string; body: string; url: string | null; read: boolean; created_at: string }
type List = { data: AppNotification[]; meta: { unread: number } }

export function useNotifications(userId: number | undefined) {
  const qc = useQueryClient()
  const live = useRealtimeConnected()
  useUserNotifications(userId, () => qc.invalidateQueries({ queryKey: ['notifications'] }))
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get<List>('/notifications')).data,
    enabled: !!userId,
    refetchInterval: live ? 120_000 : 30_000,
  })
}

export function useMarkNotificationRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string | 'all') => (id === 'all' ? api.post('/notifications/read-all') : api.post(`/notifications/${id}/read`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

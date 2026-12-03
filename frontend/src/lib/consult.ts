import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Golongan, Paginated } from './shop'

export type ConsultTopic = 'penggunaan_obat' | 'dosis' | 'efek_samping' | 'interaksi' | 'lainnya'
export type ConsultStatus = 'menunggu' | 'aktif' | 'selesai'

export const TOPICS: { value: ConsultTopic; label: string; hint: string }[] = [
  { value: 'penggunaan_obat', label: 'Penggunaan obat', hint: 'Cara minum, sebelum/sesudah makan, penyimpanan' },
  { value: 'dosis', label: 'Dosis', hint: 'Berapa banyak dan seberapa sering' },
  { value: 'efek_samping', label: 'Efek samping', hint: 'Keluhan setelah minum obat' },
  { value: 'interaksi', label: 'Interaksi obat', hint: 'Boleh diminum bersama obat atau makanan lain?' },
  { value: 'lainnya', label: 'Lainnya', hint: 'Pertanyaan lain seputar obat dan kesehatan' },
]

export type Consultation = {
  id: string
  topic: ConsultTopic
  topic_label: string
  subject: string
  status: ConsultStatus
  status_label: string
  customer?: { name: string }
  pharmacist?: { name: string } | null
  summary: string | null
  claimed_at: string | null
  closed_at: string | null
  last_message_at: string | null
  created_at: string
  can_reply: boolean
  can_close: boolean
  can_claim: boolean
}

export type ConsultMessage = {
  id: number
  kind: 'text' | 'image' | 'product' | 'system'
  body: string | null
  mine: boolean
  sender: { name: string; role: 'apoteker' | 'customer' } | null
  image_url: string | null
  product: {
    name: string
    slug: string
    price: number
    unit: string
    golongan: Golongan | null
    requires_prescription: boolean
    is_active: boolean
    image_url: string | null
  } | null
  created_at: string
}

export function useMyConsultations(enabled = true) {
  return useQuery({
    queryKey: ['consultations', 'mine'],
    queryFn: async () => (await api.get<Paginated<Consultation>>('/consultations')).data,
    enabled,
  })
}

export function useConsultAvailability(enabled = true) {
  return useQuery({
    queryKey: ['consultations', 'availability'],
    queryFn: async () => (await api.get<{ data: { open: boolean; next_opening: string | null } }>('/consultations/availability')).data.data,
    enabled,
    staleTime: 60_000,
  })
}

export function useConsultation(id: string | undefined, pollMs: number | false) {
  return useQuery({
    queryKey: ['consultation', id],
    queryFn: async () => (await api.get<{ data: Consultation }>(`/consultations/${id}`)).data.data,
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.status === 'selesai' ? false : pollMs),
  })
}

export function useConsultMessages(id: string | undefined, pollMs: number | false) {
  return useQuery({
    queryKey: ['consultation-messages', id],
    queryFn: async () => (await api.get<{ data: ConsultMessage[] }>(`/consultations/${id}/messages`)).data.data,
    enabled: !!id,
    refetchInterval: pollMs,
  })
}

export function useOpenConsultation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { topic: ConsultTopic; subject: string; body: string; image: File | null }) => {
      const body = new FormData()
      body.append('topic', input.topic)
      body.append('subject', input.subject)
      if (input.body) body.append('body', input.body)
      if (input.image) body.append('image', input.image)
      return (await api.post<{ data: Consultation }>('/consultations', body)).data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consultations'] }),
  })
}

export function useSendMessage(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { body?: string; image?: File | null; product_id?: number }) => {
      const body = new FormData()
      if (input.body) body.append('body', input.body)
      if (input.image) body.append('image', input.image)
      if (input.product_id) body.append('product_id', String(input.product_id))
      return (await api.post<{ data: ConsultMessage }>(`/consultations/${id}/messages`, body)).data.data
    },
    onSuccess: (m) => {
      qc.setQueryData<ConsultMessage[]>(['consultation-messages', id], (all) => (all && !all.some((x) => x.id === m.id) ? [...all, m] : all))
      qc.invalidateQueries({ queryKey: ['consultation-messages', id] })
    },
  })
}

export function useCloseConsultation(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (summary?: string) => (await api.post<{ data: Consultation }>(`/consultations/${id}/close`, { summary })).data.data,
    onSuccess: (c) => {
      qc.setQueryData(['consultation', id], c)
      qc.invalidateQueries({ queryKey: ['consultation-messages', id] })
      qc.invalidateQueries({ queryKey: ['consultations'] })
    },
  })
}

/*
| Pharmacist / admin
*/
export type QueueScope = 'menunggu' | 'saya' | 'selesai'

export function useConsultQueue(scope: QueueScope, pollMs: number | false) {
  return useQuery({
    queryKey: ['consultations', 'queue', scope],
    queryFn: async () => (await api.get<Paginated<Consultation>>('/apoteker/consultations', { params: { scope } })).data,
    placeholderData: keepPreviousData,
    refetchInterval: pollMs,
  })
}

export function useClaimConsultation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post<{ data: Consultation }>(`/apoteker/consultations/${id}/claim`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consultations'] }),
  })
}

export function useAllConsultations(status: ConsultStatus | '', page: number) {
  return useQuery({
    queryKey: ['consultations', 'all', status, page],
    queryFn: async () => (await api.get<Paginated<Consultation>>('/admin/consultations', { params: { status: status || undefined, page } })).data,
    placeholderData: keepPreviousData,
  })
}

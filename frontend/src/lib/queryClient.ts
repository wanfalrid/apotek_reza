import { QueryClient } from '@tanstack/react-query'
import { isApiError } from './api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // 4xx answers are final; only retry network/server failures.
      retry: (count, e) => count < 2 && !(isApiError(e) && (e.response?.status ?? 500) < 500),
    },
  },
})

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { forceSignOut } from '@shared/lib/auth/session'
import {
    apiGetSessions,
    apiRevokeOtherSessions,
    apiRevokeSession,
} from '../api/client'
import { refreshScheduler } from '../lib/refreshScheduler'

// Las sesiones activas del usuario (S9.4, ASVS 7.5.2): verlas y cerrarlas.
// Cerrar pide la contraseña otra vez.

export const SESSIONS_QUERY_KEY = ['auth', 'sessions'] as const

export function useSessions() {
    return useQuery({
        queryKey: SESSIONS_QUERY_KEY,
        queryFn: async () => (await apiGetSessions()).data,
    })
}

type RevokeOne = { id: number; password: string; current: boolean }

export function useRevokeSession() {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({ id, password }: RevokeOne) =>
            apiRevokeSession(id, { password }).then((r) => r.data),
        onSuccess: (_, { current }) => {
            if (current) {
                // La de esta pestaña: el backend ya borró la cookie
                refreshScheduler.stop()
                forceSignOut()
                return
            }
            return qc.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY })
        },
    })
}

export function useRevokeOtherSessions() {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (password: string) =>
            apiRevokeOtherSessions({ password }).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY }),
    })
}

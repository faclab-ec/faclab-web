import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useAuthStore } from '@/stores/useAuthStore'
import { ROLE } from '@/constants/roles.constant'
import { refreshSession } from '@shared/lib/auth/session'
import { ApiError } from '@/utils/errors/ApiError'
import type { Session } from '@/@types/auth'
import { ME_QUERY_KEY, useChangePassword } from '../useAuth'
import * as api from '../../api/client'

vi.mock('../../api/client')
vi.mock('@shared/lib/auth/session', () => ({ refreshSession: vi.fn() }))
vi.mock('../../lib/refreshScheduler', () => ({
    refreshScheduler: { start: vi.fn(), stop: vi.fn() },
}))

const session = (mustChangePassword: boolean): Session => ({
    id: 7,
    username: 'ana',
    fullName: null,
    role: ROLE.ADMIN,
    permissions: [],
    mustChangePassword,
    tenant: {
        id: 'aaaaaaaa-0000-4000-8000-000000000001',
        ruc: '0190000000001',
        legalName: 'Ferretería A',
        tradeName: null,
    },
    tenants: [],
    branches: [],
})

const envelope = <T>(data: T) => ({
    data,
    meta: { requestId: 'req-1', timestamp: '2026-12-09T00:00:00Z' },
})

const BODY = { currentPassword: 'temporal-123', newPassword: 'Granos-2026-x' }

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
    vi.clearAllMocks()
    // Como después del login: el /me que obliga a cambiar la contraseña,
    // vigente en la caché por 5 minutos
    qc = new QueryClient({
        defaultOptions: {
            queries: { staleTime: 5 * 60 * 1000 },
            mutations: { retry: false },
        },
    })
    qc.setQueryData(ME_QUERY_KEY, session(true))
    useAuthStore
        .getState()
        .signIn({ accessToken: 'at-1', expiresIn: 900 }, session(true))
    vi.mocked(refreshSession).mockResolvedValue({
        accessToken: 'at-2',
        tokenType: 'Bearer',
        expiresIn: 900,
        tenant: session(true).tenant,
    })
})

describe('useChangePassword', () => {
    it('reads /me again instead of the cached one, which still asked for the change', async () => {
        vi.mocked(api.apiChangePassword).mockResolvedValue(undefined as never)
        vi.mocked(api.apiMe).mockResolvedValue(envelope(session(false)))
        const { result } = renderHook(() => useChangePassword(), { wrapper })

        const renewed = await act(() => result.current.mutateAsync(BODY))

        expect(api.apiChangePassword).toHaveBeenCalledWith(BODY)
        expect(refreshSession).toHaveBeenCalled()
        expect(api.apiMe).toHaveBeenCalled()
        expect(renewed.mustChangePassword).toBe(false)
        expect(useAuthStore.getState().session?.mustChangePassword).toBe(false)
        expect(qc.getQueryData<Session>(ME_QUERY_KEY)?.mustChangePassword).toBe(
            false
        )
    })

    it('renews nothing when the current password is refused', async () => {
        vi.mocked(api.apiChangePassword).mockRejectedValue(
            new ApiError({
                code: 'INVALID_CREDENTIALS',
                message: 'current password is incorrect',
                status: 401,
            })
        )
        const { result } = renderHook(() => useChangePassword(), { wrapper })

        await act(() => result.current.mutateAsync(BODY).catch(() => undefined))

        expect(refreshSession).not.toHaveBeenCalled()
        expect(api.apiMe).not.toHaveBeenCalled()
        expect(useAuthStore.getState().accessToken).toBe('at-1')
        expect(useAuthStore.getState().session?.mustChangePassword).toBe(true)
    })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useAuthStore } from '@/stores/useAuthStore'
import { ROLE } from '@/constants/roles.constant'
import type { Session, TenantSummary, TokenPair } from '@/@types/auth'
import {
    useFinishLogin,
    useLogin,
    useTwoFactorLogin,
    useTwoFactorLoginEnroll,
} from '../useAuth'
import * as api from '../../api/client'

vi.mock('../../api/client')
vi.mock('@shared/lib/auth/navigationRef', () => ({ navigateTo: vi.fn() }))
vi.mock('../../lib/refreshScheduler', () => ({
    refreshScheduler: { start: vi.fn(), stop: vi.fn() },
}))

const TENANT: TenantSummary = {
    id: 'aaaaaaaa-0000-4000-8000-000000000001',
    ruc: '0190000000001',
    legalName: 'Ferretería A',
    tradeName: null,
}

const session: Session = {
    id: 7,
    username: 'ana',
    fullName: null,
    role: ROLE.ADMIN,
    permissions: [],
    mustChangePassword: false,
    tenant: TENANT,
    tenants: [{ ...TENANT, role: ROLE.ADMIN }],
    branches: [],
}

const pair: TokenPair = {
    accessToken: 'at-a',
    tokenType: 'Bearer',
    expiresIn: 900,
    tenant: TENANT,
}

const envelope = <T>(data: T) => ({
    data,
    meta: { requestId: 'req-1', timestamp: '2026-12-04T00:00:00Z' },
})

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.getState().clear()
    qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
})

describe('the login with a second factor (S9.5)', () => {
    it('after the password asks for the code and opens nothing', async () => {
        vi.mocked(api.apiLogin).mockResolvedValue(
            envelope({ twoFactorToken: '2fa', expiresIn: 300, step: 'verify' })
        )
        const { result } = renderHook(() => useLogin(), { wrapper })

        const outcome = await act(() =>
            result.current.mutateAsync({ username: 'ana', password: 'x' })
        )

        expect(outcome).toEqual({
            status: 'two-factor',
            challenge: { twoFactorToken: '2fa', expiresIn: 300, step: 'verify' },
        })
        expect(api.apiMe).not.toHaveBeenCalled()
        expect(useAuthStore.getState().accessToken).toBeNull()
        // The token of the second step never reaches the browser's storage
        expect(JSON.stringify(Object.entries(localStorage))).not.toContain(
            '2fa'
        )
    })

    it('the code opens the session', async () => {
        vi.mocked(api.apiLoginTwoFactor).mockResolvedValue(envelope(pair))
        vi.mocked(api.apiMe).mockResolvedValue(envelope(session))
        const { result } = renderHook(() => useTwoFactorLogin(), { wrapper })

        const outcome = await act(() =>
            result.current.mutateAsync({
                twoFactorToken: '2fa',
                body: { recoveryCode: 'abcd-efgh' },
            })
        )

        expect(api.apiLoginTwoFactor).toHaveBeenCalledWith('2fa', {
            recoveryCode: 'abcd-efgh',
        })
        expect(outcome.status).toBe('signed-in')
        expect(useAuthStore.getState().accessToken).toBe('at-a')
    })

    it('the enrollment opens nothing until the codes are saved', async () => {
        vi.mocked(api.apiLoginTwoFactorEnroll).mockResolvedValue(
            envelope({ recoveryCodes: ['aaaa-bbbb'], login: pair })
        )
        vi.mocked(api.apiMe).mockResolvedValue(envelope(session))
        const enroll = renderHook(() => useTwoFactorLoginEnroll(), { wrapper })

        const enrolled = await act(() =>
            enroll.result.current.mutateAsync({
                twoFactorToken: '2fa',
                code: '123456',
            })
        )

        expect(enrolled.recoveryCodes).toEqual(['aaaa-bbbb'])
        expect(useAuthStore.getState().accessToken).toBeNull()

        const finish = renderHook(() => useFinishLogin(), { wrapper })
        const outcome = await act(() =>
            finish.result.current.mutateAsync(enrolled.login)
        )

        expect(outcome.status).toBe('signed-in')
        expect(useAuthStore.getState().accessToken).toBe('at-a')
    })
})

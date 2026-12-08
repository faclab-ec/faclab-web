import { createElement } from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/client'
import {
    useDisableMyTwoFactor,
    usePlatformLogin,
    usePlatformSignOut,
    usePlatformTwoFactorEnroll,
    usePlatformTwoFactorLogin,
    useSuspendTenant,
} from '../hooks/usePlatform'
import { usePlatformStore } from '../store/usePlatformStore'

vi.mock('../api/client')

const wrapper = ({ children }: { children: React.ReactNode }) =>
    createElement(
        QueryClientProvider,
        {
            client: new QueryClient({
                defaultOptions: { queries: { retry: false } },
            }),
        },
        children
    )

describe('the platform console session', () => {
    beforeEach(() => {
        usePlatformStore.getState().clear()
        vi.resetAllMocks()
    })

    it('asks for the second factor after the password (S9.5)', async () => {
        vi.mocked(api.platformLogin).mockResolvedValue({
            data: { twoFactorToken: '2fa', expiresIn: 300, step: 'verify' },
            meta: { requestId: 'r', timestamp: 't' },
        })

        const { result } = renderHook(() => usePlatformLogin(), { wrapper })
        result.current.mutate({ username: 'ops', password: 'x' })

        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(result.current.data?.step).toBe('verify')
        // The password alone opens nothing
        expect(usePlatformStore.getState().accessToken).toBeNull()
    })

    it('keeps the operator token in memory after the code', async () => {
        vi.mocked(api.platformLoginTwoFactor).mockResolvedValue({
            data: {
                accessToken: 'tok',
                expiresIn: 900,
                tokenType: 'Bearer',
                username: 'ops',
                displayName: 'Ops',
            },
            meta: { requestId: 'r', timestamp: 't' },
        })

        const { result } = renderHook(() => usePlatformTwoFactorLogin(), {
            wrapper,
        })
        result.current.mutate({
            twoFactorToken: '2fa',
            body: { code: '123456' },
        })

        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(api.platformLoginTwoFactor).toHaveBeenCalledWith('2fa', {
            code: '123456',
        })
        const state = usePlatformStore.getState()
        expect(state.accessToken).toBe('tok')
        expect(state.operatorName).toBe('Ops')
        expect(state.expiresAt).toBeGreaterThan(Date.now())
        // Nothing of it reaches the browser's storage
        expect(JSON.stringify({ ...localStorage })).not.toContain('tok')
    })

    it('opens no session while the operator saves the recovery codes', async () => {
        vi.mocked(api.platformLoginTwoFactorEnroll).mockResolvedValue({
            data: {
                recoveryCodes: ['aaaa-bbbb'],
                login: {
                    accessToken: 'tok',
                    expiresIn: 900,
                    tokenType: 'Bearer',
                    username: 'ops',
                    displayName: 'Ops',
                },
            },
            meta: { requestId: 'r', timestamp: 't' },
        })

        const { result } = renderHook(() => usePlatformTwoFactorEnroll(), {
            wrapper,
        })
        result.current.mutate({ twoFactorToken: '2fa', code: '123456' })

        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(result.current.data?.recoveryCodes).toEqual(['aaaa-bbbb'])
        expect(usePlatformStore.getState().accessToken).toBeNull()
    })

    it('leaves the session empty when the login fails', async () => {
        vi.mocked(api.platformLogin).mockRejectedValue(new Error('no'))

        const { result } = renderHook(() => usePlatformLogin(), { wrapper })
        result.current.mutate({ username: 'ops', password: 'bad' })

        await waitFor(() => expect(result.current.isError).toBe(true))
        expect(usePlatformStore.getState().accessToken).toBeNull()
    })

    it('signs out with a notice for the next sign-in, which a sign-in clears', () => {
        usePlatformStore.getState().signIn({
            accessToken: 'tok',
            expiresIn: 900,
            displayName: 'Ops',
        })

        const { result } = renderHook(() => usePlatformSignOut(), { wrapper })
        result.current('Ingresa de nuevo')

        expect(usePlatformStore.getState()).toMatchObject({
            accessToken: null,
            notice: 'Ingresa de nuevo',
        })
        usePlatformStore.getState().signIn({
            accessToken: 'tok',
            expiresIn: 900,
            displayName: 'Ops',
        })
        expect(usePlatformStore.getState().notice).toBeNull()
    })

    it('turns the factor off with the password and a code', async () => {
        vi.mocked(api.disableMyTwoFactor).mockResolvedValue(undefined)

        const { result } = renderHook(() => useDisableMyTwoFactor(), {
            wrapper,
        })
        result.current.mutate({ password: 'pw', code: '123456' })

        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(api.disableMyTwoFactor).toHaveBeenCalledWith({
            password: 'pw',
            code: '123456',
        })
    })

    it('suspends a company with its reason', async () => {
        vi.mocked(api.suspendTenant).mockResolvedValue({
            data: { status: 'suspended', revokedSessions: 2 },
            meta: { requestId: 'r', timestamp: 't' },
        })

        const { result } = renderHook(() => useSuspendTenant(), { wrapper })
        result.current.mutate({ id: 't1', reason: 'falta de pago' })

        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(api.suspendTenant).toHaveBeenCalledWith('t1', 'falta de pago')
    })
})

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '../api/client'
import { usePlatformStore } from '../store/usePlatformStore'
import type {
    ChangePasswordRequest,
    TwoFactorCode,
    TwoFactorReauthRequest,
} from '@/@types/auth'
import type {
    ChangeSubscriptionInput,
    CreateTenantInput,
    PlatformLoginResult,
    TenantStatus,
} from '../model/types'

export const PLATFORM_KEY = ['platform'] as const

/** La contraseña del operador: responde el paso del segundo factor (S9.5) */
export const usePlatformLogin = () =>
    useMutation({
        mutationFn: async (values: { username: string; password: string }) =>
            (await api.platformLogin(values.username, values.password)).data,
    })

/** Guarda el token del operador, solo en memoria */
export const usePlatformSignIn = () => {
    const signIn = usePlatformStore((state) => state.signIn)
    return (data: PlatformLoginResult) =>
        signIn({
            accessToken: data.accessToken,
            expiresIn: data.expiresIn,
            displayName: data.displayName,
        })
}

/** El código de la app o uno de recuperación: abre la consola */
export const usePlatformTwoFactorLogin = () => {
    const signIn = usePlatformSignIn()
    return useMutation({
        mutationFn: async (values: {
            twoFactorToken: string
            body: TwoFactorCode
        }) =>
            (
                await api.platformLoginTwoFactor(
                    values.twoFactorToken,
                    values.body
                )
            ).data,
        onSuccess: signIn,
    })
}

export const usePlatformTwoFactorSetup = () =>
    useMutation({
        mutationFn: async (twoFactorToken: string) =>
            (await api.platformLoginTwoFactorSetup(twoFactorToken)).data,
    })

/**
 * Activa el segundo factor del operador. El token queda sin guardar hasta que
 * el operador guarda sus códigos (`usePlatformSignIn`): guardarlo antes
 * saca de la página de ingreso.
 */
export const usePlatformTwoFactorEnroll = () =>
    useMutation({
        mutationFn: async (values: { twoFactorToken: string; code: string }) =>
            (
                await api.platformLoginTwoFactorEnroll(
                    values.twoFactorToken,
                    values.code
                )
            ).data,
    })

export const usePlatformSignOut = () => {
    const queryClient = useQueryClient()
    const clear = usePlatformStore((state) => state.clear)
    return (notice?: string) => {
        clear(notice)
        queryClient.removeQueries({ queryKey: PLATFORM_KEY })
    }
}

const MY_TWO_FACTOR_KEY = [...PLATFORM_KEY, 'account', 'two-factor'] as const

/** El segundo factor del propio operador */
export const useMyTwoFactor = () =>
    useQuery({
        queryKey: MY_TWO_FACTOR_KEY,
        queryFn: async () => (await api.getMyTwoFactor()).data,
    })

export const useChangeMyPassword = () =>
    useMutation({
        mutationFn: (body: ChangePasswordRequest) => api.changeMyPassword(body),
    })

/** Códigos de recuperación nuevos: los anteriores dejan de servir */
export const useRegenerateMyRecoveryCodes = () => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (body: TwoFactorReauthRequest) =>
            (await api.regenerateMyRecoveryCodes(body)).data.recoveryCodes,
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: MY_TWO_FACTOR_KEY }),
    })
}

/**
 * Apaga el segundo factor para cambiar de app: la consola siempre lo pide,
 * así que quien lo llama cierra la consola y el siguiente ingreso lo configura
 */
export const useDisableMyTwoFactor = () =>
    useMutation({
        mutationFn: (body: TwoFactorReauthRequest) =>
            api.disableMyTwoFactor(body),
    })

export const useTenants = (filters: {
    q?: string
    status?: TenantStatus
    limit: number
    offset: number
}) =>
    useQuery({
        queryKey: [...PLATFORM_KEY, 'tenants', filters],
        queryFn: async () => (await api.listTenants(filters)).data,
    })

export const useTenant = (id: string | undefined) =>
    useQuery({
        queryKey: [...PLATFORM_KEY, 'tenant', id],
        queryFn: async () => (await api.getTenant(id!)).data,
        enabled: !!id,
    })

export const usePlans = () =>
    useQuery({
        queryKey: [...PLATFORM_KEY, 'plans'],
        queryFn: async () => (await api.listPlans()).data,
        staleTime: 60_000,
    })

const useInvalidate = () => {
    const queryClient = useQueryClient()
    return () => queryClient.invalidateQueries({ queryKey: PLATFORM_KEY })
}

export const useCreateTenant = () => {
    const invalidate = useInvalidate()
    return useMutation({
        mutationFn: async (body: CreateTenantInput) =>
            (await api.createTenant(body)).data,
        onSuccess: invalidate,
    })
}

export const useSuspendTenant = () => {
    const invalidate = useInvalidate()
    return useMutation({
        mutationFn: async (values: { id: string; reason?: string }) =>
            (await api.suspendTenant(values.id, values.reason)).data,
        onSuccess: invalidate,
    })
}

export const useActivateTenant = () => {
    const invalidate = useInvalidate()
    return useMutation({
        mutationFn: async (id: string) => (await api.activateTenant(id)).data,
        onSuccess: invalidate,
    })
}

export const useChangeSubscription = () => {
    const invalidate = useInvalidate()
    return useMutation({
        mutationFn: async (values: {
            id: string
            body: ChangeSubscriptionInput
        }) => (await api.changeSubscription(values.id, values.body)).data,
        onSuccess: invalidate,
    })
}

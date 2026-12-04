import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TwoFactorReauthRequest } from '@/@types/auth'
import {
    apiDisableTwoFactor,
    apiEnableTwoFactor,
    apiGetTwoFactor,
    apiRegenerateRecoveryCodes,
    apiStartTwoFactorSetup,
} from '../api/client'

// La verificación en dos pasos del usuario, desde su cuenta (S9.5). Cambiarla
// pide la contraseña otra vez; apagarla o pedir códigos nuevos, también un
// código de la app o uno de recuperación (ASVS 7.5.1).

export const TWO_FACTOR_QUERY_KEY = ['auth', 'two-factor'] as const

export function useTwoFactorStatus() {
    return useQuery({
        queryKey: TWO_FACTOR_QUERY_KEY,
        queryFn: async () => (await apiGetTwoFactor()).data,
    })
}

export function useStartTwoFactorSetup() {
    return useMutation({
        mutationFn: async (password: string) =>
            (await apiStartTwoFactorSetup(password)).data,
    })
}

export function useEnableTwoFactor() {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: async (code: string) =>
            (await apiEnableTwoFactor(code)).data.recoveryCodes,
        onSuccess: () => qc.invalidateQueries({ queryKey: TWO_FACTOR_QUERY_KEY }),
    })
}

export function useRegenerateRecoveryCodes() {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: async (body: TwoFactorReauthRequest) =>
            (await apiRegenerateRecoveryCodes(body)).data.recoveryCodes,
        onSuccess: () => qc.invalidateQueries({ queryKey: TWO_FACTOR_QUERY_KEY }),
    })
}

export function useDisableTwoFactor() {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (body: TwoFactorReauthRequest) => apiDisableTwoFactor(body),
        onSuccess: () => qc.invalidateQueries({ queryKey: TWO_FACTOR_QUERY_KEY }),
    })
}

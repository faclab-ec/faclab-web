import axios from 'axios'
import type { AxiosError, AxiosRequestConfig } from 'axios'
import appConfig from '@/configs/app.config'
import type { DataResponse } from '@/@types/api'
import type {
    ChangePasswordRequest,
    RecoveryCodes,
    TwoFactorChallenge,
    TwoFactorCode,
    TwoFactorReauthRequest,
    TwoFactorSetup,
    TwoFactorStatus,
} from '@/@types/auth'
import { fromAxiosError } from '@/utils/errors/ApiError'
import { usePlatformStore } from '../store/usePlatformStore'
import type {
    ChangeSubscriptionInput,
    CreatedTenant,
    CreateTenantInput,
    PlatformEnrolledLogin,
    PlatformLoginResult,
    PlatformPlan,
    TenantDetail,
    TenantList,
    TenantStatus,
} from '../model/types'

const PLATFORM = `${appConfig.apiBaseUrl}/api/platform`

/**
 * Cliente propio de la consola: su token no es el de una empresa, así que no
 * pasa por `httpClient` (que renueva y cierra la sesión de la empresa). Un
 * token vencido o revocado limpia solo la sesión de plataforma.
 */
const instance = axios.create({ timeout: 60000 })

instance.interceptors.request.use((config) => {
    const token = usePlatformStore.getState().accessToken
    if (token && !config.headers.has('Authorization')) {
        config.headers.set('Authorization', `Bearer ${token}`)
    }
    return config
})

instance.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        const apiError = fromAxiosError(error)
        if (
            [
                'TOKEN_EXPIRED',
                'INVALID_TOKEN',
                'AUTHENTICATION_REQUIRED',
            ].includes(apiError.code) &&
            usePlatformStore.getState().accessToken
        ) {
            usePlatformStore.getState().clear()
        }
        return Promise.reject(apiError)
    }
)

const request = async <T>(config: AxiosRequestConfig): Promise<T> =>
    (await instance.request<T>(config)).data

/**
 * La contraseña: la consola siempre pide el segundo factor después (S9.5),
 * así que responde el token para darlo (`verify`) o configurarlo (`enroll`).
 */
export const platformLogin = (username: string, password: string) =>
    request<DataResponse<TwoFactorChallenge>>({
        method: 'POST',
        url: `${PLATFORM}/auth/login`,
        data: { username, password },
    })

const withTwoFactorToken = (twoFactorToken: string) => ({
    Authorization: `Bearer ${twoFactorToken}`,
})

export const platformLoginTwoFactor = (
    twoFactorToken: string,
    body: TwoFactorCode
) =>
    request<DataResponse<PlatformLoginResult>>({
        method: 'POST',
        url: `${PLATFORM}/auth/login/two-factor`,
        data: body,
        headers: withTwoFactorToken(twoFactorToken),
    })

export const platformLoginTwoFactorSetup = (twoFactorToken: string) =>
    request<DataResponse<TwoFactorSetup>>({
        method: 'POST',
        url: `${PLATFORM}/auth/login/two-factor/setup`,
        headers: withTwoFactorToken(twoFactorToken),
    })

export const platformLoginTwoFactorEnroll = (
    twoFactorToken: string,
    code: string
) =>
    request<DataResponse<PlatformEnrolledLogin>>({
        method: 'POST',
        url: `${PLATFORM}/auth/login/two-factor/enroll`,
        data: { code },
        headers: withTwoFactorToken(twoFactorToken),
    })

// La cuenta del propio operador, sin empresa: su contraseña y su segundo
// factor. Cambiar el factor pide la contraseña y un código otra vez.

export const getMyTwoFactor = () =>
    request<DataResponse<TwoFactorStatus>>({
        method: 'GET',
        url: `${PLATFORM}/account/two-factor`,
    })

export const changeMyPassword = (body: ChangePasswordRequest) =>
    request<void>({
        method: 'POST',
        url: `${PLATFORM}/account/change-password`,
        data: body,
    })

export const regenerateMyRecoveryCodes = (body: TwoFactorReauthRequest) =>
    request<DataResponse<RecoveryCodes>>({
        method: 'POST',
        url: `${PLATFORM}/account/two-factor/recovery-codes`,
        data: body,
    })

/** Lo apaga: el siguiente ingreso a la consola lo configura de nuevo */
export const disableMyTwoFactor = (body: TwoFactorReauthRequest) =>
    request<void>({
        method: 'POST',
        url: `${PLATFORM}/account/two-factor/disable`,
        data: body,
    })

export const listTenants = (params: {
    q?: string
    status?: TenantStatus
    limit?: number
    offset?: number
}) =>
    request<DataResponse<TenantList>>({
        method: 'GET',
        url: `${PLATFORM}/tenants`,
        params,
    })

export const getTenant = (id: string) =>
    request<DataResponse<TenantDetail>>({
        method: 'GET',
        url: `${PLATFORM}/tenants/${id}`,
    })

export const createTenant = (body: CreateTenantInput) =>
    request<DataResponse<CreatedTenant>>({
        method: 'POST',
        url: `${PLATFORM}/tenants`,
        data: body,
    })

export const suspendTenant = (id: string, reason?: string) =>
    request<DataResponse<{ status: TenantStatus; revokedSessions: number }>>({
        method: 'POST',
        url: `${PLATFORM}/tenants/${id}/suspend`,
        data: { reason },
    })

export const activateTenant = (id: string) =>
    request<DataResponse<{ status: TenantStatus }>>({
        method: 'POST',
        url: `${PLATFORM}/tenants/${id}/activate`,
        data: {},
    })

export const changeSubscription = (id: string, body: ChangeSubscriptionInput) =>
    request<DataResponse<unknown>>({
        method: 'PUT',
        url: `${PLATFORM}/tenants/${id}/subscription`,
        data: body,
    })

export const listPlans = () =>
    request<DataResponse<PlatformPlan[]>>({
        method: 'GET',
        url: `${PLATFORM}/plans`,
    })

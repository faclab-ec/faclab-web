import { httpClient } from '@shared/lib/http/httpClient'
import appConfig from '@/configs/app.config'
import type { DataResponse } from '@/@types/api'
import type {
    AuthSessionInfo,
    ChangePasswordRequest,
    CompletedLogin,
    EnrolledLogin,
    LoginRequest,
    LoginResponse,
    MeResponse,
    RecoveryCodes,
    RevokedSessions,
    RevokeSessionsRequest,
    SelectTenantRequest,
    TokenPair,
    TwoFactorCode,
    TwoFactorReauthRequest,
    TwoFactorSetup,
    TwoFactorStatus,
} from '@/@types/auth'

const AUTH = appConfig.authApiHost

// El refresh no vive aquí: usa `refreshSession` de @shared/lib/auth/session,
// que deduplica las llamadas y guarda el access token en el store.
//
// Login (sus dos pasos), select-tenant, refresh y logout van con `withCredentials`: el
// backend responde (o lee) la cookie HttpOnly del refresh token. El resto de
// llamadas no la necesita, y faclab-invoicing no acepta credenciales por CORS.

export const apiLogin = (body: LoginRequest) =>
    httpClient.post<DataResponse<LoginResponse>>(`${AUTH}/login`, body, {
        withCredentials: true,
    })

const withTwoFactorToken = (twoFactorToken: string) => ({
    withCredentials: true,
    headers: { Authorization: `Bearer ${twoFactorToken}` },
})

/** Segundo paso del login (S9.5): un código de la app o uno de recuperación */
export const apiLoginTwoFactor = (twoFactorToken: string, body: TwoFactorCode) =>
    httpClient.post<DataResponse<CompletedLogin>>(
        `${AUTH}/login/two-factor`,
        body,
        withTwoFactorToken(twoFactorToken)
    )

/** La clave y el QR para configurar la app durante el login */
export const apiLoginTwoFactorSetup = (twoFactorToken: string) =>
    httpClient.post<DataResponse<TwoFactorSetup>>(
        `${AUTH}/login/two-factor/setup`,
        undefined,
        withTwoFactorToken(twoFactorToken)
    )

/** Activa el segundo factor con el primer código y termina el login */
export const apiLoginTwoFactorEnroll = (twoFactorToken: string, code: string) =>
    httpClient.post<DataResponse<EnrolledLogin>>(
        `${AUTH}/login/two-factor/enroll`,
        { code },
        withTwoFactorToken(twoFactorToken)
    )

/**
 * Abre la sesión en una empresa. Tras el login se autentica con el token de
 * selección; para cambiar de empresa, con el access token vigente (lo pone el
 * interceptor), y el backend cierra la sesión anterior.
 */
export const apiSelectTenant = (
    body: SelectTenantRequest,
    selectionToken?: string
) =>
    httpClient.post<DataResponse<TokenPair>>(`${AUTH}/select-tenant`, body, {
        withCredentials: true,
        headers: selectionToken
            ? { Authorization: `Bearer ${selectionToken}` }
            : undefined,
    })

/**
 * Con `accessToken`, lee la sesión de un token que todavía no está en el
 * store (el de la empresa recién elegida).
 */
export const apiMe = (accessToken?: string) =>
    httpClient.get<DataResponse<MeResponse>>(`${AUTH}/me`, {
        headers: accessToken
            ? { Authorization: `Bearer ${accessToken}` }
            : undefined,
    })

export const apiChangePassword = (body: ChangePasswordRequest) =>
    httpClient.post<void>(`${AUTH}/change-password`, body)

// Revoca la sesión en el servidor y borra la cookie del refresh token
export const apiLogout = () =>
    httpClient.post<void>(`${AUTH}/logout`, undefined, {
        withCredentials: true,
    })

/** Las sesiones activas del usuario, en todas sus empresas (S9.4) */
export const apiGetSessions = () =>
    httpClient.get<DataResponse<AuthSessionInfo[]>>(`${AUTH}/sessions`)

/**
 * Cierra una sesión del usuario. Si es la de esta pestaña, el backend borra
 * también la cookie (de ahí `withCredentials`).
 */
export const apiRevokeSession = (id: number, body: RevokeSessionsRequest) =>
    httpClient.post<DataResponse<RevokedSessions>>(
        `${AUTH}/sessions/${id}/revoke`,
        body,
        { withCredentials: true }
    )

/** Cierra todas las sesiones del usuario menos la de esta pestaña */
export const apiRevokeOtherSessions = (body: RevokeSessionsRequest) =>
    httpClient.post<DataResponse<RevokedSessions>>(
        `${AUTH}/sessions/revoke-others`,
        body
    )

/** El segundo factor del usuario (S9.5) */
export const apiGetTwoFactor = () =>
    httpClient.get<DataResponse<TwoFactorStatus>>(`${AUTH}/two-factor`)

/** Empieza a configurarlo: pide la contraseña otra vez */
export const apiStartTwoFactorSetup = (password: string) =>
    httpClient.post<DataResponse<TwoFactorSetup>>(`${AUTH}/two-factor/setup`, {
        password,
    })

/** Lo activa con un código de la app; responde los códigos de recuperación */
export const apiEnableTwoFactor = (code: string) =>
    httpClient.post<DataResponse<RecoveryCodes>>(`${AUTH}/two-factor/enable`, {
        code,
    })

export const apiRegenerateRecoveryCodes = (body: TwoFactorReauthRequest) =>
    httpClient.post<DataResponse<RecoveryCodes>>(
        `${AUTH}/two-factor/recovery-codes`,
        body
    )

export const apiDisableTwoFactor = (body: TwoFactorReauthRequest) =>
    httpClient.post<void>(`${AUTH}/two-factor/disable`, body)

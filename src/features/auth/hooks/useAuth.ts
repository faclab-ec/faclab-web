import { useEffect, useState } from 'react'
import {
    useMutation,
    useQuery,
    useQueryClient,
    type QueryClient,
} from '@tanstack/react-query'
import { useAuthStore } from '@/stores/useAuthStore'
import {
    apiChangePassword,
    apiLogin,
    apiLoginTwoFactor,
    apiLoginTwoFactorEnroll,
    apiLoginTwoFactorSetup,
    apiLogout,
    apiMe,
    apiSelectTenant,
} from '../api/client'
import { navigateTo } from '@shared/lib/auth/navigationRef'
import appConfig from '@/configs/app.config'
import { forceSignOut, refreshSession } from '@shared/lib/auth/session'
import { authChannel } from '@shared/lib/auth/authChannel'
import sessionHint from '@shared/lib/auth/sessionHint'
import { queryClient } from '@shared/lib/react-query'
import { refreshScheduler } from '../lib/refreshScheduler'
import { entryPathFor } from '../lib/entryPath'
import type {
    ChangePasswordRequest,
    CompletedLogin,
    EnrolledLogin,
    LoginRequest,
    MeResponse,
    Session,
    TenantOption,
    TwoFactorChallenge,
    TwoFactorCode,
    TwoFactorSetup,
} from '@/@types/auth'

export const ME_QUERY_KEY = ['auth', 'me'] as const

type Tokens = { accessToken: string; expiresIn: number }

/**
 * Lee `/me` del servidor y lo deja en la caché. Nunca la copia en caché: una
 * sesión recién abierta o renovada puede decir otra cosa (empresa, rol, si
 * debe cambiar la contraseña) que la de hace un momento.
 */
async function readSession(
    qc: QueryClient,
    accessToken?: string
): Promise<Session> {
    const { data: session } = await apiMe(accessToken)
    qc.setQueryData(ME_QUERY_KEY, session)
    return session
}

/**
 * Abre la sesión con los tokens de una empresa: lee `/me` con el token nuevo,
 * guarda tokens y sesión de una vez, avisa a las otras pestañas y programa la
 * renovación. `tenant` les avisa que cambió la empresa (descartan lo cargado).
 */
async function adoptTokens(
    qc: QueryClient,
    tokens: Tokens,
    notify: 'tokens' | 'tenant' | null
): Promise<Session> {
    const session = await readSession(qc, tokens.accessToken)
    useAuthStore.getState().signIn(tokens, session)
    if (notify) {
        authChannel.post({
            type: notify,
            accessToken: tokens.accessToken,
            expiresIn: tokens.expiresIn,
        })
    }
    refreshScheduler.start(tokens.expiresIn)
    return session
}

export function useMe() {
    const accessToken = useAuthStore((s) => s.accessToken)
    const setSession = useAuthStore((s) => s.setSession)
    const clear = useAuthStore((s) => s.clear)

    return useQuery<MeResponse>({
        queryKey: ME_QUERY_KEY,
        queryFn: async () => {
            try {
                const expiresAt = useAuthStore.getState().accessExpiresAt
                if (expiresAt && expiresAt < Date.now()) {
                    const newTokens = await refreshSession()
                    refreshScheduler.start(newTokens.expiresIn)
                }
                const { data: session } = await apiMe()
                setSession(session)
                return session
            } catch (err) {
                clear()
                throw err
            }
        },
        enabled: !!accessToken,
        staleTime: 5 * 60 * 1000,
        retry: false,
    })
}

/**
 * Al abrir la app el access token no existe (vive en memoria). Si hay una
 * sesión abierta en este navegador, lo recupera con la cookie de refresh;
 * mientras tanto `restoring` es true.
 */
export function useRestoreSession(): boolean {
    const [restoring, setRestoring] = useState(
        () => !useAuthStore.getState().accessToken && sessionHint.has()
    )

    useEffect(() => {
        sessionHint.purgeLegacyTokens()
        if (!restoring) return
        refreshSession()
            .then((tokens) => refreshScheduler.start(tokens.expiresIn))
            .catch(() => useAuthStore.getState().clear())
            .finally(() => setRestoring(false))
        // Solo al montar: refreshOnce deduplica el doble montaje de StrictMode
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return restoring
}

/** Adopta los tokens y los cierres de sesión que llegan de otras pestañas. */
export function useAuthChannelSync(): void {
    useEffect(
        () =>
            authChannel.subscribe((message) => {
                if (message.type === 'tokens') {
                    useAuthStore.getState().setTokens(message)
                    refreshScheduler.start(message.expiresIn)
                    return
                }
                if (message.type === 'tenant') {
                    // Nada de lo cargado es de la empresa nueva
                    queryClient.clear()
                    adoptTokens(queryClient, message, null)
                        .then((session) =>
                            navigateTo(entryPathFor(session), { replace: true })
                        )
                        .catch(() => useAuthStore.getState().clear())
                    return
                }
                if (!useAuthStore.getState().accessToken) return
                refreshScheduler.stop()
                if (message.reason) {
                    useAuthStore.getState().setSignOutReason(message.reason)
                }
                useAuthStore.getState().clear()
                queryClient.clear()
                navigateTo(appConfig.unAuthenticatedEntryPath, {
                    replace: true,
                })
            }),
        []
    )
}

/**
 * Con una sola empresa el login abre la sesión; con varias devuelve el token
 * de selección (solo en memoria, dura pocos minutos) y la lista para elegir.
 * Si el usuario tiene (o debe tener) el segundo factor, antes devuelve el
 * token para darlo (S9.5), también solo en memoria.
 */
export type LoginResult =
    | { status: 'signed-in'; session: Session }
    | {
          status: 'select-tenant'
          selectionToken: string
          tenants: TenantOption[]
      }
    | { status: 'two-factor'; challenge: TwoFactorChallenge }

/** El login con todos sus factores: abre la sesión o pide elegir empresa */
async function completeLogin(
    qc: QueryClient,
    data: CompletedLogin
): Promise<LoginResult> {
    if ('selectionToken' in data) {
        return {
            status: 'select-tenant',
            selectionToken: data.selectionToken,
            tenants: data.tenants,
        }
    }
    const session = await adoptTokens(qc, data, 'tokens')
    return { status: 'signed-in', session }
}

export function useLogin() {
    const qc = useQueryClient()

    return useMutation<LoginResult, unknown, LoginRequest>({
        mutationFn: async (body) => {
            const { data } = await apiLogin(body)
            if ('twoFactorToken' in data) {
                return { status: 'two-factor', challenge: data }
            }
            return completeLogin(qc, data)
        },
    })
}

/** Segundo paso del login: un código de la app o uno de recuperación */
export function useTwoFactorLogin() {
    const qc = useQueryClient()

    return useMutation<
        LoginResult,
        unknown,
        { twoFactorToken: string; body: TwoFactorCode }
    >({
        mutationFn: async ({ twoFactorToken, body }) =>
            completeLogin(
                qc,
                (await apiLoginTwoFactor(twoFactorToken, body)).data
            ),
    })
}

/** La clave y el QR de la app, para quien debe configurarla en el login */
export function useTwoFactorLoginSetup() {
    return useMutation<TwoFactorSetup, unknown, string>({
        mutationFn: async (twoFactorToken) =>
            (await apiLoginTwoFactorSetup(twoFactorToken)).data,
    })
}

/**
 * Activa el segundo factor con el primer código. Responde los códigos de
 * recuperación y el login sin usarlo todavía: la sesión se abre con
 * `useFinishLogin` cuando el usuario dice que guardó los códigos (abrirla
 * antes saca al usuario de la página de ingreso).
 */
export function useTwoFactorLoginEnroll() {
    return useMutation<
        EnrolledLogin,
        unknown,
        { twoFactorToken: string; code: string }
    >({
        mutationFn: async ({ twoFactorToken, code }) =>
            (await apiLoginTwoFactorEnroll(twoFactorToken, code)).data,
    })
}

/** Termina un login que ya dio todos sus factores */
export function useFinishLogin() {
    const qc = useQueryClient()

    return useMutation<LoginResult, unknown, CompletedLogin>({
        mutationFn: (data) => completeLogin(qc, data),
    })
}

/** Elegir empresa en el login: abre la sesión en la elegida. */
export function useSelectTenant() {
    const qc = useQueryClient()

    return useMutation<
        Session,
        unknown,
        { tenantId: string; selectionToken: string }
    >({
        mutationFn: async ({ tenantId, selectionToken }) => {
            const { data } = await apiSelectTenant({ tenantId }, selectionToken)
            return adoptTokens(qc, data, 'tokens')
        },
    })
}

/**
 * Cambia de empresa sin cerrar sesión: el backend cierra la sesión actual y
 * abre otra. Descarta la caché (ninguna clave incluye la empresa) y lleva a la
 * pantalla de inicio de la empresa nueva, también en las otras pestañas.
 */
export function useSwitchTenant() {
    const qc = useQueryClient()

    return useMutation<Session, unknown, string>({
        mutationFn: async (tenantId) => {
            const { data } = await apiSelectTenant({ tenantId })
            qc.clear()
            try {
                return await adoptTokens(qc, data, 'tenant')
            } catch (err) {
                // La sesión anterior ya está cerrada en el servidor
                forceSignOut()
                throw err
            }
        },
        onSuccess: (session) =>
            navigateTo(entryPathFor(session), { replace: true }),
    })
}

/**
 * Cambia la contraseña y devuelve la sesión renovada: los tokens y el `/me` de
 * antes aún dicen "debe cambiar la contraseña" (FQA-H-9).
 */
export function useChangePassword() {
    const qc = useQueryClient()
    const setSession = useAuthStore((s) => s.setSession)

    return useMutation<Session, unknown, ChangePasswordRequest>({
        mutationFn: async (body) => {
            await apiChangePassword(body)
            const newTokens = await refreshSession()
            refreshScheduler.start(newTokens.expiresIn)
            const session = await readSession(qc)
            setSession(session)
            return session
        },
    })
}

export function useLogout() {
    const qc = useQueryClient()
    const clear = useAuthStore((s) => s.clear)

    return useMutation<void, unknown, void>({
        mutationFn: async () => {
            try {
                await apiLogout()
            } catch {
                /* Sin red o con la sesión ya cerrada, la sesión local se cierra igual */
            }
        },
        onSuccess: () => {
            refreshScheduler.stop()
            clear()
            authChannel.post({ type: 'logout' })
            qc.clear()
            navigateTo(appConfig.unAuthenticatedEntryPath, { replace: true })
        },
    })
}

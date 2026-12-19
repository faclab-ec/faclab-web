import appConfig from '@/configs/app.config'
import type { RefreshResponse } from '@/@types/auth'
import { useAuthStore, type SignOutReason } from '@/stores/useAuthStore'
import { queryClient } from '@shared/lib/react-query'
import { authChannel } from './authChannel'
import { navigateTo } from './navigationRef'
import { refreshOnce } from './refreshManager'

/**
 * Pide un access token nuevo con la cookie de refresh, lo guarda en
 * `useAuthStore` y lo comparte con las otras pestañas. Toda escritura de
 * tokens pasa por el store para que `httpClient` y la UI nunca lean un token
 * desactualizado.
 */
export const refreshSession = async (): Promise<RefreshResponse> => {
    const tokens = await refreshOnce()
    useAuthStore.getState().setTokens(tokens)
    authChannel.post({
        type: 'tokens',
        accessToken: tokens.accessToken,
        expiresIn: tokens.expiresIn,
    })
    return tokens
}

/** Parámetro del login que explica por qué se cerró la sesión */
export const SIGN_OUT_REASON_PARAM = 'reason'
/** La sesión terminó en el servidor: logout en otro equipo, cambio de rol,
 * baja o vida máxima cumplida (S9.4) */
export const SESSION_ENDED_REASON: SignOutReason = 'session-ended'

/**
 * Cierra la sesión localmente y en las otras pestañas: limpia el store,
 * descarta la caché de React Query y manda al login. Con `reason`, el login
 * explica por qué: lo lee del store, porque al quedar sin sesión
 * `ProtectedRoute` también manda al login y puede ganarle a esta URL. Sin
 * `reason` conserva el que haya: varias peticiones fallan a la vez y la última
 * no siempre sabe el motivo.
 */
export const forceSignOut = (reason?: SignOutReason): void => {
    if (reason) useAuthStore.getState().setSignOutReason(reason)
    useAuthStore.getState().clear()
    queryClient.clear()
    authChannel.post({ type: 'logout', reason })
    const path = appConfig.unAuthenticatedEntryPath
    navigateTo(reason ? `${path}?${SIGN_OUT_REASON_PARAM}=${reason}` : path, {
        replace: true,
    })
}

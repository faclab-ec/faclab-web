import appConfig from '@/configs/app.config'
import type { RefreshResponse } from '@/@types/auth'
import { useAuthStore } from '@/stores/useAuthStore'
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
export const SESSION_ENDED_REASON = 'session-ended'

/**
 * Cierra la sesión localmente y en las otras pestañas: limpia el store,
 * descarta la caché de React Query y manda al login. Con `reason`, el login
 * explica por qué.
 */
export const forceSignOut = (reason?: typeof SESSION_ENDED_REASON): void => {
    useAuthStore.getState().clear()
    queryClient.clear()
    authChannel.post({ type: 'logout' })
    const path = appConfig.unAuthenticatedEntryPath
    navigateTo(reason ? `${path}?${SIGN_OUT_REASON_PARAM}=${reason}` : path, {
        replace: true,
    })
}

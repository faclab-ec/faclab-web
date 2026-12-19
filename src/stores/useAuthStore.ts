import { create } from 'zustand'
import type { Session } from '@/@types/auth'
import type { Permission } from '@/constants/permissions.constant'
import type { RoleCode } from '@/constants/roles.constant'
import sessionHint from '@shared/lib/auth/sessionHint'
import { resetRefreshManager } from '@shared/lib/auth/refreshManager'

type SetTokensPayload = {
    accessToken: string
    expiresIn: number
}

/** Por qué se cerró la sesión, cuando no la cerró el usuario */
export type SignOutReason = 'session-ended'

/**
 * El access token solo vive en memoria: se pierde al recargar y se recupera
 * con la cookie de refresh (ver `useRestoreSession`). El refresh token nunca
 * llega a JavaScript.
 */
interface AuthState {
    accessToken: string | null
    accessExpiresAt: number | null
    session: Session | null
    /**
     * Lo lee la página de ingreso. `clear` no lo borra: se guarda al cerrar la
     * sesión y se borra al abrir otra.
     */
    signOutReason: SignOutReason | null

    setTokens: (payload: SetTokensPayload) => void
    setSession: (session: Session | null) => void
    /**
     * Tokens y sesión de una empresa en una sola escritura: al cambiar de
     * empresa la UI nunca ve el token nuevo con la sesión (y las sucursales)
     * de la anterior.
     */
    signIn: (payload: SetTokensPayload, session: Session) => void
    setSignOutReason: (reason: SignOutReason) => void
    clear: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
    accessToken: null,
    accessExpiresAt: null,
    session: null,
    signOutReason: null,

    setTokens: ({ accessToken, expiresIn }) => {
        sessionHint.mark()
        set({
            accessToken,
            accessExpiresAt: Date.now() + expiresIn * 1000,
        })
    },

    setSession: (session) =>
        set(session ? { session, signOutReason: null } : { session }),

    signIn: ({ accessToken, expiresIn }, session) => {
        sessionHint.mark()
        set({
            accessToken,
            accessExpiresAt: Date.now() + expiresIn * 1000,
            session,
            signOutReason: null,
        })
    },

    setSignOutReason: (signOutReason) => set({ signOutReason }),

    clear: () => {
        sessionHint.clear()
        resetRefreshManager()
        set({
            accessToken: null,
            accessExpiresAt: null,
            session: null,
        })
    },
}))

export const useAccessToken = (): string | null =>
    useAuthStore((s) => s.accessToken)

export const useSession = (): Session | null => useAuthStore((s) => s.session)

export const useSignOutReason = (): SignOutReason | null =>
    useAuthStore((s) => s.signOutReason)

export const useIsAuthenticated = (): boolean =>
    useAuthStore((s) => !!s.accessToken && !!s.session)

export const useCan = (permission: Permission): boolean =>
    useAuthStore((s) => s.session?.permissions.includes(permission) ?? false)

export const useHasRole = (...roles: RoleCode[]): boolean =>
    useAuthStore((s) => (s.session ? roles.includes(s.session.role) : false))

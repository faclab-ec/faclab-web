import { useCallback, useState } from 'react'
import { notifySuccess, notifyError } from '@shared/ui/notify'
import type { ErrorMessages } from '@shared/lib/getErrorMessage'
import type { AdminUserResponse } from '@/@types/auth'
import notifyUserError from '../lib/notifyUserError'
import {
    useActivateUser,
    useDeactivateUser,
    useRevokeUserSessions,
    useResetUserTwoFactor,
} from './useAdminUsers'

/** Lo que se hace con un usuario desde su fila; cada acción abre su diálogo */
export type UserAction =
    | 'name'
    | 'role'
    | 'branches'
    | 'password'
    | 'two-factor'
    | 'sessions'
    | 'deactivate'

interface UserDialog {
    action: UserAction
    user: AdminUserResponse
    /** Al cerrar conserva el usuario: el texto no cambia mientras se va */
    open: boolean
}

// Quién no se restablece desde aquí (S9.5): lo hace el soporte de Faclab
const RESET_TWO_FACTOR_MESSAGES: ErrorMessages = {
    CANNOT_RESET_OWN_TWO_FACTOR:
        'No puedes restablecer tu propia verificación: desactívala desde Seguridad y sesiones.',
    USER_IN_OTHER_TENANTS:
        'El usuario también trabaja en otra empresa: su verificación la restablece el soporte de Faclab.',
    USER_IS_PLATFORM_OPERATOR:
        'El usuario es operador de la plataforma: su verificación la restablece el soporte de Faclab.',
    TWO_FACTOR_NOT_ENABLED:
        'El usuario no tiene activa la verificación en dos pasos.',
}

export function useAdminUserActions() {
    const [dialog, setDialog] = useState<UserDialog | null>(null)
    const [togglingId, setTogglingId] = useState<number | null>(null)

    const { mutateAsync: activateUser } = useActivateUser()
    const deactivateUser = useDeactivateUser()
    const revokeSessions = useRevokeUserSessions()
    const resetTwoFactor = useResetUserTwoFactor()

    // Estables: la tabla se arma otra vez (y cierra el menú) si cambian
    const openDialog = useCallback(
        (action: UserAction, user: AdminUserResponse) =>
            setDialog({ action, user, open: true }),
        []
    )
    const closeDialog = useCallback(
        () => setDialog((current) => current && { ...current, open: false }),
        []
    )

    const handleActivate = useCallback(
        async (user: AdminUserResponse) => {
            setTogglingId(user.id)
            try {
                await activateUser(user.id)
                notifySuccess('Usuario activado')
            } catch (err) {
                notifyError(err, 'Error al activar el usuario')
            } finally {
                setTogglingId(null)
            }
        },
        [activateUser]
    )

    const handleDeactivate = async (user: AdminUserResponse) => {
        closeDialog()
        setTogglingId(user.id)
        try {
            await deactivateUser.mutateAsync(user.id)
            notifySuccess('Usuario desactivado')
        } catch (err) {
            notifyUserError(err, 'Error al desactivar el usuario')
        } finally {
            setTogglingId(null)
        }
    }

    const handleRevokeSessions = async (user: AdminUserResponse) => {
        closeDialog()
        try {
            const { revoked } = await revokeSessions.mutateAsync(user.id)
            notifySuccess(
                'Sesiones cerradas',
                revoked === 1
                    ? 'Se cerró 1 sesión'
                    : `Se cerraron ${revoked} sesiones`
            )
        } catch (err) {
            notifyError(err, 'No se pudieron cerrar las sesiones')
        }
    }

    const handleResetTwoFactor = async (user: AdminUserResponse) => {
        closeDialog()
        try {
            await resetTwoFactor.mutateAsync(user.id)
            notifySuccess(
                'Verificación restablecida',
                'Sus sesiones se cerraron. Pídele que la active de nuevo si su rol no la exige.'
            )
        } catch (err) {
            notifyError(err, 'No se pudo restablecer la verificación', {
                messages: RESET_TWO_FACTOR_MESSAGES,
            })
        }
    }

    return {
        dialog,
        openDialog,
        closeDialog,
        togglingId,
        handleActivate,
        handleDeactivate,
        handleRevokeSessions,
        handleResetTwoFactor,
    }
}

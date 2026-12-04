import { useState } from 'react'
import { notifySuccess, notifyError, notifyWarning } from '@shared/ui/notify'
import type { ErrorMessages } from '@shared/lib/getErrorMessage'
import { isApiError } from '@/utils/errors/ApiError'
import type { AdminUserResponse } from '@/@types/auth'
import type { RoleCode } from '@/constants/roles.constant'
import generatePassword from '../lib/generatePassword'
import {
    useUpdateUserRole,
    useActivateUser,
    useDeactivateUser,
    useRevokeUserSessions,
    useResetUserTwoFactor,
} from './useAdminUsers'

interface ResetDialogState {
    open: boolean
    user: AdminUserResponse | null
    defaultPassword: string
}

interface NameDialogState {
    open: boolean
    user: AdminUserResponse | null
}

interface DeactivateDialogState {
    open: boolean
    userId: number | null
    username: string
}

const closedReset: ResetDialogState = {
    open: false,
    user: null,
    defaultPassword: '',
}

const closedName: NameDialogState = { open: false, user: null }

type BranchesDialogState = NameDialogState

const closedDeactivate: DeactivateDialogState = {
    open: false,
    userId: null,
    username: '',
}

// faclab-core rejects leaving the system without an active admin
const notifyUserError = (err: unknown, title: string) =>
    isApiError(err) && err.code === 'LAST_ADMIN'
        ? notifyWarning(title, 'Debe quedar al menos un administrador activo')
        : notifyError(err, title)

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
    const [resetDialog, setResetDialog] =
        useState<ResetDialogState>(closedReset)
    const [deactivateDialog, setDeactivateDialog] =
        useState<DeactivateDialogState>(closedDeactivate)
    const [nameDialog, setNameDialog] = useState<NameDialogState>(closedName)
    const [branchesDialog, setBranchesDialog] =
        useState<BranchesDialogState>(closedName)
    const [revokeDialog, setRevokeDialog] =
        useState<DeactivateDialogState>(closedDeactivate)
    const [twoFactorDialog, setTwoFactorDialog] =
        useState<DeactivateDialogState>(closedDeactivate)
    const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null)
    const [togglingId, setTogglingId] = useState<number | null>(null)

    const updateRole = useUpdateUserRole()
    const activateUser = useActivateUser()
    const deactivateUser = useDeactivateUser()
    const revokeSessions = useRevokeUserSessions()
    const resetTwoFactor = useResetUserTwoFactor()

    const handleRoleChange = async (userId: number, role: RoleCode) => {
        setUpdatingRoleId(userId)
        try {
            await updateRole.mutateAsync({ id: userId, role })
            // Sus sesiones se cierran: vuelve a entrar con el rol nuevo (S9.4)
            notifySuccess(
                'Rol actualizado',
                'El usuario debe iniciar sesión de nuevo'
            )
        } catch (err) {
            notifyUserError(err, 'Error al actualizar el rol')
        } finally {
            setUpdatingRoleId(null)
        }
    }

    const handleActivate = async (userId: number) => {
        setTogglingId(userId)
        try {
            await activateUser.mutateAsync(userId)
            notifySuccess('Usuario activado')
        } catch (err) {
            notifyError(err, 'Error al activar el usuario')
        } finally {
            setTogglingId(null)
        }
    }

    const handleDeactivateConfirm = async () => {
        if (!deactivateDialog.userId) return
        const userId = deactivateDialog.userId
        setDeactivateDialog(closedDeactivate)
        setTogglingId(userId)
        try {
            await deactivateUser.mutateAsync(userId)
            notifySuccess('Usuario desactivado')
        } catch (err) {
            notifyUserError(err, 'Error al desactivar el usuario')
        } finally {
            setTogglingId(null)
        }
    }

    const handleRevokeSessionsConfirm = async () => {
        if (!revokeDialog.userId) return
        const userId = revokeDialog.userId
        setRevokeDialog(closedDeactivate)
        try {
            const { revoked } = await revokeSessions.mutateAsync(userId)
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

    const handleResetTwoFactorConfirm = async () => {
        if (!twoFactorDialog.userId) return
        const userId = twoFactorDialog.userId
        setTwoFactorDialog(closedDeactivate)
        try {
            await resetTwoFactor.mutateAsync(userId)
            notifySuccess(
                'Verificación restablecida',
                'Sus sesiones se cerraron: la configura de nuevo al entrar'
            )
        } catch (err) {
            notifyError(err, 'No se pudo restablecer la verificación', {
                messages: RESET_TWO_FACTOR_MESSAGES,
            })
        }
    }

    const openResetTwoFactor = (user: AdminUserResponse) =>
        setTwoFactorDialog({
            open: true,
            userId: user.id,
            username: user.username,
        })
    const closeResetTwoFactor = () => setTwoFactorDialog(closedDeactivate)

    const openRevokeSessions = (user: AdminUserResponse) =>
        setRevokeDialog({ open: true, userId: user.id, username: user.username })
    const closeRevokeSessions = () => setRevokeDialog(closedDeactivate)

    const openReset = (user: AdminUserResponse) =>
        setResetDialog({
            open: true,
            user,
            defaultPassword: generatePassword(),
        })
    const closeReset = () => setResetDialog(closedReset)

    const openDeactivate = (user: AdminUserResponse) =>
        setDeactivateDialog({
            open: true,
            userId: user.id,
            username: user.username,
        })
    const closeDeactivate = () => setDeactivateDialog(closedDeactivate)

    const openEditName = (user: AdminUserResponse) =>
        setNameDialog({ open: true, user })
    const closeEditName = () => setNameDialog(closedName)

    const openBranches = (user: AdminUserResponse) =>
        setBranchesDialog({ open: true, user })
    const closeBranches = () => setBranchesDialog(closedName)

    return {
        resetDialog,
        deactivateDialog,
        revokeDialog,
        twoFactorDialog,
        nameDialog,
        branchesDialog,
        updatingRoleId,
        togglingId,
        handleRoleChange,
        handleActivate,
        handleDeactivateConfirm,
        handleRevokeSessionsConfirm,
        openRevokeSessions,
        closeRevokeSessions,
        handleResetTwoFactorConfirm,
        openResetTwoFactor,
        closeResetTwoFactor,
        openReset,
        closeReset,
        openDeactivate,
        closeDeactivate,
        openEditName,
        closeEditName,
        openBranches,
        closeBranches,
    }
}

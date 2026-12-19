import { useState } from 'react'
import FormModal from '@/components/shared/FormModal'
import Radio from '@/components/ui/Radio'
import { ALL_ROLES, ROLE_LABELS } from '@/constants/roles.constant'
import { notifySuccess } from '@shared/ui/notify'
import type { RoleCode } from '@/constants/roles.constant'
import type { AdminUserResponse } from '@/@types/auth'
import { useUpdateUserRole } from '../hooks/useAdminUsers'
import notifyUserError from '../lib/notifyUserError'

interface ChangeRoleModalProps {
    open: boolean
    user: AdminUserResponse
    onClose: () => void
}

const ChangeRoleModal = ({ open, user, onClose }: ChangeRoleModalProps) => {
    const [role, setRole] = useState<RoleCode>(user.role)
    const updateRole = useUpdateUserRole()

    const save = async () => {
        if (role === user.role) {
            onClose()
            return
        }
        try {
            await updateRole.mutateAsync({ id: user.id, role })
            // Sus sesiones se cierran: vuelve a entrar con el rol nuevo (S9.4)
            notifySuccess(
                'Rol actualizado',
                'El usuario debe iniciar sesión de nuevo'
            )
            onClose()
        } catch (err) {
            notifyUserError(err, 'Error al actualizar el rol')
        }
    }

    return (
        <FormModal
            isOpen={open}
            title={`Rol de ${user.fullName || user.username}`}
            width={480}
            isSubmitting={updateRole.isPending}
            onClose={onClose}
            onSubmit={save}
        >
            <fieldset>
                <legend className="sr-only">Rol</legend>
                <Radio.Group
                    vertical
                    name="user-role"
                    value={role}
                    onChange={setRole}
                >
                    {ALL_ROLES.map((option) => (
                        <Radio key={option} value={option}>
                            {ROLE_LABELS[option]}
                        </Radio>
                    ))}
                </Radio.Group>
            </fieldset>
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
                Al cambiar el rol se cierran sus sesiones en esta empresa y
                vuelve a ingresar con los permisos nuevos. Si el rol exige la
                verificación en dos pasos y no la tiene activa, la configura al
                ingresar.
            </p>
        </FormModal>
    )
}

export default ChangeRoleModal

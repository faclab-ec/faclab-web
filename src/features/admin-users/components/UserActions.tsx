import { HiDotsHorizontal, HiOutlinePencil } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import Dropdown from '@/components/ui/Dropdown'
import type { AdminUserResponse } from '@/@types/auth'
import type { ReactNode } from 'react'
import type { UserAction } from '../hooks/useAdminUserActions'

interface UserActionsProps {
    user: AdminUserResponse
    isToggling: boolean
    onAction: (action: UserAction, user: AdminUserResponse) => void
    onActivate: (user: AdminUserResponse) => void
}

const groupTitle = (title: string) => (
    <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
        {title}
    </div>
)

/**
 * Lo que se hace con un usuario desde su fila (FQA-H-19): una acción a la
 * vista y el resto en un menú, con la que le quita el acceso al final.
 */
const UserActions = ({
    user,
    isToggling,
    onAction,
    onActivate,
}: UserActionsProps) => {
    const item = (action: UserAction, label: ReactNode) => (
        <Dropdown.Item eventKey={action} onClick={() => onAction(action, user)}>
            {label}
        </Dropdown.Item>
    )

    return (
        <div className="flex items-center gap-1">
            {user.isActive ? (
                <Button
                    size="sm"
                    variant="plain"
                    aria-label={`Editar ${user.username}`}
                    icon={<HiOutlinePencil />}
                    onClick={() => onAction('name', user)}
                />
            ) : (
                <Button
                    size="xs"
                    variant="solid"
                    loading={isToggling}
                    onClick={() => onActivate(user)}
                >
                    Activar
                </Button>
            )}
            <Dropdown
                portal
                aria-label={`Acciones de ${user.username}`}
                placement="bottom-end"
                menuStyle={{ minWidth: 270 }}
                disabled={isToggling}
                renderTitle={
                    <div className="rounded-lg p-2 text-lg text-gray-600 transition-colors duration-150 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">
                        <HiDotsHorizontal />
                    </div>
                }
            >
                <Dropdown.Item variant="header">
                    {groupTitle('Cuenta')}
                </Dropdown.Item>
                {item('name', 'Editar nombre')}
                {item('role', 'Cambiar rol')}
                {item('branches', 'Sucursales')}
                <Dropdown.Item variant="header">
                    {groupTitle('Acceso y seguridad')}
                </Dropdown.Item>
                {item('password', 'Restablecer contraseña')}
                {user.twoFactorEnabled ? (
                    item('two-factor', 'Restablecer verificación en dos pasos')
                ) : (
                    <Dropdown.Item disabled style={{ height: 'auto' }}>
                        <span className="py-1.5">
                            Restablecer verificación en dos pasos
                            <span className="block text-xs font-normal">
                                No la tiene activa
                            </span>
                        </span>
                    </Dropdown.Item>
                )}
                {item('sessions', 'Cerrar sesiones')}
                {user.isActive && (
                    <>
                        <Dropdown.Item variant="divider" />
                        <Dropdown.Item
                            eventKey="deactivate"
                            className="!text-red-600 dark:!text-red-400"
                            onClick={() => onAction('deactivate', user)}
                        >
                            Desactivar
                        </Dropdown.Item>
                    </>
                )}
            </Dropdown>
        </div>
    )
}

export default UserActions

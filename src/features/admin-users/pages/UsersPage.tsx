import { useState } from 'react'
import Card from '@/components/ui/Card'
import PageHeader from '@/components/shared/PageHeader'
import BackToOnboarding from '@/components/shared/BackToOnboarding'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import { ConfirmDialog } from '@/components/shared'
import { ROLE_LABELS, ALL_ROLES } from '@/constants/roles.constant'
import type { RoleCode } from '@/constants/roles.constant'
import type { AdminUserResponse } from '@/@types/auth'
import { HiPlus } from 'react-icons/hi'
import useCrudOperations from '@shared/hooks/useCrudOperations'
import { useAdminUsers } from '../hooks/useAdminUsers'
import {
    useAdminUserActions,
    type UserAction,
} from '../hooks/useAdminUserActions'
import CreateUserModal from '../components/CreateUserModal'
import ResetPasswordModal from '../components/ResetPasswordModal'
import EditNameModal from '../components/EditNameModal'
import ChangeRoleModal from '../components/ChangeRoleModal'
import BranchAccessModal from '../components/BranchAccessModal'
import UsersTable from '../components/UsersTable'

const roleFilterOptions = ALL_ROLES.map((role) => ({
    value: role as RoleCode | undefined,
    label: ROLE_LABELS[role],
}))

const isActiveOptions = [
    { value: undefined as boolean | undefined, label: 'Todos' },
    { value: true as boolean | undefined, label: 'Activos' },
    { value: false as boolean | undefined, label: 'Inactivos' },
]

const UsersPage = () => {
    const crud = useCrudOperations<AdminUserResponse>()
    const [filterRole, setFilterRole] = useState<RoleCode | undefined>(
        undefined
    )
    const [filterIsActive, setFilterIsActive] = useState<boolean | undefined>(
        undefined
    )

    const offset = (crud.pageIndex - 1) * crud.pageSize
    const { data: usersData, isLoading } = useAdminUsers({
        limit: crud.pageSize,
        offset,
        role: filterRole,
        isActive: filterIsActive,
    })
    const items = usersData?.items ?? []
    const total = usersData?.pagination.total ?? 0

    const actions = useAdminUserActions()
    const { dialog, closeDialog } = actions
    const user = dialog?.user
    const isOpen = (action: UserAction) =>
        !!dialog?.open && dialog.action === action

    return (
        <>
            <BackToOnboarding />
            <PageHeader
                title="Usuarios"
                description="Gestiona los usuarios del sistema"
                actions={
                    <>
                        <Select
                            isClearable
                            size="sm"
                            className="min-w-[160px]"
                            placeholder="Todos los roles"
                            options={roleFilterOptions}
                            value={
                                roleFilterOptions.find(
                                    (o) => o.value === filterRole
                                ) ?? null
                            }
                            onChange={(opt) => {
                                setFilterRole(opt?.value)
                                crud.onPaginationChange(1, crud.pageSize)
                            }}
                        />
                        <Select
                            size="sm"
                            className="min-w-[130px]"
                            options={isActiveOptions}
                            value={
                                isActiveOptions.find(
                                    (o) => o.value === filterIsActive
                                ) ?? isActiveOptions[0]
                            }
                            onChange={(opt) => {
                                setFilterIsActive(opt?.value)
                                crud.onPaginationChange(1, crud.pageSize)
                            }}
                        />
                        <Button
                            variant="solid"
                            size="sm"
                            icon={<HiPlus />}
                            onClick={crud.openCreate}
                        >
                            Nuevo usuario
                        </Button>
                    </>
                }
            />
            <Card>
                <UsersTable
                    items={items}
                    isLoading={isLoading}
                    pageIndex={crud.pageIndex}
                    pageSize={crud.pageSize}
                    total={total}
                    togglingId={actions.togglingId}
                    onPaginationChange={(idx) =>
                        crud.onPaginationChange(idx, crud.pageSize)
                    }
                    onSelectChange={(size) => crud.onPaginationChange(1, size)}
                    onAction={actions.openDialog}
                    onActivate={actions.handleActivate}
                />
            </Card>

            <CreateUserModal open={crud.isCreateOpen} onClose={crud.closeAll} />

            {/* Los formularios se montan al abrir, con los datos de ahora */}
            {user && isOpen('name') && (
                <EditNameModal open user={user} onClose={closeDialog} />
            )}

            {user && isOpen('role') && (
                <ChangeRoleModal open user={user} onClose={closeDialog} />
            )}

            {user && isOpen('branches') && (
                <BranchAccessModal open user={user} onClose={closeDialog} />
            )}

            {user && isOpen('password') && (
                <ResetPasswordModal open user={user} onClose={closeDialog} />
            )}

            <ConfirmDialog
                isOpen={isOpen('deactivate')}
                type="danger"
                title="Desactivar usuario"
                confirmText="Desactivar"
                cancelText="Cancelar"
                confirmButtonColor="red-600"
                onClose={closeDialog}
                onCancel={closeDialog}
                onConfirm={() => user && actions.handleDeactivate(user)}
            >
                <p>
                    ¿Desactivar a <strong>{user?.username}</strong>? Sus
                    sesiones en esta empresa se cierran de inmediato.
                </p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={isOpen('sessions')}
                type="warning"
                title="Cerrar sesiones"
                confirmText="Cerrar sesiones"
                cancelText="Cancelar"
                onClose={closeDialog}
                onCancel={closeDialog}
                onConfirm={() => user && actions.handleRevokeSessions(user)}
            >
                <p>
                    ¿Cerrar todas las sesiones de{' '}
                    <strong>{user?.username}</strong> en esta empresa? Tendrá
                    que iniciar sesión de nuevo en cada equipo. Úsalo si perdió
                    un equipo o su contraseña quedó expuesta.
                </p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={isOpen('two-factor')}
                type="warning"
                title="Restablecer verificación en dos pasos"
                confirmText="Restablecer"
                cancelText="Cancelar"
                onClose={closeDialog}
                onCancel={closeDialog}
                onConfirm={() => user && actions.handleResetTwoFactor(user)}
            >
                <p>
                    ¿Restablecer la verificación de{' '}
                    <strong>{user?.username}</strong>? Sus sesiones se cierran y
                    podrá entrar solo con su contraseña. Si su rol exige la
                    verificación, la configura al ingresar; si no, pídele que la
                    active de nuevo en Seguridad y sesiones.
                </p>
                <p className="mt-2">
                    Hazlo solo si perdió el teléfono y sus códigos de
                    recuperación, y después de confirmar su identidad (en
                    persona o por un canal que ya conoces).
                </p>
            </ConfirmDialog>
        </>
    )
}

export default UsersPage

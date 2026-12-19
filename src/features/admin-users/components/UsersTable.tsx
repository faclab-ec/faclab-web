import { useMemo } from 'react'
import DataTable, { ColumnDef } from '@/components/shared/DataTable'
import { ROLE_LABELS } from '@/constants/roles.constant'
import type { AdminUserResponse } from '@/@types/auth'
import StatusBadge, { ActiveBadge } from '@/components/shared/StatusBadge'
import type { UserAction } from '../hooks/useAdminUserActions'
import UserActions from './UserActions'

const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleString('es-EC', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

// Un usuario inactivo se ve atenuado, menos su estado y sus acciones
const dimmed = (user: AdminUserResponse) =>
    user.isActive ? undefined : 'opacity-50'

interface UsersTableProps {
    items: AdminUserResponse[]
    isLoading: boolean
    pageIndex: number
    pageSize: number
    total: number
    onPaginationChange: (idx: number) => void
    onSelectChange: (size: number) => void
    togglingId: number | null
    onAction: (action: UserAction, user: AdminUserResponse) => void
    onActivate: (user: AdminUserResponse) => void
}

const UsersTable = ({
    items,
    isLoading,
    pageIndex,
    pageSize,
    total,
    onPaginationChange,
    onSelectChange,
    togglingId,
    onAction,
    onActivate,
}: UsersTableProps) => {
    // Cada `cell` es un componente: con columnas nuevas en cada render, la fila
    // se monta otra vez y pierde su menú abierto
    const columns = useMemo<ColumnDef<AdminUserResponse>[]>(
        () => [
            {
                header: 'Usuario',
                accessorKey: 'username',
                cell: (props) => {
                    const user = props.row.original
                    return (
                        <div className={dimmed(user)}>
                            <p className="font-semibold">
                                {user.fullName || user.username}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                {user.fullName
                                    ? `${user.username} · ${user.email}`
                                    : user.email}
                            </p>
                        </div>
                    )
                },
            },
            {
                header: 'Rol',
                accessorKey: 'role',
                cell: (props) => (
                    <span className={dimmed(props.row.original)}>
                        {ROLE_LABELS[props.row.original.role]}
                    </span>
                ),
            },
            {
                header: 'Estado',
                accessorKey: 'isActive',
                cell: (props) => (
                    <div className="flex flex-wrap gap-1">
                        <ActiveBadge active={props.row.original.isActive} />
                        {props.row.original.twoFactorEnabled && (
                            <StatusBadge tone="info">Dos pasos</StatusBadge>
                        )}
                    </div>
                ),
            },
            {
                header: 'Último acceso',
                accessorKey: 'lastLoginAt',
                cell: (props) => (
                    <div className={dimmed(props.row.original)}>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                            {formatDate(props.row.original.lastLoginAt)}
                        </span>
                    </div>
                ),
            },
            {
                header: 'Acciones',
                id: 'actions',
                cell: (props) => (
                    <UserActions
                        user={props.row.original}
                        isToggling={togglingId === props.row.original.id}
                        onAction={onAction}
                        onActivate={onActivate}
                    />
                ),
            },
        ],
        [togglingId, onAction, onActivate]
    )

    return (
        <DataTable
            columns={columns}
            data={items}
            loading={isLoading}
            pagingData={{ total, pageIndex, pageSize }}
            onPaginationChange={(idx) => onPaginationChange(idx)}
            onSelectChange={(size) => onSelectChange(size)}
        />
    )
}

export default UsersTable

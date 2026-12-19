import { Link } from 'react-router-dom'
import {
    HiOutlineReceiptTax,
    HiOutlineShoppingCart,
    HiOutlineUsers,
} from 'react-icons/hi'
import Card from '@/components/ui/Card'
import { PageHeader } from '@/components/shared'
import { PERMISSION, type Permission } from '@/constants/permissions.constant'
import { useSession } from '@/stores'
import type { ReactNode } from 'react'

interface Shortcut {
    to: string
    label: string
    description: string
    permission: Permission
    icon: ReactNode
}

const SHORTCUTS: Shortcut[] = [
    {
        to: '/pos',
        label: 'Punto de venta',
        description: 'Abre tu turno y cobra',
        permission: PERMISSION.POS_OPERATE,
        icon: <HiOutlineShoppingCart />,
    },
    {
        to: '/sales',
        label: 'Ventas',
        description: 'Consulta las ventas y sus facturas',
        permission: PERMISSION.SALE_READ,
        icon: <HiOutlineReceiptTax />,
    },
    {
        to: '/customers',
        label: 'Clientes',
        description: 'Busca o registra un cliente',
        permission: PERMISSION.CUSTOMER_READ,
        icon: <HiOutlineUsers />,
    },
]

/** Inicio sin el resumen: el nombre del usuario y accesos según sus permisos */
const WelcomePanel = () => {
    const session = useSession()
    const shortcuts = SHORTCUTS.filter((shortcut) =>
        session?.permissions.includes(shortcut.permission)
    )

    return (
        <>
            <PageHeader
                title={`Hola, ${session?.fullName || session?.username || ''}`}
                description="¿Qué quieres hacer?"
            />
            <nav
                aria-label="Accesos"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
                {shortcuts.map((shortcut) => (
                    <Link
                        key={shortcut.to}
                        to={shortcut.to}
                        className="group block rounded-xl"
                    >
                        <Card className="h-full transition-shadow duration-150 group-hover:shadow-pop">
                            <div className="flex items-center gap-4">
                                <span
                                    aria-hidden="true"
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                                >
                                    {shortcut.icon}
                                </span>
                                <span>
                                    <span className="block font-semibold text-gray-900 dark:text-gray-50">
                                        {shortcut.label}
                                    </span>
                                    <span className="block text-sm text-gray-500 dark:text-gray-400">
                                        {shortcut.description}
                                    </span>
                                </span>
                            </div>
                        </Card>
                    </Link>
                ))}
            </nav>
        </>
    )
}

export default WelcomePanel

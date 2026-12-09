import type { ReactNode } from 'react'
import {
    HiOutlineClipboardList,
    HiOutlineCollection,
    HiOutlineOfficeBuilding,
    HiOutlineShieldCheck,
} from 'react-icons/hi'
import Side, { type SidePanel } from '@/components/layouts/AuthLayout/Side'

const PLATFORM_PANEL: SidePanel = {
    headline: (
        <>
            Consola de
            <br />
            <span className="text-brand-gradient">plataforma.</span>
        </>
    ),
    highlights: [
        {
            icon: <HiOutlineOfficeBuilding />,
            title: 'Empresas',
            description: 'Alta, suspensión y estado de cada una.',
        },
        {
            icon: <HiOutlineCollection />,
            title: 'Planes y uso',
            description: 'Límites, suscripción y días de prueba.',
        },
        {
            icon: <HiOutlineShieldCheck />,
            title: 'Seguridad',
            description: 'Siempre con verificación en dos pasos.',
        },
        {
            icon: <HiOutlineClipboardList />,
            title: 'Bitácora',
            description: 'Cada acción queda en la de su empresa.',
        },
    ],
    footer: 'Uso interno del equipo de Faclab.',
}

/**
 * El marco del ingreso a la consola (QA FQA-H-5): la marca de Faclab, como en
 * el ingreso de las empresas, con lo que hace la consola en lugar de lo que
 * ofrece el producto.
 */
const PlatformAuthFrame = ({ children }: { children: ReactNode }) => (
    <div className="app-layout-auth flex min-h-screen flex-auto flex-col">
        <Side panel={PLATFORM_PANEL}>{children}</Side>
    </div>
)

export default PlatformAuthFrame

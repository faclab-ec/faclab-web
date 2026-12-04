import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Table from '@/components/ui/Table'
import PageHeader from '@/components/shared/PageHeader'
import StatusBadge from '@/components/shared/StatusBadge'
import { formatDatetime } from '@shared/lib/format'
import { notifySuccess } from '@shared/ui/notify'
import type { AuthSessionInfo } from '@/@types/auth'
import RevokeSessionsDialog from '../components/RevokeSessionsDialog'
import TwoFactorSection from '../components/TwoFactorSection'
import { describeDevice } from '../lib/device'
import {
    useRevokeOtherSessions,
    useRevokeSession,
    useSessions,
} from '../hooks/useSessions'

const { Tr, Th, Td, THead, TBody } = Table

const revokedText = (revoked: number) =>
    revoked === 1 ? 'Se cerró 1 sesión' : `Se cerraron ${revoked} sesiones`

/**
 * La seguridad del usuario: su verificación en dos pasos (S9.5) y dónde tiene
 * la sesión abierta, en todas sus empresas (S9.4); puede cerrar una o todas
 * las demás, con su contraseña.
 */
const SessionsPage = () => {
    const { data: sessions = [], isLoading } = useSessions()
    const revokeOne = useRevokeSession()
    const revokeOthers = useRevokeOtherSessions()
    const [closing, setClosing] = useState<AuthSessionInfo | null>(null)
    const [closingOthers, setClosingOthers] = useState(false)
    const others = sessions.filter((session) => !session.current).length

    return (
        <>
            <PageHeader
                title="Seguridad y sesiones"
                description="Cómo entra tu usuario y dónde tiene la sesión abierta."
            />
            <TwoFactorSection />
            <Card>
                <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h4 className="mb-1">Sesiones activas</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            Los equipos donde tu usuario tiene la sesión
                            abierta. Cada sesión dura 12 horas como máximo.
                        </p>
                    </div>
                    <Button
                        size="sm"
                        variant="solid"
                        disabled={others === 0}
                        onClick={() => setClosingOthers(true)}
                    >
                        Cerrar las demás
                    </Button>
                </div>
                <Table>
                    <THead>
                        <Tr>
                            <Th>Dispositivo</Th>
                            <Th>Empresa</Th>
                            <Th>Dirección IP</Th>
                            <Th>Inicio</Th>
                            <Th>Última actividad</Th>
                            <Th>Vence</Th>
                            <Th />
                        </Tr>
                    </THead>
                    <TBody>
                        {isLoading && (
                            <Tr>
                                <Td colSpan={7}>Cargando…</Td>
                            </Tr>
                        )}
                        {sessions.map((session) => (
                            <Tr key={session.id}>
                                <Td>
                                    <div className="font-medium">
                                        {describeDevice(session.userAgent)}
                                    </div>
                                    {session.current && (
                                        <StatusBadge tone="success">
                                            Esta sesión
                                        </StatusBadge>
                                    )}
                                </Td>
                                <Td>{session.tenantName ?? '—'}</Td>
                                <Td>{session.ipAddress ?? '—'}</Td>
                                <Td>{formatDatetime(session.createdAt)}</Td>
                                <Td>{formatDatetime(session.lastUsedAt)}</Td>
                                <Td>{formatDatetime(session.expiresAt)}</Td>
                                <Td>
                                    <Button
                                        size="xs"
                                        variant="plain"
                                        onClick={() => setClosing(session)}
                                    >
                                        {session.current
                                            ? 'Cerrar esta'
                                            : 'Cerrar'}
                                    </Button>
                                </Td>
                            </Tr>
                        ))}
                    </TBody>
                </Table>
            </Card>

            <RevokeSessionsDialog
                open={closing !== null}
                title={
                    closing?.current ? 'Cerrar esta sesión' : 'Cerrar la sesión'
                }
                description={
                    closing
                        ? `${describeDevice(closing.userAgent)}${
                              closing.ipAddress
                                  ? `, desde ${closing.ipAddress}`
                                  : ''
                          }. ${
                              closing.current
                                  ? 'Saldrás de esta pestaña.'
                                  : 'Ese equipo tendrá que iniciar sesión de nuevo.'
                          }`
                        : ''
                }
                confirmText="Cerrar sesión"
                pending={revokeOne.isPending}
                onClose={() => setClosing(null)}
                onConfirm={async (password) => {
                    if (!closing) return
                    const { revoked } = await revokeOne.mutateAsync({
                        id: closing.id,
                        password,
                        current: closing.current,
                    })
                    if (!closing.current) {
                        notifySuccess('Sesión cerrada', revokedText(revoked))
                    }
                }}
            />
            <RevokeSessionsDialog
                open={closingOthers}
                title="Cerrar las demás sesiones"
                description={`Cada equipo, menos este, tendrá que iniciar sesión de nuevo (${others}).`}
                confirmText="Cerrar las demás"
                pending={revokeOthers.isPending}
                onClose={() => setClosingOthers(false)}
                onConfirm={async (password) => {
                    const { revoked } = await revokeOthers.mutateAsync(password)
                    notifySuccess('Sesiones cerradas', revokedText(revoked))
                }}
            />
        </>
    )
}

export default SessionsPage

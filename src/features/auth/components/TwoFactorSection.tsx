import { useState } from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import StatusBadge from '@/components/shared/StatusBadge'
import { formatDatetime } from '@shared/lib/format'
import { notifySuccess } from '@shared/ui/notify'
import {
    useDisableTwoFactor,
    useRegenerateRecoveryCodes,
    useTwoFactorStatus,
} from '../hooks/useTwoFactor'
import TwoFactorReauthDialog from './TwoFactorReauthDialog'
import TwoFactorSetupDialog from './TwoFactorSetupDialog'

type Dialog = 'setup' | 'codes' | 'disable' | null

/**
 * La verificación en dos pasos del usuario (S9.5): activarla, pedir códigos
 * de recuperación nuevos o desactivarla. Los administradores y los
 * operadores de la plataforma la deben tener.
 */
const TwoFactorSection = () => {
    const { data: status, isLoading } = useTwoFactorStatus()
    const regenerate = useRegenerateRecoveryCodes()
    const disable = useDisableTwoFactor()
    const [dialog, setDialog] = useState<Dialog>(null)
    const close = () => setDialog(null)

    return (
        <Card className="mb-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h4 className="mb-1">Verificación en dos pasos</h4>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Al entrar, además de la contraseña, pide un código de
                        una app autenticadora de tu teléfono.
                    </p>
                    {status && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                            {status.enabled ? (
                                <StatusBadge tone="success">Activa</StatusBadge>
                            ) : (
                                <StatusBadge tone="neutral">
                                    Desactivada
                                </StatusBadge>
                            )}
                            {status.required && (
                                <StatusBadge tone="warning">
                                    Obligatoria para tu usuario
                                </StatusBadge>
                            )}
                            {status.enabled && status.enabledAt && (
                                <span>
                                    Desde {formatDatetime(status.enabledAt)}
                                </span>
                            )}
                            {status.enabled && (
                                <span>
                                    · Te quedan {status.recoveryCodesLeft}{' '}
                                    códigos de recuperación
                                </span>
                            )}
                        </div>
                    )}
                </div>
                {!isLoading && status && (
                    <div className="flex gap-2">
                        {status.enabled ? (
                            <>
                                <Button
                                    size="sm"
                                    onClick={() => setDialog('codes')}
                                >
                                    Nuevos códigos de recuperación
                                </Button>
                                <Button
                                    size="sm"
                                    variant="plain"
                                    onClick={() => setDialog('disable')}
                                >
                                    Desactivar
                                </Button>
                            </>
                        ) : (
                            <Button
                                size="sm"
                                variant="solid"
                                onClick={() => setDialog('setup')}
                            >
                                Activar
                            </Button>
                        )}
                    </div>
                )}
            </div>

            <TwoFactorSetupDialog open={dialog === 'setup'} onClose={close} />
            <TwoFactorReauthDialog
                open={dialog === 'codes'}
                title="Nuevos códigos de recuperación"
                description="Los códigos que tienes dejan de servir. Confirma con tu contraseña y un código de la app (o uno de recuperación)."
                confirmText="Crear códigos"
                pending={regenerate.isPending}
                onConfirm={(body) => regenerate.mutateAsync(body)}
                onClose={close}
            />
            <TwoFactorReauthDialog
                open={dialog === 'disable'}
                title="Desactivar la verificación en dos pasos"
                description={
                    status?.required
                        ? 'Tu usuario la debe tener: en tu próximo ingreso tendrás que configurarla de nuevo. Úsalo si cambiaste de teléfono.'
                        : 'Al entrar ya no se pedirá el código. Confirma con tu contraseña y un código de la app (o uno de recuperación).'
                }
                confirmText="Desactivar"
                pending={disable.isPending}
                onConfirm={async (body) => {
                    await disable.mutateAsync(body)
                    notifySuccess('Verificación en dos pasos desactivada')
                }}
                onClose={close}
            />
        </Card>
    )
}

export default TwoFactorSection

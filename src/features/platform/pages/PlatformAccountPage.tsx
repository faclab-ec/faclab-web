import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { FormContainer, FormItem } from '@/components/ui/Form'
import { PageHeader, PasswordInput, StatusBadge } from '@/components/shared'
import { isApiError } from '@/utils/errors/ApiError'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import { formatDatetime } from '@shared/lib/format'
import { PASSWORD_HINT, weakPasswordMessage } from '@shared/lib/passwordPolicy'
import { notifySuccess } from '@shared/ui/notify'
import {
    changePasswordSchema,
    TwoFactorReauthDialog,
    type ChangePasswordFormValues,
} from '@features/auth'
import {
    useChangeMyPassword,
    useDisableMyTwoFactor,
    useMyTwoFactor,
    usePlatformSignOut,
    useRegenerateMyRecoveryCodes,
} from '../hooks/usePlatform'
import { PLATFORM_ERROR_MESSAGES } from '../model/types'

/** El aviso que el ingreso muestra después de cambiar de app */
const NEW_APP_NOTICE =
    'Ingresa de nuevo: después de tu contraseña verás el código QR para configurar la app de tu teléfono nuevo.'

const PasswordCard = () => {
    const change = useChangeMyPassword()
    const [message, setMessage] = useState<string | null>(null)
    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<ChangePasswordFormValues>({
        resolver: zodResolver(changePasswordSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmNewPassword: '',
        },
    })

    const submit = async (values: ChangePasswordFormValues) => {
        setMessage(null)
        try {
            await change.mutateAsync({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
            })
            reset()
            notifySuccess('Contraseña cambiada')
        } catch (err) {
            const weak = weakPasswordMessage(err)
            if (isApiError(err) && err.code === 'INVALID_CREDENTIALS') {
                setError('currentPassword', {
                    message: 'Contraseña actual incorrecta',
                })
            } else if (weak) {
                setError('newPassword', { message: weak })
            } else {
                setMessage(
                    getErrorMessage(
                        err,
                        'No se pudo cambiar la contraseña',
                        PLATFORM_ERROR_MESSAGES
                    )
                )
            }
        }
    }

    return (
        <Card>
            <h4 className="mb-1">Contraseña</h4>
            <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
                Cambiarla cierra las sesiones que tengas abiertas en empresas.
            </p>
            {message && (
                <Alert showIcon type="danger" className="mb-4">
                    {message}
                </Alert>
            )}
            <form onSubmit={handleSubmit(submit)}>
                <FormContainer>
                    <FormItem
                        label="Contraseña actual"
                        invalid={!!errors.currentPassword}
                        errorMessage={errors.currentPassword?.message}
                    >
                        <PasswordInput
                            autoComplete="current-password"
                            invalid={!!errors.currentPassword}
                            {...register('currentPassword')}
                        />
                    </FormItem>
                    <FormItem
                        label="Nueva contraseña"
                        invalid={!!errors.newPassword}
                        errorMessage={errors.newPassword?.message}
                    >
                        <PasswordInput
                            autoComplete="new-password"
                            placeholder={PASSWORD_HINT}
                            invalid={!!errors.newPassword}
                            {...register('newPassword')}
                        />
                    </FormItem>
                    <FormItem
                        label="Confirmar nueva contraseña"
                        invalid={!!errors.confirmNewPassword}
                        errorMessage={errors.confirmNewPassword?.message}
                    >
                        <PasswordInput
                            autoComplete="new-password"
                            invalid={!!errors.confirmNewPassword}
                            {...register('confirmNewPassword')}
                        />
                    </FormItem>
                    <Button
                        variant="solid"
                        type="submit"
                        loading={isSubmitting}
                    >
                        Cambiar contraseña
                    </Button>
                </FormContainer>
            </form>
        </Card>
    )
}

type Dialog = 'codes' | 'new-app' | null

const TwoFactorCard = () => {
    const signOut = usePlatformSignOut()
    const { data: status } = useMyTwoFactor()
    const regenerate = useRegenerateMyRecoveryCodes()
    const disable = useDisableMyTwoFactor()
    const [dialog, setDialog] = useState<Dialog>(null)
    const close = () => setDialog(null)

    return (
        <Card>
            <h4 className="mb-1">Verificación en dos pasos</h4>
            <p className="text-sm text-gray-500 dark:text-gray-400">
                La consola siempre pide, además de la contraseña, un código de
                tu app autenticadora.
            </p>
            {status && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    {status.enabled ? (
                        <StatusBadge tone="success">Activa</StatusBadge>
                    ) : (
                        <StatusBadge tone="neutral">Desactivada</StatusBadge>
                    )}
                    {status.enabled && status.enabledAt && (
                        <span>Desde {formatDatetime(status.enabledAt)}</span>
                    )}
                    {status.enabled && (
                        <span>
                            · Te quedan {status.recoveryCodesLeft} códigos de
                            recuperación
                        </span>
                    )}
                </div>
            )}
            {status?.enabled && (
                <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setDialog('codes')}>
                        Nuevos códigos de recuperación
                    </Button>
                    <Button
                        size="sm"
                        variant="plain"
                        onClick={() => setDialog('new-app')}
                    >
                        Cambiar de app autenticadora
                    </Button>
                </div>
            )}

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
                open={dialog === 'new-app'}
                title="Cambiar de app autenticadora"
                description="Se desactiva la verificación y sales de la consola. Al ingresar de nuevo configuras la app de tu teléfono nuevo con un código QR. Confirma con tu contraseña y un código de la app (o uno de recuperación)."
                confirmText="Cambiar de app"
                pending={disable.isPending}
                onConfirm={async (body) => {
                    await disable.mutateAsync(body)
                    // Sin token, la consola lleva al ingreso, que lo avisa
                    signOut(NEW_APP_NOTICE)
                }}
                onClose={close}
            />
        </Card>
    )
}

/**
 * La cuenta del operador (QA FQA-H-2): su contraseña y su segundo factor,
 * aquí porque un operador puede no tener empresa.
 */
const PlatformAccountPage = () => (
    <>
        <PageHeader
            title="Mi cuenta"
            description="Tu contraseña y tu verificación en dos pasos para entrar a la consola."
        />
        <div className="grid items-start gap-4 lg:grid-cols-2">
            <PasswordCard />
            <TwoFactorCard />
        </div>
    </>
)

export default PlatformAccountPage

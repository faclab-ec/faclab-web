import Button from '@/components/ui/Button'
import { FormItem, FormContainer } from '@/components/ui/Form'
import Alert from '@/components/ui/Alert'
import PasswordInput from '@/components/shared/PasswordInput'
import { useSession } from '@/stores/useAuthStore'
import { isApiError } from '@/utils/errors/ApiError'
import { PASSWORD_HINT, weakPasswordMessage } from '@shared/lib/passwordPolicy'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { notifySuccess } from '@shared/ui/notify'
import {
    changePasswordSchema,
    type ChangePasswordFormValues,
} from '../model/schemas'
import { TWO_FACTOR_ERROR_MESSAGES } from '../model/twoFactor'
import { useChangePassword, useLogout } from '../hooks/useAuth'
import { entryPathFor } from '../lib/entryPath'

const ChangePasswordPage = () => {
    const navigate = useNavigate()
    const session = useSession()
    const mandatory = session?.mustChangePassword ?? false

    const [errorMessage, setErrorMessage] = useState('')
    const changePasswordMutation = useChangePassword()
    const logoutMutation = useLogout()

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<ChangePasswordFormValues>({
        resolver: zodResolver(changePasswordSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmNewPassword: '',
        },
    })

    const onSubmit = async (values: ChangePasswordFormValues) => {
        setErrorMessage('')
        try {
            const renewed = await changePasswordMutation.mutateAsync({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
            })
            notifySuccess('Contraseña actualizada')
            navigate(entryPathFor(renewed), { replace: true })
        } catch (err) {
            const weak = weakPasswordMessage(err)
            if (isApiError(err) && err.code === 'INVALID_CREDENTIALS') {
                setError('currentPassword', {
                    message: 'Contraseña actual incorrecta',
                })
            } else if (weak) {
                setError('newPassword', { message: weak })
            } else {
                setErrorMessage(
                    getErrorMessage(
                        err,
                        'Error al cambiar la contraseña',
                        TWO_FACTOR_ERROR_MESSAGES
                    )
                )
            }
        }
    }

    return (
        <div className="mb-8">
            <div className="mb-8">
                <h3 className="mb-1">
                    {mandatory
                        ? 'Cambia tu contraseña para continuar'
                        : 'Cambiar contraseña'}
                </h3>
                {mandatory && (
                    <p className="text-sm text-amber-600">
                        Tu contraseña es temporal. Debes establecer una nueva
                        antes de continuar.
                    </p>
                )}
            </div>
            {errorMessage && (
                <Alert showIcon className="mb-4" type="danger">
                    <>{errorMessage}</>
                </Alert>
            )}
            <form onSubmit={handleSubmit(onSubmit)}>
                <FormContainer>
                    <FormItem
                        label="Contraseña actual"
                        invalid={!!errors.currentPassword}
                        errorMessage={errors.currentPassword?.message}
                    >
                        <PasswordInput
                            autoComplete="current-password"
                            placeholder="Contraseña actual"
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
                            placeholder="Repite la nueva contraseña"
                            invalid={!!errors.confirmNewPassword}
                            {...register('confirmNewPassword')}
                        />
                    </FormItem>
                    <div className="flex flex-col gap-2 mt-2">
                        <Button
                            block
                            loading={isSubmitting}
                            variant="solid"
                            type="submit"
                        >
                            {isSubmitting
                                ? 'Guardando...'
                                : 'Cambiar contraseña'}
                        </Button>
                        {!mandatory && (
                            <Button
                                block
                                disabled={isSubmitting}
                                type="button"
                                variant="plain"
                                onClick={() => navigate(-1)}
                            >
                                Volver
                            </Button>
                        )}
                        {mandatory && (
                            <Button
                                block
                                disabled={isSubmitting}
                                type="button"
                                variant="plain"
                                onClick={() => logoutMutation.mutateAsync()}
                            >
                                Cerrar sesión
                            </Button>
                        )}
                    </div>
                </FormContainer>
            </form>
        </div>
    )
}

export default ChangePasswordPage

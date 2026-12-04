import { useState } from 'react'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import { FormItem } from '@/components/ui/Form'
import PasswordInput from '@/components/shared/PasswordInput'
import type { TwoFactorSetup } from '@/@types/auth'
import { isApiError } from '@/utils/errors/ApiError'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import {
    useEnableTwoFactor,
    useStartTwoFactorSetup,
} from '../hooks/useTwoFactor'
import { TWO_FACTOR_ERROR_MESSAGES } from '../model/twoFactor'
import RecoveryCodesPanel from './RecoveryCodesPanel'
import TwoFactorEnrollment from './TwoFactorEnrollment'

interface TwoFactorSetupDialogProps {
    open: boolean
    onClose: () => void
}

type Step =
    | { kind: 'password' }
    | { kind: 'scan'; setup: TwoFactorSetup }
    | { kind: 'codes'; codes: string[] }

const message = (err: unknown, fallback: string) =>
    getErrorMessage(err, fallback, TWO_FACTOR_ERROR_MESSAGES)

/**
 * Activa la verificación en dos pasos desde la cuenta (S9.5): la contraseña,
 * el QR y el primer código, y los códigos de recuperación, que se ven una
 * sola vez.
 */
const TwoFactorSetupDialog = ({ open, onClose }: TwoFactorSetupDialogProps) => {
    const start = useStartTwoFactorSetup()
    const enable = useEnableTwoFactor()
    const [step, setStep] = useState<Step>({ kind: 'password' })
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)

    const close = () => {
        setStep({ kind: 'password' })
        setPassword('')
        setError(null)
        onClose()
    }

    const submitPassword = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!password) {
            setError('Ingresa tu contraseña')
            return
        }
        try {
            const setup = await start.mutateAsync(password)
            setPassword('')
            setError(null)
            setStep({ kind: 'scan', setup })
        } catch (err) {
            setError(
                isApiError(err) && err.code === 'INVALID_CREDENTIALS'
                    ? 'Contraseña incorrecta'
                    : message(err, 'No se pudo empezar la configuración')
            )
        }
    }

    const confirm = async (code: string) => {
        setError(null)
        try {
            setStep({ kind: 'codes', codes: await enable.mutateAsync(code) })
        } catch (err) {
            setError(message(err, 'No se pudo activar la verificación'))
        }
    }

    const pending = start.isPending || enable.isPending
    const locked = pending || step.kind === 'codes'

    return (
        <Dialog
            isOpen={open}
            width={480}
            closable={!locked}
            shouldCloseOnEsc={!locked}
            shouldCloseOnOverlayClick={!locked}
            onClose={close}
            onRequestClose={close}
        >
            <h5 className="mb-4">
                {step.kind === 'codes'
                    ? 'Códigos de recuperación'
                    : 'Activar la verificación en dos pasos'}
            </h5>
            {step.kind === 'password' && (
                <form onSubmit={submitPassword}>
                    <p className="text-sm mb-4">
                        Además de la contraseña, al entrar se te pedirá un
                        código de una app autenticadora de tu teléfono.
                    </p>
                    <FormItem
                        label="Tu contraseña"
                        invalid={!!error}
                        errorMessage={error ?? undefined}
                    >
                        <PasswordInput
                            autoFocus
                            autoComplete="current-password"
                            value={password}
                            invalid={!!error}
                            onChange={(event) => {
                                setPassword(event.target.value)
                                setError(null)
                            }}
                        />
                    </FormItem>
                    <div className="flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="plain"
                            disabled={pending}
                            onClick={close}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" variant="solid" loading={pending}>
                            Continuar
                        </Button>
                    </div>
                </form>
            )}
            {step.kind === 'scan' && (
                <TwoFactorEnrollment
                    setup={step.setup}
                    pending={pending}
                    error={error}
                    onConfirm={confirm}
                    onBack={close}
                />
            )}
            {step.kind === 'codes' && (
                <RecoveryCodesPanel
                    codes={step.codes}
                    doneText="Listo"
                    onDone={close}
                />
            )}
        </Dialog>
    )
}

export default TwoFactorSetupDialog

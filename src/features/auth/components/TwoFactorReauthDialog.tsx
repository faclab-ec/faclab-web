import { useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import { FormItem } from '@/components/ui/Form'
import PasswordInput from '@/components/shared/PasswordInput'
import type { TwoFactorCode, TwoFactorReauthRequest } from '@/@types/auth'
import { isApiError } from '@/utils/errors/ApiError'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import { TWO_FACTOR_ERROR_MESSAGES } from '../model/twoFactor'
import RecoveryCodesPanel from './RecoveryCodesPanel'
import TwoFactorCodeForm from './TwoFactorCodeForm'

interface TwoFactorReauthDialogProps {
    open: boolean
    title: string
    description: string
    confirmText: string
    pending: boolean
    /** Responde los códigos de recuperación nuevos, si los hay */
    onConfirm: (body: TwoFactorReauthRequest) => Promise<string[] | void>
    onClose: () => void
}

/**
 * Pide la contraseña y un código (de la app o de recuperación) antes de
 * cambiar el segundo factor (S9.5, ASVS 7.5.1). Si la acción responde códigos
 * de recuperación nuevos, los muestra y solo se cierra cuando el usuario dice
 * que los guardó.
 */
const TwoFactorReauthDialog = ({
    open,
    title,
    description,
    confirmText,
    pending,
    onConfirm,
    onClose,
}: TwoFactorReauthDialogProps) => {
    const [password, setPassword] = useState('')
    const [passwordError, setPasswordError] = useState<string | null>(null)
    const [codeError, setCodeError] = useState<string | null>(null)
    const [codes, setCodes] = useState<string[] | null>(null)

    const close = () => {
        setPassword('')
        setPasswordError(null)
        setCodeError(null)
        setCodes(null)
        onClose()
    }

    const submit = async (code: TwoFactorCode) => {
        if (!password) {
            setPasswordError('Ingresa tu contraseña')
            return
        }
        setCodeError(null)
        try {
            const newCodes = await onConfirm({ ...code, password })
            if (newCodes) {
                setCodes(newCodes)
            } else {
                close()
            }
        } catch (err) {
            if (isApiError(err) && err.code === 'INVALID_CREDENTIALS') {
                setPasswordError('Contraseña incorrecta')
                return
            }
            setCodeError(
                getErrorMessage(
                    err,
                    'No se pudo completar la acción',
                    TWO_FACTOR_ERROR_MESSAGES
                )
            )
        }
    }

    const locked = pending || codes !== null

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
            <h5 className="mb-2">{title}</h5>
            {codes ? (
                <RecoveryCodesPanel codes={codes} doneText="Listo" onDone={close} />
            ) : (
                <>
                    <p className="text-sm mb-4">{description}</p>
                    <TwoFactorCodeForm
                        autoFocus={false}
                        pending={pending}
                        error={codeError}
                        submitText={confirmText}
                        before={
                            <FormItem
                                label="Tu contraseña"
                                invalid={!!passwordError}
                                errorMessage={passwordError ?? undefined}
                            >
                                <PasswordInput
                                    autoFocus
                                    autoComplete="current-password"
                                    value={password}
                                    invalid={!!passwordError}
                                    onChange={(event) => {
                                        setPassword(event.target.value)
                                        setPasswordError(null)
                                    }}
                                />
                            </FormItem>
                        }
                        onSubmit={submit}
                    />
                </>
            )}
        </Dialog>
    )
}

export default TwoFactorReauthDialog

import { useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { FormItem } from '@/components/ui/Form'
import PasswordInput from '@/components/shared/PasswordInput'
import { isApiError } from '@/utils/errors/ApiError'
import { notifyError } from '@shared/ui/notify'

type Props = {
    open: boolean
    title: string
    description: string
    confirmText: string
    pending: boolean
    onConfirm: (password: string) => Promise<void>
    onClose: () => void
}

/** Pide la contraseña antes de cerrar sesiones (ASVS 7.5.2) */
const RevokeSessionsDialog = ({
    open,
    title,
    description,
    confirmText,
    pending,
    onConfirm,
    onClose,
}: Props) => {
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)

    const close = () => {
        setPassword('')
        setError(null)
        onClose()
    }

    const submit = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!password) {
            setError('Ingresa tu contraseña')
            return
        }
        try {
            await onConfirm(password)
            close()
        } catch (err) {
            if (isApiError(err) && err.code === 'INVALID_CREDENTIALS') {
                setError('Contraseña incorrecta')
            } else {
                notifyError(err, 'No se pudo cerrar la sesión')
            }
        }
    }

    return (
        <Dialog
            isOpen={open}
            width={440}
            shouldCloseOnEsc={!pending}
            shouldCloseOnOverlayClick={!pending}
            onClose={close}
            onRequestClose={close}
        >
            <h5 className="mb-2">{title}</h5>
            <p className="text-sm mb-4">{description}</p>
            <form onSubmit={submit}>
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
                        {confirmText}
                    </Button>
                </div>
            </form>
        </Dialog>
    )
}

export default RevokeSessionsDialog

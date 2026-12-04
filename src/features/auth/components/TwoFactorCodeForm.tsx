import { useState } from 'react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { FormContainer, FormItem } from '@/components/ui/Form'
import type { TwoFactorCode } from '@/@types/auth'

interface TwoFactorCodeFormProps {
    pending: boolean
    /** Error del servidor, ya en español */
    error?: string | null
    submitText?: string
    /** Ofrece usar un código de recuperación en vez del de la app */
    allowRecoveryCode?: boolean
    onSubmit: (code: TwoFactorCode) => void | Promise<void>
    onBack?: () => void
    /** Campos antes del código (la contraseña, al reautenticar) */
    before?: React.ReactNode
    autoFocus?: boolean
}

const SIX_DIGITS = /^\d{6}$/

/**
 * El código de 6 dígitos de la app autenticadora o, si perdió el teléfono, uno
 * de sus códigos de recuperación (S9.5).
 */
const TwoFactorCodeForm = ({
    pending,
    error,
    submitText = 'Verificar',
    allowRecoveryCode = true,
    onSubmit,
    onBack,
    before,
    autoFocus = true,
}: TwoFactorCodeFormProps) => {
    const [recovery, setRecovery] = useState(false)
    const [value, setValue] = useState('')
    const [invalid, setInvalid] = useState<string | null>(null)

    const submit = (event: React.FormEvent) => {
        event.preventDefault()
        const typed = value.trim()
        if (recovery) {
            if (!typed) {
                setInvalid('Escribe uno de tus códigos de recuperación')
                return
            }
            onSubmit({ recoveryCode: typed })
            return
        }
        const code = typed.replace(/\s/g, '')
        if (!SIX_DIGITS.test(code)) {
            setInvalid('Escribe los 6 dígitos que muestra tu app')
            return
        }
        onSubmit({ code })
    }

    const switchMode = () => {
        setRecovery(!recovery)
        setValue('')
        setInvalid(null)
    }

    const message = invalid ?? error ?? undefined

    return (
        <form onSubmit={submit}>
            <FormContainer>
                {before}
                <FormItem
                    label={
                        recovery
                            ? 'Código de recuperación'
                            : 'Código de 6 dígitos'
                    }
                    invalid={!!message}
                    errorMessage={message}
                >
                    <Input
                        key={recovery ? 'recovery' : 'app'}
                        autoFocus={autoFocus}
                        autoComplete={recovery ? 'off' : 'one-time-code'}
                        inputMode={recovery ? 'text' : 'numeric'}
                        placeholder={recovery ? 'xxxx-xxxx-xxxx-…' : '123456'}
                        className={recovery ? 'font-mono' : 'font-mono tracking-widest'}
                        maxLength={recovery ? 64 : 7}
                        value={value}
                        invalid={!!message}
                        onChange={(event) => {
                            setValue(event.target.value)
                            setInvalid(null)
                        }}
                    />
                </FormItem>
                <Button block variant="solid" type="submit" loading={pending}>
                    {submitText}
                </Button>
                {allowRecoveryCode && (
                    <Button
                        block
                        type="button"
                        variant="plain"
                        className="mt-2"
                        disabled={pending}
                        onClick={switchMode}
                    >
                        {recovery
                            ? 'Usar el código de la app'
                            : '¿Perdiste el teléfono? Usa un código de recuperación'}
                    </Button>
                )}
                {onBack && (
                    <Button
                        block
                        type="button"
                        variant="plain"
                        className="mt-2"
                        disabled={pending}
                        onClick={onBack}
                    >
                        Volver
                    </Button>
                )}
            </FormContainer>
        </form>
    )
}

export default TwoFactorCodeForm

import { useEffect, useRef, useState } from 'react'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import type { TwoFactorCode, TwoFactorSetup, TwoFactorStep } from '@/@types/auth'
import { isApiError } from '@/utils/errors/ApiError'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import {
    TWO_FACTOR_ERROR_MESSAGES,
    TWO_FACTOR_TOKEN_ERRORS,
} from '../model/twoFactor'
import RecoveryCodesPanel from './RecoveryCodesPanel'
import TwoFactorCodeForm from './TwoFactorCodeForm'
import TwoFactorEnrollment from './TwoFactorEnrollment'

export const TWO_FACTOR_EXPIRED_MESSAGE =
    'La verificación venció. Ingresa tus credenciales de nuevo.'

interface TwoFactorLoginStepProps {
    step: TwoFactorStep
    /** Ingresa con un código de la app o uno de recuperación */
    verify: (code: TwoFactorCode) => Promise<void>
    /** La clave y el QR para configurar la app */
    setup: () => Promise<TwoFactorSetup>
    /** Activa el segundo factor con el primer código; responde los códigos de recuperación */
    enroll: (code: string) => Promise<string[]>
    /** El usuario guardó los códigos: termina el login */
    finish: () => Promise<void>
    /** El token del login venció o ya no sirve: vuelve a pedir la contraseña */
    restart: (message?: string) => void
}

/**
 * El segundo paso del login (S9.5): el código de la app autenticadora o, para
 * quien debe usarla y todavía no la tiene, su configuración y los códigos de
 * recuperación.
 */
const TwoFactorLoginStep = ({
    step,
    verify,
    setup,
    enroll,
    finish,
    restart,
}: TwoFactorLoginStepProps) => {
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [secret, setSecret] = useState<TwoFactorSetup | null>(null)
    const [codes, setCodes] = useState<string[] | null>(null)
    // Cada configuración crea una clave nueva: una sola vez por paso, también
    // con el doble montaje de StrictMode
    const setupStarted = useRef(false)

    const fail = (err: unknown, fallback: string) => {
        if (isApiError(err) && TWO_FACTOR_TOKEN_ERRORS.includes(err.code)) {
            restart(TWO_FACTOR_EXPIRED_MESSAGE)
            return
        }
        setError(getErrorMessage(err, fallback, TWO_FACTOR_ERROR_MESSAGES))
    }

    const run = async (action: () => Promise<void>, fallback: string) => {
        setPending(true)
        setError(null)
        try {
            await action()
        } catch (err) {
            fail(err, fallback)
        } finally {
            setPending(false)
        }
    }

    const loadSetup = () =>
        run(async () => setSecret(await setup()), 'No se pudo preparar la configuración')

    useEffect(() => {
        if (step !== 'enroll' || setupStarted.current) return
        setupStarted.current = true
        void loadSetup()
        // Solo al entrar al paso
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [step])

    if (codes) {
        return (
            <div>
                <div className="mb-6">
                    <h3 className="mb-1">Códigos de recuperación</h3>
                    <p>La verificación en dos pasos quedó activa.</p>
                </div>
                {error && (
                    <Alert showIcon className="mb-4" type="danger">
                        {error}
                    </Alert>
                )}
                <RecoveryCodesPanel
                    codes={codes}
                    doneText={pending ? 'Ingresando...' : 'Ingresar'}
                    onDone={() => run(finish, 'No se pudo iniciar sesión')}
                />
            </div>
        )
    }

    if (step === 'enroll') {
        return (
            <div>
                <div className="mb-6">
                    <h3 className="mb-1">Activa la verificación en dos pasos</h3>
                    <p>
                        Tu usuario la necesita para entrar: además de la
                        contraseña, pide un código de tu teléfono.
                    </p>
                </div>
                {error && !secret && (
                    <Alert showIcon className="mb-4" type="danger">
                        {error}
                        <Button
                            size="xs"
                            className="ml-2"
                            disabled={pending}
                            onClick={loadSetup}
                        >
                            Reintentar
                        </Button>
                    </Alert>
                )}
                <TwoFactorEnrollment
                    setup={secret}
                    pending={pending}
                    error={secret ? error : null}
                    onConfirm={(code) =>
                        run(
                            async () => setCodes(await enroll(code)),
                            'No se pudo activar la verificación'
                        )
                    }
                    onBack={() => restart()}
                />
            </div>
        )
    }

    return (
        <div>
            <div className="mb-6">
                <h3 className="mb-1">Verificación en dos pasos</h3>
                <p>Escribe el código que muestra tu app autenticadora.</p>
            </div>
            <TwoFactorCodeForm
                pending={pending}
                error={error}
                onSubmit={(code) =>
                    run(() => verify(code), 'No se pudo verificar el código')
                }
                onBack={() => restart()}
            />
        </div>
    )
}

export default TwoFactorLoginStep

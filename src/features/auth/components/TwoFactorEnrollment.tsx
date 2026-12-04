import Spinner from '@/components/ui/Spinner'
import type { TwoFactorSetup } from '@/@types/auth'
import { groupSecret } from '../model/twoFactor'
import TwoFactorCodeForm from './TwoFactorCodeForm'

interface TwoFactorEnrollmentProps {
    /** La clave y el QR; null mientras se piden */
    setup: TwoFactorSetup | null
    pending: boolean
    error?: string | null
    onConfirm: (code: string) => void | Promise<void>
    onBack?: () => void
}

/**
 * Configurar la app autenticadora (S9.5): escanear el QR o escribir la clave,
 * y confirmar con el primer código.
 */
const TwoFactorEnrollment = ({
    setup,
    pending,
    error,
    onConfirm,
    onBack,
}: TwoFactorEnrollmentProps) => (
    <div className="flex flex-col gap-4">
        <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">
            <li>
                Instala en tu teléfono una app autenticadora: Google
                Authenticator, Microsoft Authenticator, Authy u otra.
            </li>
            <li>En la app, agrega una cuenta y escanea este código QR.</li>
            <li>Escribe el código de 6 dígitos que te muestra la app.</li>
        </ol>
        {setup ? (
            <div className="flex flex-col items-center gap-2">
                <img
                    src={setup.qrSvg}
                    alt="Código QR para la app autenticadora"
                    width={200}
                    height={200}
                    className="rounded bg-white p-1"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    ¿No puedes escanearlo? Escribe esta clave en la app:
                </p>
                <code
                    className="font-mono text-sm select-all"
                    data-testid="two-factor-secret"
                >
                    {groupSecret(setup.secret)}
                </code>
            </div>
        ) : (
            <div className="flex justify-center py-8">
                <Spinner size={32} />
            </div>
        )}
        <TwoFactorCodeForm
            pending={pending || !setup}
            error={error}
            submitText="Activar"
            allowRecoveryCode={false}
            onSubmit={(code) => {
                if ('code' in code) return onConfirm(code.code)
            }}
            onBack={onBack}
        />
    </div>
)

export default TwoFactorEnrollment

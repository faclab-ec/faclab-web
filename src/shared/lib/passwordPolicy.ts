import { isApiError } from '@/utils/errors/ApiError'

// La política de contraseñas de faclab-core (S9.4, docs/auth-spec.md). El
// largo se revisa aquí antes de enviar; las listas de contraseñas comunes y
// las palabras del contexto (Faclab, la empresa, su RUC, el usuario) solo las
// conoce el backend, que responde WEAK_PASSWORD con su `reason`.

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

export const PASSWORD_MIN_MESSAGE = `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres`
export const PASSWORD_MAX_MESSAGE = `La contraseña no puede pasar de ${PASSWORD_MAX_LENGTH} caracteres`
export const PASSWORD_SAME_MESSAGE =
    'La contraseña nueva debe ser distinta de la actual'
export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN_LENGTH} caracteres; sin el nombre de la empresa, su RUC ni tu usuario`

const WEAK_PASSWORD_MESSAGES: Record<string, string> = {
    too_short: `${PASSWORD_MIN_MESSAGE}.`,
    too_long: `${PASSWORD_MAX_MESSAGE}.`,
    common: 'Esa contraseña es demasiado común o apareció en filtraciones de datos. Elige otra.',
    context:
        'La contraseña no puede contener «Faclab», el nombre o el RUC de la empresa, ni el usuario, el correo o el nombre de la persona.',
    same_as_current: `${PASSWORD_SAME_MESSAGE}.`,
}

const WEAK_PASSWORD_FALLBACK =
    'La contraseña no cumple la política. Elige otra.'

/**
 * El texto de un error del backend sobre la contraseña nueva; null si el
 * error es otro.
 */
export function weakPasswordMessage(error: unknown): string | null {
    if (!isApiError(error) || error.code !== 'WEAK_PASSWORD') return null
    const reason = error.errors[0]?.reason
    return (reason && WEAK_PASSWORD_MESSAGES[reason]) || WEAK_PASSWORD_FALLBACK
}

import type { ErrorMessages } from '@shared/lib/getErrorMessage'

/** Textos de los errores del segundo factor (S9.5); el core responde en inglés */
export const TWO_FACTOR_ERROR_MESSAGES: ErrorMessages = {
    INVALID_TWO_FACTOR_CODE:
        'El código no es válido, ya se usó o venció. Escribe el que muestra tu app ahora.',
    LOGIN_LOCKED:
        'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.',
    TWO_FACTOR_REQUIRED:
        'Tu rol en esa empresa exige la verificación en dos pasos. Actívala en Seguridad y sesiones y vuelve a intentarlo.',
    TWO_FACTOR_ALREADY_ENABLED: 'La verificación en dos pasos ya está activa.',
    TWO_FACTOR_NOT_ENABLED: 'El usuario no tiene la verificación en dos pasos.',
    TWO_FACTOR_SETUP_REQUIRED:
        'La configuración se perdió. Empieza de nuevo para ver otro código QR.',
    CANNOT_RESET_OWN_TWO_FACTOR:
        'No puedes restablecer tu propia verificación: apágala desde Seguridad y sesiones.',
    USER_IN_OTHER_TENANTS:
        'El usuario también trabaja en otra empresa: su verificación la restablece el soporte de Faclab.',
    USER_IS_PLATFORM_OPERATOR:
        'El usuario es operador de la plataforma: su verificación la restablece el soporte de Faclab.',
}

/** El token del login venció o ya no sirve: hay que empezar de nuevo */
export const TWO_FACTOR_TOKEN_ERRORS = ['TOKEN_EXPIRED', 'INVALID_TOKEN']

/** La clave en grupos de 4, más fácil de copiar a mano */
export const groupSecret = (secret: string) =>
    secret.replace(/=+$/, '').match(/.{1,4}/g)?.join(' ') ?? secret

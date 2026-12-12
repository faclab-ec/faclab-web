import type { ErrorMessages } from '@shared/lib/getErrorMessage'

// faclab-invoicing responde en inglés
export const INVOICING_ERROR_MESSAGES: ErrorMessages = {
    ISSUER_NOT_CONFIGURED:
        'Primero guarda el perfil fiscal: el certificado se valida contra su RUC.',
    CERTIFICATE_RUC_MISMATCH:
        'El certificado es de otro RUC: sube uno de la empresa.',
    CERTIFICATE_RUC_UNKNOWN:
        'El certificado no indica ningún RUC ni cédula: no sirve para firmar facturas.',
    // Al subir un certificado (QA FQA-H-11): van sobre su campo del diálogo
    CERTIFICATE_PASSWORD_INVALID:
        'La contraseña no abre el certificado: usa la que te dio la entidad certificadora con el archivo.',
    CERTIFICATE_FILE_INVALID:
        'El archivo no es un certificado .p12 válido con su clave privada.',
    CERTIFICATE_FILE_TYPE_INVALID: 'Solo se aceptan archivos .p12.',
    CERTIFICATE_FILE_TOO_LARGE:
        'El archivo pesa más de 64 KB: no parece un certificado .p12.',
    CERTIFICATE_FILE_REQUIRED: 'Elige el archivo .p12 del certificado.',
    CERTIFICATE_EXPIRED: 'El certificado ya venció: sube uno vigente.',
    CERTIFICATE_IN_USE:
        'El certificado está en uso: selecciona otro en el Perfil fiscal antes de eliminarlo.',
    SEQUENCE_CANNOT_GO_BACK:
        'Ya se emitió un comprobante con ese número o uno mayor: el secuencial no retrocede.',
    INVOICE_NOT_AUTHORIZED: 'La factura todavía no está autorizada por el SRI.',
    CREDIT_NOTE_ALREADY_AUTHORIZED: 'La nota de crédito ya está autorizada.',
    CREDIT_NOTES_DISABLED: 'Las notas de crédito están desactivadas.',
    INVOICING_DISABLED: 'La facturación electrónica está desactivada.',
    EMAIL_DISABLED:
        'El envío de facturas por correo está desactivado en este servidor.',
    BUYER_EMAIL_MISSING:
        'El comprador de la venta no tiene un correo válido: no hay a dónde enviarla.',
    LOGO_INVALID:
        'El logo debe ser una imagen PNG o JPEG de hasta 2000 × 2000 píxeles.',
    LOGO_TOO_LARGE: 'El logo pesa más de 300 KB.',
    USE_GO_LIVE:
        'El ambiente de producción se activa solo desde Configuración → Puesta en marcha.',
    STORAGE_UNAVAILABLE:
        'El almacenamiento de documentos no responde: intenta de nuevo en unos minutos.',
}

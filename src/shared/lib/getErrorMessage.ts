import axios from 'axios'
import type { ApiErrorItem } from '@/@types/auth'
import { isApiError } from '@/utils/errors/ApiError'

/** Textos propios por código de error, para lo que el backend dice en inglés */
export type ErrorMessages = Partial<Record<string, string>>

/**
 * Errores que puede dar cualquier pantalla, con su texto por defecto. Una
 * función lo arma con los datos que trae el error.
 */
const COMMON_ERROR_MESSAGES: Partial<
    Record<string, string | ((item?: ApiErrorItem) => string)>
> = {
    // Un producto inactivo no se vende, cotiza ni compra (QA FQA-H-45): dice
    // cuál, porque una venta o una cotización tiene varias líneas
    PRODUCT_INACTIVE: (item) =>
        `${
            item?.productName
                ? `El producto «${item.productName}»`
                : 'El producto'
        } está inactivo: no se puede vender, cotizar ni comprar.`,
    // S5.1: cada unidad de medida dice cuántos decimales admite (0 = enteras)
    QUANTITY_PRECISION_EXCEEDED:
        'La cantidad tiene más decimales de los que admite la unidad del producto.',
    // Un rol sin el permiso de la ruta: el core lo dice en inglés
    PERMISSION_DENIED: 'No tienes permiso para esta acción.',
    // S8.4: el plan de la empresa no admite otro (sucursal, caja, usuario...)
    PLAN_LIMIT_REACHED:
        'El plan de la empresa no admite más de este recurso. Revisa Configuración → Plan y uso.',
    // S8.4: suscripción suspendida, cancelada o con la prueba vencida
    SUBSCRIPTION_READ_ONLY:
        'La suscripción de la empresa no está activa: solo se puede consultar.',
    // Una cédula o un RUC que el core rechaza: largo, provincia o dígito
    // verificador (empresas, clientes, proveedores)
    INVALID_TAX_ID: 'La cédula o el RUC no es válido: revisa los dígitos.',
    // Un borrado que la base rechaza porque otros registros lo usan; cada
    // pantalla puede decir cuáles (QA FQA-H-32)
    RECORD_IN_USE:
        'Otros registros lo usan, así que no se puede eliminar. Desactívalo en lugar de eliminarlo.',
}

export function getErrorMessage(
    error: unknown,
    fallback: string,
    messages?: ErrorMessages
): string {
    // httpClient rechaza siempre con ApiError (primer error del envelope)
    if (isApiError(error)) {
        const common = COMMON_ERROR_MESSAGES[error.code]
        return (
            messages?.[error.code] ||
            (typeof common === 'function' ? common(error.errors[0]) : common) ||
            error.message ||
            fallback
        )
    }
    if (axios.isAxiosError(error)) {
        const data = error.response?.data
        if (data?.errors?.length > 0) {
            return data.errors[0].message || fallback
        }
        return data?.detail || data?.message || error.message || fallback
    }
    if (error instanceof Error) {
        return error.message || fallback
    }
    return fallback
}

/**
 * Id de la solicitud que falló (`meta.requestId` del envelope de error del
 * core y la facturación), para mostrarlo junto al mensaje.
 */
export function getErrorRequestId(error: unknown): string | undefined {
    if (isApiError(error)) {
        return error.requestId || undefined
    }
    if (axios.isAxiosError(error)) {
        const requestId = error.response?.data?.meta?.requestId
        return typeof requestId === 'string' && requestId
            ? requestId
            : undefined
    }
    return undefined
}

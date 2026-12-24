import type { ErrorMessages } from '@shared/lib/getErrorMessage'
import type { FieldErrorRules } from '@shared/lib/fieldErrors'
import type { ProductFormValues } from './product.schema'
import type { ProductPresentationFormValues } from './productPresentation.schema'

const BARCODE_TAKEN = 'Otro producto o presentación ya usa ese código de barras.'

// El backend responde en inglés (QA FQA-H-32)
export const PRODUCT_ERROR_MESSAGES: ErrorMessages = {
    RECORD_IN_USE:
        'El producto ya tiene movimientos, ventas o compras: desactívalo en lugar de eliminarlo.',
    CONSTRUCTION_MATERIAL_TAX_MISMATCH:
        'Un material de construcción lleva IVA 5%.',
    REFERENCE_NOT_FOUND: 'La categoría o la unidad elegida ya no existe.',
}

export const PRODUCT_FIELD_ERRORS: FieldErrorRules<ProductFormValues> = {
    // Sin importar mayúsculas (QA FQA-H-42)
    PRODUCT_SKU_ALREADY_EXISTS: {
        field: 'sku',
        message: 'Ya existe un producto con ese SKU.',
    },
    PRODUCT_BARCODE_ALREADY_EXISTS: { field: 'barcode', message: BARCODE_TAKEN },
    CONSTRUCTION_MATERIAL_TAX_MISMATCH: {
        field: 'taxCode',
        message: 'Un material de construcción lleva IVA 5%.',
    },
}

export const PRESENTATION_ERROR_MESSAGES: ErrorMessages = {
    RECORD_IN_USE:
        'La presentación ya se usó en ventas o compras: desactívala en lugar de eliminarla.',
    BASE_PRESENTATION_FIXED:
        'De la presentación base solo cambia el código de barras.',
    PRESENTATION_INACTIVE: 'La presentación está inactiva.',
}

export const PRESENTATION_FIELD_ERRORS: FieldErrorRules<ProductPresentationFormValues> =
    {
        PRODUCT_PRESENTATION_ALREADY_EXISTS: {
            field: 'name',
            message: 'El producto ya tiene una presentación con ese nombre.',
        },
        PRODUCT_BARCODE_ALREADY_EXISTS: {
            field: 'barcode',
            message: BARCODE_TAKEN,
        },
    }

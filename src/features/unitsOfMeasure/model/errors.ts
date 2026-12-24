import type { ErrorMessages } from '@shared/lib/getErrorMessage'
import type { FieldErrorRules } from '@shared/lib/fieldErrors'
import type { UnitOfMeasureFormValues } from './unitOfMeasure.schema'

// El backend responde en inglés (QA FQA-H-32)
export const UNIT_OF_MEASURE_ERROR_MESSAGES: ErrorMessages = {
    RECORD_IN_USE:
        'Hay productos con esta unidad: cámbialos de unidad o desactívala.',
}

export const UNIT_OF_MEASURE_FIELD_ERRORS: FieldErrorRules<UnitOfMeasureFormValues> =
    {
        UNIT_OF_MEASURE_SYMBOL_ALREADY_EXISTS: {
            field: 'symbol',
            message: 'Ya existe una unidad con ese símbolo.',
        },
    }

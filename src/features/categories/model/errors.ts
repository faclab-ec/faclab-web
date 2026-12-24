import type { ErrorMessages } from '@shared/lib/getErrorMessage'
import type { FieldErrorRules } from '@shared/lib/fieldErrors'
import { isApiError } from '@/utils/errors/ApiError'
import type { CategoryFormValues } from './category.schema'

// El backend responde en inglés (QA FQA-H-32)
export const CATEGORY_ERROR_MESSAGES: ErrorMessages = {
    RECORD_IN_USE:
        'Hay productos en esta categoría: pásalos a otra antes de eliminarla.',
}

export const CATEGORY_FIELD_ERRORS: FieldErrorRules<CategoryFormValues> = {
    // Sin importar mayúsculas ni espacios (QA FQA-H-34)
    CATEGORY_NAME_ALREADY_EXISTS: {
        field: 'name',
        message: 'Ya existe una categoría con ese nombre.',
    },
}

/** Por qué no se pudo eliminar: cuántos productos la usan (QA FQA-H-35) */
export function categoryDeleteMessages(error: unknown): ErrorMessages {
    const count = isApiError(error) ? error.errors[0]?.productCount : undefined
    if (!count) return CATEGORY_ERROR_MESSAGES
    return {
        ...CATEGORY_ERROR_MESSAGES,
        RECORD_IN_USE:
            count === 1
                ? 'Un producto usa esta categoría: pásalo a otra antes de eliminarla.'
                : `${count} productos usan esta categoría: pásalos a otra antes de eliminarla.`,
    }
}

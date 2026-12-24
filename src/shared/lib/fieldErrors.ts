import { useCallback, useEffect, useState } from 'react'
import type {
    FieldValues,
    Path,
    UseFormSetError,
    UseFormSetFocus,
} from 'react-hook-form'
import { isApiError } from '@/utils/errors/ApiError'

/**
 * Errores del API que son de un campo del formulario (un SKU o un símbolo
 * repetido), con el texto que va debajo de ese campo
 */
export type FieldErrorRules<T extends FieldValues> = Partial<
    Record<string, { field: Path<T>; message: string }>
>

/** El campo y el texto de un error del API, o null si no es de un campo */
export function fieldErrorOf<T extends FieldValues>(
    error: unknown,
    rules: FieldErrorRules<T>
): { field: Path<T>; message: string } | null {
    return isApiError(error) ? (rules[error.code] ?? null) : null
}

interface FieldErrorForm<T extends FieldValues> {
    setError: UseFormSetError<T>
    setFocus: UseFormSetFocus<T>
}

/**
 * Pone el error del API sobre su campo y lo enfoca (QA FQA-H-32). Devuelve una
 * función que da false si el error no es de un campo y hay que avisarlo de otra
 * forma. Los campos están deshabilitados mientras se guarda (`disabled`): el
 * foco espera a que vuelvan a habilitarse.
 */
export function useFieldErrors<T extends FieldValues>(
    { setError, setFocus }: FieldErrorForm<T>,
    rules: FieldErrorRules<T>,
    disabled = false
): (error: unknown) => boolean {
    const [pending, setPending] = useState<{ field: Path<T> } | null>(null)

    useEffect(() => {
        if (pending && !disabled) {
            setFocus(pending.field)
            setPending(null)
        }
    }, [pending, disabled, setFocus])

    return useCallback(
        (error: unknown) => {
            const fieldError = fieldErrorOf(error, rules)
            if (!fieldError) return false
            setError(fieldError.field, {
                type: 'server',
                message: fieldError.message,
            })
            setPending({ field: fieldError.field })
            return true
        },
        [rules, setError]
    )
}

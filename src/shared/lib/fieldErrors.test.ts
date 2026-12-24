import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/utils/errors/ApiError'
import { act, renderHook } from '@testing-library/react'
import { fieldErrorOf, useFieldErrors, type FieldErrorRules } from './fieldErrors'

type Values = { sku: string; name: string }

const rules: FieldErrorRules<Values> = {
    PRODUCT_SKU_ALREADY_EXISTS: {
        field: 'sku',
        message: 'Ya existe un producto con ese SKU.',
    },
}

const apiError = (code: string) =>
    new ApiError({ code, message: 'Product SKU already exists', status: 409 })

describe('fieldErrorOf', () => {
    it('gives the field and the Spanish text of a known code', () => {
        expect(fieldErrorOf(apiError('PRODUCT_SKU_ALREADY_EXISTS'), rules)).toEqual(
            { field: 'sku', message: 'Ya existe un producto con ese SKU.' }
        )
    })

    it('is null for another code or an error that is not the API’s', () => {
        expect(fieldErrorOf(apiError('RECORD_IN_USE'), rules)).toBeNull()
        expect(fieldErrorOf(new Error('network'), rules)).toBeNull()
    })
})

describe('useFieldErrors', () => {
    const form = () => ({ setError: vi.fn(), setFocus: vi.fn() })

    it('puts the error on its field and focuses it', () => {
        const methods = form()
        const { result } = renderHook(() => useFieldErrors(methods, rules))

        let handled = false
        act(() => {
            handled = result.current(apiError('PRODUCT_SKU_ALREADY_EXISTS'))
        })

        expect(handled).toBe(true)
        expect(methods.setError).toHaveBeenCalledWith('sku', {
            type: 'server',
            message: 'Ya existe un producto con ese SKU.',
        })
        expect(methods.setFocus).toHaveBeenCalledWith('sku')
    })

    it('waits for the fields to be enabled again before focusing', () => {
        const methods = form()
        const { result, rerender } = renderHook(
            ({ disabled }) => useFieldErrors(methods, rules, disabled),
            { initialProps: { disabled: true } }
        )

        act(() => {
            result.current(apiError('PRODUCT_SKU_ALREADY_EXISTS'))
        })
        expect(methods.setFocus).not.toHaveBeenCalled()

        rerender({ disabled: false })
        expect(methods.setFocus).toHaveBeenCalledWith('sku')
    })

    it('leaves an error of no field to the caller', () => {
        const methods = form()
        const { result } = renderHook(() => useFieldErrors(methods, rules))

        expect(result.current(apiError('RECORD_IN_USE'))).toBe(false)
        expect(methods.setError).not.toHaveBeenCalled()
    })
})

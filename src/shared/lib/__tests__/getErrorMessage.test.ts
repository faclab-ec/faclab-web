import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { ApiError } from '@/utils/errors/ApiError'
import { getErrorMessage, getErrorRequestId } from '../getErrorMessage'

describe('getErrorRequestId', () => {
    it('lo toma de un ApiError', () => {
        const error = new ApiError({
            code: 'NOT_FOUND',
            message: 'Not found',
            status: 404,
            requestId: 'req-1',
        })
        expect(getErrorRequestId(error)).toBe('req-1')
    })

    it('lo toma del envelope de un AxiosError sin convertir', () => {
        const error = new AxiosError('Request failed', 'ERR_BAD_RESPONSE')
        error.response = {
            status: 500,
            data: { errors: [], meta: { requestId: 'req-2' } },
        } as AxiosResponse
        expect(getErrorRequestId(error)).toBe('req-2')
    })

    it('no hay id en un error de red ni en otros errores', () => {
        expect(
            getErrorRequestId(
                new ApiError({ code: 'ERR_NETWORK', message: 'x', status: 0 })
            )
        ).toBeUndefined()
        expect(getErrorRequestId(new Error('x'))).toBeUndefined()
        expect(getErrorRequestId('x')).toBeUndefined()
    })
})

describe('getErrorMessage', () => {
    it('una cédula o un RUC inválido se dice en español en cualquier pantalla', () => {
        // El core lo responde en inglés con su propio código (FQA-H-7)
        const error = new ApiError({
            code: 'INVALID_TAX_ID',
            message: 'Invalid ID or RUC: 1710034060.',
            status: 422,
        })
        expect(getErrorMessage(error, 'No se pudo guardar')).toBe(
            'La cédula o el RUC no es válido: revisa los dígitos.'
        )
    })

    it('un producto inactivo se dice por su nombre (FQA-H-45)', () => {
        const inactive = (productName?: string) => {
            const message = 'Product Pintura is inactive'
            return new ApiError({
                code: 'PRODUCT_INACTIVE',
                message,
                status: 400,
                errors: [{ code: 'PRODUCT_INACTIVE', message, productName }],
            })
        }

        expect(getErrorMessage(inactive('Pintura'), 'Error')).toBe(
            'El producto «Pintura» está inactivo: no se puede vender, cotizar ni comprar.'
        )
        expect(getErrorMessage(inactive(), 'Error')).toMatch(
            /^El producto está inactivo/
        )
    })

    it('el texto propio de la pantalla gana al común', () => {
        const error = new ApiError({
            code: 'PRODUCT_INACTIVE',
            message: 'x',
            status: 400,
        })
        expect(
            getErrorMessage(error, 'Error', { PRODUCT_INACTIVE: 'Propio' })
        ).toBe('Propio')
    })
})

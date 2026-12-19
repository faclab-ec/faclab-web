import { describe, expect, it } from 'vitest'
import { ApiError } from '@/utils/errors/ApiError'
import { weakPasswordMessage } from '../passwordPolicy'

const weak = (reason?: string) =>
    new ApiError({
        code: 'WEAK_PASSWORD',
        message: 'password is too common',
        status: 422,
        errors: [{ code: 'WEAK_PASSWORD', message: 'x', reason }],
    })

describe('weakPasswordMessage', () => {
    it.each([
        ['too_short', 'al menos 12 caracteres'],
        ['common', 'demasiado común'],
        ['context', 'el nombre o el RUC de la empresa'],
        ['same_as_current', 'distinta de la actual'],
    ])('explica en español el motivo %s', (reason, text) => {
        expect(weakPasswordMessage(weak(reason))).toContain(text)
    })

    it('tiene un texto para un motivo que no conoce', () => {
        expect(weakPasswordMessage(weak('nuevo'))).toContain('no cumple')
    })

    it('no dice nada de otros errores', () => {
        const other = new ApiError({
            code: 'INVALID_CREDENTIALS',
            message: 'x',
            status: 401,
        })

        expect(weakPasswordMessage(other)).toBeNull()
        expect(weakPasswordMessage(new Error('x'))).toBeNull()
    })
})

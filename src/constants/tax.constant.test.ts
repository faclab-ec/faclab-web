import { describe, expect, it } from 'vitest'
import { SELECTABLE_TAX_CODES, TAX_CODES } from './tax.constant'

describe('SELECTABLE_TAX_CODES', () => {
    it('offers every code but the 12%, not in force since April 2024', () => {
        expect(SELECTABLE_TAX_CODES).not.toContain('VAT_12')
        expect(SELECTABLE_TAX_CODES).toEqual(
            TAX_CODES.filter((code) => code !== 'VAT_12')
        )
    })

    it('keeps 13% and 14%: a decree may set the general rate between 13 and 15', () => {
        expect(SELECTABLE_TAX_CODES).toEqual(
            expect.arrayContaining(['VAT_13', 'VAT_14', 'VAT_15'])
        )
    })
})

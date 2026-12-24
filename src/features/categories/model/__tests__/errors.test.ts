import { describe, expect, it } from 'vitest'
import { ApiError } from '@/utils/errors/ApiError'
import { categoryDeleteMessages } from '../errors'

const inUse = (productCount?: number) =>
    new ApiError({
        code: 'RECORD_IN_USE',
        message: 'Category 3 has products',
        status: 409,
        errors: [
            {
                code: 'RECORD_IN_USE',
                message: 'Category 3 has products',
                productCount,
            },
        ],
    })

describe('categoryDeleteMessages', () => {
    it('says how many products use the category', () => {
        expect(categoryDeleteMessages(inUse(4)).RECORD_IN_USE).toBe(
            '4 productos usan esta categoría: pásalos a otra antes de eliminarla.'
        )
        expect(categoryDeleteMessages(inUse(1)).RECORD_IN_USE).toBe(
            'Un producto usa esta categoría: pásalo a otra antes de eliminarla.'
        )
    })

    it('falls back to the general text without a count', () => {
        expect(categoryDeleteMessages(inUse()).RECORD_IN_USE).toBe(
            'Hay productos en esta categoría: pásalos a otra antes de eliminarla.'
        )
    })
})

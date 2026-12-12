import { describe, it, expect } from 'vitest'
import type { Branch, EmissionPoint } from '@features/organization'
import { sequenceRows } from '../sequences'
import type { SriSequence } from '../types'

const branch = (overrides: Partial<Branch>): Branch => ({
    id: 1,
    establishmentCode: '001',
    name: 'Matriz',
    address: null,
    isMain: true,
    isActive: true,
    ...overrides,
})

const point = (overrides: Partial<EmissionPoint>): EmissionPoint => ({
    id: 1,
    branchId: 1,
    code: '001',
    name: null,
    isActive: true,
    ...overrides,
})

const sequence = (overrides: Partial<SriSequence>): SriSequence => ({
    establishment: '001',
    emissionPoint: '001',
    docType: '01',
    lastSequence: '000000041',
    nextSequence: 42,
    ...overrides,
})

const invoices = (rows: ReturnType<typeof sequenceRows>) =>
    rows.filter((row) => row.docType === '01')

describe('sequenceRows', () => {
    it('lists every active emission point, from 1 if it never issued', () => {
        const rows = sequenceRows(
            [
                branch({}),
                branch({ id: 2, establishmentCode: '002', name: 'Norte' }),
            ],
            [
                point({ id: 1, code: '001' }),
                point({ id: 2, code: '002', name: 'Caja 2' }),
                point({ id: 3, branchId: 2, code: '001' }),
            ],
            [sequence({})]
        )

        expect(invoices(rows)).toEqual([
            {
                establishment: '001',
                emissionPoint: '001',
                docType: '01',
                branchName: 'Matriz',
                emissionPointName: null,
                lastSequence: '000000041',
                nextSequence: 42,
            },
            {
                establishment: '001',
                emissionPoint: '002',
                docType: '01',
                branchName: 'Matriz',
                emissionPointName: 'Caja 2',
                lastSequence: null,
                nextSequence: 1,
            },
            {
                establishment: '002',
                emissionPoint: '001',
                docType: '01',
                branchName: 'Norte',
                emissionPointName: null,
                lastSequence: null,
                nextSequence: 1,
            },
        ])
    })

    it('lists each point once per document, the invoice first (QA FQA-H-14)', () => {
        const rows = sequenceRows(
            [branch({})],
            [point({ id: 1, code: '001' }), point({ id: 2, code: '002' })],
            []
        )

        expect(rows.map((r) => `${r.emissionPoint} ${r.docType}`)).toEqual([
            '001 01',
            '001 04',
            '002 01',
            '002 04',
        ])
    })

    it('hides inactive points without documents but keeps the ones that issued', () => {
        const rows = sequenceRows(
            [branch({})],
            [
                point({ id: 1, code: '001', isActive: false }),
                point({ id: 2, code: '002', isActive: false }),
            ],
            [sequence({ emissionPoint: '002' })]
        )

        // Only the invoices of 002: it never issued a credit note
        expect(rows.map((r) => `${r.emissionPoint} ${r.docType}`)).toEqual([
            '002 01',
        ])
    })

    it('keeps counters whose codes are no longer in the core', () => {
        const rows = sequenceRows([], [], [sequence({ establishment: '009' })])

        expect(rows).toEqual([
            expect.objectContaining({
                establishment: '009',
                docType: '01',
                branchName: null,
                nextSequence: 42,
            }),
        ])
    })

    it('numbers each document apart: a credit note never overwrites an invoice', () => {
        const rows = sequenceRows(
            [branch({})],
            [point({})],
            [
                sequence({
                    docType: '01',
                    lastSequence: '000000041',
                    nextSequence: 42,
                }),
                sequence({
                    docType: '04',
                    lastSequence: '000000003',
                    nextSequence: 4,
                }),
            ]
        )

        expect(rows.map((row) => [row.docType, row.nextSequence])).toEqual([
            ['01', 42],
            ['04', 4],
        ])
    })

    it('starts the credit notes from 1 when the point only issued invoices', () => {
        const rows = sequenceRows(
            [branch({})],
            [point({})],
            [sequence({ docType: '01' })]
        )

        expect(rows[1]).toMatchObject({
            docType: '04',
            lastSequence: null,
            nextSequence: 1,
        })
    })
})

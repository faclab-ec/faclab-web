import type { Branch, EmissionPoint } from '@features/organization'
import {
    VOUCHER_TYPE_LABELS,
    type SriSequence,
    type VoucherType,
} from './types'

/** Un establecimiento y punto de emisión con la numeración de un documento */
export interface SequenceRow {
    establishment: string
    emissionPoint: string
    docType: VoucherType
    /** Sucursal y punto del core; null si el core ya no los tiene */
    branchName: string | null
    emissionPointName: string | null
    lastSequence: string | null
    nextSequence: number
}

// Factura primero, luego nota de crédito
const DOC_TYPES = Object.keys(VOUCHER_TYPE_LABELS) as VoucherType[]

const keyOf = (establishment: string, emissionPoint: string) =>
    `${establishment}-${emissionPoint}`

/** Las filas de un documento: cada punto con su contador de ese documento */
const rowsOf = (
    branches: Branch[],
    emissionPoints: EmissionPoint[],
    allSequences: SriSequence[],
    docType: VoucherType
): SequenceRow[] => {
    const branchById = new Map(branches.map((b) => [b.id, b]))
    const rows = new Map<string, SequenceRow>()
    const sequences = allSequences.filter((s) => s.docType === docType)

    for (const point of emissionPoints) {
        const branch = branchById.get(point.branchId)
        if (!branch) continue
        const key = keyOf(branch.establishmentCode, point.code)
        const counted = sequences.some(
            (s) => keyOf(s.establishment, s.emissionPoint) === key
        )
        if (!(branch.isActive && point.isActive) && !counted) continue
        rows.set(key, {
            establishment: branch.establishmentCode,
            emissionPoint: point.code,
            docType,
            branchName: branch.name,
            emissionPointName: point.name,
            lastSequence: null,
            nextSequence: 1,
        })
    }

    for (const sequence of sequences) {
        const key = keyOf(sequence.establishment, sequence.emissionPoint)
        rows.set(key, {
            establishment: sequence.establishment,
            emissionPoint: sequence.emissionPoint,
            docType,
            branchName: rows.get(key)?.branchName ?? null,
            emissionPointName: rows.get(key)?.emissionPointName ?? null,
            lastSequence: sequence.lastSequence,
            nextSequence: sequence.nextSequence,
        })
    }

    return [...rows.values()]
}

/**
 * Cada punto de emisión activo de una sucursal activa, una fila por documento
 * (factura, luego nota de crédito; QA FQA-H-14), con su contador o, si todavía
 * no emitió ese documento, desde 1; más los contadores de códigos que el core
 * ya no tiene activos (siguen numerando si vuelven). Facturas y notas de
 * crédito numeran aparte: un contador nunca pisa al del otro documento.
 */
export const sequenceRows = (
    branches: Branch[],
    emissionPoints: EmissionPoint[],
    sequences: SriSequence[]
): SequenceRow[] =>
    DOC_TYPES.flatMap((docType) =>
        rowsOf(branches, emissionPoints, sequences, docType)
    ).sort(
        (a, b) =>
            keyOf(a.establishment, a.emissionPoint).localeCompare(
                keyOf(b.establishment, b.emissionPoint)
            ) || DOC_TYPES.indexOf(a.docType) - DOC_TYPES.indexOf(b.docType)
    )

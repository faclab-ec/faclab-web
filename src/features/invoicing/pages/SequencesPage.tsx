import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '@/components/ui/Alert'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import DataTable, { type ColumnDef } from '@/components/shared/DataTable'
import PageHeader from '@/components/shared/PageHeader'
import BackToOnboarding from '@/components/shared/BackToOnboarding'
import { useBranchesList, useEmissionPointsList } from '@features/organization'
import { useSequences } from '../hooks/useInvoicing'
import { sequenceRows, type SequenceRow } from '../model/sequences'
import { VOUCHER_TYPE_LABELS } from '../model/types'
import NextSequenceModal from '../components/NextSequenceModal'

// Una ferretería tiene pocas sucursales y puntos de emisión: se traen todos
const ALL = { limit: 1000 }

/**
 * Para quien viene de otro sistema: seguir su numeración en el mismo punto, o
 * empezar en 1 con un punto nuevo (QA FQA-H-15)
 */
const ComingFromAnotherSystem = () => (
    <Alert showIcon className="mb-4" type="info">
        <p className="font-semibold">¿Vienes de otro sistema de facturación?</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
                Si sigues con el mismo punto de emisión que usabas, ajusta aquí
                desde qué número continúa cada documento.
            </li>
            <li>
                O crea un punto de emisión nuevo en la sucursal y asígnaselo a
                la caja: empieza en 1 y no hay que ajustar nada. Se hace en{' '}
                <Link
                    className="font-semibold underline"
                    to="/settings/branches"
                >
                    Sucursales
                </Link>
                .
            </li>
        </ul>
    </Alert>
)

const SequencesPage = () => {
    const branches = useBranchesList(ALL)
    const emissionPoints = useEmissionPointsList(ALL)
    const sequences = useSequences()
    const [editing, setEditing] = useState<SequenceRow | null>(null)

    const queries = [branches, emissionPoints, sequences]
    const rows =
        branches.data && emissionPoints.data && sequences.data
            ? sequenceRows(
                  branches.data.items,
                  emissionPoints.data.items,
                  sequences.data
              )
            : []

    const columns: ColumnDef<SequenceRow>[] = [
        {
            header: 'Establecimiento',
            accessorKey: 'establishment',
            cell: (props) => (
                <span>
                    <span className="font-mono">
                        {props.row.original.establishment}
                    </span>{' '}
                    <span className="text-gray-500 dark:text-gray-400">
                        {props.row.original.branchName ??
                            'No está en Sucursales'}
                    </span>
                </span>
            ),
        },
        {
            header: 'Punto de emisión',
            accessorKey: 'emissionPoint',
            cell: (props) => (
                <span>
                    <span className="font-mono">
                        {props.row.original.emissionPoint}
                    </span>{' '}
                    {props.row.original.emissionPointName && (
                        <span className="text-gray-500 dark:text-gray-400">
                            {props.row.original.emissionPointName}
                        </span>
                    )}
                </span>
            ),
        },
        {
            header: 'Documento',
            accessorKey: 'docType',
            cell: (props) => VOUCHER_TYPE_LABELS[props.row.original.docType],
        },
        {
            header: 'Último emitido',
            accessorKey: 'lastSequence',
            cell: (props) => (
                <span className="font-mono">
                    {props.row.original.lastSequence ?? '—'}
                </span>
            ),
        },
        {
            header: 'Siguiente',
            accessorKey: 'nextSequence',
            cell: (props) => (
                <span className="font-mono font-semibold">
                    {props.row.original.nextSequence}
                </span>
            ),
        },
        {
            header: 'Acciones',
            id: 'actions',
            cell: (props) => (
                <Button
                    size="xs"
                    variant="plain"
                    aria-label={`Ajustar secuencial de ${VOUCHER_TYPE_LABELS[
                        props.row.original.docType
                    ].toLowerCase()} ${props.row.original.establishment}-${
                        props.row.original.emissionPoint
                    }`}
                    onClick={() => setEditing(props.row.original)}
                >
                    Ajustar
                </Button>
            ),
        },
    ]

    return (
        <>
            <BackToOnboarding />
            <PageHeader
                title="Secuenciales"
                description="Número del próximo comprobante de cada establecimiento y punto de emisión. Facturas y notas de crédito numeran aparte. Nunca retrocede."
            />
            <ComingFromAnotherSystem />
            <Card bodyClass="p-0">
                <DataTable
                    columns={columns}
                    data={rows}
                    loading={queries.some((q) => q.isLoading)}
                    error={queries.find((q) => q.error)?.error}
                    onRetry={() => queries.forEach((q) => q.refetch())}
                />
            </Card>
            {editing && (
                <NextSequenceModal
                    row={editing}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    )
}

export default SequencesPage

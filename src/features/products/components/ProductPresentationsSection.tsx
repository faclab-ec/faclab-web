import { useState } from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Table from '@/components/ui/Table'
import { FormModal, DeleteConfirmDialog } from '@/components/shared'
import { ActiveBadge } from '@/components/shared/StatusBadge'
import { notifyError, notifySuccess } from '@shared/ui/notify'
import { PRESENTATION_ERROR_MESSAGES } from '../model/errors'
import { PRESENTATIONS_ANCHOR } from '../model/navigation'
import { formatCurrency } from '@shared/lib/format'
import { formatQuantity } from '@shared/lib/quantity'
import { HiOutlinePencil, HiOutlineTrash, HiPlus } from 'react-icons/hi'
import {
    useProductPresentationMutations,
    useProductPresentations,
} from '../hooks/useProducts'
import type { ProductPresentationFormValues } from '../model/productPresentation.schema'
import type { Product, ProductPresentation } from '../model/types'
import { ProductPresentationForm } from './ProductPresentationForm'
import { PERMISSION } from '@/constants/permissions.constant'
import { useCan } from '@/stores'

const { Tr, Th, Td, THead, TBody } = Table

interface ProductPresentationsSectionProps {
    product: Product
}

type Editing = { presentation: ProductPresentation | null } | null

/**
 * Las presentaciones de un producto (S5.2): su unidad base y las cajas, rollos
 * o paquetes en que se compra o se vende, cada una con su factor, su código de
 * barras y su precio. Una sección de la página del producto (QA FQA-H-36).
 */
export const ProductPresentationsSection = ({
    product,
}: ProductPresentationsSectionProps) => {
    const canWrite = useCan(PERMISSION.PRODUCT_WRITE)
    const productId = product.id
    const { data: presentations = [], isLoading } =
        useProductPresentations(productId)
    const mutations = useProductPresentationMutations(productId)
    const [editing, setEditing] = useState<Editing>(null)
    const [deleting, setDeleting] = useState<ProductPresentation | null>(null)
    const isSaving = mutations.create.isPending || mutations.update.isPending

    const handleSubmit = async (values: ProductPresentationFormValues) => {
        const current = editing?.presentation ?? null
        // Of the base only the barcode changes: the rest goes as it is
        const data = current?.isBase
            ? {
                  name: current.name,
                  factor: 1,
                  barcode: values.barcode ?? null,
                  salePrice: null,
                  purchasePrice: null,
                  isActive: true,
              }
            : values
        // The form shows what fails: a repeated name or barcode on its field
        if (current) {
            await mutations.update.mutateAsync({ id: current.id, data })
            notifySuccess('Presentación actualizada')
        } else {
            await mutations.create.mutateAsync(data)
            notifySuccess('Presentación agregada')
        }
        setEditing(null)
    }

    const handleDelete = async () => {
        if (!deleting) return
        try {
            await mutations.delete.mutateAsync(deleting.id)
            notifySuccess('Presentación eliminada')
            setDeleting(null)
        } catch (error: unknown) {
            notifyError(error, 'No se pudo eliminar la presentación', {
                messages: PRESENTATION_ERROR_MESSAGES,
            })
        }
    }

    return (
        <>
            <Card
                id={PRESENTATIONS_ANCHOR}
                className="scroll-mt-20"
                bodyClass="p-0"
                role="region"
                aria-label="Presentaciones y códigos de barras"
            >
                <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                        <h5>Presentaciones y códigos de barras</h5>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            La unidad base y las cajas, rollos o paquetes en que
                            se compra o se vende. El stock se lleva en{' '}
                            {product.unitSymbol ?? 'unidades'}.
                        </p>
                    </div>
                    {canWrite && (
                        <Button
                            size="sm"
                            variant="solid"
                            icon={<HiPlus />}
                            onClick={() => setEditing({ presentation: null })}
                        >
                            Agregar
                        </Button>
                    )}
                </div>
                {isLoading ? (
                    <div className="py-8 text-center">Cargando...</div>
                ) : (
                    <div className="overflow-x-auto">
                        <Table>
                            <THead>
                                <Tr>
                                    <Th>Presentación</Th>
                                    <Th>Trae</Th>
                                    <Th>Código de barras</Th>
                                    <Th>Costo</Th>
                                    <Th>Precio</Th>
                                    <Th>Estado</Th>
                                    {canWrite && <Th>Acciones</Th>}
                                </Tr>
                            </THead>
                            <TBody>
                                {presentations.map((p) => (
                                    <Tr key={p.id}>
                                        <Td>
                                            <span className="font-semibold">
                                                {p.name}
                                            </span>
                                            {p.isBase && (
                                                <span className="ml-2 text-xs text-gray-500">
                                                    (base)
                                                </span>
                                            )}
                                        </Td>
                                        <Td>
                                            {formatQuantity(
                                                p.factor,
                                                product.unitSymbol
                                            )}
                                        </Td>
                                        <Td className="font-mono text-sm">
                                            {p.barcode ?? '-'}
                                        </Td>
                                        <Td>
                                            <PriceCell
                                                value={p.effectivePurchasePrice}
                                                own={p.purchasePrice != null}
                                                isBase={p.isBase}
                                            />
                                        </Td>
                                        <Td>
                                            <PriceCell
                                                value={p.effectiveSalePrice}
                                                own={p.salePrice != null}
                                                isBase={p.isBase}
                                            />
                                        </Td>
                                        <Td>
                                            <ActiveBadge active={p.isActive} />
                                        </Td>
                                        {canWrite && (
                                            <Td>
                                                <div className="flex gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="plain"
                                                        aria-label={`Editar ${p.name}`}
                                                        icon={
                                                            <HiOutlinePencil />
                                                        }
                                                        onClick={() =>
                                                            setEditing({
                                                                presentation: p,
                                                            })
                                                        }
                                                    />
                                                    {!p.isBase && (
                                                        <Button
                                                            size="sm"
                                                            variant="plain"
                                                            aria-label={`Eliminar ${p.name}`}
                                                            icon={
                                                                <HiOutlineTrash />
                                                            }
                                                            onClick={() =>
                                                                setDeleting(p)
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            </Td>
                                        )}
                                    </Tr>
                                ))}
                            </TBody>
                        </Table>
                    </div>
                )}
            </Card>

            {canWrite && (
                <FormModal
                    formId="product-presentation-form"
                    width={560}
                    isOpen={!!editing}
                    title={
                        editing?.presentation
                            ? 'Editar presentación'
                            : 'Nueva presentación'
                    }
                    isSubmitting={isSaving}
                    onClose={() => setEditing(null)}
                >
                    <ProductPresentationForm
                        key={editing?.presentation?.id ?? 'new'}
                        formId="product-presentation-form"
                        product={product}
                        presentation={editing?.presentation ?? null}
                        isSubmitting={isSaving}
                        onSubmit={handleSubmit}
                    />
                </FormModal>
            )}

            <DeleteConfirmDialog
                isOpen={!!deleting}
                itemName={deleting?.name}
                isDeleting={mutations.delete.isPending}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
            />
        </>
    )
}

function PriceCell({
    value,
    own,
    isBase,
}: {
    value: number | null
    own: boolean
    isBase: boolean
}) {
    if (value == null) return <span className="text-gray-400">-</span>
    return (
        <span className="font-mono text-sm">
            {formatCurrency(value)}
            {!own && !isBase && (
                <span
                    className="ml-1 text-xs text-gray-400"
                    title="Factor × el precio del producto"
                >
                    calc.
                </span>
            )}
        </span>
    )
}

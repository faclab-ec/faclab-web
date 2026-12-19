import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Table from '@/components/ui/Table'
import { formatCurrency } from '@shared/lib/format'
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash } from 'react-icons/hi'
import type { PurchaseOrder, PurchaseOrderItem } from '../model/types'
import EmptyState from '@/components/shared/EmptyState'
import { TAX_CODE_LABELS } from '@/constants/tax.constant'
import { formatQuantity } from '@shared/lib/quantity'

const { Tr, Th, Td, THead, TBody, TFoot } = Table

type Props = {
    items: PurchaseOrderItem[]
    itemsLoading: boolean
    isDraft: boolean
    /** Un borrador que el usuario puede modificar */
    canEdit: boolean
    order: PurchaseOrder
    getProductName: (productId: number) => string
    onAdd: () => void
    onEdit: (item: PurchaseOrderItem) => void
    onDeleteItem: (item: PurchaseOrderItem) => void
}

export const PurchaseOrderItems = ({
    items,
    itemsLoading,
    isDraft,
    canEdit,
    order,
    getProductName,
    onAdd,
    onEdit,
    onDeleteItem,
}: Props) => (
    <Card>
        <div className="flex items-center justify-between mb-4">
            <h5>Items de la Orden ({items.length})</h5>
            {canEdit && (
                <Button
                    size="sm"
                    variant="solid"
                    icon={<HiOutlinePlus />}
                    onClick={onAdd}
                >
                    Agregar Item
                </Button>
            )}
        </div>

        {itemsLoading ? (
            <div className="flex justify-center items-center h-32">
                <div>Cargando items...</div>
            </div>
        ) : items.length === 0 ? (
            <EmptyState className="!py-8" title="No hay items en esta orden" />
        ) : (
            <Table>
                <THead>
                    <Tr>
                        <Th>Producto</Th>
                        <Th>Cant. Pedida</Th>
                        <Th>Cant. Recibida</Th>
                        <Th>Cant. Pendiente</Th>
                        {!isDraft && <Th>Cant. Devuelta</Th>}
                        <Th>Costo Unitario</Th>
                        <Th>IVA</Th>
                        <Th>Subtotal</Th>
                        {canEdit && <Th>Acciones</Th>}
                    </Tr>
                </THead>
                <TBody>
                    {items.map((item) => {
                        const pending =
                            item.quantityOrdered - item.quantityReceived
                        const subtotal =
                            item.subtotal ??
                            item.unitCost * item.quantityOrdered
                        return (
                            <Tr key={item.id}>
                                <Td>
                                    {getProductName(item.productId)}
                                    {item.presentationName &&
                                        (item.unitFactor ?? 1) !== 1 && (
                                            <span className="block text-xs text-gray-500 dark:text-gray-400">
                                                {item.presentationName} ·{' '}
                                                {formatQuantity(
                                                    item.quantityOrdered *
                                                        (item.unitFactor ?? 1)
                                                )}{' '}
                                                en unidades base
                                            </span>
                                        )}
                                </Td>
                                <Td>{formatQuantity(item.quantityOrdered)}</Td>
                                <Td>{formatQuantity(item.quantityReceived)}</Td>
                                <Td>
                                    {pending > 0 ? (
                                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                                            {formatQuantity(pending)}
                                        </span>
                                    ) : (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                            0
                                        </span>
                                    )}
                                </Td>
                                {!isDraft && (
                                    <Td>
                                        {formatQuantity(
                                            item.quantityReturned ?? 0
                                        )}
                                    </Td>
                                )}
                                <Td>{formatCurrency(item.unitCost)}</Td>
                                <Td>
                                    {item.taxCode
                                        ? TAX_CODE_LABELS[item.taxCode]
                                        : '-'}
                                </Td>
                                <Td className="font-medium">
                                    {formatCurrency(subtotal)}
                                </Td>
                                {canEdit && (
                                    <Td>
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                variant="plain"
                                                aria-label="Editar"
                                                icon={<HiOutlinePencil />}
                                                onClick={() => onEdit(item)}
                                            />
                                            <Button
                                                size="sm"
                                                variant="plain"
                                                aria-label="Eliminar"
                                                icon={<HiOutlineTrash />}
                                                onClick={() =>
                                                    onDeleteItem(item)
                                                }
                                            />
                                        </div>
                                    </Td>
                                )}
                            </Tr>
                        )
                    })}
                </TBody>
                <TFoot>
                    {(
                        [
                            ['Subtotal', order.subtotal],
                            ['IVA', order.tax],
                            ['Total', order.total],
                        ] as const
                    ).map(([label, amount]) => (
                        <Tr key={label}>
                            <Td
                                colSpan={isDraft ? 6 : 7}
                                className="text-right font-medium"
                            >
                                {label}
                            </Td>
                            <Td
                                className={
                                    label === 'Total'
                                        ? 'font-semibold'
                                        : 'font-medium'
                                }
                            >
                                {formatCurrency(amount)}
                            </Td>
                            {canEdit && <Td />}
                        </Tr>
                    ))}
                </TFoot>
            </Table>
        )}
    </Card>
)

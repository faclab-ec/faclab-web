import Button from '@/components/ui/Button'
import StatusBadge from '@/components/shared/StatusBadge'
import { HiOutlinePencil, HiOutlineTrash, HiOutlineX } from 'react-icons/hi'
import {
    HiOutlinePaperAirplane,
    HiOutlineArchiveBox,
    HiOutlineArrowUturnLeft,
} from 'react-icons/hi2'
import {
    PURCHASE_ORDER_STATUS_LABELS,
    PURCHASE_ORDER_STATUS_TONES,
} from '../model/types'
import type { PurchaseOrder } from '../model/types'
import PageHeader from '@/components/shared/PageHeader'

/** Cada acción según el estado de la orden y los permisos del usuario */
type Props = {
    order: PurchaseOrder
    /** Editar y eliminar */
    canEdit: boolean
    canSend: boolean
    canReceive: boolean
    canCancel: boolean
    /** Has received goods not returned yet and the user may return them */
    canReturn?: boolean
    isCreatingReturn?: boolean
    onBack: () => void
    onEdit: () => void
    onSend: () => void
    onDelete: () => void
    onReceive: () => void
    onCancel: () => void
    onReturn?: () => void
}

export const PurchaseOrderHeader = ({
    order,
    canEdit,
    canSend,
    canReceive,
    canCancel,
    canReturn,
    isCreatingReturn,
    onBack,
    onEdit,
    onSend,
    onDelete,
    onReceive,
    onCancel,
    onReturn,
}: Props) => (
    <PageHeader
        className="!mb-1"
        title={`Orden ${order.orderNumber}`}
        badge={
            <>
                <StatusBadge tone={PURCHASE_ORDER_STATUS_TONES[order.status]}>
                    {PURCHASE_ORDER_STATUS_LABELS[order.status]}
                </StatusBadge>
            </>
        }
        actions={
            <>
                <div className="flex gap-2">
                    {canEdit && (
                        <Button
                            size="sm"
                            variant="plain"
                            icon={<HiOutlinePencil />}
                            onClick={onEdit}
                        >
                            Editar
                        </Button>
                    )}
                    {canSend && (
                        <Button
                            size="sm"
                            variant="solid"
                            color="blue-600"
                            icon={<HiOutlinePaperAirplane />}
                            onClick={onSend}
                        >
                            Enviar
                        </Button>
                    )}
                    {canEdit && (
                        <Button
                            size="sm"
                            variant="plain"
                            icon={<HiOutlineTrash />}
                            onClick={onDelete}
                        >
                            Eliminar
                        </Button>
                    )}
                    {canReceive && (
                        <Button
                            size="sm"
                            variant="solid"
                            color="emerald-600"
                            icon={<HiOutlineArchiveBox />}
                            onClick={onReceive}
                        >
                            Recibir Mercancía
                        </Button>
                    )}
                    {canReturn && (
                        <Button
                            size="sm"
                            variant="plain"
                            icon={<HiOutlineArrowUturnLeft />}
                            loading={isCreatingReturn}
                            onClick={onReturn}
                        >
                            Devolver al proveedor
                        </Button>
                    )}
                    {canCancel && (
                        <Button
                            size="sm"
                            variant="plain"
                            icon={<HiOutlineX />}
                            onClick={onCancel}
                        >
                            Cancelar
                        </Button>
                    )}
                </div>
            </>
        }
        onBack={onBack}
    />
)

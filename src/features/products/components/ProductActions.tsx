import { HiDotsHorizontal, HiOutlineEye, HiOutlinePencil } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import Dropdown from '@/components/ui/Dropdown'
import type { Product } from '../model/types'

export type ProductAction = 'open' | 'presentations' | 'delete'

interface ProductActionsProps {
    product: Product
    canWrite: boolean
    onAction: (action: ProductAction, product: Product) => void
}

/**
 * Lo que se hace con un producto desde su fila (QA FQA-H-38): abrirlo a la
 * vista y el resto en un menú con nombre, eliminar al final.
 */
const ProductActions = ({ product, canWrite, onAction }: ProductActionsProps) => (
    <div className="flex items-center gap-1">
        <Button
            size="sm"
            variant="plain"
            title={canWrite ? 'Editar' : 'Ver'}
            aria-label={`${canWrite ? 'Editar' : 'Ver'} ${product.name}`}
            icon={canWrite ? <HiOutlinePencil /> : <HiOutlineEye />}
            onClick={() => onAction('open', product)}
        />
        <Dropdown
            portal
            aria-label={`Acciones de ${product.name}`}
            placement="bottom-end"
            menuStyle={{ minWidth: 260 }}
            renderTitle={
                <div className="rounded-lg p-2 text-lg text-gray-600 transition-colors duration-150 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">
                    <HiDotsHorizontal />
                </div>
            }
        >
            <Dropdown.Item
                eventKey="presentations"
                onClick={() => onAction('presentations', product)}
            >
                Presentaciones y códigos de barras
            </Dropdown.Item>
            {canWrite && (
                <>
                    <Dropdown.Item variant="divider" />
                    <Dropdown.Item
                        eventKey="delete"
                        className="!text-red-600 dark:!text-red-400"
                        onClick={() => onAction('delete', product)}
                    >
                        Eliminar
                    </Dropdown.Item>
                </>
            )}
        </Dropdown>
    </div>
)

export default ProductActions

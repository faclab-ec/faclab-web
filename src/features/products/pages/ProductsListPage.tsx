import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import DataTable, { ColumnDef } from '@/components/shared/DataTable'
import Card from '@/components/ui/Card'
import PageHeader from '@/components/shared/PageHeader'
import Button from '@/components/ui/Button'
import { useProductsList, useProductMutations } from '../hooks/useProducts'
import { notifySuccess, notifyError } from '@shared/ui/notify'
import { CategorySelect } from '@features/categories'
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue'
import ListSearchInput from '@shared/ui/ListSearchInput'
import { DeleteConfirmDialog } from '@/components/shared'
import type { Product } from '../model/types'
import ProductActions, { type ProductAction } from '../components/ProductActions'
import { PRODUCT_ERROR_MESSAGES } from '../model/errors'
import {
    PRESENTATIONS_ANCHOR,
    PRODUCTS_PATH,
    type ProductPageState,
} from '../model/navigation'
import { HiPlus } from 'react-icons/hi'
import StatusBadge, { ActiveBadge } from '@/components/shared/StatusBadge'
import { formatCurrency } from '@shared/lib/format'
import { TAX_CODE_LABELS } from '@/constants/tax.constant'
import { PERMISSION } from '@/constants/permissions.constant'
import { useCan } from '@/stores'

const DEFAULT_PAGE_SIZE = 10

const positive = (value: string | null, fallback: number) => {
    const number = Number(value)
    return Number.isInteger(number) && number > 0 ? number : fallback
}

/** Presentaciones además de la base: cajas, rollos, paquetes */
const extraPresentations = (product: Product) =>
    (product.presentations ?? []).filter((p) => !p.isBase).length

const ProductsListPage = () => {
    const canWrite = useCan(PERMISSION.PRODUCT_WRITE)
    const navigate = useNavigate()
    const location = useLocation()
    // Búsqueda, filtro y página en la URL: al volver de un producto siguen ahí
    const [params, setParams] = useSearchParams()
    const query = params.get('q') ?? ''
    const categoryId = positive(params.get('category'), 0) || undefined
    const pageIndex = positive(params.get('page'), 1)
    const pageSize = positive(params.get('size'), DEFAULT_PAGE_SIZE)

    const [search, setSearch] = useState(query)
    const searchTerm = useDebouncedValue(search.trim())
    const [deleting, setDeleting] = useState<Product | null>(null)

    const update = (changes: Record<string, string | number | undefined>) =>
        setParams(
            (current) => {
                const next = new URLSearchParams(current)
                Object.entries(changes).forEach(([key, value]) => {
                    if (value === undefined || value === '') next.delete(key)
                    else next.set(key, String(value))
                })
                if (next.get('page') === '1') next.delete('page')
                if (next.get('size') === String(DEFAULT_PAGE_SIZE)) {
                    next.delete('size')
                }
                return next
            },
            { replace: true }
        )

    // Lo escrito pasa a la URL al dejar de escribir, desde la primera página
    useEffect(() => {
        if (searchTerm !== query) update({ q: searchTerm, page: 1 })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm])

    const {
        data,
        isLoading,
        error: listError,
        refetch,
    } = useProductsList({
        limit: pageSize,
        offset: (pageIndex - 1) * pageSize,
        categoryId,
        search: query || undefined,
    })
    const items = data?.items ?? []
    const total = data?.pagination?.total ?? 0
    const { delete: deleteProduct } = useProductMutations()

    const state: ProductPageState = { listSearch: location.search }
    const open = (path: string) => navigate(path, { state })

    const handleAction = (action: ProductAction, product: Product) => {
        if (action === 'open') open(`${PRODUCTS_PATH}/${product.id}`)
        if (action === 'presentations') {
            open(`${PRODUCTS_PATH}/${product.id}#${PRESENTATIONS_ANCHOR}`)
        }
        if (action === 'delete') setDeleting(product)
    }

    const handleDeleteConfirm = async () => {
        if (!deleting) return
        try {
            await deleteProduct.mutateAsync(deleting.id)
            notifySuccess(
                'Producto eliminado',
                'El producto se eliminó correctamente'
            )
            setDeleting(null)
        } catch (error: unknown) {
            notifyError(error, 'Error al eliminar el producto', {
                messages: PRODUCT_ERROR_MESSAGES,
            })
        }
    }

    const columns: ColumnDef<Product>[] = [
        {
            header: 'Producto',
            accessorKey: 'name',
            cell: (props) => (
                <div className="min-w-[12rem]">
                    <span className="font-semibold">
                        {props.row.original.name}
                    </span>
                    <span className="block font-mono text-xs text-gray-500 dark:text-gray-400">
                        {props.row.original.sku}
                    </span>
                </div>
            ),
        },
        {
            header: 'Categoría',
            accessorKey: 'categoryName',
            cell: (props) =>
                props.row.original.categoryName ? (
                    <StatusBadge tone="info">
                        {props.row.original.categoryName}
                    </StatusBadge>
                ) : (
                    <span className="text-gray-400">Sin categoría</span>
                ),
        },
        {
            header: 'Unidad',
            accessorKey: 'unitOfMeasureId',
            cell: (props) => {
                const { unitSymbol } = props.row.original
                const extra = extraPresentations(props.row.original)
                return (
                    <div>
                        {unitSymbol ? (
                            <span className="rounded bg-gray-100 px-2 py-1 font-mono text-sm dark:bg-gray-700">
                                {unitSymbol}
                            </span>
                        ) : (
                            <span className="text-gray-400">-</span>
                        )}
                        {extra > 0 && (
                            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                                {extra === 1
                                    ? '+1 presentación'
                                    : `+${extra} presentaciones`}
                            </span>
                        )}
                    </div>
                )
            },
        },
        {
            header: 'Precio venta',
            accessorKey: 'salePrice',
            cell: (props) =>
                props.row.original.salePrice != null ? (
                    <span className="font-mono text-sm">
                        {formatCurrency(props.row.original.salePrice)}
                    </span>
                ) : (
                    <span className="text-gray-400">-</span>
                ),
        },
        {
            // La tarifa de cada producto a la vista (QA FQA-H-41)
            header: 'IVA',
            accessorKey: 'taxCode',
            cell: (props) => (
                <span className="whitespace-nowrap text-sm">
                    {TAX_CODE_LABELS[props.row.original.taxCode] ??
                        props.row.original.taxCode}
                </span>
            ),
        },
        {
            header: 'Estado',
            accessorKey: 'isActive',
            cell: (props) => (
                <ActiveBadge active={props.row.original.isActive} />
            ),
        },
        {
            header: 'Acciones',
            id: 'actions',
            cell: (props) => (
                <ProductActions
                    product={props.row.original}
                    canWrite={canWrite}
                    onAction={handleAction}
                />
            ),
        },
    ]

    return (
        <>
            <PageHeader
                title="Productos"
                description="Gestiona el catálogo de productos"
                actions={
                    <>
                        <ListSearchInput
                            placeholder="Buscar por nombre, SKU o código"
                            value={search}
                            onChange={setSearch}
                        />
                        <CategorySelect
                            isClearable
                            size="sm"
                            className="min-w-[200px]"
                            placeholder="Todas las categorías"
                            value={categoryId}
                            onChange={(value) =>
                                update({
                                    category: value ?? undefined,
                                    page: 1,
                                })
                            }
                        />
                        {canWrite && (
                            <Button
                                variant="solid"
                                size="sm"
                                icon={<HiPlus />}
                                onClick={() => open(`${PRODUCTS_PATH}/new`)}
                            >
                                Nuevo producto
                            </Button>
                        )}
                    </>
                }
            />
            <Card bodyClass="p-0">
                <DataTable
                    columns={columns}
                    data={items}
                    loading={isLoading}
                    error={listError}
                    pagingData={{ total, pageIndex, pageSize }}
                    onRetry={refetch}
                    onPaginationChange={(page) => update({ page })}
                    onSelectChange={(size) => update({ size, page: 1 })}
                />
            </Card>

            <DeleteConfirmDialog
                isOpen={!!deleting}
                itemName={deleting?.name}
                isDeleting={deleteProduct.isPending}
                onClose={() => setDeleting(null)}
                onConfirm={handleDeleteConfirm}
            />
        </>
    )
}

export default ProductsListPage

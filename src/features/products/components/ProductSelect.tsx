import SearchSelect, { type EntitySelectProps } from '@shared/ui/SearchSelect'
import { useSearchOptions } from '@shared/hooks/useSearchOptions'
import { useProduct, useProductsList } from '../hooks/useProducts'
import type { Product, ProductListParams } from '../model/types'

const toOption = (product: Product) => ({
    value: product.id,
    label: `${product.name} (${product.sku})`,
})

type ProductSelectProps = EntitySelectProps & {
    /**
     * Only active products: for documents that don't take an inactive one, a
     * quote or a purchase order (QA FQA-H-45). Inventory and reports still
     * need them.
     */
    onlyActive?: boolean
}

/** Product picker that searches by name, SKU or barcode on the server */
const ProductSelect = ({ value, onlyActive, ...rest }: ProductSelectProps) => {
    const { options, selectedOption, isLoading, setSearch } = useSearchOptions<
        Product,
        ProductListParams
    >({
        value,
        useList: useProductsList,
        filters: onlyActive ? { isActive: true } : undefined,
        useItem: useProduct,
        toOption,
    })

    return (
        <SearchSelect
            placeholder="Buscar producto por nombre, SKU o código"
            {...rest}
            options={options}
            value={selectedOption}
            isLoading={isLoading}
            onSearchChange={setSearch}
        />
    )
}

export default ProductSelect

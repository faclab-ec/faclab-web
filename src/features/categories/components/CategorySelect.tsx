import SearchSelect, { type EntitySelectProps } from '@shared/ui/SearchSelect'
import { useSearchOptions } from '@shared/hooks/useSearchOptions'
import { useCategoriesList, useCategory } from '../hooks/useCategories'
import type { Category } from '../model/types'

const toOption = (category: Category) => ({
    value: category.id,
    label: category.name,
})

/**
 * Category picker that searches by name on the server (QA FQA-H-37): it doesn't
 * depend on the first page of categories
 */
const CategorySelect = ({ value, ...rest }: EntitySelectProps) => {
    const { options, selectedOption, isLoading, setSearch } = useSearchOptions({
        value,
        useList: useCategoriesList,
        useItem: useCategory,
        toOption,
    })

    return (
        <SearchSelect
            placeholder="Buscar categoría"
            {...rest}
            options={options}
            value={selectedOption}
            isLoading={isLoading}
            onSearchChange={setSearch}
        />
    )
}

export default CategorySelect

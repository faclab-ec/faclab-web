import SearchSelect, { type EntitySelectProps } from '@shared/ui/SearchSelect'
import { useSearchOptions } from '@shared/hooks/useSearchOptions'
import {
    useUnitOfMeasure,
    useUnitsOfMeasureList,
} from '../hooks/useUnitsOfMeasure'
import type { UnitOfMeasure } from '../model/types'

const toOption = (unit: UnitOfMeasure) => ({
    value: unit.id,
    label: `${unit.name} (${unit.symbol})`,
})

const ACTIVE = { isActive: true }

/**
 * Picker of the active units that searches by name or symbol on the server (QA
 * FQA-H-37). The one already chosen shows even if it was deactivated since.
 */
const UnitOfMeasureSelect = ({ value, ...rest }: EntitySelectProps) => {
    const { options, selectedOption, isLoading, setSearch } = useSearchOptions({
        value,
        useList: useUnitsOfMeasureList,
        filters: ACTIVE,
        useItem: useUnitOfMeasure,
        toOption,
    })

    return (
        <SearchSelect
            placeholder="Buscar unidad por nombre o símbolo"
            {...rest}
            options={options}
            value={selectedOption}
            isLoading={isLoading}
            onSearchChange={setSearch}
        />
    )
}

export default UnitOfMeasureSelect

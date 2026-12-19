import Select from '@/components/ui/Select'
import LabeledField from '@/components/shared/LabeledField'
import { useSession } from '@/stores'
import { branchLabel } from '../lib/branchLabel'
import type { BranchFilterState } from '../hooks/useBranchFilter'

const ALL = { value: null as number | null, label: 'Todas' }

type BranchFilterProps = Pick<BranchFilterState, 'branchId' | 'change'>

/**
 * Filtro «Sucursal» de una lista o un reporte: las sucursales a las que el
 * usuario puede entrar y «Todas». Su estado es de `useBranchFilter`.
 */
const BranchFilter = ({ branchId, change }: BranchFilterProps) => {
    const branches = useSession()?.branches ?? []
    if (branches.length < 2) return null

    const options = [
        ALL,
        ...branches.map((b) => ({
            value: b.id as number | null,
            label: branchLabel(b),
        })),
    ]

    return (
        <LabeledField label="Sucursal">
            <Select
                options={options}
                value={options.find((o) => o.value === branchId)}
                onChange={(option) => change(option?.value ?? null)}
            />
        </LabeledField>
    )
}

export default BranchFilter

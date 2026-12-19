import { PERMISSION } from '@/constants/permissions.constant'
import { useCan, useSession } from '@/stores'
import { branchLabel } from '../lib/branchLabel'
import { useBranchesList } from './useOrganization'

// El máximo del core: los nombres de todas en una sola petición
const ALL = { limit: 1000 }

/**
 * Cómo se llama la sucursal de una fila. La sesión trae las activas; las demás
 * salen de la empresa, si el rol puede leerla (`organization:read`).
 */
export const useBranchNames = () => {
    const session = useSession()
    const canRead = useCan(PERMISSION.ORGANIZATION_READ)
    const { data, isLoading } = useBranchesList(ALL, { enabled: canRead })
    const branches = [...(data?.items ?? []), ...(session?.branches ?? [])]
    const names = new Map(branches.map((b) => [b.id, branchLabel(b)]))

    return (branchId: number | null): string => {
        // Documentos anteriores a las sucursales
        if (branchId === null) return '-'
        return names.get(branchId) ?? (isLoading ? '' : 'Sucursal inactiva')
    }
}

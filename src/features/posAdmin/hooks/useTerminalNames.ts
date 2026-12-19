import { PERMISSION } from '@/constants/permissions.constant'
import { useActiveBranch, useCan } from '@/stores'
import { usePosTerminalsList } from '@features/organization'
import { usePosTerminals } from '@features/pos'

// El máximo del core: los nombres de todas en una sola petición
const ALL = { limit: 1000 }

/**
 * Cómo se llama la caja de una fila. Sin `organization:read` (el cajero) solo
 * se conocen las de la sucursal en la que trabaja, las que le ofrece el POS;
 * las demás se ven con su id.
 */
export const useTerminalNames = () => {
    const canRead = useCan(PERMISSION.ORGANIZATION_READ)
    const canOperate = useCan(PERMISSION.POS_OPERATE)
    const branch = useActiveBranch()
    const all = usePosTerminalsList(ALL, { enabled: canRead })
    const ofBranch = usePosTerminals(
        !canRead && canOperate ? branch?.id ?? null : null
    )
    const terminals = all.data?.items ?? ofBranch.data ?? []
    const isLoading = all.isLoading || ofBranch.isLoading
    const names = new Map(terminals.map((t) => [t.id, t.name]))

    return (terminalId: number | null): string => {
        // Turnos anteriores a las cajas por terminal
        if (terminalId === null) return '-'
        return names.get(terminalId) ?? (isLoading ? '' : `Caja #${terminalId}`)
    }
}

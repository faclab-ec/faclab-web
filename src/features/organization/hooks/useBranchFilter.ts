import { useState } from 'react'
import { useActiveBranch, useSession } from '@/stores'

export interface BranchFilterState {
    /** Null: todas las sucursales a las que el usuario puede entrar */
    branchId: number | null
    /** Se ven varias a la vez: cada fila dice de cuál es */
    showsAll: boolean
    change: (branchId: number | null) => void
    /** Vuelve a la sucursal de la cabecera */
    reset: () => void
}

interface BranchFilterOptions {
    /** Para volver a la primera página: la cambió el filtro o la cabecera */
    onChange?: () => void
    /** Empieza en «Todas», para un enlace con cifras de toda la empresa */
    startWithAll?: boolean
}

/**
 * La sucursal por la que filtra una lista o un reporte. Empieza en la elegida
 * en la cabecera y la sigue cuando cambia; desde el filtro se puede ver otra,
 * o todas, sin cambiar dónde se trabaja. Con una sola sucursal no hay nada que
 * elegir (`BranchFilter` no se muestra) y no filtra.
 */
export const useBranchFilter = ({
    onChange,
    startWithAll = false,
}: BranchFilterOptions = {}): BranchFilterState => {
    const several = (useSession()?.branches.length ?? 0) > 1
    const active = useActiveBranch()
    const activeId = several ? active?.id ?? null : null
    const [state, setState] = useState({
        followed: activeId,
        branchId: startWithAll ? null : activeId,
    })

    // Durante el render y no en un efecto: así no sale una petición de más con
    // la sucursal anterior
    if (state.followed !== activeId) {
        setState({ followed: activeId, branchId: activeId })
        onChange?.()
    }

    const change = (branchId: number | null) => {
        setState((current) => ({ ...current, branchId }))
        onChange?.()
    }

    return {
        branchId: state.branchId,
        showsAll: several && state.branchId === null,
        change,
        reset: () => change(activeId),
    }
}

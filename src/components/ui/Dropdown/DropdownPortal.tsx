import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopper } from 'react-popper'
import type { Placement } from '@popperjs/core'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import type { DropdownPlacement } from '../@types/placement'

const ENABLED_ITEMS = '[role="menuitem"]:not([aria-disabled="true"])'

const POPPER_PLACEMENT: Record<DropdownPlacement, Placement> = {
    'top-start': 'top-start',
    'top-center': 'top',
    'top-end': 'top-end',
    'bottom-start': 'bottom-start',
    'bottom-center': 'bottom',
    'bottom-end': 'bottom-end',
    'middle-start-top': 'right-start',
    'middle-start-bottom': 'right-end',
    'middle-end-top': 'left-start',
    'middle-end-bottom': 'left-end',
}

interface DropdownPortalProps {
    anchor: RefObject<HTMLElement | null>
    placement: DropdownPlacement
    onClose: () => void
    children: ReactNode
}

/**
 * El menú fuera de su contenedor, para los que recortan lo que se sale (las
 * tablas). Queda al final del documento, lejos de su disparador para el
 * teclado: por eso toma el foco al abrir y lo mueve con las flechas.
 */
const DropdownPortal = ({
    anchor,
    placement,
    onClose,
    children,
}: DropdownPortalProps) => {
    const [popper, setPopper] = useState<HTMLDivElement | null>(null)
    const { styles, attributes } = usePopper(anchor.current, popper, {
        placement: POPPER_PLACEMENT[placement],
        strategy: 'fixed',
        modifiers: [{ name: 'offset', options: { offset: [0, 4] } }],
    })

    useEffect(() => {
        if (!popper) return
        const frame = requestAnimationFrame(() =>
            popper.querySelector<HTMLElement>(ENABLED_ITEMS)?.focus()
        )
        return () => cancelAnimationFrame(frame)
    }, [popper])

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Escape' || e.key === 'Tab') {
            e.preventDefault()
            e.stopPropagation()
            onClose()
            return
        }
        const items = [
            ...e.currentTarget.querySelectorAll<HTMLElement>(ENABLED_ITEMS),
        ]
        const current = items.indexOf(document.activeElement as HTMLElement)
        const target = {
            ArrowDown: (current + 1) % items.length,
            ArrowUp: (current - 1 + items.length) % items.length,
            Home: 0,
            End: items.length - 1,
        }[e.key]
        if (target === undefined) return
        e.preventDefault()
        items[target]?.focus()
    }

    return createPortal(
        <div
            ref={setPopper}
            className="z-30"
            style={styles.popper}
            {...attributes.popper}
            onKeyDown={handleKeyDown}
        >
            {children}
        </div>,
        document.body
    )
}

export default DropdownPortal

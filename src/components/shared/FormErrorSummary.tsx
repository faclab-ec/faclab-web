import { useEffect, useState } from 'react'
import { HiOutlineExclamationCircle } from 'react-icons/hi'

interface FormErrorSummaryProps {
    /** `id` del `<form>` que vigila */
    formId: string
}

const INVALID = '[aria-invalid="true"]'

const firstInvalid = (formId: string) =>
    document.getElementById(formId)?.querySelector<HTMLElement>(INVALID)

/**
 * Junto a Guardar, cuántos campos tienen un error tras intentar guardar (QA
 * FQA-H-36): en un formulario largo el error puede quedar fuera de la vista.
 * Lo pulsado lleva al primero. Cuenta los controles marcados con
 * `aria-invalid`, así sirve para cualquier formulario sin conectarlo.
 */
const FormErrorSummary = ({ formId }: FormErrorSummaryProps) => {
    const [attempted, setAttempted] = useState(false)
    const [count, setCount] = useState(0)

    useEffect(() => {
        const form = document.getElementById(formId)
        if (!form) return
        const recount = () => setCount(form.querySelectorAll(INVALID).length)
        const onSubmit = () => setAttempted(true)
        form.addEventListener('submit', onSubmit, true)
        const observer = new MutationObserver(recount)
        observer.observe(form, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['aria-invalid'],
        })
        recount()
        return () => {
            form.removeEventListener('submit', onSubmit, true)
            observer.disconnect()
        }
    }, [formId])

    if (!attempted || count === 0) {
        return <span role="status" className="sr-only" />
    }

    const goToFirst = () => {
        const field = firstInvalid(formId)
        field?.focus()
        field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }

    return (
        // Sobre Guardar en el teléfono (pie en columna invertida), a la
        // izquierda de los botones en pantallas anchas
        <span
            role="status"
            className="order-last text-center sm:order-first sm:mr-auto sm:text-left"
        >
            <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                onClick={goToFirst}
            >
                <HiOutlineExclamationCircle className="text-lg" />
                {count === 1 ? 'Revisa 1 campo' : `Revisa ${count} campos`}
            </button>
        </span>
    )
}

export default FormErrorSummary

import { Link, useLocation } from 'react-router-dom'
import { HiOutlineArrowLeft } from 'react-icons/hi'

export const ONBOARDING_PATH = '/settings/onboarding'

/** El `state` con el que Puesta en marcha abre las pantallas de sus pasos */
export const FROM_ONBOARDING = { from: 'onboarding' } as const

/**
 * «Volver a Puesta en marcha» en las pantallas que abre el asistente, solo
 * cuando se llegó desde él (QA FQA-H-12)
 */
const BackToOnboarding = () => {
    const { state } = useLocation()
    if ((state as { from?: string } | null)?.from !== FROM_ONBOARDING.from) {
        return null
    }
    return (
        <Link
            className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            to={ONBOARDING_PATH}
        >
            <HiOutlineArrowLeft />
            Volver a Puesta en marcha
        </Link>
    )
}

export default BackToOnboarding

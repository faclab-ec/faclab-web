import '@testing-library/jest-dom'
import { afterAll, vi } from 'vitest'

// react-modal quita el portal de un Dialog o Drawer abierto closeTimeoutMS
// después de desmontarlo (150 y 300 ms). Si el archivo termina antes, ese
// temporizador corre con jsdom ya cerrado («document is not defined») y vitest
// falla aunque todas las pruebas pasen: se espera a que lo quite
const MODAL_PORTALS = '.dialog-portal, .drawer-portal, .ReactModalPortal'
const MODAL_PORTAL_WAIT_MS = 1000

afterAll(async () => {
    // Un temporizador falso nunca correría: se espera con los reales
    vi.useRealTimers()
    const deadline = Date.now() + MODAL_PORTAL_WAIT_MS
    while (document.querySelector(MODAL_PORTALS) && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 20))
    }
})

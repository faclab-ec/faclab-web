import { test, expect } from '../support/test'
import { mockEmptyBackend } from '../fixtures/backend'
import { ADMIN, AUTH, apiError, ok } from '../support/mockApi'
import { TENANT } from '../support/session'

// Sesiones y contraseñas (S9.4): el usuario ve dónde tiene la sesión abierta y
// cierra las demás con su contraseña; una sesión cerrada en el servidor
// devuelve al inicio de sesión con un aviso.

const BROWSER =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36'

const session = (id: number, current: boolean, ipAddress: string) => ({
    id,
    tenantId: TENANT.id,
    tenantName: 'Ferretería de prueba',
    createdAt: '2026-11-30T13:00:00Z',
    lastUsedAt: '2026-11-30T14:00:00Z',
    expiresAt: '2026-12-01T01:00:00Z',
    userAgent: BROWSER,
    ipAddress,
    current,
})

test.describe('Sesiones activas', () => {
    test('muestra las sesiones y cierra las demás con la contraseña', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn()
        let sessions = [
            session(2, true, '10.0.0.2'),
            session(1, false, '10.0.0.9'),
        ]
        api.get(`${AUTH}/sessions`, () => ok(sessions))
        let password: unknown = null
        api.post(`${AUTH}/sessions/revoke-others`, ({ body }) => {
            password = (body as { password: string }).password
            if (password !== 'Granos-de-Cafe-2026') {
                return apiError(401, 'INVALID_CREDENTIALS', 'wrong password')
            }
            sessions = [session(2, true, '10.0.0.2')]
            return ok({ revoked: 1 })
        })

        await page.goto('/sessions')

        await expect(
            page.getByRole('heading', { name: 'Sesiones activas' })
        ).toBeVisible()
        await expect(page.getByText('Esta sesión')).toBeVisible()
        await expect(page.getByText('10.0.0.9')).toBeVisible()
        await expect(page.getByText('Chrome en Windows').first()).toBeVisible()

        await page.getByRole('button', { name: 'Cerrar las demás' }).click()
        const dialog = page.getByRole('dialog')
        await dialog.getByLabel('Tu contraseña').fill('otra-clave-mala')
        await dialog.getByRole('button', { name: 'Cerrar las demás' }).click()
        await expect(dialog.getByText('Contraseña incorrecta')).toBeVisible()

        await dialog.getByLabel('Tu contraseña').fill('Granos-de-Cafe-2026')
        await dialog.getByRole('button', { name: 'Cerrar las demás' }).click()

        await expect(page.getByText('Se cerró 1 sesión')).toBeVisible()
        await expect(page.getByText('10.0.0.9')).toHaveCount(0)
        expect(password).toBe('Granos-de-Cafe-2026')
    })

    test('una sesión cerrada en el servidor vuelve al inicio de sesión con un aviso', async ({
        page,
        api,
        signIn,
    }) => {
        await signIn()
        api.get(`${ADMIN}/suppliers`, () =>
            apiError(401, 'SESSION_ENDED', 'the session ended; log in again')
        )

        await page.goto('/suppliers')

        await expect(page).toHaveURL(/\/sign-in\?reason=session-ended/)
        await expect(page.getByText('Tu sesión terminó')).toBeVisible()
    })
})

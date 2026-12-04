import { test, expect } from '../support/test'
import { mockEmptyBackend } from '../fixtures/backend'
import { ADMIN, AUTH, apiError, noContent, ok } from '../support/mockApi'
import { TENANT } from '../support/session'
import type { TwoFactorStatus } from '@/@types/auth'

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

const twoFactorOff: TwoFactorStatus = {
    enabled: false,
    enabledAt: null,
    recoveryCodesLeft: 0,
    required: false,
}

test.describe('Sesiones activas', () => {
    test('muestra las sesiones y cierra las demás con la contraseña', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn()
        api.get(`${AUTH}/two-factor`, () => ok(twoFactorOff))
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

// La verificación en dos pasos desde la cuenta (S9.5): activarla con la
// contraseña, el QR y el primer código, y desactivarla con la contraseña y un
// código.
test.describe('Verificación en dos pasos', () => {
    test('la activa, guarda los códigos y la desactiva', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn()
        api.get(`${AUTH}/sessions`, () => ok([]))
        let status: TwoFactorStatus = { ...twoFactorOff, required: true }
        api.get(`${AUTH}/two-factor`, () => ok(status))
        api.post(`${AUTH}/two-factor/setup`, ({ body }) =>
            (body as { password: string }).password === 'Granos-de-Cafe-2026'
                ? ok({
                      secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
                      otpauthUri: 'otpauth://totp/Faclab:admin?issuer=Faclab',
                      qrSvg: `data:image/svg+xml;base64,${Buffer.from(
                          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
                      ).toString('base64')}`,
                  })
                : apiError(400, 'INVALID_CREDENTIALS', 'wrong password')
        )
        api.post(`${AUTH}/two-factor/enable`, () => {
            status = {
                enabled: true,
                enabledAt: '2026-12-04T13:00:00Z',
                recoveryCodesLeft: 10,
                required: true,
            }
            return ok({ recoveryCodes: ['aaaa-bbbb-cccc-dddd-eeee-ffff'] })
        })
        api.post(`${AUTH}/two-factor/disable`, () => {
            status = { ...twoFactorOff, required: true }
            return noContent()
        })

        await page.goto('/sessions')
        await expect(
            page.getByText('Obligatoria para tu usuario')
        ).toBeVisible()
        await page.getByRole('button', { name: 'Activar' }).click()

        const dialog = page.getByRole('dialog')
        await dialog.getByLabel('Tu contraseña').fill('otra-clave-mala')
        await dialog.getByRole('button', { name: 'Continuar' }).click()
        await expect(dialog.getByText('Contraseña incorrecta')).toBeVisible()
        await dialog.getByLabel('Tu contraseña').fill('Granos-de-Cafe-2026')
        await dialog.getByRole('button', { name: 'Continuar' }).click()

        await expect(
            dialog.getByAltText('Código QR para la app autenticadora')
        ).toBeVisible()
        await dialog.getByLabel('Código de 6 dígitos').fill('123456')
        await dialog.getByRole('button', { name: 'Activar' }).click()

        await expect(
            dialog.getByText('aaaa-bbbb-cccc-dddd-eeee-ffff')
        ).toBeVisible()
        // No se cierra sin decir que los guardó
        await page.keyboard.press('Escape')
        await expect(dialog).toBeVisible()
        await dialog.getByText('Los guardé en un lugar seguro').click()
        await dialog.getByRole('button', { name: 'Listo' }).click()

        await expect(page.getByText('Te quedan 10')).toBeVisible()

        await page.getByRole('button', { name: 'Desactivar' }).click()
        const disable = page.getByRole('dialog')
        await disable.getByLabel('Tu contraseña').fill('Granos-de-Cafe-2026')
        await disable
            .getByRole('button', { name: /Usa un código de recuperación/ })
            .click()
        await disable
            .getByLabel('Código de recuperación')
            .fill('aaaa-bbbb-cccc-dddd-eeee-ffff')
        await disable.getByRole('button', { name: 'Desactivar' }).click()

        await expect(
            page.getByText('Verificación en dos pasos desactivada')
        ).toBeVisible()
        expect(
            api.callsTo('POST', `${AUTH}/two-factor/disable`)[0].body
        ).toEqual({
            password: 'Granos-de-Cafe-2026',
            recoveryCode: 'aaaa-bbbb-cccc-dddd-eeee-ffff',
        })
    })
})

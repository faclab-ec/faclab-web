import { test, expect } from '../support/test'
import { mockEmptyBackend } from '../fixtures/backend'
import { mockSuppliers } from '../fixtures/suppliers'
import { posTerminal } from '../fixtures/pos'
import {
    ADMIN,
    AUTH,
    POS,
    MockApi,
    apiError,
    noContent,
    ok,
    paginated,
} from '../support/mockApi'
import {
    REFRESH_COOKIE,
    TOKENS,
    buildSession,
    mockSessionEndpoints,
    type SessionOptions,
} from '../support/session'
import { ROLE } from '@/constants/roles.constant'
import type { Page } from '@playwright/test'

/**
 * El backend acepta las credenciales y devuelve la sesión indicada; el
 * refresh token llega, como en el backend real, en una cookie HttpOnly.
 */
const acceptLogin = (api: MockApi, options: SessionOptions = {}) => {
    api.post(`${AUTH}/login`, () => ({
        ...ok(TOKENS),
        headers: {
            'set-cookie': `${REFRESH_COOKIE}=e2e-refresh; Path=/api/auth; HttpOnly; SameSite=Strict`,
        },
    }))
    mockSessionEndpoints(api, buildSession(options))
}

/** Todo lo que la app dejó en localStorage y sessionStorage. */
const browserStorage = (page: Page) =>
    page.evaluate(() =>
        JSON.stringify([
            Object.entries(window.localStorage),
            Object.entries(window.sessionStorage),
        ])
    )

const submitCredentials = async (page: Page) => {
    await page.getByLabel('Usuario', { exact: true }).fill('admin')
    await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
    await page.getByRole('button', { name: 'Ingresar' }).click()
}

test.describe('Inicio de sesión', () => {
    test('con credenciales válidas entra al resumen', async ({ page, api }) => {
        mockEmptyBackend(api)
        acceptLogin(api)

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(page).toHaveURL(/\/home$/)
        await expect(
            page.getByRole('heading', { name: 'Resumen', exact: true })
        ).toBeVisible()
        expect(api.callsTo('POST', `${AUTH}/login`)[0].body).toEqual({
            username: 'admin',
            password: 'secreto-123',
        })
    })

    test('con credenciales inválidas lo dice en español hasta el siguiente intento', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        acceptLogin(api)
        let attempts = 0
        api.post(`${AUTH}/login`, () =>
            ++attempts === 1
                ? apiError(
                      401,
                      'INVALID_CREDENTIALS',
                      'invalid username or password'
                  )
                : ok(TOKENS)
        )
        await page.clock.install()

        await page.goto('/sign-in?reason=session-ended')
        await submitCredentials(page)

        // Antes salía en inglés y se borraba a los 3 segundos (FQA-H-25)
        const alert = page.getByRole('alert')
        await expect(alert).toHaveText('Usuario o contraseña incorrectos.')
        await page.clock.runFor(10_000)
        await expect(alert).toHaveText('Usuario o contraseña incorrectos.')

        await submitCredentials(page)
        await expect(page).toHaveURL(/\/home$/)
    })

    test('guarda el access token solo en memoria y recupera la sesión con la cookie', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        acceptLogin(api)

        await page.goto('/sign-in')
        await submitCredentials(page)
        await expect(page).toHaveURL(/\/home$/)

        // Ningún token en el almacenamiento del navegador
        expect(await browserStorage(page)).not.toContain(TOKENS.accessToken)
        expect(await browserStorage(page)).not.toContain('e2e-refresh')

        // Al recargar, el refresh viaja con la cookie y sin cuerpo
        await page.reload()
        await expect(
            page.getByRole('heading', { name: 'Resumen', exact: true })
        ).toBeVisible()
        const [refresh] = api.callsTo('POST', `${AUTH}/refresh`)
        expect(refresh.body).toBeUndefined()
        expect(refresh.headers.cookie).toContain(
            `${REFRESH_COOKIE}=e2e-refresh`
        )
    })

    test('tras muchos intentos fallidos muestra el bloqueo', async ({
        page,
        api,
    }) => {
        api.post(`${AUTH}/login`, () =>
            apiError(
                429,
                'LOGIN_LOCKED',
                'too many failed login attempts; try again later'
            )
        )

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(page.getByRole('alert')).toContainText(
            'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.'
        )
        await expect(page).toHaveURL(/\/sign-in/)
    })

    test('un usuario sin empresa activa lo ve en español', async ({
        page,
        api,
    }) => {
        // Credenciales correctas, pero ninguna membresía activa (FQA-H-4)
        api.post(`${AUTH}/login`, () =>
            apiError(403, 'NO_ACTIVE_TENANT', 'the user has no active tenant')
        )

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(page.getByRole('alert')).toContainText(
            'Tu usuario no tiene acceso a ninguna empresa activa. Habla con el administrador de tu empresa.'
        )
        await expect(page.getByText('no active tenant')).toHaveCount(0)
        await expect(page).toHaveURL(/\/sign-in/)
    })

    test('no envía el formulario con campos vacíos', async ({ page, api }) => {
        await page.goto('/sign-in')
        await page.getByRole('button', { name: 'Ingresar' }).click()

        await expect(page.getByText('Ingresa tu usuario')).toBeVisible()
        await expect(page.getByText('Ingresa tu contraseña')).toBeVisible()
        await expect(
            page.getByLabel('Usuario', { exact: true })
        ).toHaveAttribute('aria-invalid', 'true')
        expect(api.callsTo('POST', `${AUTH}/login`)).toHaveLength(0)
    })

    test('permite ver y ocultar la contraseña', async ({ page }) => {
        await page.goto('/sign-in')
        const password = page.getByLabel('Contraseña', { exact: true })
        await password.fill('secreto-123')

        await page.getByRole('button', { name: 'Mostrar contraseña' }).click()
        await expect(password).toHaveAttribute('type', 'text')

        await page.getByRole('button', { name: 'Ocultar contraseña' }).click()
        await expect(password).toHaveAttribute('type', 'password')
    })

    test('un cajero entra directo al punto de venta', async ({ page, api }) => {
        acceptLogin(api, { role: ROLE.CASHIER, username: 'caja1' })
        api.get(`${POS}/terminals`, () => ok([posTerminal()]))
        api.get(`${POS}/shifts/active`, () => ok(null))

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(page).toHaveURL(/\/pos$/)
        await expect(
            page.getByRole('heading', { name: 'Abrir turno' })
        ).toBeVisible()
    })

    test('obliga a cambiar la contraseña cuando el backend lo exige', async ({
        page,
        api,
    }) => {
        acceptLogin(api, { mustChangePassword: true })

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(page).toHaveURL(/\/change-password$/)
        await expect(
            page.getByRole('heading', {
                name: 'Cambia tu contraseña para continuar',
            })
        ).toBeVisible()
    })

    test('no acepta como nueva la contraseña temporal', async ({
        page,
        api,
    }) => {
        acceptLogin(api, { mustChangePassword: true })
        await page.goto('/sign-in')
        await submitCredentials(page)

        await page.getByLabel('Contraseña actual').fill('Granos-de-Cafe-2026')
        await page
            .getByLabel('Nueva contraseña', { exact: true })
            .fill('Granos-de-Cafe-2026')
        await page
            .getByLabel('Confirmar nueva contraseña')
            .fill('Granos-de-Cafe-2026')
        await page.getByRole('button', { name: 'Cambiar contraseña' }).click()

        await expect(
            page.getByText('debe ser distinta de la actual')
        ).toBeVisible()
        expect(api.callsTo('POST', `${AUTH}/change-password`)).toHaveLength(0)
    })

    test('tras el cambio obligatorio avisa y entra sin recargar', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        acceptLogin(api, { mustChangePassword: true })
        api.post(`${AUTH}/change-password`, () => noContent())

        await page.goto('/sign-in')
        await submitCredentials(page)
        await expect(page).toHaveURL(/\/change-password$/)

        // Desde el cambio el backend ya no lo exige; el /me del login quedó en
        // caché diciendo lo contrario (FQA-H-9)
        api.get(`${AUTH}/me`, () => ok(buildSession()))
        await page.getByLabel('Contraseña actual').fill('secreto-123')
        await page
            .getByLabel('Nueva contraseña', { exact: true })
            .fill('Granos-de-Cafe-2026')
        await page
            .getByLabel('Confirmar nueva contraseña')
            .fill('Granos-de-Cafe-2026')
        await page.getByRole('button', { name: 'Cambiar contraseña' }).click()

        await expect(page.getByText('Contraseña actualizada')).toBeVisible()
        await expect(page).toHaveURL(/\/home$/)
        await expect(
            page.getByRole('heading', { name: 'Resumen', exact: true })
        ).toBeVisible()
        expect(api.callsTo('POST', `${AUTH}/change-password`)[0].body).toEqual({
            currentPassword: 'secreto-123',
            newPassword: 'Granos-de-Cafe-2026',
        })
    })
})

/** La contraseña responde el paso del segundo factor (S9.5) */
const askSecondFactor = (api: MockApi, step: 'verify' | 'enroll') => {
    api.post(`${AUTH}/login`, () =>
        ok({ twoFactorToken: `2fa-${step}`, expiresIn: 300, step })
    )
    mockSessionEndpoints(api, buildSession())
}

const withRefreshCookie = <T>(data: T) => ({
    ...ok(data),
    headers: {
        'set-cookie': `${REFRESH_COOKIE}=e2e-refresh; Path=/api/auth; HttpOnly; SameSite=Strict`,
    },
})

test.describe('Verificación en dos pasos', () => {
    test('pide el código de la app y no acepta uno incorrecto', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        askSecondFactor(api, 'verify')
        api.post(`${AUTH}/login/two-factor`, ({ body }) =>
            (body as { code?: string }).code === '123456'
                ? withRefreshCookie(TOKENS)
                : apiError(
                      401,
                      'INVALID_TWO_FACTOR_CODE',
                      'invalid or used code'
                  )
        )

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(
            page.getByRole('heading', { name: 'Verificación en dos pasos' })
        ).toBeVisible()
        await page.getByLabel('Código de 6 dígitos').fill('000000')
        await page.getByRole('button', { name: 'Verificar' }).click()
        await expect(page.getByText('El código no es válido')).toBeVisible()

        await page.getByLabel('Código de 6 dígitos').fill('123456')
        await page.getByRole('button', { name: 'Verificar' }).click()

        await expect(page).toHaveURL(/\/home$/)
        const calls = api.callsTo('POST', `${AUTH}/login/two-factor`)
        expect(calls.map((call) => call.body)).toEqual([
            { code: '000000' },
            { code: '123456' },
        ])
        expect(calls[1].headers.authorization).toBe('Bearer 2fa-verify')
        // El token del paso nunca llega al almacenamiento del navegador
        expect(await browserStorage(page)).not.toContain('2fa-verify')
    })

    test('entra con un código de recuperación si perdió el teléfono', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        askSecondFactor(api, 'verify')
        api.post(`${AUTH}/login/two-factor`, () => withRefreshCookie(TOKENS))

        await page.goto('/sign-in')
        await submitCredentials(page)
        await page
            .getByRole('button', { name: /Usa un código de recuperación/ })
            .click()
        await page
            .getByLabel('Código de recuperación')
            .fill('abcd-efgh-jkmn-pqrs-tvwx-yz01')
        await page.getByRole('button', { name: 'Verificar' }).click()

        await expect(page).toHaveURL(/\/home$/)
        expect(api.callsTo('POST', `${AUTH}/login/two-factor`)[0].body).toEqual(
            { recoveryCode: 'abcd-efgh-jkmn-pqrs-tvwx-yz01' }
        )
    })

    test('un administrador sin ella la configura al entrar', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        askSecondFactor(api, 'enroll')
        api.post(`${AUTH}/login/two-factor/setup`, () =>
            ok({
                secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
                otpauthUri: 'otpauth://totp/Faclab:admin?issuer=Faclab',
                qrSvg: `data:image/svg+xml;base64,${Buffer.from(
                    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
                ).toString('base64')}`,
            })
        )
        api.post(`${AUTH}/login/two-factor/enroll`, () =>
            withRefreshCookie({
                recoveryCodes: [
                    'aaaa-bbbb-cccc-dddd-eeee-ffff',
                    'gggg-hhhh-jjjj-kkkk-mmmm-nnnn',
                ],
                login: TOKENS,
            })
        )

        await page.goto('/sign-in')
        await submitCredentials(page)

        await expect(
            page.getByRole('heading', {
                name: 'Activa la verificación en dos pasos',
            })
        ).toBeVisible()
        await page.getByLabel('Código de 6 dígitos').fill('123456')
        await page.getByRole('button', { name: 'Activar' }).click()

        // Los códigos se ven una vez; la sesión se abre después de guardarlos
        await expect(
            page.getByText('gggg-hhhh-jjjj-kkkk-mmmm-nnnn')
        ).toBeVisible()
        await expect(page).toHaveURL(/\/sign-in$/)
        await page.getByText('Los guardé en un lugar seguro').click()
        await page.getByRole('button', { name: 'Ingresar' }).click()

        await expect(page).toHaveURL(/\/home$/)
        expect(
            api.callsTo('POST', `${AUTH}/login/two-factor/setup`)
        ).toHaveLength(1)
    })

    test('vuelve a pedir la contraseña cuando el paso venció', async ({
        page,
        api,
    }) => {
        askSecondFactor(api, 'verify')
        api.post(`${AUTH}/login/two-factor`, () =>
            apiError(401, 'TOKEN_EXPIRED', 'token expired')
        )

        await page.goto('/sign-in')
        await submitCredentials(page)
        await page.getByLabel('Código de 6 dígitos').fill('123456')
        await page.getByRole('button', { name: 'Verificar' }).click()

        await expect(page.getByText('La verificación venció')).toBeVisible()
        await expect(page.getByLabel('Usuario', { exact: true })).toBeVisible()
    })
})

test.describe('Rutas protegidas', () => {
    // Al quedar sin sesión, la redirección de la ruta protegida le ganaba a la
    // que lleva el motivo (FQA-H-29)
    test('una sesión cerrada por el servidor se explica a quien entró con el formulario', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        acceptLogin(api)
        await page.goto('/sign-in')
        await submitCredentials(page)
        await expect(page).toHaveURL(/\/home$/)

        api.get(`${ADMIN}/price-lists`, () =>
            apiError(401, 'SESSION_ENDED', 'the session ended; log in again')
        )
        await page.getByText('Listas de precios', { exact: true }).click()

        await expect(page).toHaveURL(/\/sign-in/)
        const notice = page.getByText('Tu sesión terminó')
        await expect(notice).toBeVisible()

        // Al volver a entrar y salir por su cuenta, ya no aparece
        api.get(`${ADMIN}/price-lists`, ({ query }) => paginated([], query))
        api.post(`${AUTH}/logout`, () => noContent())
        await submitCredentials(page)
        await page.getByRole('button', { name: 'Menú de usuario' }).click()
        await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
        await expect(
            page.getByRole('heading', { name: 'Bienvenido' })
        ).toBeVisible()
        await expect(notice).toHaveCount(0)
    })

    test('sin sesión redirige al inicio de sesión y vuelve a la ruta pedida', async ({
        page,
        api,
    }) => {
        mockSuppliers(api)
        acceptLogin(api)

        await page.goto('/suppliers')
        await expect(page).toHaveURL(/\/sign-in\?redirectUrl=\/suppliers$/)

        await submitCredentials(page)

        await expect(page).toHaveURL(/\/suppliers$/)
        await expect(
            page.getByRole('heading', { name: 'Proveedores', exact: true })
        ).toBeVisible()
    })

    test('ignora un redirectUrl que apunta fuera de la app', async ({
        page,
        api,
    }) => {
        mockEmptyBackend(api)
        acceptLogin(api)

        await page.goto('/sign-in?redirectUrl=//evil.example/robo')
        await submitCredentials(page)

        await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/home$/)
    })

    test('cierra la sesión local cuando el backend rechaza el token', async ({
        page,
        api,
        signIn,
    }) => {
        await signIn()
        api.get(`${ADMIN}/suppliers`, () =>
            apiError(401, 'INVALID_TOKEN', 'Token inválido')
        )

        await page.goto('/suppliers')

        await expect(page).toHaveURL(/\/sign-in/)
        await expect(
            page.getByRole('heading', { name: 'Bienvenido' })
        ).toBeVisible()
    })
})

test.describe('Cierre de sesión', () => {
    test('revoca la sesión en el servidor y vuelve al inicio de sesión', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ username: 'gerente' })
        api.post(`${AUTH}/logout`, () => noContent())

        await page.goto('/home')
        await page.getByRole('button', { name: 'Menú de usuario' }).click()
        await expect(page.getByRole('menu')).toContainText('gerente')
        await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()

        await expect(page).toHaveURL(/\/sign-in/)
        // Sin cuerpo: el backend revoca la sesión de la cookie y la borra
        expect(api.callsTo('POST', `${AUTH}/logout`)[0].body).toBeUndefined()

        // La sesión no vuelve al recargar: ni siquiera se intenta un refresh
        await page.reload()
        await expect(page).toHaveURL(/\/sign-in/)
        expect(api.callsTo('POST', `${AUTH}/refresh`)).toHaveLength(1)
    })

    test('cerrar sesión en una pestaña la cierra en las demás', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        const session = await signIn()
        api.post(`${AUTH}/logout`, () => noContent())
        await page.goto('/home')
        await expect(
            page.getByRole('heading', { name: 'Resumen', exact: true })
        ).toBeVisible()

        const otherTab = await page.context().newPage()
        const otherApi = await MockApi.attach(otherTab)
        mockEmptyBackend(otherApi)
        mockSessionEndpoints(otherApi, session)
        await otherTab.goto('/home')
        await expect(
            otherTab.getByRole('heading', { name: 'Resumen', exact: true })
        ).toBeVisible()

        await page.getByRole('button', { name: 'Menú de usuario' }).click()
        await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()

        await expect(page).toHaveURL(/\/sign-in/)
        await expect(otherTab).toHaveURL(/\/sign-in/)
        expect(otherApi.unhandled).toEqual([])
        await otherTab.close()
    })
})

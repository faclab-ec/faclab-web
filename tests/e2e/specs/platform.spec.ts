import { test, expect } from '../support/test'
import { apiError, created, ok, CORE } from '../support/mockApi'

const PLATFORM = `${CORE}/platform`

const tenant = (overrides: Record<string, unknown> = {}) => ({
    id: '6f1c2a4e-1b7d-4c55-9a39-0d1e2f3a4b5c',
    ruc: '0190000000001',
    legalName: 'Ferretería El Tornillo S.A.',
    tradeName: 'El Tornillo',
    status: 'active',
    createdAt: '2026-01-10T10:00:00.000Z',
    subscriptionStatus: 'active',
    trialEndsAt: null,
    plan: { code: 'basico', name: 'Básico' },
    activeUsers: 2,
    activeBranches: 1,
    ...overrides,
})

const detail = (overrides: Record<string, unknown> = {}) => ({
    ...tenant(overrides),
    invoicing: {
        pendingInvoices: 1,
        rejectedInvoices: 0,
        authorizedInvoices: 42,
        uninvoicedSales: 3,
        openDiscrepancies: 0,
        documentsThisMonth: 17,
    },
    subscription: {
        plan: { code: 'basico', name: 'Básico' },
        status: 'active',
        readOnly: false,
        resources: [{ resource: 'branches', used: 1, limit: 1 }],
    },
})

// La consola siempre pide el segundo factor (S9.5): la contraseña responde el
// token del paso siguiente y el código, el token del operador
const challenge = (step: 'verify' | 'enroll') => () =>
    ok({ twoFactorToken: `2fa-${step}`, expiresIn: 300, step })

// Un QR cualquiera: un SVG vacío como data URI
const QR = `data:image/svg+xml;base64,${Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
).toString('base64')}`

const loginOk = () =>
    ok({
        accessToken: 'platform-token',
        expiresIn: 900,
        tokenType: 'Bearer',
        username: 'ops',
        displayName: 'Operadora Uno',
    })

test.describe('Consola de plataforma', () => {
    test('sin ingresar lleva al ingreso de la plataforma', async ({ page }) => {
        await page.goto('/platform/tenants')

        await expect(page).toHaveURL(/\/platform\/sign-in$/)
        await expect(
            page.getByRole('heading', { name: 'Consola de plataforma' })
        ).toBeVisible()
    })

    test('un usuario que no es operador no entra', async ({ page, api }) => {
        api.post(`${PLATFORM}/auth/login`, () =>
            apiError(401, 'INVALID_CREDENTIALS', 'invalid username or password')
        )

        await page.goto('/platform/sign-in')
        await page.getByLabel('Usuario').fill('ana')
        await page.getByLabel('Contraseña', { exact: true }).fill('secreta-123')
        await page.getByRole('button', { name: 'Ingresar' }).click()

        await expect(
            page.getByText('Usuario o contraseña incorrectos.')
        ).toBeVisible()
        await expect(page).toHaveURL(/\/platform\/sign-in$/)
    })

    test('un operador sin segundo factor lo configura al entrar', async ({
        page,
        api,
    }) => {
        api.post(`${PLATFORM}/auth/login`, challenge('enroll'))
        api.post(`${PLATFORM}/auth/login/two-factor/setup`, () =>
            ok({
                secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
                otpauthUri: 'otpauth://totp/Faclab:ops?issuer=Faclab',
                qrSvg: QR,
            })
        )
        api.post(`${PLATFORM}/auth/login/two-factor/enroll`, () =>
            ok({
                recoveryCodes: ['aaaa-bbbb-cccc-dddd-eeee-ffff'],
                login: {
                    accessToken: 'platform-token',
                    expiresIn: 900,
                    tokenType: 'Bearer',
                    username: 'ops',
                    displayName: 'Operadora Uno',
                },
            })
        )
        api.get(`${PLATFORM}/tenants`, () =>
            ok({ items: [], total: 0, limit: 20, offset: 0 })
        )

        await page.goto('/platform/sign-in')
        await page.getByLabel('Usuario').fill('ops')
        await page
            .getByLabel('Contraseña', { exact: true })
            .fill('operador-123')
        await page.getByRole('button', { name: 'Ingresar' }).click()

        // El QR y la clave para escribirla a mano, pedidos una sola vez
        await expect(
            page.getByAltText('Código QR para la app autenticadora')
        ).toBeVisible()
        await expect(page.getByTestId('two-factor-secret')).toHaveText(
            'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP'
        )
        await page.getByLabel('Código de 6 dígitos').fill('123456')
        await page.getByRole('button', { name: 'Activar' }).click()

        // Los códigos de recuperación: no entra hasta decir que los guardó
        await expect(
            page.getByText('aaaa-bbbb-cccc-dddd-eeee-ffff')
        ).toBeVisible()
        await expect(page).toHaveURL(/\/platform\/sign-in$/)
        const enter = page.getByRole('button', { name: 'Ingresar' })
        await expect(enter).toBeDisabled()
        await page.getByText('Los guardé en un lugar seguro').click()
        await enter.click()

        await expect(page).toHaveURL(/\/platform\/tenants$/)
        expect(
            api.callsTo('POST', `${PLATFORM}/auth/login/two-factor/setup`)
        ).toHaveLength(1)
        expect(
            api.callsTo('POST', `${PLATFORM}/auth/login/two-factor/enroll`)[0]
                .headers.authorization
        ).toBe('Bearer 2fa-enroll')
    })

    test('lista, crea y suspende empresas con el token de plataforma', async ({
        page,
        api,
    }) => {
        let status = 'active'
        api.post(`${PLATFORM}/auth/login`, challenge('verify'))
        api.post(`${PLATFORM}/auth/login/two-factor`, ({ body }) =>
            (body as { code?: string }).code === '123456'
                ? loginOk()
                : apiError(
                      401,
                      'INVALID_TWO_FACTOR_CODE',
                      'invalid or used code'
                  )
        )
        api.get(`${PLATFORM}/plans`, () =>
            ok([
                { code: 'ilimitado', name: 'Sin límites' },
                { code: 'basico', name: 'Básico' },
            ])
        )
        api.get(`${PLATFORM}/tenants`, () =>
            ok({ items: [tenant({ status })], total: 1, limit: 20, offset: 0 })
        )
        api.get(`${PLATFORM}/tenants/:id`, () => ok(detail({ status })))
        api.post(`${PLATFORM}/tenants`, () =>
            created({
                tenantId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
                tenantCreated: true,
                userCreated: true,
                adminPassword: 'Temporal-1234',
            })
        )
        api.post(`${PLATFORM}/tenants/:id/suspend`, () => {
            status = 'suspended'
            return ok({ status: 'suspended', revokedSessions: 2 })
        })

        await page.goto('/platform/sign-in')
        await page.getByLabel('Usuario').fill('ops')
        await page
            .getByLabel('Contraseña', { exact: true })
            .fill('operador-123')
        await page.getByRole('button', { name: 'Ingresar' }).click()

        // El código de la app: uno incorrecto no entra
        await expect(
            page.getByRole('heading', { name: 'Verificación en dos pasos' })
        ).toBeVisible()
        await page.getByLabel('Código de 6 dígitos').fill('000000')
        await page.getByRole('button', { name: 'Verificar' }).click()
        await expect(page.getByText('El código no es válido')).toBeVisible()
        await page.getByLabel('Código de 6 dígitos').fill('123456')
        await page.getByRole('button', { name: 'Verificar' }).click()
        expect(
            api.callsTo('POST', `${PLATFORM}/auth/login/two-factor`)[0].headers
                .authorization
        ).toBe('Bearer 2fa-verify')

        // La lista, con el token de plataforma (no el de una empresa)
        await expect(page).toHaveURL(/\/platform\/tenants$/)
        await expect(page.getByText('Operadora Uno')).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'El Tornillo' })
        ).toBeVisible()
        expect(
            api.callsTo('GET', `${PLATFORM}/tenants`)[0].headers.authorization
        ).toBe('Bearer platform-token')

        // Alta: la contraseña temporal se muestra una vez
        await page.getByRole('button', { name: 'Nueva empresa' }).click()
        const dialog = page.getByRole('dialog', { name: 'Nueva empresa' })
        await dialog.getByLabel('RUC').fill('0990000000001')
        await dialog.getByLabel('Razón social').fill('Ferretería Nueva S.A.')
        await dialog.getByLabel('Usuario del administrador').fill('nueva-admin')
        await dialog
            .getByLabel('Correo del administrador')
            .fill('admin@nueva.test')
        await dialog.getByRole('button', { name: 'Crear empresa' }).click()
        await expect(dialog).toContainText('Temporal-1234')
        expect(
            api.callsTo('POST', `${PLATFORM}/tenants`)[0].body
        ).toMatchObject({
            ruc: '0990000000001',
            adminUsername: 'nueva-admin',
        })
        await dialog.getByRole('button', { name: 'Listo' }).click()

        // Detalle y suspensión con confirmación
        await page.getByRole('button', { name: 'El Tornillo' }).click()
        await expect(page.getByText('Facturas autorizadas')).toBeVisible()
        await expect(page.getByText('42')).toBeVisible()
        await page.getByRole('button', { name: 'Suspender empresa' }).click()
        const confirm = page.getByRole('dialog', {
            name: 'Suspender la empresa',
        })
        await confirm
            .getByPlaceholder('Motivo (opcional)')
            .fill('falta de pago')
        await confirm.getByRole('button', { name: 'Suspender' }).click()

        await expect(
            page.getByRole('button', { name: 'Reactivar empresa' })
        ).toBeVisible()
        expect(
            api.callsTo('POST', `${PLATFORM}/tenants/:id/suspend`)[0].body
        ).toEqual({ reason: 'falta de pago' })
    })
})

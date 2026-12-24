import type { Page } from '@playwright/test'
import { ROLE } from '@/constants/roles.constant'
import { test, expect } from '../support/test'
import {
    ADMIN,
    INVOICING,
    POS,
    ok,
    paginated,
    type MockApi,
} from '../support/mockApi'
import { MAIN_BRANCH, SECOND_BRANCH } from '../support/session'
import { mockEmptyBackend } from '../fixtures/backend'
import { dashboard, emptyDailyReport } from '../fixtures/dashboard'
import { buildBranch, buildTerminal } from '../fixtures/organization'
import { openShift, posTerminal } from '../fixtures/pos'
import { buildQuote } from '../fixtures/quotes'
import { buildDiscrepancy, buildSale } from '../fixtures/sales'

/** FQA-H-23: de qué sucursal son los datos de cada pantalla */
const BRANCHES = [MAIN_BRANCH, SECOND_BRANCH]

const SCREENS = [
    { path: '/shifts', heading: 'Turnos', endpoint: `${POS}/shifts` },
    { path: '/refunds', heading: 'Devoluciones', endpoint: `${POS}/refunds` },
    {
        path: '/reports/pos',
        heading: 'Reportes POS',
        endpoint: `${POS}/reports/daily`,
    },
    { path: '/sales', heading: 'Ventas', endpoint: `${ADMIN}/sales` },
    { path: '/quotes', heading: 'Cotizaciones', endpoint: `${ADMIN}/quotes` },
    // QA FQA-H-30
    {
        path: '/sales/attention',
        heading: 'Ventas que requieren atención',
        endpoint: `${ADMIN}/invoice-discrepancies`,
    },
]

/** El `branchId` de la última petición; null si pidió todas */
const lastBranch = (api: MockApi, endpoint: string) =>
    api.callsTo('GET', endpoint).at(-1)?.query.get('branchId') ?? null

const selectInHeader = async (page: Page, from: string, to: string) => {
    await page.getByRole('button', { name: `Sucursal: ${from}` }).click()
    await page.getByRole('menuitem', { name: to }).click()
}

const filterBy = async (page: Page, option: string) => {
    await page.getByRole('main').getByLabel('Sucursal', { exact: true }).click()
    await page.getByRole('option', { name: option }).click()
}

test.describe('Filtro por sucursal', () => {
    for (const { path, heading, endpoint } of SCREENS) {
        test(`${heading} sigue la sucursal de la cabecera y puede ver todas`, async ({
            page,
            api,
            signIn,
        }) => {
            mockEmptyBackend(api)
            await signIn({ branches: BRANCHES })
            await page.goto(path)
            await expect(
                page.getByRole('heading', { name: heading, exact: true })
            ).toBeVisible()

            await expect.poll(() => lastBranch(api, endpoint)).toBe('1')
            // Nunca pidió las de toda la empresa por su cuenta
            expect(
                api
                    .callsTo('GET', endpoint)
                    .every((call) => call.query.get('branchId') === '1')
            ).toBe(true)

            await selectInHeader(page, '001 · Matriz', '002 · Sucursal Norte')
            await expect.poll(() => lastBranch(api, endpoint)).toBe('2')
            await expect(
                page.getByRole('main').getByText('002 · Sucursal Norte').first()
            ).toBeVisible()

            await filterBy(page, 'Todas')
            await expect.poll(() => lastBranch(api, endpoint)).toBeNull()
            // La cabecera no cambia: solo se miran otras
            await expect(
                page.getByRole('button', {
                    name: 'Sucursal: 002 · Sucursal Norte',
                })
            ).toBeVisible()
        })
    }

    test('el reporte por forma de pago usa la misma sucursal', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ branches: BRANCHES })
        api.get(`${POS}/reports/daily`, () => ok(emptyDailyReport()))
        api.get(`${POS}/reports/by-payment-method`, () => ok([]))

        await page.goto('/reports/pos')
        await filterBy(page, '002 · Sucursal Norte')
        await expect
            .poll(() => lastBranch(api, `${POS}/reports/daily`))
            .toBe('2')

        await page.getByRole('tab', { name: 'Por forma de pago' }).click()
        await expect
            .poll(() => lastBranch(api, `${POS}/reports/by-payment-method`))
            .toBe('2')
    })

    test('cambiar la sucursal vuelve a la primera página', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ branches: BRANCHES })
        const sales = Array.from({ length: 25 }, (_, i) =>
            buildSale({ id: i + 1, number: `V-001-${i + 1}` })
        )
        api.get(`${ADMIN}/sales`, ({ query }) => paginated(sales, query))
        const offset = () =>
            api.callsTo('GET', `${ADMIN}/sales`).at(-1)?.query.get('offset')

        await page.goto('/sales')
        await page
            .getByRole('main')
            .getByRole('button', { name: 'Página 2' })
            .click()
        await expect.poll(offset).toBe('10')

        await selectInHeader(page, '001 · Matriz', '002 · Sucursal Norte')
        await expect.poll(() => lastBranch(api, `${ADMIN}/sales`)).toBe('2')
        expect(offset()).toBe('0')
    })

    test('las listas dicen de qué sucursal y de qué caja es cada fila', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ branches: BRANCHES })
        api.get(`${ADMIN}/branches`, ({ query }) =>
            paginated(
                [
                    buildBranch(),
                    buildBranch({
                        id: 3,
                        establishmentCode: '003',
                        name: 'Local cerrado',
                        isMain: false,
                        isActive: false,
                    }),
                ],
                query
            )
        )
        api.get(`${ADMIN}/pos-terminals`, ({ query }) =>
            paginated([buildTerminal({ id: 9, name: 'Caja del fondo' })], query)
        )
        api.get(`${POS}/shifts`, ({ query }) =>
            paginated(
                [
                    openShift({ id: 41, branchId: 1, terminalId: 9 }),
                    // De una sucursal inactiva, que la sesión no trae
                    openShift({ id: 40, branchId: 3, terminalId: 77 }),
                    // Anterior a las cajas por terminal
                    openShift({ id: 39, branchId: null, terminalId: null }),
                ],
                query
            )
        )
        api.get(`${ADMIN}/sales`, ({ query }) =>
            paginated([buildSale({ branchId: 2 })], query)
        )
        api.get(`${ADMIN}/quotes`, ({ query }) =>
            paginated([buildQuote()], query)
        )

        const main = page.getByRole('main')
        const row = (text: string) =>
            main.getByRole('row').filter({ hasText: text })
        const branchColumn = main.getByRole('columnheader', {
            name: 'Sucursal',
        })

        await page.goto('/shifts')
        await expect(row('#41')).toContainText('Caja del fondo')
        // Con una sucursal elegida la dice el filtro; con todas, cada fila
        await expect(branchColumn).toHaveCount(0)
        await filterBy(page, 'Todas')
        await expect(branchColumn).toBeVisible()
        await expect(row('#41')).toContainText('001 · Matriz')
        await expect(row('#40')).toContainText('003 · Local cerrado')
        await expect(row('#40')).toContainText('Caja #77')

        await page.goto('/sales')
        await filterBy(page, 'Todas')
        await expect(row('V-001-000501')).toContainText('002 · Sucursal Norte')

        await page.goto('/quotes')
        await filterBy(page, 'Todas')
        await expect(row('COT-001-000001')).toContainText('001 · Matriz')

        // QA FQA-H-30: también las ventas que requieren atención
        api.get(`${ADMIN}/invoice-discrepancies`, ({ query }) =>
            paginated(
                [
                    buildDiscrepancy({
                        sale: { ...buildDiscrepancy().sale!, branchId: 2 },
                    }),
                ],
                query
            )
        )
        api.get(`${INVOICING}/invoices/by-sale/:saleId`, () => ok([]))
        await page.goto('/sales/attention')
        await expect(branchColumn).toHaveCount(0)
        await filterBy(page, 'Todas')
        await expect(row('V-001-000501')).toContainText('002 · Sucursal Norte')
        await page.getByRole('tab', { name: 'Rechazadas por el SRI' }).click()
        await expect.poll(() => lastBranch(api, `${ADMIN}/sales`)).toBeNull()
        await expect(row('V-001-000501')).toContainText('002 · Sucursal Norte')
    })

    test('un cajero ve el nombre de las cajas de su sucursal sin leer la empresa', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ role: ROLE.CASHIER, branches: [MAIN_BRANCH] })
        api.get(`${POS}/terminals`, () =>
            ok([posTerminal({ id: 9, name: 'Caja del fondo' })])
        )
        api.get(`${POS}/shifts`, ({ query }) =>
            paginated(
                [openShift({ id: 41, branchId: 1, terminalId: 9 })],
                query
            )
        )

        await page.goto('/shifts')
        const row = page
            .getByRole('main')
            .getByRole('row')
            .filter({ hasText: '#41' })
        await expect(row).toContainText('Caja del fondo')

        // Con una sola sucursal no hay filtro, y no pide lo que no puede leer
        await expect(
            page.getByRole('main').getByLabel('Sucursal', { exact: true })
        ).toHaveCount(0)
        expect(api.callsTo('GET', `${ADMIN}/branches`)).toHaveLength(0)
        expect(api.callsTo('GET', `${ADMIN}/pos-terminals`)).toHaveLength(0)
    })

    test('la cifra del Inicio abre las ventas de todas las sucursales', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ branches: BRANCHES })
        api.get(`${ADMIN}/dashboard`, () =>
            ok(dashboard({ uninvoicedSales: 3 }))
        )

        await page.goto('/home')
        await page
            .getByRole('button', { name: /Ventas sin factura autorizada/ })
            .click()
        await expect(
            page.getByRole('heading', { name: 'Ventas', exact: true })
        ).toBeVisible()

        const sales = () => api.callsTo('GET', `${ADMIN}/sales`)
        await expect.poll(() => sales().length).toBeGreaterThan(0)
        const [first] = sales()
        expect(first.query.get('status')).toBe('CONFIRMED')
        expect(first.query.get('branchId')).toBeNull()
    })
})

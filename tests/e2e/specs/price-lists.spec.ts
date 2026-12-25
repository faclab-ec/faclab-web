import { test, expect } from '../support/test'
import { mockEmptyBackend } from '../fixtures/backend'
import { mockImports } from '../fixtures/imports'
import { buildPriceListItem, mockPriceLists } from '../fixtures/priceLists'
import { ADMIN } from '../support/mockApi'
import { ROLE } from '@/constants/roles.constant'
import type { Page } from '@playwright/test'

const row = (page: Page, name: string) =>
    page.getByRole('row').filter({ hasText: name })

test.describe('Listas de precios', () => {
    test.beforeEach(({ api }) => {
        mockPriceLists(api)
    })

    test('lista la general y crea una lista con vigencia', async ({
        page,
        api,
        signIn,
    }) => {
        await signIn()
        await page.goto('/catalog/price-lists')

        await expect(row(page, 'General')).toContainText('Siempre')
        await expect(
            row(page, 'General').getByRole('button', { name: /Eliminar/ })
        ).toHaveCount(0)

        await page.getByRole('button', { name: 'Nueva lista' }).click()
        const dialog = page.getByRole('dialog', { name: 'Nueva lista' })
        await dialog.getByLabel('Nombre').fill('Navidad')
        await dialog.getByLabel('Rige desde').fill('2026-12-01')
        await dialog.getByLabel('Rige hasta').fill('2026-11-01')
        await dialog.getByRole('button', { name: 'Guardar' }).click()
        await expect(dialog.getByText('Termina antes de empezar')).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/price-lists`)).toHaveLength(0)

        await dialog.getByLabel('Rige hasta').fill('2026-12-31')
        await dialog.getByRole('button', { name: 'Guardar' }).click()

        await expect(row(page, 'Navidad')).toBeVisible()
        const [post] = api.callsTo('POST', `${ADMIN}/price-lists`)
        expect(post.body).toEqual({
            name: 'Navidad',
            description: null,
            isActive: true,
            validFrom: '2026-12-01',
            validTo: '2026-12-31',
        })
    })

    test('agrega el precio mayorista de un producto', async ({
        page,
        api,
        signIn,
    }) => {
        await signIn()
        await page.goto('/catalog/price-lists/2')
        await expect(
            page.getByRole('heading', { name: 'Mayorista' })
        ).toBeVisible()

        await page.getByRole('button', { name: 'Agregar precio' }).click()
        const dialog = page.getByRole('dialog', { name: 'Agregar precio' })
        await dialog.getByLabel('Producto').fill('Tablero')
        await page.getByRole('option', { name: /Tablero MDF 15mm/ }).click()
        await dialog.getByLabel('Precio', { exact: true }).fill('11')
        await dialog.getByRole('button', { name: 'Guardar' }).click()

        await expect(row(page, 'Tablero MDF 15mm')).toContainText(
            'Cualquier cantidad'
        )
        const [post] = api.callsTo('POST', `${ADMIN}/price-lists/2/items`)
        expect(post.body).toEqual({ productId: 1, price: 11, minQuantity: 0 })
    })

    test('quien solo lee el catálogo no cambia precios', async ({
        page,
        signIn,
    }) => {
        await signIn({ role: ROLE.VIEWER })
        await page.goto('/catalog/price-lists')

        await expect(row(page, 'Mayorista')).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Nueva lista' })
        ).toHaveCount(0)

        await page.goto('/catalog/price-lists/2')
        await expect(
            page.getByRole('heading', { name: 'Mayorista' })
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: /precios?$/ })
        ).toHaveCount(0)
    })

    test('el gerente descarga los precios de la lista y los importa', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        const { items } = mockPriceLists(api)
        // El worker termina: la lista ya tiene el precio
        mockImports(api, () => items.push(buildPriceListItem()))
        await signIn({ role: ROLE.MANAGER })
        await page.goto('/catalog/price-lists/2')
        await expect(row(page, 'Tablero MDF 15mm')).toHaveCount(0)

        const [sheet] = await Promise.all([
            page.waitForEvent('download'),
            page.getByRole('button', { name: 'Descargar precios' }).click(),
        ])
        expect(sheet.suggestedFilename()).toBe('precios-mayorista.xlsx')

        await page.getByRole('button', { name: 'Importar precios' }).click()
        const dialog = page.getByRole('dialog', {
            name: 'Importar precios en Mayorista',
        })
        const send = dialog.getByRole('button', { name: 'Validar archivo' })
        await expect(send).toBeDisabled()
        await dialog.getByLabel('Archivo a importar').setInputFiles({
            name: 'precios-mayorista.xlsx',
            mimeType: 'application/octet-stream',
            buffer: Buffer.from('hoja'),
        })
        await send.click()

        await expect(page).toHaveURL(/\/settings\/imports\/1$/)
        const [upload] = api.callsTo('POST', `${ADMIN}/imports`)
        expect(String(upload.body)).toMatch(
            /name="kind"\s+PRICES[\s\S]+name="mode"\s+UPDATE[\s\S]+name="priceListId"\s+2\s/
        )
        await page
            .getByRole('button', { name: 'Confirmar importación' })
            .click()
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Importar' })
            .click()
        await expect(page.getByText('Importación completada')).toBeVisible({
            timeout: 10_000,
        })

        // Vuelve a la lista de la que vino, ya con sus precios nuevos
        await page.getByRole('button', { name: 'Volver' }).click()
        await expect(page).toHaveURL(/\/catalog\/price-lists\/2$/)
        await expect(row(page, 'Tablero MDF 15mm')).toBeVisible()
    })
})

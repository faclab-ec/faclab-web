import { test, expect } from '../support/test'
import { buildProduct, mockCatalog, productList } from '../fixtures/catalog'
import { ADMIN, apiError } from '../support/mockApi'
import type { Page } from '@playwright/test'

const row = (page: Page, name: string) =>
    page.getByRole('row').filter({ hasText: name })

/** El menú ⋯ de una fila (QA FQA-H-38) */
const openMenu = async (page: Page, name: string) => {
    await page.getByRole('button', { name: `Acciones de ${name}` }).click()
}

const presentations = (page: Page) =>
    page.getByRole('region', { name: 'Presentaciones y códigos de barras' })

test.describe('Productos', () => {
    test.beforeEach(async ({ api, signIn }) => {
        mockCatalog(api)
        await signIn()
    })

    test('lista los productos con su categoría, IVA y estado', async ({
        page,
    }) => {
        await page.goto('/catalog/products')

        await expect(row(page, 'Tablero MDF 15mm')).toContainText('Tableros')
        await expect(row(page, 'Tablero MDF 15mm')).toContainText('TAB-MDF-15')
        await expect(row(page, 'Tablero MDF 15mm')).toContainText('IVA 15%')
        await expect(row(page, 'Tablero MDF 15mm')).toContainText('Activo')
        await expect(row(page, 'Servicio de corte')).toContainText(
            'Sin categoría'
        )
        await expect(row(page, 'Servicio de corte')).toContainText('Inactivo')
    })

    test('exige nombre, SKU y unidad y lleva al primer error', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products')
        await page.getByRole('button', { name: 'Nuevo producto' }).click()
        await expect(page).toHaveURL(/\/catalog\/products\/new$/)
        await expect(
            page.getByRole('heading', { name: 'Nuevo producto' })
        ).toBeVisible()

        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(page.getByText('Nombre requerido')).toBeVisible()
        await expect(page.getByText('SKU requerido')).toBeVisible()
        await expect(
            page.getByText('Seleccione la unidad de medida')
        ).toBeVisible()
        await expect(page.getByLabel('Nombre', { exact: true })).toBeFocused()
        // El selector también queda marcado (QA FQA-H-36)
        await expect(page.getByLabel('Unidad de medida')).toHaveAttribute(
            'aria-invalid',
            'true'
        )
        await expect(
            page.getByRole('button', { name: 'Revisa 3 campos' })
        ).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/products`)).toHaveLength(0)
    })

    test('crea un producto y queda en su página para agregar presentaciones', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products/new')

        await page
            .getByLabel('Nombre', { exact: true })
            .fill('Melamina blanca 18mm')
        await page.getByLabel('SKU').fill('TAB-MEL-18')
        // Las categorías se buscan en el servidor (QA FQA-H-37)
        await page.getByLabel('Categoría').fill('tab')
        await expect(page.getByRole('option', { name: 'Herrajes' })).toHaveCount(
            0
        )
        await page.getByRole('option', { name: 'Tableros' }).click()
        await page.getByLabel('Unidad de medida').fill('m')
        await page.getByRole('option', { name: 'Metro (m)' }).click()
        await page.getByLabel('Precio de venta').fill('18.75')
        const isService = page.getByRole('switch', { name: 'Es servicio' })
        await page.getByText('Es servicio').click()
        await expect(isService).toBeChecked()

        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(page.getByText('Producto creado')).toBeVisible()
        await expect(page).toHaveURL(/\/catalog\/products\/4$/)
        await expect(presentations(page)).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/products`)[0].body).toMatchObject({
            name: 'Melamina blanca 18mm',
            sku: 'TAB-MEL-18',
            categoryId: 1,
            unitOfMeasureId: 2,
            salePrice: 18.75,
            taxCode: 'VAT_15',
            isActive: true,
            isService: true,
        })
        expect(
            api
                .callsTo('GET', `${ADMIN}/categories`)
                .some((call) => call.query.get('search') === 'tab')
        ).toBe(true)

        await page.getByRole('button', { name: 'Volver' }).click()
        await expect(row(page, 'Melamina blanca 18mm')).toContainText(
            'TAB-MEL-18'
        )
    })

    test('guardar y crear otro deja el formulario vacío', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products/new')
        await page.getByLabel('Nombre', { exact: true }).fill('Tornillo 1/2')
        await page.getByLabel('SKU').fill('TOR-12')
        await page.getByLabel('Unidad de medida').click()
        await page.getByRole('option', { name: 'Unidad (u)' }).click()

        await page.getByRole('button', { name: 'Guardar y crear otro' }).click()

        await expect(page.getByText('Producto creado')).toBeVisible()
        await expect(page).toHaveURL(/\/catalog\/products\/new$/)
        await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('')
        expect(api.callsTo('POST', `${ADMIN}/products`)).toHaveLength(1)
    })

    test('un SKU repetido queda en su campo', async ({ page, api }) => {
        api.post(`${ADMIN}/products`, () =>
            apiError(
                409,
                'PRODUCT_SKU_ALREADY_EXISTS',
                'Product with this SKU already exists'
            )
        )
        await page.goto('/catalog/products/new')
        await page.getByLabel('Nombre', { exact: true }).fill('Tablero')
        await page.getByLabel('SKU').fill('tab-mdf-15')
        await page.getByLabel('Unidad de medida').click()
        await page.getByRole('option', { name: 'Unidad (u)' }).click()

        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(
            page.getByText('Ya existe un producto con ese SKU.')
        ).toBeVisible()
        await expect(page.getByLabel('SKU')).toBeFocused()
        await expect(page).toHaveURL(/\/catalog\/products\/new$/)
    })

    test('abre la edición con los valores guardados', async ({ page, api }) => {
        await page.goto('/catalog/products')
        await page
            .getByRole('button', { name: 'Editar Tablero MDF 15mm' })
            .click()

        await expect(page).toHaveURL(/\/catalog\/products\/1$/)
        await expect(page.getByLabel('SKU')).toHaveValue('TAB-MDF-15')
        await expect(page.getByLabel('Precio de venta')).toHaveValue('12.5')
        await expect(page.locator('form')).toContainText('Tableros')

        await page.getByLabel('Precio de venta').fill('13.9')
        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(page.getByText('Producto actualizado')).toBeVisible()
        expect(
            api.callsTo('PUT', `${ADMIN}/products/:id`)[0].body
        ).toMatchObject({ salePrice: 13.9, sku: 'TAB-MDF-15' })
    })

    test('avisa antes de salir con cambios sin guardar', async ({ page }) => {
        await page.goto('/catalog/products/1')
        await page.getByLabel('Precio de venta').fill('14')

        await page.getByRole('button', { name: 'Cancelar' }).click()
        const confirm = page.getByRole('dialog', { name: '¿Salir sin guardar?' })
        await confirm.getByRole('button', { name: 'Seguir editando' }).click()
        await expect(page).toHaveURL(/\/catalog\/products\/1$/)
        await expect(page.getByLabel('Precio de venta')).toHaveValue('14')

        await page.getByRole('button', { name: 'Volver' }).click()
        await confirm.getByRole('button', { name: 'Salir sin guardar' }).click()
        await expect(page).toHaveURL(/\/catalog\/products$/)
    })

    test('al volver, la lista conserva la búsqueda', async ({ page }) => {
        await page.goto('/catalog/products')
        await page
            .getByPlaceholder('Buscar por nombre, SKU o código')
            .fill('bisagra')
        await expect(page).toHaveURL(/q=bisagra/)
        await expect(row(page, 'Tablero MDF 15mm')).toHaveCount(0)

        await page
            .getByRole('button', { name: 'Editar Bisagra cazoleta 35mm' })
            .click()
        await page.getByRole('button', { name: 'Volver' }).click()

        await expect(page).toHaveURL(/\/catalog\/products\?q=bisagra$/)
        await expect(
            page.getByPlaceholder('Buscar por nombre, SKU o código')
        ).toHaveValue('bisagra')
        await expect(row(page, 'Bisagra cazoleta 35mm')).toBeVisible()
        await expect(row(page, 'Tablero MDF 15mm')).toHaveCount(0)
    })

    test('no ofrece el IVA 12%, salvo al producto que ya lo tiene', async ({
        page,
        api,
    }) => {
        mockCatalog(api, [
            ...productList(),
            buildProduct({ id: 9, name: 'Lija antigua', taxCode: 'VAT_12' }),
        ])
        await page.goto('/catalog/products/new')
        await page.getByLabel('IVA', { exact: true }).click()
        await expect(page.getByRole('option', { name: 'IVA 15%' })).toBeVisible()
        await expect(page.getByRole('option', { name: 'IVA 12%' })).toHaveCount(
            0
        )

        await page.goto('/catalog/products/9')
        await expect(page.locator('form')).toContainText('IVA 12%')
    })

    test('un material de construcción lleva su código del SRI e IVA 5%', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products/new')
        await page.getByLabel('Nombre', { exact: true }).fill('Cemento 50 kg')
        await page.getByLabel('SKU').fill('CEM-50')
        await page.getByLabel('Unidad de medida').click()
        await page.getByRole('option', { name: 'Unidad (u)' }).click()
        const form = page.locator('form')
        await expect(form).toContainText('IVA 15%')

        await page.getByLabel('Material de construcción').click()
        await page
            .getByRole('option', { name: 'F010401 · Cemento y sus derivados' })
            .click()

        await expect(form).toContainText('IVA 5%')
        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(page.getByText('Producto creado')).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/products`)[0].body).toMatchObject({
            sku: 'CEM-50',
            taxCode: 'VAT_5',
            constructionMaterialCode: 'F010401',
        })
    })

    test('no guarda un material de construcción con otro IVA', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products/new')
        await page.getByLabel('Nombre', { exact: true }).fill('Arena')
        await page.getByLabel('SKU').fill('ARE-1')
        await page.getByLabel('Unidad de medida').click()
        await page.getByRole('option', { name: 'Unidad (u)' }).click()
        await page.getByLabel('Material de construcción').click()
        await page.getByRole('option', { name: 'F010202 · Arena' }).click()
        await expect(page.locator('form')).toContainText('IVA 5%')

        await page.getByLabel('IVA', { exact: true }).click()
        await page.getByRole('option', { name: 'IVA 15%' }).click()
        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(
            page.getByText('Un material de construcción lleva IVA 5%')
        ).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/products`)).toHaveLength(0)
    })

    test('un producto que no es material no envía código', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products/1')
        await expect(page.locator('form')).toContainText('IVA 15%')

        await page.getByRole('button', { name: 'Guardar', exact: true }).click()

        await expect(page.getByText('Producto actualizado')).toBeVisible()
        const { body } = api.callsTo('PUT', `${ADMIN}/products/:id`)[0]
        expect(body).toMatchObject({ taxCode: 'VAT_15' })
        expect(
            (body as { constructionMaterialCode?: unknown })
                .constructionMaterialCode ?? null
        ).toBeNull()
    })

    test('el menú de la fila lleva a las presentaciones del producto', async ({
        page,
        api,
    }) => {
        await page.goto('/catalog/products')
        await openMenu(page, 'Tablero MDF 15mm')
        await page
            .getByRole('menuitem', {
                name: 'Presentaciones y códigos de barras',
            })
            .click()

        await expect(page).toHaveURL(/\/catalog\/products\/1#presentaciones$/)
        const section = presentations(page)
        await expect(
            section.getByRole('row').filter({ hasText: '(base)' })
        ).toContainText('7861234567890')

        await section.getByRole('button', { name: 'Agregar' }).click()
        const form = page.getByRole('dialog', { name: 'Nueva presentación' })
        await form.getByLabel('Nombre', { exact: true }).fill('Paquete x10')
        await form.getByLabel(/Unidades que trae/).fill('10')
        await expect(form).toContainText('1 de esta presentación = 10 u')
        await form.getByLabel('Código de barras').fill('7861234567899')
        await form.getByLabel('Precio de venta').fill('115')
        await form.getByRole('button', { name: 'Guardar' }).click()

        await expect(page.getByText('Presentación agregada')).toBeVisible()
        await expect(
            section.getByRole('row').filter({ hasText: 'Paquete x10' })
        ).toContainText('7861234567899')
        expect(
            api.callsTo('POST', `${ADMIN}/products/:id/presentations`)[0].body
        ).toMatchObject({
            name: 'Paquete x10',
            factor: 10,
            barcode: '7861234567899',
            salePrice: 115,
        })
    })

    test('no acepta un factor de cero', async ({ page, api }) => {
        await page.goto('/catalog/products/1')
        await presentations(page).getByRole('button', { name: 'Agregar' }).click()
        const form = page.getByRole('dialog', { name: 'Nueva presentación' })
        await form.getByLabel('Nombre', { exact: true }).fill('Caja')
        await form.getByLabel(/Unidades que trae/).fill('0')
        await form.getByRole('button', { name: 'Guardar' }).click()

        await expect(form.getByText('Debe ser mayor a cero')).toBeVisible()
        await expect(
            form.getByRole('button', { name: 'Revisa 1 campo' })
        ).toBeVisible()
        expect(
            api.callsTo('POST', `${ADMIN}/products/:id/presentations`)
        ).toHaveLength(0)
    })

    test('elimina desde el menú de la fila', async ({ page, api }) => {
        await page.goto('/catalog/products')
        await openMenu(page, 'Bisagra cazoleta 35mm')
        await page.getByRole('menuitem', { name: 'Eliminar' }).click()
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Eliminar' })
            .click()

        await expect(page.getByText('Producto eliminado')).toBeVisible()
        await expect(row(page, 'Bisagra cazoleta 35mm')).toHaveCount(0)
        expect(api.callsTo('DELETE', `${ADMIN}/products/:id`)).toHaveLength(1)
    })
})

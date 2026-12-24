import { test, expect } from '../support/test'
import { ADMIN, ok, paginated, type MockApi } from '../support/mockApi'
import { mockEmptyBackend } from '../fixtures/backend'
import { basePresentation, mockCatalog } from '../fixtures/catalog'
import { receivedItem, receivedOrder } from '../fixtures/purchasing'
import { buildSupplier } from '../fixtures/suppliers'
import { ROLE } from '@/constants/roles.constant'
import type { Customer } from '@/features/customers/model/types'
import type { PurchaseOrderStatus } from '@/features/purchases/model/types'
import type { Page } from '@playwright/test'

const customer: Customer = {
    id: 70,
    name: 'Ferretería El Maestro',
    taxId: '1790012345001',
    taxType: 1,
    isActive: true,
}

const mainNav = (page: Page) =>
    page.getByRole('navigation', { name: 'Navegación principal' })

/** Una fila en cada lista, para que sus botones existan si el rol los tiene */
const mockRows = (api: MockApi) => {
    mockEmptyBackend(api)
    const [product] = mockCatalog(api)
    api.get(`${ADMIN}/products/:id/presentations`, () =>
        ok([basePresentation(product)])
    )
    api.get(`${ADMIN}/customers`, ({ query }) => paginated([customer], query))
    api.get(`${ADMIN}/suppliers`, ({ query }) =>
        paginated([buildSupplier()], query)
    )
    api.get(`${ADMIN}/purchase-orders`, ({ query }) =>
        paginated([receivedOrder()], query)
    )
}

const mockOrder = (api: MockApi, status: PurchaseOrderStatus) => {
    api.get(`${ADMIN}/purchase-orders/:id`, () => ok(receivedOrder({ status })))
    api.get(`${ADMIN}/purchase-orders/:id/items`, () =>
        ok([receivedItem({ quantityReceived: 0 })])
    )
    api.get(`${ADMIN}/purchase-orders/:id/receipts`, () => ok([]))
}

// Crear, cambiar o borrar: ninguno es de un rol que solo consulta
const WRITE_BUTTON =
    /^(Editar|Eliminar|Activar|Desactivar|Nuev[oa]|Agregar|Enviar|Recibir|Cancelar|Devolver)\b/

test.describe('Cada rol ve solo lo que puede hacer (FQA-H-20)', () => {
    test.beforeEach(({ api }) => mockRows(api))

    const LISTS = [
        {
            path: '/catalog/categories',
            row: 'Tableros',
            create: 'Nueva Categoría',
        },
        {
            path: '/catalog/products',
            row: 'Tablero MDF 15mm',
            create: 'Nuevo Producto',
            reads: 'Ver Tablero MDF 15mm',
        },
        {
            path: '/catalog/units-of-measure',
            row: 'Metro',
            create: 'Nueva Unidad',
        },
        {
            path: '/customers',
            row: customer.name,
            create: 'Nuevo Cliente',
            reads: `Ver ${customer.name}`,
        },
        {
            path: '/suppliers',
            row: 'Maderas del Austro',
            create: 'Nuevo Proveedor',
            reads: 'Ver Maderas del Austro',
        },
        {
            path: '/purchase-orders',
            row: 'PO-2026-0001',
            create: 'Nueva Orden de Compra',
            reads: 'Ver detalle',
        },
    ]

    for (const { path, row, create, reads } of LISTS) {
        test(`Consulta lee ${path} sin botones para cambiar nada`, async ({
            page,
            signIn,
        }) => {
            await signIn({ role: ROLE.VIEWER, username: 'consulta' })
            await page.goto(path)

            await expect(page.getByText(row, { exact: true })).toBeVisible()
            await expect(
                page.getByRole('button', { name: WRITE_BUTTON })
            ).toHaveCount(0)
            if (reads) {
                await expect(
                    page.getByRole('button', { name: reads })
                ).toBeVisible()
            } else {
                await expect(
                    page.getByRole('columnheader', { name: 'Acciones' })
                ).toHaveCount(0)
            }
        })

        test(`Operador conserva los botones de ${path}`, async ({
            page,
            signIn,
        }) => {
            await signIn({ role: ROLE.OPERATOR, username: 'operador' })
            await page.goto(path)

            await expect(page.getByText(row, { exact: true })).toBeVisible()
            await expect(
                page.getByRole('button', { name: create })
            ).toBeVisible()
        })
    }

    test('Consulta abre el producto y sus presentaciones sin poder cambiarlos', async ({
        page,
        signIn,
    }) => {
        await signIn({ role: ROLE.VIEWER, username: 'consulta' })
        await page.goto('/catalog/products')
        await page
            .getByRole('button', { name: 'Acciones de Tablero MDF 15mm' })
            .click()
        await page
            .getByRole('menuitem', {
                name: 'Presentaciones y códigos de barras',
            })
            .click()

        const section = page.getByRole('region', {
            name: 'Presentaciones y códigos de barras',
        })
        await expect(section.getByText('(base)')).toBeVisible()
        await expect(page.getByLabel('SKU')).toBeDisabled()
        await expect(
            page.getByRole('button', { name: WRITE_BUTTON })
        ).toHaveCount(0)
        await expect(
            page.getByRole('button', { name: 'Guardar', exact: true })
        ).toHaveCount(0)
    })

    test('en una orden de compra, cada acción con su permiso', async ({
        page,
        api,
        signIn,
    }) => {
        // Operador prepara la orden; enviarla, recibirla o cancelarla no es suyo
        mockOrder(api, 'draft')
        await signIn({ role: ROLE.OPERATOR, username: 'operador' })
        await page.goto('/purchase-orders/1')

        const button = (name: string) =>
            page.getByRole('button', { name, exact: true })
        await expect(button('Agregar Item')).toBeVisible()
        // El de la orden y el de su ítem
        await expect(button('Editar')).toHaveCount(2)
        await expect(button('Eliminar')).toHaveCount(2)
        await expect(button('Enviar')).toHaveCount(0)
        await expect(button('Cancelar')).toHaveCount(0)

        mockOrder(api, 'sent')
        await page.reload()
        await expect(
            page.getByRole('heading', { name: 'Orden PO-2026-0001' })
        ).toBeVisible()
        await expect(button('Recibir Mercancía')).toHaveCount(0)
        await expect(button('Cancelar')).toHaveCount(0)
    })

    test('Gerente envía, recibe y cancela la orden de compra', async ({
        page,
        api,
        signIn,
    }) => {
        mockOrder(api, 'draft')
        await signIn({ role: ROLE.MANAGER, username: 'gerente' })
        await page.goto('/purchase-orders/1')
        await expect(
            page.getByRole('button', { name: 'Enviar', exact: true })
        ).toBeVisible()

        mockOrder(api, 'sent')
        await page.reload()
        await expect(
            page.getByRole('button', { name: 'Recibir Mercancía' })
        ).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Cancelar', exact: true })
        ).toBeVisible()
    })

    test('Consulta ve la orden de compra sin acciones', async ({
        page,
        api,
        signIn,
    }) => {
        mockOrder(api, 'draft')
        await signIn({ role: ROLE.VIEWER, username: 'consulta' })
        await page.goto('/purchase-orders/1')

        await expect(page.getByText('Items de la Orden (1)')).toBeVisible()
        await expect(
            page.getByRole('button', { name: WRITE_BUTTON })
        ).toHaveCount(0)
    })
})

test.describe('Inicio y menú del cajero', () => {
    test('el Inicio lleva a lo que usa, sin pedir el resumen (FQA-H-21)', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({
            role: ROLE.CASHIER,
            username: 'caja1',
            fullName: 'Ana Pérez',
        })
        await page.goto('/home')

        await expect(
            page.getByRole('heading', { name: 'Hola, Ana Pérez' })
        ).toBeVisible()
        const shortcuts = page.getByRole('navigation', { name: 'Accesos' })
        await expect(shortcuts.getByRole('link')).toHaveText([
            /Punto de venta/,
            /Ventas/,
            /Clientes/,
        ])
        expect(api.callsTo('GET', `${ADMIN}/dashboard`)).toEqual([])

        await shortcuts.getByRole('link', { name: /Clientes/ }).click()
        await expect(page).toHaveURL(/\/customers$/)
    })

    test('un grupo del menú sin nada que ver no muestra su título (FQA-H-22)', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ role: ROLE.CASHIER, username: 'caja1' })
        await page.goto('/home')

        const nav = mainNav(page)
        await expect(nav.getByRole('link', { name: 'Clientes' })).toBeVisible()
        await expect(
            nav.getByText('Configuración', { exact: true })
        ).toHaveCount(0)
    })

    test('quien sí ve algo de Configuración conserva el título', async ({
        page,
        api,
        signIn,
    }) => {
        mockEmptyBackend(api)
        await signIn({ role: ROLE.VIEWER, username: 'consulta' })
        await page.goto('/home')

        await expect(
            mainNav(page).getByText('Configuración', { exact: true })
        ).toBeVisible()
    })
})

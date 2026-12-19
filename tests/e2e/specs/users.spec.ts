import { test, expect } from '../support/test'
import { mockEmptyBackend } from '../fixtures/backend'
import { buildBranch, mockOrganization } from '../fixtures/organization'
import {
    ADMIN,
    apiError,
    ok,
    paginated,
    type MockApi,
} from '../support/mockApi'
import { ROLE } from '@/constants/roles.constant'
import type { AdminUserResponse } from '@/@types/auth'
import type { Page } from '@playwright/test'

// Configuración → Usuarios: una acción a la vista y el resto en el menú
// «⋯» de cada fila, con las que tienen consecuencias confirmadas (FQA-H-19).

const cashier: AdminUserResponse = {
    id: 2,
    username: 'caja1',
    email: 'caja1@eltornillo.ec',
    fullName: 'Ana Cajera',
    role: ROLE.CASHIER,
    isActive: true,
    mustChangePassword: false,
    twoFactorEnabled: false,
    lastLoginAt: null,
    createdAt: '2026-01-10T10:00:00.000Z',
}

const mockUsers = (api: MockApi, users: () => AdminUserResponse[]) => {
    mockEmptyBackend(api)
    api.get(`${ADMIN}/users`, ({ query }) => paginated(users(), query))
}

const openMenu = async (page: Page, username = 'caja1') => {
    await page.getByRole('button', { name: `Acciones de ${username}` }).click()
    return page.getByRole('menu')
}

test.describe('Acciones de un usuario', () => {
    test('el menú las ofrece todas sin recortarse en la tabla', async ({
        page,
        api,
        signIn,
    }) => {
        mockUsers(api, () => [cashier])
        await signIn()
        await page.goto('/settings/users')

        const row = page.getByRole('row').filter({ hasText: 'Ana Cajera' })
        await expect(row).toContainText('Cajero')
        const menu = await openMenu(page)

        await expect(menu.getByRole('menuitem')).toHaveText([
            'Editar nombre',
            'Cambiar rol',
            'Sucursales',
            'Restablecer contraseña',
            /Restablecer verificación en dos pasos\s*No la tiene activa/,
            'Cerrar sesiones',
            'Desactivar',
        ])
        await expect(
            menu.getByRole('menuitem', { name: /dos pasos/ })
        ).toHaveAttribute('aria-disabled', 'true')
        // Con una sola fila el menú es más alto que la tabla
        const box = await menu.boundingBox()
        const viewport = page.viewportSize()!
        expect(box!.y).toBeGreaterThanOrEqual(0)
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height)
        await menu
            .getByRole('menuitem', { name: 'Desactivar' })
            .click({ trial: true })
    })

    test('se maneja con el teclado y devuelve el foco', async ({
        page,
        api,
        signIn,
    }) => {
        mockUsers(api, () => [cashier])
        await signIn()
        await page.goto('/settings/users')

        const trigger = page.getByRole('button', { name: 'Acciones de caja1' })
        await trigger.focus()
        await page.keyboard.press('Enter')
        const item = (name: string) => page.getByRole('menuitem', { name })
        await expect(item('Editar nombre')).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(item('Cambiar rol')).toBeFocused()
        await page.keyboard.press('End')
        await expect(item('Desactivar')).toBeFocused()

        await page.keyboard.press('Escape')
        await expect(page.getByRole('menu')).toHaveCount(0)
        await expect(trigger).toBeFocused()

        // Al cerrar el diálogo que abrió el menú, el foco vuelve a la fila
        await page.keyboard.press('Enter')
        await expect(item('Editar nombre')).toBeFocused()
        await page.keyboard.press('Enter')
        const dialog = page.getByRole('dialog', { name: 'Nombre de caja1' })
        await expect(dialog).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
        await expect(trigger).toBeFocused()
    })

    test('cambia el rol solo después de confirmarlo', async ({
        page,
        api,
        signIn,
    }) => {
        let user = cashier
        mockUsers(api, () => [user])
        await signIn()
        api.put(`${ADMIN}/users/:id/role`, ({ body }) => {
            user = { ...user, role: (body as AdminUserResponse).role }
            return ok(user)
        })
        await page.goto('/settings/users')

        const menu = await openMenu(page)
        await menu.getByRole('menuitem', { name: 'Cambiar rol' }).click()
        const dialog = page.getByRole('dialog', { name: 'Rol de Ana Cajera' })
        await expect(
            dialog.getByRole('radio', { name: 'Cajero' })
        ).toBeChecked()
        await expect(dialog).toContainText('se cierran sus sesiones')
        await dialog.getByText('Operador', { exact: true }).click()

        // Elegir no cambia nada: falta guardar
        expect(api.callsTo('PUT', `${ADMIN}/users/2/role`)).toHaveLength(0)
        await dialog.getByRole('button', { name: 'Guardar' }).click()

        await expect(page.getByText('Rol actualizado')).toBeVisible()
        await expect(dialog).toBeHidden()
        await expect(
            page.getByRole('row').filter({ hasText: 'Ana Cajera' })
        ).toContainText('Operador')
        expect(api.callsTo('PUT', `${ADMIN}/users/2/role`)[0].body).toEqual({
            role: ROLE.OPERATOR,
        })
    })

    test('explica por qué no se le quita el rol al último administrador', async ({
        page,
        api,
        signIn,
    }) => {
        mockUsers(api, () => [{ ...cashier, role: ROLE.ADMIN }])
        await signIn()
        api.put(`${ADMIN}/users/:id/role`, () =>
            apiError(409, 'LAST_ADMIN', 'the tenant needs an active admin')
        )
        await page.goto('/settings/users')

        const menu = await openMenu(page)
        await menu.getByRole('menuitem', { name: 'Cambiar rol' }).click()
        const dialog = page.getByRole('dialog', { name: 'Rol de Ana Cajera' })
        await dialog.getByText('Consulta', { exact: true }).click()
        await dialog.getByRole('button', { name: 'Guardar' }).click()

        await expect(
            page.getByText('Debe quedar al menos un administrador activo')
        ).toBeVisible()
        await expect(dialog).toBeVisible()
    })

    test('un usuario inactivo muestra «Activar» y no «Desactivar»', async ({
        page,
        api,
        signIn,
    }) => {
        let user = { ...cashier, isActive: false }
        mockUsers(api, () => [user])
        await signIn()
        api.post(`${ADMIN}/users/:id/activate`, () => {
            user = { ...user, isActive: true }
            return ok(user)
        })
        await page.goto('/settings/users')

        const menu = await openMenu(page)
        await expect(
            menu.getByRole('menuitem', { name: 'Cambiar rol' })
        ).toBeVisible()
        await expect(
            menu.getByRole('menuitem', { name: 'Desactivar' })
        ).toHaveCount(0)
        await page.keyboard.press('Escape')

        await page.getByRole('button', { name: 'Activar' }).click()

        await expect(page.getByText('Usuario activado')).toBeVisible()
        await expect(
            page.getByRole('button', { name: 'Editar caja1' })
        ).toBeVisible()
    })

    test('lo limita a una sucursal', async ({ page, api, signIn }) => {
        mockUsers(api, () => [cashier])
        await signIn()
        mockOrganization(api, {
            branches: [
                buildBranch(),
                buildBranch({
                    id: 2,
                    establishmentCode: '002',
                    name: 'Norte',
                    isMain: false,
                }),
            ],
        })
        api.get(`${ADMIN}/users/:id/branches`, ({ params }) =>
            ok({ userId: Number(params.id), branchIds: [] })
        )
        api.put(`${ADMIN}/users/:id/branches`, ({ params, body }) =>
            ok({ userId: Number(params.id), ...(body as object) })
        )

        await page.goto('/settings/users')
        const menu = await openMenu(page)
        await menu.getByRole('menuitem', { name: 'Sucursales' }).click()
        const dialog = page.getByRole('dialog', {
            name: 'Sucursales de Ana Cajera',
        })
        const all = dialog.getByRole('switch', { name: /Todas las sucursales/ })
        await expect(all).toBeChecked()

        await dialog.getByText('Todas las sucursales').click()
        await expect(all).not.toBeChecked()
        // Sin ninguna elegida no se guarda
        await dialog.getByRole('button', { name: 'Guardar' }).click()
        await expect(dialog.getByRole('alert')).toHaveText(
            'Elige al menos una sucursal'
        )

        await dialog.getByRole('checkbox', { name: '002 · Norte' }).check()
        await dialog.getByRole('button', { name: 'Guardar' }).click()

        await expect(dialog).toBeHidden()
        const [update] = api.callsTo('PUT', `${ADMIN}/users/2/branches`)
        expect(update.body).toEqual({ branchIds: [2] })
    })

    // S9.5: quien perdió el teléfono y sus códigos de recuperación
    test('restablece su verificación en dos pasos', async ({
        page,
        api,
        signIn,
    }) => {
        let user: AdminUserResponse = { ...cashier, twoFactorEnabled: true }
        mockUsers(api, () => [user])
        await signIn()
        api.post(`${ADMIN}/users/:id/reset-two-factor`, () => {
            user = { ...user, twoFactorEnabled: false }
            return ok(user)
        })

        await page.goto('/settings/users')
        const badge = page.getByText('Dos pasos', { exact: true })
        await expect(badge).toBeVisible()
        const menu = await openMenu(page)
        await menu
            .getByRole('menuitem', {
                name: 'Restablecer verificación en dos pasos',
            })
            .click()
        const dialog = page.getByRole('dialog')
        // A un rol que no la exige nadie se la vuelve a pedir (FQA-H-26)
        await expect(dialog).toContainText(
            'podrá entrar solo con su contraseña'
        )
        await dialog.getByRole('button', { name: 'Restablecer' }).click()

        await expect(page.getByText('Verificación restablecida')).toBeVisible()
        await expect(
            page.getByText('Sus sesiones se cerraron. Pídele que la active')
        ).toBeVisible()
        await expect(badge).toHaveCount(0)
        expect(
            api.callsTo('POST', `${ADMIN}/users/2/reset-two-factor`)
        ).toHaveLength(1)
    })
})

test.describe('Nuevo usuario', () => {
    test('genera una contraseña y la deja a la vista', async ({
        page,
        api,
        signIn,
    }) => {
        let users: AdminUserResponse[] = []
        mockUsers(api, () => users)
        await signIn()
        api.post(`${ADMIN}/users`, () => {
            users = [cashier]
            return ok(cashier)
        })
        await page.goto('/settings/users')

        await page.getByRole('button', { name: 'Nuevo usuario' }).click()
        const dialog = page.getByRole('dialog')
        const password = dialog.getByLabel('Contraseña', { exact: true })
        await expect(password).toHaveAttribute('type', 'password')

        // Escrita a mano se puede revisar antes de crear (FQA-H-18)
        await password.fill('Granos-de-Cafe-2026')
        await dialog.getByRole('button', { name: 'Mostrar contraseña' }).click()
        await expect(password).toHaveAttribute('type', 'text')
        await dialog.getByRole('button', { name: 'Ocultar contraseña' }).click()

        await dialog.getByRole('button', { name: 'Generar' }).click()
        await expect(password).toHaveAttribute('type', 'text')
        const generated = await password.inputValue()
        expect(generated).toHaveLength(12)

        await dialog.getByLabel('Usuario', { exact: true }).fill('caja1')
        await dialog.getByLabel('Email').fill('caja1@eltornillo.ec')
        await dialog.getByRole('button', { name: 'Crear' }).click()

        await expect(page.getByText('Usuario creado')).toBeVisible()
        expect(api.callsTo('POST', `${ADMIN}/users`)[0].body).toMatchObject({
            username: 'caja1',
            password: generated,
        })
    })
})

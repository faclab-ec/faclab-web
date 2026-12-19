import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { CompanyConfig } from '../../model/types'
import CompanyConfigPage from '../CompanyConfigPage'

const { config, save } = vi.hoisted(() => ({
    config: {
        taxId: '0190000000001',
        name: 'Ferretería El Tornillo S.A.',
        tradeName: 'El Tornillo',
        mainAddress: 'Av. Loja 1-23, Cuenca',
        specialTaxpayerResolution: null,
        withholdingAgentResolution: null,
        rimpeRegime: null,
        accountingRequired: false,
        environment: 1,
        emissionType: 1,
        signingCertId: null,
        email: null,
        hasLogo: false,
        updatedAt: '2026-01-15T15:00:00.000Z',
    } as CompanyConfig,
    save: vi.fn(),
}))

vi.mock('../../hooks/useInvoicing', async (original) => ({
    ...(await original<typeof import('../../hooks/useInvoicing')>()),
    useCompanyConfig: () => ({ data: config, isLoading: false }),
    useCertificates: () => ({ data: [] }),
    useInvoicingStatus: () => ({ data: undefined }),
    useUpdateCompanyConfig: () => ({ mutateAsync: save }),
}))

describe('CompanyConfigPage', () => {
    beforeEach(() => save.mockReset())

    // vitest compila con React Compiler, como la versión de producción; el
    // servidor de desarrollo, que usan las pruebas de navegador, no lo muestra
    it('guarda lo que se escribe en un perfil que ya existe', async () => {
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <CompanyConfigPage />
                </MemoryRouter>
            </QueryClientProvider>
        )

        fireEvent.input(screen.getByLabelText(/Correo de respuesta/), {
            target: { value: 'ventas@eltornillo.ec' },
        })
        fireEvent.input(screen.getByLabelText(/Nombre Comercial/), {
            target: { value: 'Tornillo Centro' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }))

        await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
        expect(save.mock.calls[0][0]).toMatchObject({
            email: 'ventas@eltornillo.ec',
            tradeName: 'Tornillo Centro',
            mainAddress: 'Av. Loja 1-23, Cuenca',
        })
    })
})

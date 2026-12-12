import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InvoicingStatus } from '@features/invoicing'
import VerificationPanel from '../VerificationPanel'
import type { TestInvoice } from '../../model/types'

const testInvoice = vi.hoisted(() => ({
    current: undefined as TestInvoice | undefined,
    refetch: vi.fn(),
}))
const retry = vi.hoisted(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
}))

vi.mock('../../hooks/useOnboarding', () => ({
    useTestInvoice: () => ({
        data: testInvoice.current,
        refetch: testInvoice.refetch,
    }),
    useSubmitTestInvoice: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@features/invoicing', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@features/invoicing')>()),
    useRetryInvoice: () => retry,
}))

vi.mock('@shared/ui/notify', () => ({
    notifyError: vi.fn(),
    notifyWarning: vi.fn(),
}))

const READY: InvoicingStatus = {
    ready: true,
    environment: 1,
    certificate: null,
    issues: [],
    pendingInvoices: 0,
    invoicesWithIssues: 0,
}

const ID = '7f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f'

const processing = (overrides: Partial<TestInvoice> = {}): TestInvoice => ({
    status: 'PROCESSING',
    id: ID,
    number: '001-001-000000509',
    authorizedAt: null,
    reason: 'connect ETIMEDOUT',
    issueCode: null,
    attempts: 0,
    nextAttemptAt: null,
    ...overrides,
})

describe('VerificationPanel', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        testInvoice.current = undefined
    })

    it('lists what is missing in Spanish, not the English text of invoicing', () => {
        render(
            <VerificationPanel
                blocked={false}
                invoicing={{
                    ...READY,
                    ready: false,
                    issues: [
                        {
                            code: 'CERTIFICATE_NOT_SELECTED',
                            severity: 'error',
                            message:
                                'No signing certificate is selected in the config',
                        },
                    ],
                }}
            />
        )

        expect(
            screen.getByText('No hay un certificado de firma seleccionado')
        ).toBeInTheDocument()
        expect(screen.queryByText(/No signing certificate/)).toBeNull()
    })

    it('says why a test invoice is held, when it is tried again, and retries it', async () => {
        const user = userEvent.setup()
        testInvoice.current = processing({
            issueCode: 'SRI_UNAVAILABLE',
            attempts: 2,
            nextAttemptAt: '2026-12-11T22:51:00Z',
        })
        retry.mutateAsync.mockResolvedValue({ issue: null })
        render(<VerificationPanel blocked={false} invoicing={READY} />)

        expect(
            screen.getByText(
                /El último intento no se pudo completar: El SRI no respondió\. Se reintenta sola a las/
            )
        ).toBeInTheDocument()
        expect(screen.getByText(ID)).toBeInTheDocument()
        expect(screen.queryByText('connect ETIMEDOUT')).toBeNull()

        await user.click(
            screen.getByRole('button', { name: 'Reintentar ahora' })
        )

        expect(retry.mutateAsync).toHaveBeenCalledWith(ID)
        expect(testInvoice.refetch).toHaveBeenCalled()
    })

    it('says it resumes by itself once the profile or the certificate is fixed', () => {
        testInvoice.current = processing({
            issueCode: 'CERTIFICATE_EXPIRED',
            attempts: 1,
        })
        render(<VerificationPanel blocked={false} invoicing={READY} />)

        expect(
            screen.getByText(
                /El certificado de firma está vencido\. Se retoma sola cuando se corrija/
            )
        ).toBeInTheDocument()
    })

    it('says it is no longer retried by itself after the automatic limit', () => {
        testInvoice.current = processing({
            issueCode: 'UNEXPECTED_ERROR',
            attempts: 10,
        })
        render(<VerificationPanel blocked={false} invoicing={READY} />)

        expect(screen.getByText(/Ya no se reintenta sola/)).toBeInTheDocument()
    })

    it('shows no warning while the test invoice goes through without trouble', () => {
        testInvoice.current = processing({ reason: null })
        render(<VerificationPanel blocked={false} invoicing={READY} />)

        expect(screen.getByText(/En proceso en el SRI/)).toBeInTheDocument()
        expect(
            screen.queryByRole('button', { name: 'Reintentar ahora' })
        ).toBeNull()
    })
})

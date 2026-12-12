import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/utils/errors/ApiError'
import { notifyError, notifyInfo, notifySuccess } from '@shared/ui/notify'
import UploadCertificateDialog from '../UploadCertificateDialog'
import { useCertificateActions } from '../../hooks/useCertificateActions'
import type { Certificate } from '../../model/types'

const upload = vi.hoisted(() => vi.fn())

const IN_USE: Certificate = {
    id: 'cert-1',
    taxIds: ['0190000000001'],
    serialNumber: '01',
    subject: 'CN=Ferretería de prueba',
    issuer: 'CN=Entidad de prueba',
    validFrom: '2025-12-20T00:00:00.000Z',
    validTo: '2026-12-20T12:00:00.000Z',
    fileName: 'actual.p12',
    uploadedAt: '2025-12-20T00:00:00.000Z',
}

vi.mock('../../hooks/useInvoicing', () => ({
    useUploadCertificate: () => ({ mutateAsync: upload }),
    useDeleteCertificate: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCompanyConfig: () => ({ data: { signingCertId: 'cert-1' } }),
    useCertificates: () => ({ data: [IN_USE] }),
}))

vi.mock('@shared/ui/notify', () => ({
    notifySuccess: vi.fn(),
    notifyInfo: vi.fn(),
    notifyError: vi.fn(),
}))

const Harness = ({
    onUploadedNotInUse,
}: {
    onUploadedNotInUse?: () => string
}) => {
    const actions = useCertificateActions({ onUploadedNotInUse })
    return (
        <>
            <button type="button" onClick={actions.openUpload}>
                Abrir
            </button>
            <UploadCertificateDialog
                isOpen={actions.isUploadDialogOpen}
                form={actions.form}
                fileInputRef={actions.fileInputRef}
                watchedFile={actions.watchedFile}
                ruc="0190000000001"
                onClose={actions.handleUploadClose}
                onSubmit={actions.onUploadSubmit}
            />
        </>
    )
}

const p12 = () =>
    new File([new Uint8Array([0x30, 0x82])], 'firma.p12', {
        type: 'application/x-pkcs12',
    })

const fillAndSubmit = async (
    user: ReturnType<typeof userEvent.setup>,
    password = 'clave-del-certificado'
) => {
    await user.upload(screen.getByLabelText('Archivo del certificado'), p12())
    await user.type(
        screen.getByLabelText('Contraseña del certificado'),
        password
    )
    await user.click(screen.getByRole('button', { name: 'Subir' }))
}

const refused = (code: string, message: string, status = 422) =>
    new ApiError({ code, message, status })

describe('UploadCertificateDialog', () => {
    beforeEach(() => vi.clearAllMocks())

    it('says whose certificate it takes, with a clear file button and the password of the certificate', async () => {
        const user = userEvent.setup()
        render(<Harness />)
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        expect(screen.getByText(/RUC 0190000000001/)).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Elegir archivo .p12' })
        ).toBeInTheDocument()
        expect(
            screen.getByLabelText('Contraseña del certificado')
        ).toHaveAttribute('autocomplete', 'new-password')
        expect(
            screen.getByText(/no es tu contraseña de Faclab/)
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Mostrar contraseña' })
        ).toBeInTheDocument()

        await user.upload(
            screen.getByLabelText('Archivo del certificado'),
            p12()
        )

        expect(screen.getByText('firma.p12')).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Cambiar' })
        ).toBeInTheDocument()
    })

    it('puts a wrong password under the password and keeps the dialog open', async () => {
        const user = userEvent.setup()
        upload.mockRejectedValue(
            refused(
                'CERTIFICATE_PASSWORD_INVALID',
                "The password doesn't open the certificate"
            )
        )
        render(<Harness />)
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        await fillAndSubmit(user, 'equivocada')

        expect(
            await screen.findByText(/La contraseña no abre el certificado/)
        ).toBeInTheDocument()
        expect(screen.getByLabelText('Contraseña del certificado')).toHaveValue(
            'equivocada'
        )
        expect(notifyError).not.toHaveBeenCalled()
    })

    it('puts a file that is not a certificate under the file', async () => {
        const user = userEvent.setup()
        upload.mockRejectedValue(
            refused(
                'CERTIFICATE_FILE_INVALID',
                'The file is not a valid .p12 certificate with its private key'
            )
        )
        render(<Harness />)
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        await fillAndSubmit(user)

        expect(
            await screen.findByText(
                'El archivo no es un certificado .p12 válido con su clave privada.'
            )
        ).toBeInTheDocument()
        expect(screen.getByText('firma.p12')).toBeInTheDocument()
        expect(notifyError).not.toHaveBeenCalled()
    })

    it('leaves any other error to a notification', async () => {
        const user = userEvent.setup()
        const error = refused('INTERNAL_ERROR', 'Internal server error', 500)
        upload.mockRejectedValue(error)
        render(<Harness />)
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        await fillAndSubmit(user)

        expect(notifyError).toHaveBeenCalledWith(
            error,
            'Error al subir el certificado',
            expect.anything()
        )
    })

    it('says the certificate is in use when the company had none in force', async () => {
        const user = userEvent.setup()
        upload.mockResolvedValue({ ...IN_USE, id: 'cert-2', selected: true })
        render(<Harness />)
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        await fillAndSubmit(user)

        expect(notifySuccess).toHaveBeenCalledWith(
            'Certificado subido',
            'Quedó en uso para firmar las facturas.'
        )
        // Se cierra con su animación
        await waitFor(() =>
            expect(
                screen.queryByLabelText('Contraseña del certificado')
            ).toBeNull()
        )
    })

    it('says which certificate still signs, and what to do, when another one is in force', async () => {
        const user = userEvent.setup()
        upload.mockResolvedValue({ ...IN_USE, id: 'cert-2', selected: false })
        render(
            <Harness
                onUploadedNotInUse={() =>
                    'El nuevo quedó elegido aquí: guarda el perfil para usarlo.'
                }
            />
        )
        await user.click(screen.getByRole('button', { name: 'Abrir' }))

        await fillAndSubmit(user)

        expect(notifyInfo).toHaveBeenCalledWith(
            'Certificado subido',
            expect.stringMatching(
                /sigue firmando con el certificado que vence el .+ El nuevo quedó elegido aquí/
            )
        )
    })
})

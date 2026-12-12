import { useState, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { formatDate } from '@shared/lib/format'
import { notifySuccess, notifyError, notifyInfo } from '@shared/ui/notify'
import { isApiError } from '@/utils/errors/ApiError'
import type { Certificate, UploadedCertificate } from '../model/types'
import { INVOICING_ERROR_MESSAGES } from '../model/errors'
import {
    certificateUploadSchema,
    type CertificateUploadFormValues,
} from '../model/schemas'
import {
    useCertificates,
    useCompanyConfig,
    useUploadCertificate,
    useDeleteCertificate,
} from './useInvoicing'

interface DeleteDialogState {
    open: boolean
    cert: Certificate | null
}

// Lo que facturación rechaza del archivo o de la contraseña va sobre su campo
// del diálogo, que sigue abierto para corregirlo (QA FQA-H-11)
const UPLOAD_FIELD_ERRORS: Record<string, keyof CertificateUploadFormValues> = {
    CERTIFICATE_PASSWORD_INVALID: 'password',
    CERTIFICATE_FILE_INVALID: 'file',
    CERTIFICATE_FILE_TYPE_INVALID: 'file',
    CERTIFICATE_FILE_TOO_LARGE: 'file',
    CERTIFICATE_FILE_REQUIRED: 'file',
    CERTIFICATE_EXPIRED: 'file',
    CERTIFICATE_RUC_MISMATCH: 'file',
    CERTIFICATE_RUC_UNKNOWN: 'file',
}

interface CertificateActionsOptions {
    /**
     * Qué hacer cuando el certificado subido no quedó en uso porque la empresa
     * tiene otro vigente; sin esto, el aviso manda a elegirlo en el Perfil fiscal
     */
    onUploadedNotInUse?: (certificate: UploadedCertificate) => string
}

export function useCertificateActions(options: CertificateActionsOptions = {}) {
    const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)
    const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({
        open: false,
        cert: null,
    })
    const fileInputRef = useRef<HTMLInputElement>(null)

    const uploadCertificate = useUploadCertificate()
    const deleteCertificate = useDeleteCertificate()
    const { data: config } = useCompanyConfig()
    const { data: certificates = [] } = useCertificates()

    const form = useForm<CertificateUploadFormValues>({
        resolver: zodResolver(certificateUploadSchema),
        defaultValues: { password: '' },
    })
    const {
        reset,
        control,
        setError,
        formState: { isSubmitting },
    } = form

    const watchedFile = useWatch({ control, name: 'file' })

    const openUpload = () => setIsUploadDialogOpen(true)

    const closeUploadForm = () => {
        setIsUploadDialogOpen(false)
        reset()
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handleUploadClose = () => {
        if (isSubmitting) return
        closeUploadForm()
    }

    // El certificado con el que la empresa firma ahora (antes de recargar)
    const inUse = certificates.find((cert) => cert.id === config?.signingCertId)

    const onUploadSubmit = async (values: CertificateUploadFormValues) => {
        try {
            const uploaded = await uploadCertificate.mutateAsync(values)
            closeUploadForm()
            // QA FQA-H-12: si la empresa no tenía uno vigente, ya firma con este.
            // Sin `selected` (una facturación anterior) no se sabe
            if (uploaded.selected !== false) {
                notifySuccess(
                    'Certificado subido',
                    uploaded.selected
                        ? 'Quedó en uso para firmar las facturas.'
                        : 'El certificado se subió correctamente.'
                )
                return
            }
            const current = inUse
                ? `La empresa sigue firmando con el certificado que vence el ${formatDate(
                      inUse.validTo
                  )}.`
                : 'La empresa sigue firmando con el certificado que eligió en el Perfil fiscal.'
            const next =
                options.onUploadedNotInUse?.(uploaded) ??
                'Para usar el nuevo, elígelo en el Perfil fiscal y guarda.'
            notifyInfo('Certificado subido', `${current} ${next}`)
        } catch (error: unknown) {
            const field = isApiError(error)
                ? UPLOAD_FIELD_ERRORS[error.code]
                : undefined
            if (isApiError(error) && field) {
                setError(field, {
                    message:
                        INVOICING_ERROR_MESSAGES[error.code] ?? error.message,
                })
                return
            }
            notifyError(error, 'Error al subir el certificado', {
                messages: INVOICING_ERROR_MESSAGES,
            })
        }
    }

    const openDelete = (cert: Certificate) =>
        setDeleteDialog({ open: true, cert })
    const closeDelete = () => setDeleteDialog({ open: false, cert: null })

    const handleDeleteConfirm = async () => {
        if (!deleteDialog.cert) return
        try {
            await deleteCertificate.mutateAsync(deleteDialog.cert.id)
            notifySuccess(
                'Certificado eliminado',
                'El certificado se eliminó correctamente'
            )
            closeDelete()
        } catch (error: unknown) {
            notifyError(error, 'Error al eliminar el certificado', {
                messages: INVOICING_ERROR_MESSAGES,
            })
        }
    }

    return {
        form,
        fileInputRef,
        watchedFile,
        isUploadDialogOpen,
        openUpload,
        handleUploadClose,
        onUploadSubmit,
        deleteDialog,
        openDelete,
        closeDelete,
        handleDeleteConfirm,
        deleteCertificate,
    }
}

import { type RefObject } from 'react'
import type { SubmitHandler, UseFormReturn } from 'react-hook-form'
import { HiOutlineDocumentText, HiOutlinePaperClip } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import { FormItem } from '@/components/ui/Form'
import PasswordInput from '@/components/shared/PasswordInput'
import type { CertificateUploadFormValues } from '../model/schemas'

const FILE_INPUT_ID = 'certificate-file'

interface UploadCertificateDialogProps {
    isOpen: boolean
    form: UseFormReturn<CertificateUploadFormValues>
    fileInputRef: RefObject<HTMLInputElement | null>
    watchedFile: File | undefined
    // El RUC del perfil fiscal: el certificado tiene que ser de él
    ruc?: string
    onClose: () => void
    onSubmit: SubmitHandler<CertificateUploadFormValues>
}

/**
 * Sube el .p12 de la empresa: un botón claro para elegir el archivo y la
 * contraseña del certificado, que no es la de Faclab (QA FQA-H-13)
 */
const UploadCertificateDialog = ({
    isOpen,
    form,
    fileInputRef,
    watchedFile,
    ruc,
    onClose,
    onSubmit,
}: UploadCertificateDialogProps) => {
    const {
        register,
        setValue,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = form

    const chooseFile = () => fileInputRef.current?.click()

    return (
        <Dialog
            isOpen={isOpen}
            shouldCloseOnEsc={!isSubmitting}
            shouldCloseOnOverlayClick={!isSubmitting}
            onClose={onClose}
            onRequestClose={onClose}
        >
            <div className="flex flex-col h-full justify-between">
                <h5 className="mb-2">Subir certificado de firma</h5>
                <p className="mb-4 text-sm text-gray-500">
                    El archivo de firma electrónica de la empresa
                    {ruc ? ` (RUC ${ruc})` : ''}: el .p12 que entrega la entidad
                    certificadora.
                </p>
                <form
                    className="flex-1"
                    onSubmit={(e) => {
                        void handleSubmit(onSubmit)(e)
                    }}
                >
                    <div className="space-y-4">
                        <FormItem
                            asterisk
                            htmlFor={FILE_INPUT_ID}
                            label="Archivo del certificado"
                            invalid={!!errors.file}
                            errorMessage={errors.file?.message}
                        >
                            <input
                                ref={fileInputRef}
                                id={FILE_INPUT_ID}
                                type="file"
                                accept=".p12"
                                className="hidden"
                                disabled={isSubmitting}
                                onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (!file) return
                                    setValue('file', file, {
                                        shouldValidate: true,
                                    })
                                }}
                            />
                            {watchedFile ? (
                                <div className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-600">
                                    <HiOutlineDocumentText className="shrink-0 text-xl text-gray-500" />
                                    <span className="flex-1 truncate text-sm">
                                        {watchedFile.name}
                                    </span>
                                    <Button
                                        type="button"
                                        size="xs"
                                        disabled={isSubmitting}
                                        onClick={chooseFile}
                                    >
                                        Cambiar
                                    </Button>
                                </div>
                            ) : (
                                <Button
                                    block
                                    type="button"
                                    icon={<HiOutlinePaperClip />}
                                    disabled={isSubmitting}
                                    onClick={chooseFile}
                                >
                                    Elegir archivo .p12
                                </Button>
                            )}
                        </FormItem>
                        <FormItem
                            asterisk
                            label="Contraseña del certificado"
                            invalid={!!errors.password}
                            errorMessage={errors.password?.message}
                        >
                            <PasswordInput
                                // No es la de Faclab: que el navegador no
                                // ofrezca ni llene la del inicio de sesión
                                autoComplete="new-password"
                                disabled={isSubmitting}
                                invalid={!!errors.password}
                                {...register('password')}
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                La que te dio la entidad certificadora junto con
                                el archivo; no es tu contraseña de Faclab.
                            </p>
                        </FormItem>
                    </div>
                    <div className="flex justify-end gap-2 mt-6">
                        <Button
                            type="button"
                            variant="plain"
                            disabled={isSubmitting}
                            onClick={onClose}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            variant="solid"
                            loading={isSubmitting}
                            disabled={!watchedFile}
                        >
                            Subir
                        </Button>
                    </div>
                </form>
            </div>
        </Dialog>
    )
}

export default UploadCertificateDialog

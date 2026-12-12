import type { Control, FieldErrors } from 'react-hook-form'
import { HiOutlineUpload } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import { FormItem } from '@/components/ui/Form'
import { ControlledSelect } from '@/components/ui/Form/controlled'
import type { CompanyConfigFormValues } from '../model/schemas'
import type { Certificate } from '../model/types'

type CertOption = { value: string | null | undefined; label: string }

interface CertificateSectionProps {
    errors: FieldErrors<CompanyConfigFormValues>
    control: Control<CompanyConfigFormValues>
    isSubmitting: boolean
    certificates: Certificate[]
    onUpload: () => void
    // Por qué no se puede subir ahora (sin perfil guardado, cambios sin
    // guardar); null si se puede
    uploadBlockedReason: string | null
}

/**
 * El certificado con el que firma la empresa, y su subida desde aquí mismo:
 * sin ir y volver a Certificados Digitales (QA FQA-H-12)
 */
const CertificateSection = ({
    errors,
    control,
    isSubmitting,
    certificates,
    onUpload,
    uploadBlockedReason,
}: CertificateSectionProps) => {
    const certOptions: CertOption[] = [
        { value: null, label: '— Sin certificado —' },
        ...certificates.map((cert) => ({
            value: cert.id,
            label: `${cert.fileName} (${new Date(
                cert.validTo
            ).toLocaleDateString('es-EC')})`,
        })),
    ]

    return (
        <section>
            <h5 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wide">
                Certificado de Firma
            </h5>
            <div className="max-w-md">
                <FormItem
                    label="Certificado Digital (.p12)"
                    invalid={!!errors.signingCertId}
                    errorMessage={errors.signingCertId?.message}
                >
                    <ControlledSelect<
                        CompanyConfigFormValues,
                        'signingCertId',
                        CertOption
                    >
                        name="signingCertId"
                        control={control}
                        options={certOptions}
                        isDisabled={isSubmitting}
                        placeholder="— Sin certificado —"
                    />
                </FormItem>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Button
                        type="button"
                        size="sm"
                        icon={<HiOutlineUpload />}
                        disabled={isSubmitting || !!uploadBlockedReason}
                        onClick={onUpload}
                    >
                        Subir certificado
                    </Button>
                    <span className="text-xs text-gray-500">
                        {uploadBlockedReason ??
                            (certificates.length === 0
                                ? 'La empresa todavía no tiene certificados: sube su .p12.'
                                : 'Si la empresa no tiene uno vigente, el que subas queda en uso.')}
                    </span>
                </div>
            </div>
        </section>
    )
}

export default CertificateSection

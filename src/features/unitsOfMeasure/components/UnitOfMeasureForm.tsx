import Input from '@/components/ui/Input'
import { FormItem, FormContainer } from '@/components/ui/Form'
import { makeNumberRegister } from '@/components/ui/Form/utils'
import { ControlledSwitcher } from '@/components/ui/Form/controlled'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
    unitOfMeasureSchema,
    type UnitOfMeasureFormValues,
} from '../model/unitOfMeasure.schema'
import type { UnitOfMeasure } from '../model/types'
import {
    UNIT_OF_MEASURE_ERROR_MESSAGES,
    UNIT_OF_MEASURE_FIELD_ERRORS,
} from '../model/errors'
import { useFieldErrors } from '@shared/lib/fieldErrors'
import { notifyError } from '@shared/ui/notify'

interface UnitOfMeasureFormProps {
    formId: string
    unitOfMeasure: UnitOfMeasure | null
    isSubmitting?: boolean
    /** Rechaza si no se guardó: un símbolo repetido queda sobre su campo */
    onSubmit: (data: UnitOfMeasureFormValues) => Promise<void>
}

const emptyValues: UnitOfMeasureFormValues = {
    name: '',
    symbol: '',
    description: '',
    isActive: true,
    decimals: 0,
}

export const UnitOfMeasureForm = ({
    formId,
    unitOfMeasure,
    isSubmitting = false,
    onSubmit,
}: UnitOfMeasureFormProps) => {
    const defaultValues: UnitOfMeasureFormValues = unitOfMeasure
        ? {
              name: unitOfMeasure.name,
              symbol: unitOfMeasure.symbol,
              description: unitOfMeasure.description ?? '',
              isActive: unitOfMeasure.isActive,
              decimals: unitOfMeasure.decimals,
          }
        : emptyValues

    const {
        register,
        handleSubmit,
        control,
        setError,
        setFocus,
        formState: { errors },
    } = useForm<UnitOfMeasureFormValues>({
        resolver: zodResolver(unitOfMeasureSchema),
        defaultValues,
    })
    const showFieldError = useFieldErrors(
        { setError, setFocus },
        UNIT_OF_MEASURE_FIELD_ERRORS,
        isSubmitting
    )
    const numberRegister = makeNumberRegister(register)

    const submit = handleSubmit(async (values) => {
        try {
            await onSubmit(values)
        } catch (error: unknown) {
            if (!showFieldError(error)) {
                notifyError(error, 'Error al guardar la unidad de medida', {
                    messages: UNIT_OF_MEASURE_ERROR_MESSAGES,
                })
            }
        }
    })

    return (
        <form id={formId} onSubmit={submit}>
            <FormContainer>
                <FormItem
                    asterisk
                    htmlFor="name"
                    label="Nombre"
                    invalid={!!errors.name}
                    errorMessage={errors.name?.message}
                >
                    <Input
                        id="name"
                        placeholder="Ej: Kilogramo"
                        disabled={isSubmitting}
                        invalid={!!errors.name}
                        {...register('name')}
                    />
                </FormItem>

                <FormItem
                    asterisk
                    htmlFor="symbol"
                    label="Símbolo"
                    invalid={!!errors.symbol}
                    errorMessage={errors.symbol?.message}
                >
                    <Input
                        id="symbol"
                        placeholder="Ej: kg"
                        disabled={isSubmitting}
                        invalid={!!errors.symbol}
                        {...register('symbol')}
                    />
                </FormItem>

                <FormItem
                    asterisk
                    htmlFor="decimals"
                    label="Decimales en las cantidades"
                    invalid={!!errors.decimals}
                    errorMessage={errors.decimals?.message}
                >
                    <Input
                        id="decimals"
                        type="number"
                        min={0}
                        max={6}
                        step={1}
                        disabled={isSubmitting}
                        invalid={!!errors.decimals}
                        {...numberRegister('decimals', { integer: true })}
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        0 para unidades enteras, 2 para metros (2,50 m), 3 para
                        kilos (1,250 kg)
                    </p>
                </FormItem>

                <FormItem
                    htmlFor="description"
                    label="Descripción"
                    invalid={!!errors.description}
                    errorMessage={errors.description?.message}
                >
                    <Input
                        textArea
                        id="description"
                        placeholder="Descripción de la unidad"
                        style={{ minHeight: '80px' }}
                        disabled={isSubmitting}
                        invalid={!!errors.description}
                        {...register('description')}
                    />
                </FormItem>

                <div className="flex items-center gap-3">
                    <ControlledSwitcher
                        name="isActive"
                        control={control}
                        disabled={isSubmitting}
                    />
                    <label htmlFor="isActive" className="text-sm font-medium">
                        Activo
                    </label>
                </div>
            </FormContainer>
        </form>
    )
}

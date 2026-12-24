import Input from '@/components/ui/Input'
import { FormItem, FormContainer } from '@/components/ui/Form'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
    categorySchema,
    type CategoryFormValues,
} from '../model/category.schema'
import type { Category } from '../model/types'
import { CATEGORY_ERROR_MESSAGES, CATEGORY_FIELD_ERRORS } from '../model/errors'
import { useFieldErrors } from '@shared/lib/fieldErrors'
import { notifyError } from '@shared/ui/notify'

interface CategoryFormProps {
    formId: string
    category?: Category | null
    isSubmitting?: boolean
    /** Rechaza si no se guardó: un nombre repetido queda sobre su campo */
    onSubmit: (data: CategoryFormValues) => Promise<void>
}

export const CategoryForm = ({
    formId,
    category,
    isSubmitting = false,
    onSubmit,
}: CategoryFormProps) => {
    const {
        register,
        handleSubmit,
        setError,
        setFocus,
        formState: { errors },
    } = useForm<CategoryFormValues>({
        resolver: zodResolver(categorySchema),
        defaultValues: {
            name: category?.name ?? '',
            description: category?.description ?? '',
        },
    })
    const showFieldError = useFieldErrors(
        { setError, setFocus },
        CATEGORY_FIELD_ERRORS,
        isSubmitting
    )

    const submit = handleSubmit(async (values) => {
        try {
            await onSubmit(values)
        } catch (error: unknown) {
            if (!showFieldError(error)) {
                notifyError(error, 'Error al guardar la categoría', {
                    messages: CATEGORY_ERROR_MESSAGES,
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
                        placeholder="Nombre de la categoría"
                        disabled={isSubmitting}
                        invalid={!!errors.name}
                        {...register('name')}
                    />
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
                        placeholder="Descripción de la categoría"
                        style={{ minHeight: '80px' }}
                        disabled={isSubmitting}
                        invalid={!!errors.description}
                        {...register('description')}
                    />
                </FormItem>
            </FormContainer>
        </form>
    )
}

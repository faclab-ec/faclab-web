import { useEffect, type ReactNode } from 'react'
import Card from '@/components/ui/Card'
import Input from '@/components/ui/Input'
import { FormItem, FormContainer } from '@/components/ui/Form'
import { makeNumberRegister } from '@/components/ui/Form/utils'
import {
    ControlledSelect,
    ControlledSwitcher,
} from '@/components/ui/Form/controlled'
import {
    Controller,
    useForm,
    useWatch,
    type DefaultValues,
} from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CategorySelect } from '@features/categories'
import { UnitOfMeasureSelect } from '@features/unitsOfMeasure'
import {
    CONSTRUCTION_MATERIAL_CODES,
    CONSTRUCTION_MATERIAL_LABELS,
    CONSTRUCTION_MATERIAL_TAX_CODE,
    DEFAULT_TAX_CODE,
    SELECTABLE_TAX_CODES,
    TAX_CODE_LABELS,
    type ConstructionMaterialCode,
    type TaxCode,
} from '@/constants/tax.constant'
import { useFieldErrors } from '@shared/lib/fieldErrors'
import { notifyError } from '@shared/ui/notify'
import { productSchema, type ProductFormValues } from '../model/product.schema'
import { PRODUCT_ERROR_MESSAGES, PRODUCT_FIELD_ERRORS } from '../model/errors'
import type { Product } from '../model/types'

interface ProductFormProps {
    formId: string
    product?: Product | null
    isSubmitting?: boolean
    /** Sin permiso de escritura: se ve, no se cambia */
    readOnly?: boolean
    /** Rechaza si no se guardó: un SKU o un código repetido queda en su campo */
    onSubmit: (data: ProductFormValues) => Promise<void>
    /** Si hay cambios sin guardar, para avisar antes de salir */
    onDirtyChange?: (dirty: boolean) => void
}

const emptyValues: DefaultValues<ProductFormValues> = {
    name: '',
    sku: '',
    description: '',
    barcode: '',
    categoryId: undefined,
    unitOfMeasureId: undefined,
    purchasePrice: undefined,
    salePrice: undefined,
    taxCode: DEFAULT_TAX_CODE,
    constructionMaterialCode: undefined,
    isActive: true,
    isService: false,
    minStock: 0,
    maxStock: undefined,
    reorderPoint: 0,
    leadTimeDays: undefined,
}

/**
 * Las tarifas que se eligen, y la del producto aunque ya no se ofrezca (un 12%
 * importado sigue a la vista para no cambiarlo sin que se note, QA FQA-H-40)
 */
const taxCodeOptions = (current?: TaxCode) =>
    [
        ...SELECTABLE_TAX_CODES,
        ...(current && !SELECTABLE_TAX_CODES.includes(current)
            ? [current]
            : []),
    ].map((value) => ({ value, label: TAX_CODE_LABELS[value] }))

const constructionMaterialOptions = [
    {
        value: undefined as ConstructionMaterialCode | undefined,
        label: 'No es material de construcción',
    },
    ...CONSTRUCTION_MATERIAL_CODES.map((value) => ({
        value: value as ConstructionMaterialCode | undefined,
        label: `${value} · ${CONSTRUCTION_MATERIAL_LABELS[value]}`,
    })),
]

const hint = (text: string) => (
    <span className="ml-2 text-xs text-gray-500">{text}</span>
)

const Section = ({
    title,
    description,
    children,
}: {
    title: string
    description?: string
    children: ReactNode
}) => (
    <Card>
        <h5>{title}</h5>
        {description && (
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {description}
            </p>
        )}
        <div className="mt-4">{children}</div>
    </Card>
)

/**
 * El registro del producto en secciones (QA FQA-H-36): datos generales,
 * precios e IVA, inventario. La página pone las acciones.
 */
export const ProductForm = ({
    formId,
    product,
    isSubmitting = false,
    readOnly = false,
    onSubmit,
    onDirtyChange,
}: ProductFormProps) => {
    const disabled = isSubmitting || readOnly
    const defaultValues: DefaultValues<ProductFormValues> = product
        ? {
              name: product.name,
              sku: product.sku,
              description: product.description || '',
              barcode: product.barcode || '',
              categoryId: product.categoryId ?? undefined,
              unitOfMeasureId: product.unitOfMeasureId,
              purchasePrice: product.purchasePrice ?? undefined,
              salePrice: product.salePrice ?? undefined,
              taxCode: product.taxCode ?? DEFAULT_TAX_CODE,
              constructionMaterialCode:
                  product.constructionMaterialCode ?? undefined,
              isActive: product.isActive,
              isService: product.isService,
              minStock: product.minStock,
              maxStock: product.maxStock ?? undefined,
              reorderPoint: product.reorderPoint,
              leadTimeDays: product.leadTimeDays ?? undefined,
          }
        : emptyValues

    const {
        register,
        handleSubmit,
        control,
        setValue,
        setError,
        setFocus,
        reset,
        formState: { errors, isDirty },
    } = useForm<ProductFormValues>({
        resolver: zodResolver(productSchema),
        defaultValues,
    })
    const showFieldError = useFieldErrors(
        { setError, setFocus },
        PRODUCT_FIELD_ERRORS,
        disabled
    )

    useEffect(() => {
        onDirtyChange?.(isDirty)
    }, [isDirty, onDirtyChange])

    const constructionMaterialCode = useWatch({
        control,
        name: 'constructionMaterialCode',
    })

    // Solo al elegir un código: cambiar el IVA después muestra el error del esquema
    useEffect(() => {
        if (constructionMaterialCode) {
            setValue('taxCode', CONSTRUCTION_MATERIAL_TAX_CODE, {
                shouldValidate: true,
                shouldDirty: true,
            })
        }
    }, [constructionMaterialCode, setValue])

    const submit = handleSubmit(async (values) => {
        try {
            await onSubmit(values)
            // Guardado: lo que se ve deja de ser un cambio pendiente
            reset(values)
        } catch (error: unknown) {
            if (!showFieldError(error)) {
                notifyError(error, 'Error al guardar el producto', {
                    messages: PRODUCT_ERROR_MESSAGES,
                })
            }
        }
    })

    const numberRegister = makeNumberRegister(register)

    return (
        <form noValidate id={formId} onSubmit={submit}>
            <FormContainer>
                <div className="flex flex-col gap-4">
                    <Section title="Datos generales">
                        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
                            <FormItem
                                asterisk
                                htmlFor="name"
                                label="Nombre"
                                invalid={!!errors.name}
                                errorMessage={errors.name?.message}
                            >
                                <Input
                                    id="name"
                                    placeholder="Nombre del producto"
                                    disabled={disabled}
                                    invalid={!!errors.name}
                                    {...register('name')}
                                />
                            </FormItem>

                            <FormItem
                                asterisk
                                htmlFor="sku"
                                label="SKU"
                                invalid={!!errors.sku}
                                errorMessage={errors.sku?.message}
                                extra={hint('Único, sin importar mayúsculas')}
                            >
                                <Input
                                    id="sku"
                                    placeholder="SKU del producto"
                                    disabled={disabled}
                                    invalid={!!errors.sku}
                                    {...register('sku')}
                                />
                            </FormItem>

                            <FormItem
                                htmlFor="categoryId"
                                label="Categoría"
                                invalid={!!errors.categoryId}
                                errorMessage={errors.categoryId?.message}
                                extra={hint('Opcional')}
                            >
                                <Controller
                                    name="categoryId"
                                    control={control}
                                    render={({ field }) => (
                                        <CategorySelect
                                            ref={field.ref}
                                            isClearable
                                            inputId="categoryId"
                                            placeholder="Sin categoría"
                                            value={field.value}
                                            isDisabled={disabled}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                        />
                                    )}
                                />
                            </FormItem>

                            <FormItem
                                asterisk
                                htmlFor="unitOfMeasureId"
                                label="Unidad de medida"
                                invalid={!!errors.unitOfMeasureId}
                                errorMessage={errors.unitOfMeasureId?.message}
                                extra={hint('En ella se lleva el stock')}
                            >
                                <Controller
                                    name="unitOfMeasureId"
                                    control={control}
                                    render={({ field }) => (
                                        <UnitOfMeasureSelect
                                            ref={field.ref}
                                            inputId="unitOfMeasureId"
                                            placeholder="Buscar unidad"
                                            value={field.value}
                                            isDisabled={disabled}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                        />
                                    )}
                                />
                            </FormItem>

                            <FormItem
                                htmlFor="barcode"
                                label="Código de barras"
                                invalid={!!errors.barcode}
                                errorMessage={errors.barcode?.message}
                                extra={hint(
                                    'De la unidad; cajas y rollos llevan el suyo'
                                )}
                            >
                                <Input
                                    id="barcode"
                                    placeholder="Ej: 7501234567890"
                                    disabled={disabled}
                                    invalid={!!errors.barcode}
                                    {...register('barcode')}
                                />
                            </FormItem>

                            <div className="mb-7 flex items-end gap-6 md:pb-2">
                                <div className="flex items-center gap-3">
                                    <ControlledSwitcher
                                        name="isActive"
                                        control={control}
                                        disabled={disabled}
                                    />
                                    <label
                                        htmlFor="isActive"
                                        className="text-sm font-medium"
                                    >
                                        Activo
                                    </label>
                                </div>
                                <div className="flex items-center gap-3">
                                    <ControlledSwitcher
                                        name="isService"
                                        control={control}
                                        disabled={disabled}
                                    />
                                    <label
                                        htmlFor="isService"
                                        className="text-sm font-medium"
                                    >
                                        Es servicio
                                    </label>
                                </div>
                            </div>
                        </div>

                        <FormItem
                            className="mb-0"
                            htmlFor="description"
                            label="Descripción"
                            invalid={!!errors.description}
                            errorMessage={errors.description?.message}
                        >
                            <Input
                                textArea
                                id="description"
                                placeholder="Descripción del producto"
                                style={{ minHeight: '80px' }}
                                disabled={disabled}
                                invalid={!!errors.description}
                                {...register('description')}
                            />
                        </FormItem>
                    </Section>

                    <Section
                        title="Precios e IVA"
                        description="Por unidad base, sin IVA. Las presentaciones toman factor × estos precios si no tienen el suyo."
                    >
                        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
                            <FormItem
                                htmlFor="purchasePrice"
                                label="Precio de compra"
                                invalid={!!errors.purchasePrice}
                                errorMessage={errors.purchasePrice?.message}
                            >
                                <Input
                                    id="purchasePrice"
                                    type="number"
                                    step="any"
                                    placeholder="0.00"
                                    disabled={disabled}
                                    invalid={!!errors.purchasePrice}
                                    {...numberRegister('purchasePrice')}
                                />
                            </FormItem>
                            <FormItem
                                htmlFor="salePrice"
                                label="Precio de venta"
                                invalid={!!errors.salePrice}
                                errorMessage={errors.salePrice?.message}
                            >
                                <Input
                                    id="salePrice"
                                    type="number"
                                    step="any"
                                    placeholder="0.00"
                                    disabled={disabled}
                                    invalid={!!errors.salePrice}
                                    {...numberRegister('salePrice')}
                                />
                            </FormItem>

                            <FormItem
                                asterisk
                                htmlFor="taxCode"
                                label="IVA"
                                invalid={!!errors.taxCode}
                                errorMessage={errors.taxCode?.message}
                            >
                                <ControlledSelect
                                    name="taxCode"
                                    control={control}
                                    inputId="taxCode"
                                    options={taxCodeOptions(product?.taxCode)}
                                    isDisabled={disabled}
                                    placeholder="Seleccione el IVA"
                                />
                            </FormItem>

                            <FormItem
                                htmlFor="constructionMaterialCode"
                                label="Material de construcción"
                                invalid={!!errors.constructionMaterialCode}
                                errorMessage={
                                    errors.constructionMaterialCode?.message
                                }
                                extra={hint('Opcional; lleva IVA 5%')}
                            >
                                <ControlledSelect
                                    name="constructionMaterialCode"
                                    control={control}
                                    inputId="constructionMaterialCode"
                                    options={constructionMaterialOptions}
                                    isDisabled={disabled}
                                    placeholder="No es material de construcción"
                                />
                            </FormItem>
                        </div>
                    </Section>

                    <Section
                        title="Inventario"
                        description="En la unidad de medida del producto. Las alertas de stock usan estos valores."
                    >
                        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2 xl:grid-cols-4">
                            <FormItem
                                htmlFor="minStock"
                                label="Stock mínimo"
                                invalid={!!errors.minStock}
                                errorMessage={errors.minStock?.message}
                            >
                                <Input
                                    id="minStock"
                                    type="number"
                                    step="any"
                                    placeholder="0"
                                    disabled={disabled}
                                    invalid={!!errors.minStock}
                                    {...numberRegister('minStock', {
                                        emptyValue: 0,
                                    })}
                                />
                            </FormItem>
                            <FormItem
                                htmlFor="maxStock"
                                label="Stock máximo"
                                invalid={!!errors.maxStock}
                                errorMessage={errors.maxStock?.message}
                            >
                                <Input
                                    id="maxStock"
                                    type="number"
                                    step="any"
                                    placeholder="Sin límite"
                                    disabled={disabled}
                                    invalid={!!errors.maxStock}
                                    {...numberRegister('maxStock')}
                                />
                            </FormItem>
                            <FormItem
                                htmlFor="reorderPoint"
                                label="Punto de reorden"
                                invalid={!!errors.reorderPoint}
                                errorMessage={errors.reorderPoint?.message}
                            >
                                <Input
                                    id="reorderPoint"
                                    type="number"
                                    step="any"
                                    placeholder="0"
                                    disabled={disabled}
                                    invalid={!!errors.reorderPoint}
                                    {...numberRegister('reorderPoint', {
                                        emptyValue: 0,
                                    })}
                                />
                            </FormItem>
                            <FormItem
                                htmlFor="leadTimeDays"
                                label="Tiempo de entrega (días)"
                                invalid={!!errors.leadTimeDays}
                                errorMessage={errors.leadTimeDays?.message}
                            >
                                <Input
                                    id="leadTimeDays"
                                    type="number"
                                    placeholder="Sin definir"
                                    disabled={disabled}
                                    invalid={!!errors.leadTimeDays}
                                    {...numberRegister('leadTimeDays', {
                                        integer: true,
                                    })}
                                />
                            </FormItem>
                        </div>
                    </Section>
                </div>
            </FormContainer>
        </form>
    )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { HiOutlineArrowLeft } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import Spinner from '@/components/ui/Spinner'
import {
    ConfirmDialog,
    EmptyState,
    ErrorState,
    FormErrorSummary,
} from '@/components/shared'
import PageHeader from '@/components/shared/PageHeader'
import { ActiveBadge } from '@/components/shared/StatusBadge'
import { notifySuccess } from '@shared/ui/notify'
import { PERMISSION } from '@/constants/permissions.constant'
import { useCan } from '@/stores'
import { isApiError } from '@/utils/errors/ApiError'
import { useProduct, useProductMutations } from '../hooks/useProducts'
import { ProductForm } from '../components/ProductForm'
import { ProductPresentationsSection } from '../components/ProductPresentationsSection'
import type { ProductFormValues } from '../model/product.schema'
import {
    PRESENTATIONS_ANCHOR,
    PRODUCTS_PATH,
    type ProductPageState,
} from '../model/navigation'

const FORM_ID = 'product-form'

type Next = 'stay' | 'another'

/** Avisa al cerrar o recargar la pestaña con cambios sin guardar */
const useUnloadWarning = (active: boolean) => {
    useEffect(() => {
        if (!active) return
        const warn = (event: BeforeUnloadEvent) => event.preventDefault()
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [active])
}

/**
 * El producto en su página (QA FQA-H-36): el registro en secciones y, al
 * editarlo, sus presentaciones y códigos de barras. Sin permiso de escritura
 * se ve sin cambiarlo.
 */
const ProductFormPage = () => {
    const navigate = useNavigate()
    const location = useLocation()
    const { id } = useParams<{ id: string }>()
    const productId = Number(id) || 0
    const isNew = !id
    const canWrite = useCan(PERMISSION.PRODUCT_WRITE)
    const readOnly = !canWrite

    const product = useProduct(productId)
    const { create, update } = useProductMutations()
    const isSaving = create.isPending || update.isPending

    const listSearch =
        (location.state as ProductPageState)?.listSearch ?? ''
    const listPath = `${PRODUCTS_PATH}${listSearch}`

    const [dirty, setDirty] = useState(false)
    const [confirmLeave, setConfirmLeave] = useState(false)
    // «Guardar y crear otro» vuelve a montar el formulario vacío
    const [formKey, setFormKey] = useState(0)
    const next = useRef<Next>('stay')
    useUnloadWarning(dirty && !readOnly)

    const onDirtyChange = useCallback((value: boolean) => setDirty(value), [])

    const leave = () => {
        if (dirty && !readOnly) {
            setConfirmLeave(true)
        } else {
            navigate(listPath)
        }
    }

    // Desde el menú de la lista: directo a las presentaciones
    const loaded = !!product.data
    useEffect(() => {
        if (loaded && location.hash === `#${PRESENTATIONS_ANCHOR}`) {
            document
                .getElementById(PRESENTATIONS_ANCHOR)
                ?.scrollIntoView({ block: 'start' })
        }
    }, [loaded, location.hash])

    const handleSubmit = async (values: ProductFormValues) => {
        if (isNew) {
            const created = await create.mutateAsync(values)
            notifySuccess(
                'Producto creado',
                'Ya puedes agregarle presentaciones y códigos de barras'
            )
            if (next.current === 'another') {
                setFormKey((key) => key + 1)
                window.scrollTo({ top: 0 })
            } else {
                navigate(`${PRODUCTS_PATH}/${created.id}`, {
                    replace: true,
                    state: location.state,
                })
            }
        } else {
            await update.mutateAsync({ id: productId, data: values })
            notifySuccess(
                'Producto actualizado',
                'El producto se actualizó correctamente'
            )
        }
    }

    if (!isNew && product.isLoading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <Spinner size={40} />
            </div>
        )
    }

    if (!isNew && !product.data) {
        return product.error &&
            !(isApiError(product.error) && product.error.code === 'NOT_FOUND') ? (
            <ErrorState
                error={product.error}
                onRetry={() => product.refetch()}
            />
        ) : (
            <EmptyState
                className="min-h-[24rem]"
                title="Producto no encontrado"
                action={
                    <Button
                        size="sm"
                        icon={<HiOutlineArrowLeft />}
                        onClick={() => navigate(listPath)}
                    >
                        Volver a productos
                    </Button>
                }
            />
        )
    }

    const current = product.data ?? null

    return (
        <>
            <PageHeader
                title={current?.name ?? 'Nuevo producto'}
                badge={current && <ActiveBadge active={current.isActive} />}
                description={
                    current ? (
                        <span className="font-mono text-sm">{current.sku}</span>
                    ) : (
                        'Datos, precios e inventario. Las presentaciones y sus códigos de barras se agregan al guardarlo.'
                    )
                }
                onBack={leave}
            />

            <div key={formKey}>
                <ProductForm
                    formId={FORM_ID}
                    product={current}
                    isSubmitting={isSaving}
                    readOnly={readOnly}
                    onSubmit={handleSubmit}
                    onDirtyChange={onDirtyChange}
                />
                {!readOnly && (
                    <div className="sticky bottom-0 z-10 mt-4 flex flex-col-reverse gap-2 rounded-xl border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end dark:border-gray-700 dark:bg-gray-800/95">
                        <FormErrorSummary formId={FORM_ID} />
                        <Button
                            type="button"
                            variant="plain"
                            disabled={isSaving}
                            onClick={leave}
                        >
                            Cancelar
                        </Button>
                        {isNew && (
                            <Button
                                type="submit"
                                form={FORM_ID}
                                disabled={isSaving}
                                onClick={() => (next.current = 'another')}
                            >
                                Guardar y crear otro
                            </Button>
                        )}
                        <Button
                            type="submit"
                            form={FORM_ID}
                            variant="solid"
                            loading={isSaving}
                            onClick={() => (next.current = 'stay')}
                        >
                            Guardar
                        </Button>
                    </div>
                )}
            </div>

            {current && (
                <div className="mt-6">
                    <ProductPresentationsSection product={current} />
                </div>
            )}

            <ConfirmDialog
                isOpen={confirmLeave}
                type="warning"
                title="¿Salir sin guardar?"
                confirmText="Salir sin guardar"
                cancelText="Seguir editando"
                onClose={() => setConfirmLeave(false)}
                onRequestClose={() => setConfirmLeave(false)}
                onCancel={() => setConfirmLeave(false)}
                onConfirm={() => {
                    setConfirmLeave(false)
                    navigate(listPath)
                }}
            >
                <p>Los cambios de este producto se pierden.</p>
            </ConfirmDialog>
        </>
    )
}

export default ProductFormPage

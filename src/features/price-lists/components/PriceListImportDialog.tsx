import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { HiOutlineDownload } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import {
    IMPORT_ERROR_MESSAGES,
    ImportFileField,
    useImportDownloads,
    useUploadImport,
} from '@features/imports'
import { notifyError } from '@shared/ui/notify'
import type { PriceList } from '../model/types'

interface PriceListImportDialogProps {
    list: PriceList
    isOpen: boolean
    onClose: () => void
}

/**
 * Los precios de una lista en una hoja: se descarga, se llena y se sube. Subir
 * el archivo solo lo valida; lo que haría se ve y se confirma en la página de
 * la importación, que vuelve aquí.
 */
const PriceListImportDialog = ({
    list,
    isOpen,
    onClose,
}: PriceListImportDialogProps) => {
    const navigate = useNavigate()
    const upload = useUploadImport()
    const downloads = useImportDownloads()
    const [file, setFile] = useState<File | null>(null)
    const title = `Importar precios en ${list.name}`

    const close = () => {
        setFile(null)
        onClose()
    }

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!file) return
        try {
            const job = await upload.mutateAsync({
                kind: 'PRICES',
                mode: 'UPDATE',
                file,
                priceListId: list.id,
            })
            navigate(`/settings/imports/${job.id}`, {
                state: { from: `/catalog/price-lists/${list.id}` },
            })
        } catch (err) {
            notifyError(err, 'No se pudo leer el archivo', {
                messages: IMPORT_ERROR_MESSAGES,
            })
        }
    }

    return (
        <Dialog
            contentLabel={title}
            isOpen={isOpen}
            shouldCloseOnEsc={!upload.isPending}
            shouldCloseOnOverlayClick={!upload.isPending}
            onClose={close}
            onRequestClose={close}
        >
            <form onSubmit={submit}>
                <h4 className="mb-5 pr-8">{title}</h4>
                <ol className="flex list-decimal flex-col gap-4 pl-5">
                    <li>
                        <p className="mb-2">
                            Descarga la hoja: trae todos los productos activos
                            con su precio en esta lista, o vacío.
                        </p>
                        <Button
                            size="sm"
                            type="button"
                            icon={<HiOutlineDownload />}
                            loading={downloads.isBusy(`priceList:${list.id}`)}
                            onClick={() => downloads.priceList(list)}
                        >
                            Descargar precios
                        </Button>
                    </li>
                    <li>
                        <p>
                            Llena la columna <code>precio</code>, a mano o con
                            una fórmula. Las filas que dejes sin precio no se
                            tocan.
                            {list.isDefault &&
                                ' En la lista general, escribe también la cantidad mínima desde la que rige cada precio.'}
                        </p>
                    </li>
                    <li>
                        <p className="mb-2">
                            Sube el archivo. Antes de importar verás cuántos
                            precios se crean y cuántos cambian.
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                            <ImportFileField file={file} onChange={setFile} />
                        </div>
                    </li>
                </ol>
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        disabled={upload.isPending}
                        type="button"
                        variant="plain"
                        onClick={close}
                    >
                        Cancelar
                    </Button>
                    <Button
                        disabled={!file}
                        loading={upload.isPending}
                        type="submit"
                        variant="solid"
                    >
                        Validar archivo
                    </Button>
                </div>
            </form>
        </Dialog>
    )
}

export default PriceListImportDialog

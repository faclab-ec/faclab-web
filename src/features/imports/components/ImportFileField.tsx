import { useRef, type ChangeEvent } from 'react'
import { HiOutlineUpload } from 'react-icons/hi'
import Button from '@/components/ui/Button'
import { notifyWarning } from '@shared/ui/notify'
import { IMPORT_ACCEPT, fileProblem } from '../model/types'

interface ImportFileFieldProps {
    file: File | null
    onChange: (file: File | null) => void
}

/** El archivo a importar: CSV o XLSX, dentro de lo que admite faclab-core */
const ImportFileField = ({ file, onChange }: ImportFileFieldProps) => {
    const input = useRef<HTMLInputElement>(null)

    const onFile = (event: ChangeEvent<HTMLInputElement>) => {
        const chosen = event.target.files?.[0] ?? null
        const problem = chosen && fileProblem(chosen)
        if (problem) {
            notifyWarning('Archivo no admitido', problem)
            event.target.value = ''
            onChange(null)
            return
        }
        onChange(chosen)
    }

    return (
        <>
            <input
                ref={input}
                accept={IMPORT_ACCEPT}
                aria-label="Archivo a importar"
                className="hidden"
                type="file"
                onChange={onFile}
            />
            <Button
                type="button"
                icon={<HiOutlineUpload />}
                onClick={() => input.current?.click()}
            >
                Elegir archivo
            </Button>
            <span className="text-sm text-gray-600 dark:text-gray-300">
                {file ? file.name : 'CSV o Excel (.xlsx), hasta 10 MB'}
            </span>
        </>
    )
}

export default ImportFileField

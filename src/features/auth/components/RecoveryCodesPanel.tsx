import { useState } from 'react'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Checkbox from '@/components/ui/Checkbox'
import { notifyError, notifySuccess } from '@shared/ui/notify'

interface RecoveryCodesPanelProps {
    codes: string[]
    doneText?: string
    onDone: () => void
}

const FILE_NAME = 'faclab-codigos-de-recuperacion.txt'

/**
 * Los códigos de recuperación recién creados (S9.5). El core solo guarda su
 * hash: esta es la única vez que se ven. Sigue solo cuando el usuario dice
 * que los guardó.
 */
const RecoveryCodesPanel = ({
    codes,
    doneText = 'Continuar',
    onDone,
}: RecoveryCodesPanelProps) => {
    const [saved, setSaved] = useState(false)
    const text = codes.join('\n')

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text)
            notifySuccess('Códigos copiados')
        } catch (err) {
            notifyError(err, 'No se pudo copiar: selecciónalos y cópialos a mano')
        }
    }

    const download = () => {
        const url = URL.createObjectURL(
            new Blob([`Faclab: códigos de recuperación\n\n${text}\n`], {
                type: 'text/plain',
            })
        )
        const link = document.createElement('a')
        link.href = url
        link.download = FILE_NAME
        link.click()
        URL.revokeObjectURL(url)
    }

    return (
        <div className="flex flex-col gap-4">
            <Alert showIcon type="warning">
                Guárdalos en un lugar seguro, fuera del teléfono. Cada uno
                sirve una sola vez para entrar si pierdes el teléfono. No los
                podrás ver de nuevo.
            </Alert>
            <ul
                className="grid grid-cols-2 gap-2 font-mono text-sm select-all"
                aria-label="Códigos de recuperación"
            >
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
            <div className="flex gap-2">
                <Button size="sm" type="button" onClick={copy}>
                    Copiar
                </Button>
                <Button size="sm" type="button" onClick={download}>
                    Descargar
                </Button>
            </div>
            <Checkbox checked={saved} onChange={setSaved}>
                Los guardé en un lugar seguro
            </Checkbox>
            <Button variant="solid" disabled={!saved} onClick={onDone}>
                {doneText}
            </Button>
        </div>
    )
}

export default RecoveryCodesPanel

import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import DataTable, { type ColumnDef } from '../DataTable'

type Row = { id: number; name: string }

const columns: ColumnDef<Row>[] = [{ header: 'Nombre', accessorKey: 'name' }]
const rows: Row[] = [{ id: 1, name: 'El Tornillo' }]
const paging = { total: 45, pageIndex: 1, pageSize: 20 }

describe('DataTable', () => {
    it('muestra un tamaño de página que no está en la lista, nunca «Select...»', () => {
        render(
            <DataTable
                columns={columns}
                data={rows}
                pagingData={paging}
                onSelectChange={vi.fn()}
            />
        )

        expect(screen.getByText('20 / página')).toBeInTheDocument()
        expect(screen.queryByText('Select...')).not.toBeInTheDocument()
    })

    it('sin quien cambie el tamaño no ofrece el selector', () => {
        render(<DataTable columns={columns} data={rows} pagingData={paging} />)

        expect(screen.getByText('Mostrando 1–20 de 45')).toBeInTheDocument()
        expect(
            screen.queryByLabelText('Filas por página')
        ).not.toBeInTheDocument()
    })
})

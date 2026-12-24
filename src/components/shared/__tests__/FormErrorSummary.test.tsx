import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import FormErrorSummary from '../FormErrorSummary'

/** Two fields that turn invalid when the form is submitted empty */
const Form = () => {
    const [invalid, setInvalid] = useState(false)
    return (
        <>
            <form
                noValidate
                id="test-form"
                onSubmit={(event) => {
                    event.preventDefault()
                    setInvalid(true)
                }}
            >
                <input aria-label="Nombre" aria-invalid={invalid || undefined} />
                <input aria-label="SKU" aria-invalid={invalid || undefined} />
                <button type="submit">Guardar</button>
            </form>
            <button type="button" onClick={() => setInvalid(false)}>
                Corregir
            </button>
            <FormErrorSummary formId="test-form" />
        </>
    )
}

describe('FormErrorSummary', () => {
    beforeAll(() => {
        // jsdom doesn't scroll
        Element.prototype.scrollIntoView = vi.fn()
    })

    it('says nothing before the user tries to save', () => {
        render(<Form />)

        expect(screen.queryByText(/Revisa/)).not.toBeInTheDocument()
    })

    it('counts the fields with an error and leads to the first one', async () => {
        render(<Form />)

        fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
        const summary = await screen.findByRole('button', {
            name: 'Revisa 2 campos',
        })
        fireEvent.click(summary)

        expect(screen.getByLabelText('Nombre')).toHaveFocus()
    })

    it('goes away once the errors are fixed', async () => {
        render(<Form />)
        fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
        await screen.findByText('Revisa 2 campos')

        fireEvent.click(screen.getByRole('button', { name: 'Corregir' }))

        await expect
            .poll(() => screen.queryByText(/Revisa/))
            .not.toBeInTheDocument()
    })
})

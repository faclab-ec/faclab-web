import { useState } from 'react'
import { Input, InputProps } from '@/components/ui/Input'
import { HiOutlineEyeOff, HiOutlineEye } from 'react-icons/hi'
import type { MouseEvent } from 'react'

interface PasswordInputProps extends InputProps {
    /** Si llega, quien lo usa decide si se ve (junto con `onVisibleChange`) */
    visible?: boolean
    onVisibleChange?: (visible: boolean) => void
}

const PasswordInput = (props: PasswordInputProps) => {
    const { visible, onVisibleChange, ref, ...rest } = props

    const [ownVisible, setOwnVisible] = useState(false)
    const isVisible = visible ?? ownVisible

    const onPasswordVisibleClick = (e: MouseEvent<HTMLButtonElement>) => {
        e.preventDefault()
        setOwnVisible(!isVisible)
        onVisibleChange?.(!isVisible)
    }

    return (
        <Input
            ref={ref}
            {...rest}
            type={isVisible ? 'text' : 'password'}
            suffix={
                <button
                    type="button"
                    className="cursor-pointer text-xl"
                    aria-label={
                        isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    onClick={onPasswordVisibleClick}
                >
                    {isVisible ? <HiOutlineEye /> : <HiOutlineEyeOff />}
                </button>
            }
        />
    )
}

PasswordInput.displayName = 'PasswordInput'

export default PasswordInput

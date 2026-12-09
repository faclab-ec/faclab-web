import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Alert from '@/components/ui/Alert'
import { FormContainer, FormItem } from '@/components/ui/Form'
import PasswordInput from '@/components/shared/PasswordInput'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import { TwoFactorLoginStep } from '@features/auth'
import type { TwoFactorChallenge } from '@/@types/auth'
import {
    usePlatformLogin,
    usePlatformSignIn,
    usePlatformTwoFactorEnroll,
    usePlatformTwoFactorLogin,
    usePlatformTwoFactorSetup,
} from '../hooks/usePlatform'
import { usePlatformStore } from '../store/usePlatformStore'
import PlatformAuthFrame from '../components/PlatformAuthFrame'
import {
    PLATFORM_ERROR_MESSAGES,
    type PlatformLoginResult,
} from '../model/types'

const schema = z.object({
    username: z.string().min(1, 'Requerido'),
    password: z.string().min(1, 'Requerido'),
})
type FormValues = z.infer<typeof schema>

/**
 * Ingreso del equipo de la plataforma: sin empresa, con su propio token. La
 * consola siempre pide el segundo factor (S9.5); quien no lo tiene, lo
 * configura aquí mismo.
 */
const PlatformSignInPage = () => {
    const navigate = useNavigate()
    const login = usePlatformLogin()
    const verify = usePlatformTwoFactorLogin()
    const setup = usePlatformTwoFactorSetup()
    const enroll = usePlatformTwoFactorEnroll()
    const signIn = usePlatformSignIn()
    // El token del segundo factor solo vive aquí, en memoria
    const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null)
    const [notice, setNotice] = useState<string | null>(null)
    // Lo que la consola avisa al salir (cambiar de app autenticadora)
    const [info, setInfo] = useState<string | null>(
        () => usePlatformStore.getState().notice
    )
    // El token del operador recién enrolado, hasta que guarda sus códigos
    const enrolled = useRef<PlatformLoginResult | null>(null)
    const enter = () => navigate('/platform/tenants', { replace: true })
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<FormValues>({ resolver: zodResolver(schema) })

    const submit = async (values: FormValues) => {
        setNotice(null)
        setInfo(null)
        try {
            setChallenge(await login.mutateAsync(values))
        } catch {
            // El mensaje sale de `login.error`
        }
    }

    if (challenge) {
        const twoFactorToken = challenge.twoFactorToken
        return (
            <PlatformAuthFrame>
                <TwoFactorLoginStep
                    key={twoFactorToken}
                    step={challenge.step}
                    verify={async (body) => {
                        await verify.mutateAsync({ twoFactorToken, body })
                        enter()
                    }}
                    setup={() => setup.mutateAsync(twoFactorToken)}
                    enroll={async (code) => {
                        const result = await enroll.mutateAsync({
                            twoFactorToken,
                            code,
                        })
                        enrolled.current = result.login
                        return result.recoveryCodes
                    }}
                    finish={async () => {
                        if (!enrolled.current) return
                        signIn(enrolled.current)
                        enrolled.current = null
                        enter()
                    }}
                    restart={(reason) => {
                        login.reset()
                        enrolled.current = null
                        setChallenge(null)
                        setNotice(reason ?? null)
                    }}
                />
            </PlatformAuthFrame>
        )
    }

    return (
        <PlatformAuthFrame>
            <h3 className="mb-1">Consola de plataforma</h3>
            <p className="mb-6 text-gray-500">Solo para el equipo de Faclab.</p>
            {info && (
                <Alert showIcon type="info" className="mb-4">
                    {info}
                </Alert>
            )}
            {notice && (
                <Alert showIcon type="danger" className="mb-4">
                    {notice}
                </Alert>
            )}
            {login.error && (
                <Alert showIcon type="danger" className="mb-4">
                    {getErrorMessage(
                        login.error,
                        'No se pudo ingresar',
                        PLATFORM_ERROR_MESSAGES
                    )}
                </Alert>
            )}
            <form onSubmit={handleSubmit(submit)}>
                <FormContainer>
                    <FormItem
                        label="Usuario"
                        invalid={!!errors.username}
                        errorMessage={errors.username?.message}
                    >
                        <Input
                            autoComplete="username"
                            invalid={!!errors.username}
                            {...register('username')}
                        />
                    </FormItem>
                    <FormItem
                        label="Contraseña"
                        invalid={!!errors.password}
                        errorMessage={errors.password?.message}
                    >
                        <PasswordInput
                            autoComplete="current-password"
                            invalid={!!errors.password}
                            {...register('password')}
                        />
                    </FormItem>
                    <Button
                        block
                        variant="solid"
                        type="submit"
                        loading={login.isPending}
                    >
                        Ingresar
                    </Button>
                </FormContainer>
            </form>
        </PlatformAuthFrame>
    )
}

export default PlatformSignInPage

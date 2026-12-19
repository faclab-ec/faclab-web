import Input from '@/components/ui/Input'
import Button from '@/components/ui/Button'
import { FormItem, FormContainer } from '@/components/ui/Form'
import Alert from '@/components/ui/Alert'
import PasswordInput from '@/components/shared/PasswordInput'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { REDIRECT_URL_KEY } from '@/constants/app.constant'
import {
    SESSION_ENDED_REASON,
    SIGN_OUT_REASON_PARAM,
} from '@shared/lib/auth/session'
import useQuery from '@/utils/hooks/useQuery'
import { useSignOutReason } from '@/stores/useAuthStore'
import { isApiError } from '@/utils/errors/ApiError'
import { getErrorMessage } from '@shared/lib/getErrorMessage'
import type {
    CompletedLogin,
    Session,
    TenantOption,
    TwoFactorChallenge,
} from '@/@types/auth'
import { signInSchema, type SignInFormValues } from '../model/schemas'
import { TWO_FACTOR_ERROR_MESSAGES } from '../model/twoFactor'
import {
    useFinishLogin,
    useLogin,
    useSelectTenant,
    useTwoFactorLogin,
    useTwoFactorLoginEnroll,
    useTwoFactorLoginSetup,
    type LoginResult,
} from '../hooks/useAuth'
import { entryPathFor } from '../lib/entryPath'
import TenantPicker from '../components/TenantPicker'
import TwoFactorLoginStep from '../components/TwoFactorLoginStep'

const SELECTION_EXPIRED_MESSAGE =
    'La elección de empresa venció. Ingresa tus credenciales de nuevo.'

const SESSION_ENDED_MESSAGE =
    'Tu sesión terminó. Vuelve a iniciar sesión para continuar.'

type TenantSelectionStep = {
    selectionToken: string
    tenants: TenantOption[]
}

// Los del segundo factor (con LOGIN_LOCKED y TWO_FACTOR_REQUIRED) y los de las
// credenciales; NO_ACTIVE_TENANT: son correctas, pero ninguna empresa activa
const SIGN_IN_ERROR_MESSAGES = {
    ...TWO_FACTOR_ERROR_MESSAGES,
    INVALID_CREDENTIALS: 'Usuario o contraseña incorrectos.',
    NO_ACTIVE_TENANT:
        'Tu usuario no tiene acceso a ninguna empresa activa. Habla con el administrador de tu empresa.',
}

const signInErrorMessage = (err: unknown): string =>
    getErrorMessage(err, 'No se pudo iniciar sesión', SIGN_IN_ERROR_MESSAGES)

const SignInForm = () => {
    const navigate = useNavigate()
    const query = useQuery()
    const loginMutation = useLogin()
    const selectTenantMutation = useSelectTenant()
    const twoFactorLogin = useTwoFactorLogin()
    const twoFactorSetup = useTwoFactorLoginSetup()
    const twoFactorEnroll = useTwoFactorLoginEnroll()
    const finishLogin = useFinishLogin()
    // Se queda hasta el siguiente intento
    const [message, setMessage] = useState('')
    const signOutReason = useSignOutReason()
    // Los tokens del login (segundo factor, selección) solo viven aquí, en memoria
    const [twoFactor, setTwoFactor] = useState<TwoFactorChallenge | null>(null)
    const [selection, setSelection] = useState<TenantSelectionStep | null>(null)
    // El login que sigue al alta del segundo factor, hasta guardar los códigos
    const enrolledLogin = useRef<CompletedLogin | null>(null)

    // El store sobrevive a la redirección de ProtectedRoute; el parámetro, a
    // recargar la página
    const sessionEnded =
        signOutReason === SESSION_ENDED_REASON ||
        query.get(SIGN_OUT_REASON_PARAM) === SESSION_ENDED_REASON

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<SignInFormValues>({
        resolver: zodResolver(signInSchema),
        defaultValues: { username: '', password: '' },
    })

    const enter = (session: Session) =>
        navigate(entryPathFor(session, query.get(REDIRECT_URL_KEY)), {
            replace: true,
        })

    const proceed = (result: LoginResult) => {
        setTwoFactor(null)
        if (result.status === 'two-factor') {
            setTwoFactor(result.challenge)
        } else if (result.status === 'select-tenant') {
            setSelection(result)
        } else {
            enter(result.session)
        }
    }

    const onSubmit = async ({ username, password }: SignInFormValues) => {
        setMessage('')
        try {
            proceed(await loginMutation.mutateAsync({ username, password }))
        } catch (err) {
            setMessage(signInErrorMessage(err))
        }
    }

    const restart = (reason?: string) => {
        setTwoFactor(null)
        enrolledLogin.current = null
        if (reason) setMessage(reason)
    }

    const onSelectTenant = async (tenant: TenantOption) => {
        if (!selection) return
        setMessage('')
        try {
            enter(
                await selectTenantMutation.mutateAsync({
                    tenantId: tenant.id,
                    selectionToken: selection.selectionToken,
                })
            )
        } catch (err) {
            if (
                isApiError(err) &&
                (err.code === 'TOKEN_EXPIRED' || err.code === 'INVALID_TOKEN')
            ) {
                setSelection(null)
                setMessage(SELECTION_EXPIRED_MESSAGE)
            } else {
                setMessage(signInErrorMessage(err))
            }
        }
    }

    if (twoFactor) {
        const twoFactorToken = twoFactor.twoFactorToken
        return (
            <TwoFactorLoginStep
                key={twoFactorToken}
                step={twoFactor.step}
                verify={async (body) =>
                    proceed(
                        await twoFactorLogin.mutateAsync({
                            twoFactorToken,
                            body,
                        })
                    )
                }
                setup={() => twoFactorSetup.mutateAsync(twoFactorToken)}
                enroll={async (code) => {
                    const enrolled = await twoFactorEnroll.mutateAsync({
                        twoFactorToken,
                        code,
                    })
                    enrolledLogin.current = enrolled.login
                    return enrolled.recoveryCodes
                }}
                finish={async () => {
                    const login = enrolledLogin.current
                    if (!login) return
                    enrolledLogin.current = null
                    proceed(await finishLogin.mutateAsync(login))
                }}
                restart={restart}
            />
        )
    }

    if (selection) {
        const pending = selectTenantMutation.isPending
        return (
            <div>
                <div className="mb-8">
                    <h3 className="mb-1">Elige la empresa</h3>
                    <p>Tu usuario trabaja en varias empresas.</p>
                </div>
                {message && (
                    <Alert showIcon className="mb-4" type="danger">
                        <>{message}</>
                    </Alert>
                )}
                <TenantPicker
                    tenants={selection.tenants}
                    pendingId={
                        pending
                            ? selectTenantMutation.variables?.tenantId
                            : null
                    }
                    disabled={pending}
                    onSelect={onSelectTenant}
                />
                <Button
                    block
                    variant="plain"
                    className="mt-4"
                    disabled={pending}
                    onClick={() => setSelection(null)}
                >
                    Volver
                </Button>
            </div>
        )
    }

    return (
        <div>
            <div className="mb-8">
                <h3 className="mb-1">Bienvenido</h3>
                <p>Ingresa tus credenciales para continuar</p>
            </div>
            {message && (
                <Alert showIcon className="mb-4" type="danger">
                    <>{message}</>
                </Alert>
            )}
            {!message && sessionEnded && (
                <Alert showIcon className="mb-4" type="info">
                    {SESSION_ENDED_MESSAGE}
                </Alert>
            )}
            <form onSubmit={handleSubmit(onSubmit)}>
                <FormContainer>
                    <FormItem
                        label="Usuario"
                        invalid={!!errors.username}
                        errorMessage={errors.username?.message}
                    >
                        <Input
                            type="text"
                            autoComplete="username"
                            placeholder="Usuario"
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
                            placeholder="Contraseña"
                            invalid={!!errors.password}
                            {...register('password')}
                        />
                    </FormItem>
                    <Button
                        block
                        loading={isSubmitting}
                        variant="solid"
                        type="submit"
                        className="mt-2"
                    >
                        {isSubmitting ? 'Ingresando...' : 'Ingresar'}
                    </Button>
                </FormContainer>
            </form>
        </div>
    )
}

export default SignInForm

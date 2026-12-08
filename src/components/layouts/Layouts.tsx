import { lazy, Suspense } from 'react'
import { Route, Routes, useMatch } from 'react-router-dom'
import Loading from '@/components/shared/Loading'
import useAuth from '@/utils/hooks/useAuth'
import MustChangePasswordGuard from '@/components/route/MustChangePasswordGuard'
import RouteTracker from '@app/RouteTracker'

const AppLayout = lazy(() => import('./AppLayout'))
const AuthLayout = lazy(() => import('./AuthLayout'))
// La consola de plataforma (S8.5) tiene su propio diseño a pantalla completa:
// no va dentro del layout de una empresa ni del de su ingreso
const PlatformApp = lazy(() => import('@features/platform/pages/PlatformApp'))

const Layout = () => {
    const { authenticated } = useAuth()
    const platform = useMatch('/platform/*')

    return (
        <Suspense
            fallback={
                <div className="flex flex-auto flex-col h-[100vh]">
                    <Loading loading={true} />
                </div>
            }
        >
            {platform ? (
                <>
                    <RouteTracker />
                    <Routes>
                        <Route path="/platform/*" element={<PlatformApp />} />
                    </Routes>
                </>
            ) : (
                <>
                    <MustChangePasswordGuard />
                    {authenticated ? <AppLayout /> : <AuthLayout />}
                </>
            )}
        </Suspense>
    )
}

export default Layout

import { PERMISSION } from '@/constants/permissions.constant'
import { useCan } from '@/stores'
import OperationsSummary from './OperationsSummary'
import WelcomePanel from './WelcomePanel'

/**
 * Inicio de cada rol: el resumen para quien puede leerlo y, para los demás (el
 * cajero, también al cerrar su turno), accesos a lo que sí usan.
 */
const HomePage = () => {
    const canReadInventory = useCan(PERMISSION.REPORT_INVENTORY_READ)
    const canReadAlerts = useCan(PERMISSION.ALERT_READ)

    return canReadInventory && canReadAlerts ? (
        <OperationsSummary />
    ) : (
        <WelcomePanel />
    )
}

export default HomePage

import { notifyError, notifyWarning } from '@shared/ui/notify'
import { isApiError } from '@/utils/errors/ApiError'

/** faclab-core no deja a la empresa sin un administrador activo */
const notifyUserError = (err: unknown, title: string) =>
    isApiError(err) && err.code === 'LAST_ADMIN'
        ? notifyWarning(title, 'Debe quedar al menos un administrador activo')
        : notifyError(err, title)

export default notifyUserError

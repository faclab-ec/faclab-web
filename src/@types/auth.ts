import type { Permission } from '@/constants/permissions.constant'
import type { RoleCode } from '@/constants/roles.constant'

export type ApiMeta = {
    requestId: string
    timestamp: string
    pagination?: {
        total: number
        limit: number
        offset: number
    }
}

export type ApiEnvelope<T> = {
    data: T
    meta: ApiMeta
}

export type ApiErrorItem = {
    code: string
    message: string
    field?: string | null
    /** Por qué la política rechazó una contraseña (WEAK_PASSWORD, S9.4) */
    reason?: string
    /** Productos que usan una categoría que no se pudo eliminar (RECORD_IN_USE) */
    productCount?: number
    /** El producto que no se puede vender, cotizar ni comprar (PRODUCT_INACTIVE) */
    productId?: number
    productName?: string
}

export type ApiErrorResponse = {
    errors: ApiErrorItem[]
    meta: ApiMeta
}

/** Empresa (un RUC) a la que pertenece el usuario */
export type TenantSummary = {
    id: string
    ruc: string
    legalName: string
    tradeName: string | null
}

/** Empresa elegible al iniciar sesión o al cambiar de empresa */
export type TenantOption = TenantSummary & {
    /** Rol del usuario en esa empresa */
    role: RoleCode
}

/** Sucursal activa a la que el usuario puede entrar */
export type BranchSummary = {
    id: number
    /** Código de establecimiento SRI, de 001 a 999 */
    establishmentCode: string
    name: string
    isMain: boolean
}

/** Suscripción de la empresa (S8.4): `/me` la trae para todos los roles */
export type SessionSubscription = {
    planName: string | null
    status: 'trial' | 'active' | 'suspended' | 'cancelled'
    trialEndsAt: string | null
    /** Suspendida, cancelada o con la prueba vencida: solo se puede consultar */
    readOnly: boolean
    /** Los comprobantes del mes llegaron al límite del plan */
    documentsLimitReached: boolean
}

export type Session = {
    id: number
    username: string
    /** Nombre con el que firma documentos; null si solo tiene username */
    fullName: string | null
    role: RoleCode
    permissions: Permission[]
    mustChangePassword: boolean
    /** Empresa de la sesión (claim `tid` del token) */
    tenant: TenantSummary
    /** Todas las empresas activas del usuario, la actual incluida */
    tenants: TenantOption[]
    /** Sucursales activas a las que puede entrar, ordenadas por código */
    branches: BranchSummary[]
    /** Desde faclab-core S8.4; falta en un core anterior */
    subscription?: SessionSubscription
}

export type LoginRequest = {
    username: string
    password: string
}

/**
 * El refresh token no viene aquí: llega en la cookie HttpOnly
 * `__Secure-faclab_refresh` (`faclab_refresh` sin HTTPS).
 */
export type TokenPair = {
    accessToken: string
    tokenType: 'Bearer'
    expiresIn: number
    tenant: TenantSummary
}

/**
 * Login de un usuario con varias empresas: un token de selección de pocos
 * minutos (sin cookie de refresh) para `POST /api/auth/select-tenant`.
 */
export type TenantSelection = {
    selectionToken: string
    expiresIn: number
    tenants: TenantOption[]
}

/** El login después de la contraseña, cuando no hay que dar más factores */
export type CompletedLogin = TokenPair | TenantSelection

/**
 * Lo que pide el login después de la contraseña (S9.5): `verify`, un código de
 * la app autenticadora (o uno de recuperación); `enroll`, configurarla, porque
 * el usuario debe tener el segundo factor y todavía no lo tiene.
 */
export const TWO_FACTOR_STEPS = ['verify', 'enroll'] as const
export type TwoFactorStep = (typeof TWO_FACTOR_STEPS)[number]

/** Contraseña correcta: el token (solo en memoria, pocos minutos) para el segundo paso */
export type TwoFactorChallenge = {
    twoFactorToken: string
    expiresIn: number
    step: TwoFactorStep
}

export type LoginResponse = CompletedLogin | TwoFactorChallenge

/** Un código de la app o uno de los códigos de recuperación, uno de los dos */
export type TwoFactorCode = { code: string } | { recoveryCode: string }

/** Lo que necesita la app autenticadora; se muestra una sola vez */
export type TwoFactorSetup = {
    /** La clave en base32, para escribirla a mano */
    secret: string
    otpauthUri: string
    /** El QR como data URI (`image/svg+xml`), para un `<img>` */
    qrSvg: string
}

/** Códigos de un solo uso por si pierde el teléfono; se muestran una sola vez */
export type RecoveryCodes = {
    recoveryCodes: string[]
}

/** El segundo factor quedó activo en el login: los códigos y el login que sigue */
export type EnrolledLogin = RecoveryCodes & {
    login: CompletedLogin
}

/** El segundo factor del usuario, desde su cuenta */
export type TwoFactorStatus = {
    enabled: boolean
    enabledAt: string | null
    recoveryCodesLeft: number
    /** Su rol (o ser operador de la plataforma) se lo exige */
    required: boolean
}

/** Apagarlo o pedir códigos nuevos pide la contraseña y un código */
export type TwoFactorReauthRequest = TwoFactorCode & {
    password: string
}

export type SelectTenantRequest = {
    tenantId: string
}

export type RefreshResponse = TokenPair

export type MeResponse = Session

export type ChangePasswordRequest = {
    currentPassword: string
    newPassword: string
}

/** Una sesión activa del usuario, en cualquiera de sus empresas (S9.4) */
export type AuthSessionInfo = {
    id: number
    tenantId: string
    tenantName: string | null
    createdAt: string
    lastUsedAt: string
    /** Cuándo termina si no se usa antes; nunca después de su vida máxima */
    expiresAt: string
    userAgent: string | null
    ipAddress: string | null
    /** La sesión de esta pestaña */
    current: boolean
}

/** Cerrar sesiones pide la contraseña otra vez */
export type RevokeSessionsRequest = {
    password: string
}

export type RevokedSessions = {
    revoked: number
}

export type AdminUserResponse = {
    id: number
    username: string
    email: string
    fullName: string | null
    role: RoleCode
    isActive: boolean
    mustChangePassword: boolean
    /** Activó la verificación en dos pasos (S9.5) */
    twoFactorEnabled: boolean
    lastLoginAt: string | null
    createdAt: string
}

export type AdminUserListParams = {
    limit?: number
    offset?: number
    isActive?: boolean
    role?: RoleCode
}

export type CreateUserRequest = {
    username: string
    email: string
    password: string
    role: RoleCode
    fullName?: string | null
}

export type UpdateUserProfileRequest = {
    fullName: string | null
}

export type UpdateUserRoleRequest = {
    role: RoleCode
}

export type ResetUserPasswordRequest = {
    newPassword: string
}

/** Sucursales a las que puede entrar un usuario en la empresa; vacío: todas */
export type UserBranchAccess = {
    userId: number
    branchIds: number[]
}

export type UpdateUserBranchesRequest = {
    branchIds: number[]
}

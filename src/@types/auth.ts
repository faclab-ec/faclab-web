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

export type LoginResponse = TokenPair | TenantSelection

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

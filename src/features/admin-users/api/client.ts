import appConfig from '@/configs/app.config'
import { httpClient } from '@shared/lib/http/httpClient'
import type { DataResponse, PaginatedResponse } from '@/@types/api'
import type {
    AdminUserResponse,
    AdminUserListParams,
    CreateUserRequest,
    UpdateUserProfileRequest,
    UpdateUserRoleRequest,
    ResetUserPasswordRequest,
    UpdateUserBranchesRequest,
    UserBranchAccess,
} from '@/@types/auth'

const BASE = appConfig.adminUsersApiHost

export const listUsers = (params?: AdminUserListParams) =>
    httpClient.get<PaginatedResponse<AdminUserResponse>>(BASE, { params })

export const getUser = (id: number) =>
    httpClient.get<DataResponse<AdminUserResponse>>(`${BASE}/${id}`)

export const createUser = (data: CreateUserRequest) =>
    httpClient.post<DataResponse<AdminUserResponse>>(BASE, data)

export const updateRole = (id: number, data: UpdateUserRoleRequest) =>
    httpClient.put<DataResponse<AdminUserResponse>>(`${BASE}/${id}/role`, data)

export const updateProfile = (id: number, data: UpdateUserProfileRequest) =>
    httpClient.put<DataResponse<AdminUserResponse>>(
        `${BASE}/${id}/profile`,
        data
    )

export const activateUser = (id: number) =>
    httpClient.post<DataResponse<AdminUserResponse>>(`${BASE}/${id}/activate`)

export const deactivateUser = (id: number) =>
    httpClient.post<DataResponse<AdminUserResponse>>(`${BASE}/${id}/deactivate`)

// Cierra todas las sesiones del usuario en la empresa (S9.4): sus tokens dejan
// de servir en segundos
export const revokeUserSessions = (id: number) =>
    httpClient.post<DataResponse<{ userId: number; revoked: number }>>(
        `${BASE}/${id}/revoke-sessions`
    )

// Borra su segundo factor y sus códigos de recuperación y cierra sus sesiones
// (S9.5): en su próximo ingreso lo configura de nuevo. Auditado.
export const resetTwoFactor = (id: number) =>
    httpClient.post<DataResponse<AdminUserResponse>>(
        `${BASE}/${id}/reset-two-factor`
    )

export const resetPassword = (id: number, data: ResetUserPasswordRequest) =>
    httpClient.post<DataResponse<AdminUserResponse>>(
        `${BASE}/${id}/reset-password`,
        data
    )

// Sin sucursales, el usuario entra a todas. Cambiarlas cierra sus sesiones en
// la empresa (S9.4): vuelve a entrar con las nuevas.
export const getUserBranches = (id: number) =>
    httpClient.get<DataResponse<UserBranchAccess>>(`${BASE}/${id}/branches`)

export const updateUserBranches = (
    id: number,
    data: UpdateUserBranchesRequest
) =>
    httpClient.put<DataResponse<UserBranchAccess>>(
        `${BASE}/${id}/branches`,
        data
    )

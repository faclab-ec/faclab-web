import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as api from '../api/client'
import type {
    AdminUserListParams,
    CreateUserRequest,
    UpdateUserRoleRequest,
    ResetUserPasswordRequest,
} from '@/@types/auth'
import type { RoleCode } from '@/constants/roles.constant'

const USERS_KEY = ['admin-users'] as const

export const useAdminUsers = (params?: AdminUserListParams) =>
    useQuery({
        queryKey: [...USERS_KEY, params],
        queryFn: async () => {
            const response = await api.listUsers(params)
            return {
                items: response.data,
                pagination: response.meta.pagination,
            }
        },
    })

export const useCreateAdminUser = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (data: CreateUserRequest) =>
            api.createUser(data).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useUpdateUserRole = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({ id, role }: { id: number; role: RoleCode }) =>
            api
                .updateRole(id, { role } as UpdateUserRoleRequest)
                .then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useUpdateUserProfile = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            id,
            fullName,
        }: {
            id: number
            fullName: string | null
        }) => api.updateProfile(id, { fullName }).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useActivateUser = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (id: number) => api.activateUser(id).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useDeactivateUser = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (id: number) => api.deactivateUser(id).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useRevokeUserSessions = () =>
    useMutation({
        mutationFn: (id: number) =>
            api.revokeUserSessions(id).then((r) => r.data),
    })

export const useResetUserTwoFactor = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (id: number) => api.resetTwoFactor(id).then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useResetUserPassword = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            id,
            newPassword,
        }: {
            id: number
            newPassword: string
        }) =>
            api
                .resetPassword(id, {
                    newPassword,
                } as ResetUserPasswordRequest)
                .then((r) => r.data),
        onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
    })
}

export const useUserBranches = (id: number) =>
    useQuery({
        queryKey: [...USERS_KEY, id, 'branches'],
        queryFn: async () => (await api.getUserBranches(id)).data,
    })

export const useUpdateUserBranches = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({ id, branchIds }: { id: number; branchIds: number[] }) =>
            api.updateUserBranches(id, { branchIds }).then((r) => r.data),
        onSuccess: (_access, { id }) =>
            qc.invalidateQueries({ queryKey: [...USERS_KEY, id, 'branches'] }),
    })
}

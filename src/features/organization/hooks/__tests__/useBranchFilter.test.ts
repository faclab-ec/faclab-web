import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { ROLE } from '@/constants/roles.constant'
import { useAuthStore, useWorkplaceStore } from '@/stores'
import type { BranchSummary } from '@/@types/auth'
import { useBranchFilter } from '../useBranchFilter'

const TENANT_ID = 'tenant-a'

const MAIN: BranchSummary = {
    id: 1,
    establishmentCode: '001',
    name: 'Matriz',
    isMain: true,
}
const NORTH: BranchSummary = {
    id: 2,
    establishmentCode: '002',
    name: 'Norte',
    isMain: false,
}

const signIn = (branches: BranchSummary[]) =>
    useAuthStore.getState().signIn(
        { accessToken: 'at', expiresIn: 900 },
        {
            id: 1,
            username: 'ana',
            fullName: null,
            role: ROLE.ADMIN,
            permissions: [],
            mustChangePassword: false,
            tenant: {
                id: TENANT_ID,
                ruc: '0190000000001',
                legalName: 'A',
                tradeName: null,
            },
            tenants: [],
            branches,
        }
    )

const selectInHeader = (branchId: number) =>
    act(() => useWorkplaceStore.getState().selectBranch(TENANT_ID, branchId))

beforeEach(() => {
    localStorage.clear()
    useAuthStore.getState().clear()
    useWorkplaceStore.setState({ branchByTenant: {}, terminalByBranch: {} })
})

describe('useBranchFilter', () => {
    it('starts at the branch of the header and follows it', () => {
        signIn([MAIN, NORTH])
        const onChange = vi.fn()
        const { result } = renderHook(() => useBranchFilter({ onChange }))
        expect(result.current.branchId).toBe(1)
        expect(onChange).not.toHaveBeenCalled()

        selectInHeader(2)

        expect(result.current.branchId).toBe(2)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('shows another branch, or all of them, without changing the header', () => {
        signIn([MAIN, NORTH])
        const onChange = vi.fn()
        const { result } = renderHook(() => useBranchFilter({ onChange }))

        act(() => result.current.change(null))
        expect(result.current.branchId).toBeNull()
        expect(result.current.showsAll).toBe(true)
        expect(useWorkplaceStore.getState().branchByTenant).toEqual({})

        act(() => result.current.reset())
        expect(result.current.branchId).toBe(1)
        expect(onChange).toHaveBeenCalledTimes(2)
    })

    it('starts with all of them when a link asks for it, and still follows the header', () => {
        signIn([MAIN, NORTH])
        const { result } = renderHook(() =>
            useBranchFilter({ startWithAll: true })
        )
        expect(result.current.branchId).toBeNull()

        selectInHeader(2)
        expect(result.current.branchId).toBe(2)
    })

    it("doesn't filter with a single branch: there is nothing to choose", () => {
        signIn([NORTH])
        const { result } = renderHook(() => useBranchFilter())
        expect(result.current.branchId).toBeNull()
        expect(result.current.showsAll).toBe(false)
    })
})

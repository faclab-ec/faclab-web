import { useMemo } from 'react'
import isEmpty from 'lodash/isEmpty'

/** Sin autoridad que exigir, o sin saber la del usuario, se muestra */
export function hasAuthority(
    userAuthority: string[] = [],
    authority: string[] = [],
    emptyCheck = false
): boolean {
    if (isEmpty(authority) || isEmpty(userAuthority)) {
        return !emptyCheck
    }
    return authority.some((role) => userAuthority.includes(role))
}

function useAuthority(
    userAuthority: string[] = [],
    authority: string[] = [],
    emptyCheck = false
) {
    return useMemo(
        () => hasAuthority(userAuthority, authority, emptyCheck),
        [authority, userAuthority, emptyCheck]
    )
}

export default useAuthority

/** «001 · Matriz», como en el selector de la cabecera */
export const branchLabel = (branch: {
    establishmentCode: string
    name: string
}): string => `${branch.establishmentCode} · ${branch.name}`

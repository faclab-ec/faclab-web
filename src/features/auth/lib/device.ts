// El navegador y el sistema de un user agent, para que el usuario reconozca
// sus sesiones (S9.4). Sin dependencias: solo los casos comunes, en orden
// (Edge y Opera también dicen "Chrome"; Chrome también dice "Safari").

const BROWSERS: [RegExp, string][] = [
    [/Edg(e|A|iOS)?\//, 'Edge'],
    [/OPR\/|Opera/, 'Opera'],
    [/Firefox\/|FxiOS\//, 'Firefox'],
    [/Chrome\/|CriOS\//, 'Chrome'],
    [/Version\/.*Safari\//, 'Safari'],
]

const SYSTEMS: [RegExp, string][] = [
    [/Windows/, 'Windows'],
    [/Android/, 'Android'],
    [/iPhone|iPad|iPod/, 'iOS'],
    [/CrOS/, 'ChromeOS'],
    [/Mac OS X|Macintosh/, 'macOS'],
    [/Linux/, 'Linux'],
]

const match = (value: string, table: [RegExp, string][]) =>
    table.find(([pattern]) => pattern.test(value))?.[1]

/** "Chrome en Windows", "Safari en iOS"; lo que se sepa del resto */
export function describeDevice(userAgent: string | null): string {
    if (!userAgent) return 'Dispositivo desconocido'
    const browser = match(userAgent, BROWSERS)
    const system = match(userAgent, SYSTEMS)
    if (browser && system) return `${browser} en ${system}`
    return browser ?? system ?? 'Navegador desconocido'
}

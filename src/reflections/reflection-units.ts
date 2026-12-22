/** The texture units the cubemaps that surfaces reflect are bound to while a view is drawn. */
/**
 * @type {Readonly<{sky: number, probe: number}>}
 * @description Defines the texture unit indices used for binding cubemaps for reflection purposes.
 */
export const REFLECTION_UNITS = { sky: 14, probe: 15 } as const;
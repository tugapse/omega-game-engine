/**
 * @description Defines the structure for specifying the texture paths for the six sides of a cubemap.
 * This interface ensures that all necessary directional texture references (right, left, up, bottom, front, back)
 * are present when handling cubemap data.
 */
export interface ICubemapSides { right: string, left: string, up: string, bottom: string, front: string, back: string }
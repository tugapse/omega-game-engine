/**
 * @description Defines the possible face culling modes used in WebGL rendering.
 * This enumeration maps logical states (FRONT, BACK, NONE) to their corresponding
 * constants provided by the WebGL2RenderingContext.
 */
export enum CullFace{

    FRONT = WebGL2RenderingContext.FRONT,
    BACK = WebGL2RenderingContext.BACK,
    NONE = WebGL2RenderingContext.NONE,
}
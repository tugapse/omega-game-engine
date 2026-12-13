/**
 * Defines the winding order for faces in 3D rendering contexts.
 * This enum maps to specific WebGL rendering context constants.
 */
export enum FaceWinding {
    /**
     * Counter-clockwise winding. This is the WebGL default.
     */
    CounterClockwise = WebGL2RenderingContext.CCW,

    /**
     * Clockwise winding.
     */
    Clockwise = WebGL2RenderingContext.CW
}
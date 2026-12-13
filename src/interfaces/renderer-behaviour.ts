/**
 * @description Defines the interface for any object capable of rendering behavior using WebGL2.
 * This ensures that any renderer implementation adheres to a standard contract for accessing and manipulating the GL context.
 */
export interface IRendererBehaviour {
    /** The underlying WebGL2 rendering context instance. */
    _gl: WebGL2RenderingContext;
    /**
     * Sets the WebGL2 rendering context for this behaviour implementation.
     * @param gl The WebGL2RenderingContext to assign.
     */
    setGl(gl: WebGL2RenderingContext): void;
}
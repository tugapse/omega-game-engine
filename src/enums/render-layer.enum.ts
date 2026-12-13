/**
 * @description Defines the rendering layers used within the engine pipeline.
 * These layers dictate the order in which different graphical elements are drawn to the screen.
 */
export enum RenderLayer{
    PRE_SCENE  = 1,
    OPAQUE  = 2,
    TRANSPARENT  = 3,
    POST_SCENE  = 4,
    SKYBOX  = 5
}
/**
 * @fileoverview Defines enumeration constants for source and destination blending factors used in WebGL rendering contexts.
 * @module gl/blend.enum
 */
// Enums for source and destination blending factors
/**
 * @enum {number} BlendingSourceFactor
 * @description Defines the factors used for the source color during blending operations.
 */
export enum BlendingSourceFactor {
    SRC_ALPHA = WebGL2RenderingContext.SRC_ALPHA,
    ONE = WebGL2RenderingContext.ONE,
}

/**
 * @enum {number} BlendingDestinationFactor
 * @description Defines the factors used for the destination color during blending operations.
 */
export enum BlendingDestinationFactor {
    ONE_MINUS_SRC_ALPHA = WebGL2RenderingContext.ONE_MINUS_SRC_ALPHA,
    ONE = WebGL2RenderingContext.ONE,
    ZERO = WebGL2RenderingContext.ZERO,
}
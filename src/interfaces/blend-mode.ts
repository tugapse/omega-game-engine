/**
 * @description Defines the structure for blending modes used in rendering operations.
 * This interface specifies the source and destination factors used when blending colors.
 */
import { BlendingSourceFactor, BlendingDestinationFactor } from "../enums/gl/blend.enum";

/**
 * @interface BlendingMode
 * @description Defines the parameters for a specific blending operation.
 */
export interface BlendingMode {
    /**
     * @property {BlendingSourceFactor} sourcefactor - The factor applied to the source color.
     */
    sourcefactor: BlendingSourceFactor;
    /**
     * @property {BlendingDestinationFactor} destfactor - The factor applied to the destination color.
     */
    destfactor: BlendingDestinationFactor;
}
/**
 * @fileoverview Defines the metadata structure for classes within the engine.
 * This interface provides a standardized way to describe and locate classes.
 */
import { ClassType } from "../enums/class-type.enum";

/**
 * @interface ClassMetadata
 * @description Defines the metadata structure associated with a specific class.
 */
export interface ClassMetadata {
    /**
     * @property {string} name - The unique name of the class.
     */
    name: string;
    /**
     * @property {ClassType} type - The enumerated type of the class.
     */
    type: ClassType;
    /**
     * @property {string} path - The file path where the class is defined.
     */
    path: string;
    /**
     * @property {string} [description] - An optional detailed description of the class's purpose.
     */
    description?: string;
}
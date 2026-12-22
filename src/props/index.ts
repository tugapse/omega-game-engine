/**
 * @fileoverview This file serves as the main export barrel for the properties module.
 * It aggregates exports from various sub-modules related to property handling,
 * including binary reading, setting properties, and impostor plane/baker logic.
 */
export * from './prop-bin-reader';
export * from './prop-set';
export * from './impostor/impostor-planes';
export * from './impostor/impostor-baker';
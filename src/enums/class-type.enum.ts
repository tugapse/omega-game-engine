/**
 * @description Defines the enumeration of various class types used within the Omega Engine.
 * This enum provides standardized string identifiers for different components
 * such as Entities, Materials, Shaders, and Scene structures.
 */
export enum ClassType {
  EntityBehaviour = "EntityBehaviour",
  RenderBehaviour = "RenderBehaviour",
  RenderPipeline = "RenderPipeline",
  Material = "Material",
  Shader = "Shader",
  Light = "Light",
  Entity = "Entity",
  Scene = "Scene",
  Transform = "Transform",
  Mesh = "Mesh",
  /** A step of an emitter's or listener's filter list. */
  AudioFilter = "AudioFilter"
}
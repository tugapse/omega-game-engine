import { ClassType } from "../enums/class-type.enum";
import { ClassMetadata } from "../interfaces/class-metadata";

/**
 * Manages the registration and instantiation of classes based on string identifiers.
 * This class acts as a centralized dependency injection container for object creation.
 */
export class ObjectInstanciator {
  /**
    A map that stores dependency injection functions for instantiating classes.
   * @private
    
   * @type {{ [key: string]: Function }}
   */
  private static dependecies: { [key: string]: Function } = {};
  private static metadata: { [key: string]: ClassMetadata } = {};

  /**
    Adds a class constructor or factory function as a dependency for instantiation.
    
   * @param {string} className - The name of the class.
   * @param {Function} func - The constructor or factory function to be called for instantiation.
   * @param {ClassMetadata} [metadata] - Optional metadata associated with the class.
   * @returns {void}
   */
  public static addDependency(className: string, func: Function, metadata?: ClassMetadata): void {
    ObjectInstanciator.dependecies[className] = func;
    if (metadata) {
      ObjectInstanciator.metadata[className] = metadata;
    }
  }

  /**
  Adds a class constructor or factory function as a dependency for instantiation.
  
 * @param {string} className - The name of the class.
 * @param {Function} func - The constructor or factory function to be called for instantiation.
 * @returns {void}
 */
  public static getDependency(className: string): Function {
    return ObjectInstanciator.dependecies[className];
  }

  /**
    Instantiates an object from a registered class name.
    
   * @param {string} className - The name of the class to instantiate.
   * @param {any[]} [args] - Optional arguments to pass to the constructor/factory function.
   * @returns {T | undefined} - A new instance of the specified class, or undefined if the class is not found.
   */
  public static instanciateObjectFromJsonData<T>(className: string, args?: any[]): T | undefined {
    if (this.dependecies[className]) {
      if (args && args.length > 0) {
        return this.dependecies[className](...args) as T;
      } else {
        return this.dependecies[className]() as T;
      }
    } else {
      console.warn("[warn] Class Object not found! Implement Class instancing for: ", className);
    }
    return undefined;
  }

  /**
   * Retrieves metadata for classes, optionally filtered by one or more class types.
   * 
   * @param {ClassType | ClassType[]} [types] - A single class type or an array of class types to filter by.
   * @returns {ClassMetadata[]} - An array of metadata objects matching the specified types.
   */
  public static getMetadata(types?: ClassType | ClassType[]): ClassMetadata[] {
    const allMetadata = Object.values(ObjectInstanciator.metadata);
    if (!types) {
      return allMetadata;
    }
    const typesArray = Array.isArray(types) ? types : [types];
    return allMetadata.filter(meta => typesArray.includes(meta.type));
  }
}
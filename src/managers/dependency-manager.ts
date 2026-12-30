import { ShaderCode } from '../shaders/shader-code';
import { GraphMaterial, GraphShader, GraphUnlitShader } from '../shader-graph';
import { TerrainBehaviour } from '../terrain/terrain-behaviour';
import { ColliderBehaviour } from '../physics/collider-behaviour';
import { SpriteAnimatorBehaviour, SpriteRendererBehaviour, SpriteShapeBehaviour, TilemapBehaviour } from '../sprites';
import { RigidBodyBehaviour } from '../physics/rigid-body-behaviour';
import { TerrainVegetationBehaviour } from '../terrain/terrain-vegetation';
import { TerrainGrassBehaviour } from '../terrain/terrain-grass';
import { TerrainPebblesBehaviour } from '../terrain/terrain-pebbles';
import { TerrainOutcropsBehaviour } from '../terrain/terrain-outcrops';
import { TerrainErosionBehaviour } from '../terrain/terrain-erosion-rules';
import { ParticleShader } from '../particles/particle-shader';
import { ParticleSystemBehaviour } from '../particles/particle-system-behaviour';
import { PostProcessVolume } from '../post-processing/post-process-volume';
import { ReflectionProbe } from '../reflections/reflection-probe';
import { WaterBehaviour } from '../water/water-behaviour';
import { WaterVolumeBehaviour } from '../water/water-volume-behaviour';
import { TextBehaviour } from '../text/text-behaviour';
import { LoadingProgressBehaviour, UiCanvas, UiRect, UiPanel, UiImage, UiText, UiProgress, UiButton, UiToggle, UiSlider, UiInput, UiLayout, UiScroll, UiAppear } from '../ui';
import { AudioEmitterBehaviour } from '../audio/audio-emitter-behaviour';
import { AudioListenerBehaviour } from '../audio/audio-listener-behaviour';
import { SkinnedMeshRendererBehaviour } from '../behaviours/renderer/skinned-mesh-renderer-behaviour';
import { Animator } from '../animation/animator';
import { EntityBehaviour, MeshRendererBehaviour, RendererBehaviour } from '../behaviours';
import { CameraFlyBehaviour } from '../behaviours/camera-fly-behaviour';
import { CameraOrbitBehaviour } from '../behaviours/camera-orbit-behaviour';
import { SunBehaviour } from '../behaviours/sun-behaviour';
import { RotateBehaviour } from '../behaviours/rotate-behaviour';
import { PropRendererBehaviour } from '../props/prop-renderer-behaviour';
import { SkyboxRenderer } from '../behaviours/renderer/skybox-renderer';
import { Transform } from '../core';
import { Color } from '../core/color';
import { MeshData } from '../core/mesh';
import { ObjectInstanciator } from '../core/object-instanciator';
import { Camera } from '../entities/camera';
import { SceneEntity } from '../entities/entity';
import {
  DirectionalLight,
  Light,
  PointLight,
  SpotLight,
} from '../entities/lights';
import { ColorMaterial } from '../materials/color-material';
import { CubemapMaterial } from '../materials/cubemap-material';
import { LitMaterial } from '../materials/lit-material';
import { UnlitMaterial } from '../materials/unlit-material';
import { CubePrimitive } from '../primitives/cube-primitive';
import { PlanePrimitive } from '../primitives/plane-primitive';
import { QuadPrimitive } from '../primitives/quad-primitive';
import { SkyboxPrimitive } from '../primitives/skybox-primitive';
import { SpherePrimitive } from '../primitives/sphere-primitive';
import { TrianglePrimitive } from '../primitives/triangle-primitive';
import { LitShader } from '../shaders/lit-shader';
import { Shader } from '../shaders/shader';
import { SkyboxShader } from '../shaders/skybox-shader';
import { UnlitShader } from '../shaders/unlit-shader';
import { SpriteShader } from '../shaders/sprite-shader';
import { ClassType } from '../enums/class-type.enum';
import { SkyboxMaterial } from '../materials/skybox-material';
import { AudioFilterRegistry } from '../audio/filters/register';

/**
 * @class DependencyManager
 * @description Manages the registration of all core classes, entities, behaviours, and materials
 * into the global ObjectInstanciator system for dependency injection.
 */
export class DependencyManager {
  /**
    Registers all necessary classes and their instantiation methods with the SceneManager's dependency injection system.
   * @private
   * @returns {void}
   */
  public registerDependencies(): void {
    // Entities
    ObjectInstanciator.addDependency(
      'SceneEntity',
      (name: string, transform?: Transform) => new SceneEntity(name, transform),
      {
        name: 'SceneEntity',
        type: ClassType.Entity,
        path: 'Entities',
        description: 'Base Entity for all entities in the scene.',
      },
    );

    ObjectInstanciator.addDependency('Camera', Camera.instanciate, {
      name: 'Camera',
      type: ClassType.Entity,
      path: 'Entities',
      description:
        'Represents a camera in the 3D scene, generating view and projection matrices.',
    });

    ObjectInstanciator.addDependency('Light', Light.instanciate, {
      name: 'Light',
      type: ClassType.Light,
      path: 'Entities/Light',
      description:
        'Ambient light source providing general illumination to the scene without a specific direction or position.',
    });

    ObjectInstanciator.addDependency('PointLight', PointLight.instanciate, {
      name: 'PointLight',
      type: ClassType.Light,
      path: 'Entities/Light',
      description:
        'A light source that emits light in all directions from a single point.',
    });

    ObjectInstanciator.addDependency('SpotLight', SpotLight.instanciate, {
      name: 'SpotLight',
      type: ClassType.Light,
      path: 'Entities/Light',
      description:
        'A light source that casts a cone of light in a specific direction.',
    });

    ObjectInstanciator.addDependency(
      'DirectionalLight',
      DirectionalLight.instanciate,
      {
        name: 'DirectionalLight',
        type: ClassType.Light,
        path: 'Entities/Light',
        description:
          'A directional light source simulating light from a distant source like the sun.',
      },
    );

    ObjectInstanciator.addDependency('Color', () => new Color());
    ObjectInstanciator.addDependency('Transform', () => new Transform(), {
      name: 'Transform',
      type: ClassType.Transform,
      path: 'Core',
      description:
        'Represents the position, rotation, and scale of an object in 3D space.',
    });

    // Geometry
    ObjectInstanciator.addDependency('MeshData', MeshData.instanciate, {
      name: 'MeshData',
      type: ClassType.Mesh,
      path: 'Geometry',
      description:
        'Base class for geometric mesh data holding vertices, normals, and UVs.',
    });
    ObjectInstanciator.addDependency(
      'CubePrimitive',
      CubePrimitive.instanciate,
      {
        name: 'CubePrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A primitive mesh representing a 3D cube.',
      },
    );
    ObjectInstanciator.addDependency(
      'PlanePrimitive',
      PlanePrimitive.instanciate,
      {
        name: 'PlanePrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A flat square grid on the XZ plane.',
      },
    );
    ObjectInstanciator.addDependency(
      'QuadPrimitive',
      QuadPrimitive.instanciate,
      {
        name: 'QuadPrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A primitive mesh representing a 2D quad/plane.',
      },
    );
    ObjectInstanciator.addDependency(
      'SpherePrimitive',
      SpherePrimitive.instanciate,
      {
        name: 'SpherePrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A primitive mesh representing a 3D sphere.',
      },
    );
    ObjectInstanciator.addDependency(
      'SkyboxPrimitive',
      SkyboxPrimitive.instanciate,
      {
        name: 'SkyboxPrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A primitive mesh specifically structured for skyboxes.',
      },
    );
    ObjectInstanciator.addDependency(
      'TrianglePrimitive',
      TrianglePrimitive.instanciate,
      {
        name: 'TrianglePrimitive',
        type: ClassType.Mesh,
        path: 'Geometry/Primitives',
        description: 'A primitive mesh representing a simple 2D triangle.',
      },
    );

    // Shaders
    ObjectInstanciator.addDependency('Shader', Shader.instanciate, {
      name: 'Shader',
      type: ClassType.Shader,
      path: 'Shaders',
      description:
        'Base class managing the creation and compilation of WebGL shader programs.',
    });
    ObjectInstanciator.addDependency('SkyboxShader', SkyboxShader.instanciate, {
      name: 'SkyboxShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description: 'A specialized shader for rendering cubemap skyboxes.',
    });
    ObjectInstanciator.addDependency('UnlitShader', UnlitShader.instanciate, {
      name: 'UnlitShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description:
        'A shader for rendering unlit materials not affected by scene lights.',
    });
    ObjectInstanciator.addDependency('SpriteShader', SpriteShader.instanciate, {
      name: 'SpriteShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description: 'The shader of sprites, tilemaps and sprite shapes, lit in the XY plane or not.',
    });
    ObjectInstanciator.addDependency('ParticleShader', ParticleShader.instanciate, {
      name: 'ParticleShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description: 'The shader of particles that are images: facing the camera, with a colour each.',
    });
    ObjectInstanciator.addDependency('GraphShader', GraphShader.instanciate, {
      name: 'GraphShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description: 'A lit shader made by a shader graph.',
    });
    ObjectInstanciator.addDependency('GraphUnlitShader', GraphUnlitShader.instanciate, {
      name: 'GraphUnlitShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description: 'An unlit shader made by a shader graph.',
    });
    ObjectInstanciator.addDependency('LitShader', LitShader.instanciate, {
      name: 'LitShader',
      type: ClassType.Shader,
      path: 'Shaders',
      description:
        'A shader for rendering objects with lighting and normal mapping, implementing the Phong lighting model.',
    });

    // Behaviours (Renderers)
    ObjectInstanciator.addDependency(
      'EntityBehaviour',
      EntityBehaviour.instanciate,
      {
        name: 'EntityBehaviour',
        type: ClassType.EntityBehaviour,
        path: 'Behaviours',
        description: 'Base class for all entity behaviours.',
      },
    );
    ObjectInstanciator.addDependency(
      'RendererBehaviour',
      RendererBehaviour.instanciate,
      {
        name: 'RendererBehaviour',
        type: ClassType.RenderBehaviour,
        path: 'Behaviours/Renderers',
        description: 'Base class for all rendering behaviours.',
      },
    );
    ObjectInstanciator.addDependency(
      'MeshRendererBehaviour',
      MeshRendererBehaviour.instanciate,
      {
        name: 'MeshRendererBehaviour',
        type: ClassType.RenderBehaviour,
        path: 'Behaviours/Renderers',
        description:
          'Renders 3D meshes using the assigned material and shader.',
      },
    );
    ObjectInstanciator.addDependency(
      'SkinnedMeshRendererBehaviour',
      SkinnedMeshRendererBehaviour.instanciate,
      {
        name: 'SkinnedMeshRendererBehaviour',
        type: ClassType.RenderBehaviour,
        path: 'Behaviours/Renderers',
        description: 'Renders a mesh from a model file, deformed by its bone entities.',
      },
    );
    // Without metadata: it is made with a prop, not added empty from a menu.
    ObjectInstanciator.addDependency('PropRendererBehaviour', PropRendererBehaviour.instanciate);
    ObjectInstanciator.addDependency('SunBehaviour', SunBehaviour.instanciate, {
      name: 'SunBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/SunBehaviour',
      description:
        "Moves the sun through a day/night cycle and drives the skybox: sky colours, clouds, stars and an optional moon.",
    });
    ObjectInstanciator.addDependency('RotateBehaviour', RotateBehaviour.instanciate, {
      name: 'RotateBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/RotateBehaviour',
      description: 'Continuously rotates the entity along its axis over time.',
    });
    ObjectInstanciator.addDependency('TerrainBehaviour', TerrainBehaviour.instanciate, {
      name: 'TerrainBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'A terrain of height chunks joined on a grid, painted by height and slope rules and by hand.',
    });
    ObjectInstanciator.addDependency('TerrainVegetationBehaviour', TerrainVegetationBehaviour.instanciate, {
      name: 'TerrainVegetationBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'Trees and other plants scattered on the terrain beside it, where their layers cover the ground.',
    });
    ObjectInstanciator.addDependency('TerrainGrassBehaviour', TerrainGrassBehaviour.instanciate, {
      name: 'TerrainGrassBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'Grass swaying in the wind near the camera, where the grass layers cover the terrain beside it.',
    });
    ObjectInstanciator.addDependency('TerrainPebblesBehaviour', TerrainPebblesBehaviour.instanciate, {
      name: 'TerrainPebblesBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'Small stones on the terrain beside it, near the camera, on the layers they suit and where they are painted.',
    });
    ObjectInstanciator.addDependency('TerrainOutcropsBehaviour', TerrainOutcropsBehaviour.instanciate, {
      name: 'TerrainOutcropsBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'Big rocky hills and crags on the terrain beside it, near the camera, where they are painted, in its own rock and earth layers.',
    });
    ObjectInstanciator.addDependency('TerrainErosionBehaviour', TerrainErosionBehaviour.instanciate, {
      name: 'TerrainErosionBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Terrain',
      description: 'Erosion with rules (slopes, heights, layers, biomes) for the terrain beside it: on demand, after Generate, on new chunks.',
    });
    ObjectInstanciator.addDependency('ReflectionProbe', ReflectionProbe.instanciate, {
      name: 'ReflectionProbe',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Light',
      description: 'Photographs the scene around it for the surfaces inside its box to reflect.',
    });
    ObjectInstanciator.addDependency('ParticleSystemBehaviour', ParticleSystemBehaviour.instanciate, {
      name: 'ParticleSystemBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Rendering',
      description: 'Smoke, fire, sparks, rain, coins: many images or 3D models that are born, move and die.',
    });
    ObjectInstanciator.addDependency('PostProcessVolume', PostProcessVolume.instanciate, {
      name: 'PostProcessVolume',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Rendering',
      description: 'Bloom, colours, contact shadows, depth of field, automatic exposure and lens effects for the cameras in its box, or for the whole scene.',
    });
    ObjectInstanciator.addDependency('WaterBehaviour', WaterBehaviour.instanciate, {
      name: 'WaterBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Water',
      description: 'A sheet of water as big as the entity\'s scale: waves, a colour that changes with the depth, and foam at the shore.',
    });
    ObjectInstanciator.addDependency('WaterVolumeBehaviour', WaterVolumeBehaviour.instanciate, {
      name: 'WaterVolumeBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Water',
      description: 'The water under a surface drawn by a shader graph, as big as the entity\'s scale: the view under water, floating, and its level as a global value.',
    });
    ObjectInstanciator.addDependency('TextBehaviour', TextBehaviour.instanciate, {
      name: 'TextBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Text',
      description: 'Text in the world, at the entity\'s place: signs, names over characters.',
    });
    const ui: [string, Function, string][] = [
      ['UiCanvas', UiCanvas.instanciate, 'The root of an interface: what is under its entity is drawn on the screen, or on a plane in the world.'],
      ['UiRect', UiRect.instanciate, 'Where an interface element is: anchors to its parent, position and size.'],
      ['UiPanel', UiPanel.instanciate, 'A box with a colour or a gradient, round corners and a border.'],
      ['UiImage', UiImage.instanciate, 'An image: stretched, cut to its box or in nine slices, whole or filled in part.'],
      ['UiText', UiText.instanciate, 'Text of the interface, in the rectangle of its element.'],
      ['UiProgress', UiProgress.instanciate, 'A bar that shows how much there is of something.'],
      ['UiButton', UiButton.instanciate, 'Makes the element a button; scripts beside it get onUiClick().'],
      ['UiToggle', UiToggle.instanciate, 'A tick box, a switch or one of a group of choices.'],
      ['UiSlider', UiSlider.instanciate, 'A value the player drags between two ends.'],
      ['UiInput', UiInput.instanciate, 'A field to write in.'],
      ['UiLayout', UiLayout.instanciate, 'Puts the children in a row, a column or a grid.'],
      ['UiScroll', UiScroll.instanciate, 'Its children are seen through it and slide.'],
      ['UiAppear', UiAppear.instanciate, 'How the element comes in when it is shown: fading, sliding or growing.'],
      ['LoadingProgressBehaviour', LoadingProgressBehaviour.instanciate, 'In a loading screen: the bar, text or image beside it shows how much of the next scene is loaded.'],
    ];
    for (const [name, make, description] of ui) {
      ObjectInstanciator.addDependency(name, make, { name, type: ClassType.EntityBehaviour, path: 'Behaviours/UI', description });
    }
    ObjectInstanciator.addDependency('RigidBodyBehaviour', RigidBodyBehaviour.instanciate, {
      name: 'RigidBodyBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Physics',
      description: 'Makes the entity a physics body (dynamic, kinematic or fixed) moved by PhysicsWorld.main; its colliders give it its shape.',
    });
    ObjectInstanciator.addDependency('ColliderBehaviour', ColliderBehaviour.instanciate, {
      name: 'ColliderBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Physics',
      description: 'A collision shape (box, sphere, capsule, cylinder) for the body on this entity or above it; without a body, a fixed collider.',
    });
    ObjectInstanciator.addDependency('SpriteRendererBehaviour', SpriteRendererBehaviour.instanciate, {
      name: 'SpriteRendererBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/2D',
      description: 'An image or a frame of a sprite sheet in the XY plane, sized by its pixels per unit, drawn in its sorting layer and order.',
    });
    ObjectInstanciator.addDependency('SpriteAnimatorBehaviour', SpriteAnimatorBehaviour.instanciate, {
      name: 'SpriteAnimatorBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/2D',
      description: 'Plays clips of sprite sheet frames (walk, jump) on the sprite of its entity.',
    });
    ObjectInstanciator.addDependency('TilemapBehaviour', TilemapBehaviour.instanciate, {
      name: 'TilemapBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/2D',
      description: 'A grid of tiles from a tile set, drawn as one mesh; solid tiles collide while the game runs.',
    });
    ObjectInstanciator.addDependency('SpriteShapeBehaviour', SpriteShapeBehaviour.instanciate, {
      name: 'SpriteShapeBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/2D',
      description: 'A shape through points, filled with a repeating image and edged with another; it collides while the game runs.',
    });
    ObjectInstanciator.addDependency('AudioEmitterBehaviour', AudioEmitterBehaviour.instanciate, {
      name: 'AudioEmitterBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Audio',
      description: 'Plays audio files where its entity is: from its side, quieter with the distance, through filters.',
    });
    ObjectInstanciator.addDependency('AudioListenerBehaviour', AudioListenerBehaviour.instanciate, {
      name: 'AudioListenerBehaviour',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Audio',
      description: 'Where the game is heard from, with filters over everything. Without one, the main camera listens.',
    });
    AudioFilterRegistry.registerAll();
    ObjectInstanciator.addDependency('Animator', Animator.instanciate, {
      name: 'Animator',
      type: ClassType.EntityBehaviour,
      path: 'Behaviours/Animation',
      description: 'Plays animation clips from model files on the bones under its entity.',
    });
    ObjectInstanciator.addDependency(
      'SkyboxRenderer',
      SkyboxRenderer.instanciate,
      {
        name: 'SkyboxRenderer',
        type: ClassType.RenderBehaviour,
        path: 'Behaviours/Renderers',
        description: 'A specialized renderer for drawing a skybox background.',
      },
    );

    // Materials
    ObjectInstanciator.addDependency(
      'ColorMaterial',
      ColorMaterial.instanciate,
      {
        name: 'ColorMaterial',
        type: ClassType.Material,
        path: 'Materials',
        description: 'A basic material representing a solid color.',
      },
    );
    ObjectInstanciator.addDependency(
      'UnlitMaterial',
      UnlitMaterial.instanciate,
      {
        name: 'UnlitMaterial',
        type: ClassType.Material,
        path: 'Materials',
        description:
          'A material used for unlit shaders, ignoring scene lighting.',
      },
    );
    ObjectInstanciator.addDependency('GraphMaterial', GraphMaterial.instanciate, {
      name: 'GraphMaterial',
      type: ClassType.Material,
      path: 'Materials/Graph',
      description: 'A material drawn by a shader graph compiled in the editor, with its own values for the graph\'s properties.',
    });
    ObjectInstanciator.addDependency('LitMaterial', LitMaterial.instanciate, {
      name: 'LitMaterial',
      type: ClassType.Material,
      path: 'Materials/Lit',
      description:
        'A material supporting physical lighting properties like roughness, specular strength, and normal mapping.',
    });
    ObjectInstanciator.addDependency(
      'CubemapMaterial',
      CubemapMaterial.instanciate,
      {
        name: 'CubemapMaterial',
        type: ClassType.Material,
        path: 'Materials',
        description:
          'A material used specifically for skyboxes and reflections, mapping a cubemap texture.',
      },
    );
    ObjectInstanciator.addDependency(
      'SkyboxMaterial',
      () => new SkyboxMaterial(),
      {
        name: 'SkyboxMaterial',
        type: ClassType.Material,
        path: 'Materials',
        description:
          'A specialized skybox material used specifically within the editor environment.',
      },
    );

    // Other Behaviours
    ObjectInstanciator.addDependency(
      'CameraFlyBehaviour',
      CameraFlyBehaviour.instanciate,
      {
        name: 'CameraFlyBehaviour',
        type: ClassType.EntityBehaviour,
        path: 'Behaviours/Camera',
        description:
          'A free-look camera controller allowing movement and rotation via keyboard and mouse.',
      },
    );

    ObjectInstanciator.addDependency(
      'CameraOrbitBehaviour',
      CameraOrbitBehaviour.instanciate,
      {
        name: 'CameraOrbitBehaviour',
        type: ClassType.EntityBehaviour,
        path: 'Behaviours/Camera',
        description:
          'An orbit/turntable camera controller around a target point with drag orbit, pan, zoom and auto-framing.',
      },
    );

    ShaderCode.prefetch();
  }
}
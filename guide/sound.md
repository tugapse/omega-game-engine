---
title: Sound and music
---

# Sound and music

Sounds come from entities, and get weaker with distance. Music plays the same everywhere. Browsers allow neither before the player's first click or key: the engine waits for it by itself.

## Sounds in the scene

```ts
import { AudioEmitterBehaviour, Color, CubePrimitive, SceneAudio } from 'omega-game-engine';

scene.addBehaviour(new SceneAudio()); // once per scene

const car = addMesh('Car', new CubePrimitive(1), new Color(0.8, 0.2, 0.2));
const emitter = new AudioEmitterBehaviour();
emitter.clips = [
  { name: 'motor', uri: 'audio/motor.mp3' },
  { name: 'horn', uri: 'audio/horn.wav' },
];
emitter.playOnStart = false;
emitter.minDistance = 2; // at its loudest up to here
emitter.maxDistance = 60; // not heard from here on
car.addBehaviour(emitter);

const motor = emitter.play('motor', { loop: true });
emitter.play('horn'); // over the motor
if (motor) motor.pitch = 1.4; // the car goes faster
emitter.stop(0.5); // everything, fading out in half a second
```

The main camera hears, or the entity with an `AudioListenerBehaviour` when there is one. With several clips and no name, `play()` takes one at random: good for steps, with a little `pitchVariation`.

## Sounds without an entity

```ts
import { Sound } from 'omega-game-engine';

Sound.playAt('audio/explosion.mp3', [0, 0, 10]);
const theme = Sound.play('audio/theme.mp3', { bus: 'music', loop: true, volume: 0.6 });
theme?.stop(2);

await Sound.preload('audio/explosion.mp3'); // no wait the first time
```

## Volumes

Each sound belongs to a bus: `sfx`, `music` or `synth`. That is what an options menu changes:

```ts
Sound.setVolume('music', 0.4);
Sound.setVolume('master', 0.8);
Sound.muted = true;
Sound.muted = false;
```

## Effects

Filters go on an emitter, or on the listener for everything that is heard. Their fields can change while they play.

```ts
import { AudioFilterPresets, LowPassFilter } from 'omega-game-engine';

emitter.filters = [new LowPassFilter()]; // it went behind a wall
emitter.getFilter(LowPassFilter)!.frequency = 500;
emitter.filters = AudioFilterPresets.create('underwater'); // telephone, radio, behindWall, cave
```

`EchoFilter`, `ReverbFilter`, `DistortionFilter`, `HighPassFilter` and `BandPassFilter` are there too. For one of your own, extend `AudioFilter`: `build` makes its Web Audio nodes, and `apply` gives them the values of its fields.

```ts
import { AudioFilter, AudioFilterNodes, ClassType, ObjectInstanciator } from 'omega-game-engine';

export class TremoloFilter extends AudioFilter {
  protected override _className = 'TremoloFilter';
  speed = 5;

  build(ctx: BaseAudioContext): AudioFilterNodes {
    const volume = ctx.createGain();
    const wave = ctx.createOscillator();
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    wave.connect(depth).connect(volume.gain);
    wave.start();
    return { input: volume, output: volume, wave };
  }

  apply(nodes: AudioFilterNodes): void {
    this.glide(nodes, nodes['wave'].frequency, this.speed); // without clicks
  }
}

ObjectInstanciator.addDependency('TremoloFilter', () => new TremoloFilter(), {
  name: 'TremoloFilter', type: ClassType.AudioFilter, path: 'Audio', description: 'Shakes the volume.',
});
```

## Sounds made by the engine

Notes without any file, in time with a clock:

```ts no-run
import { AudioCache, AudioEngine, SequencerClock, VoiceFactory } from 'omega-game-engine';

const audio = new AudioEngine();
await audio.initialize(); // after a click

const context = audio.getContext();
const voices = new VoiceFactory(context, new AudioCache(context), audio.getSynthBus(), audio.getReverbBus(), audio.getDelayBus());

const clock = new SequencerClock(context, { bpm: 120, ticksPerBeat: 4, lookaheadMs: 150, overlapMs: 35 });
clock.start((tick, time, step) => {
  if (tick % 4 === 0) voices.triggerSynthVoice('sawtooth', { frequency: 220, duration: step * 0.8, volume: 0.4 }, time);
});
```

## Good to know

- `wav`, `mp3` and `m4a` work in every browser.
- 32 sounds are heard at once: change `SceneAudio.maxVoices`. The others go on silently, and come back where they should be.
- A file that cannot be read warns once, and the game goes on.

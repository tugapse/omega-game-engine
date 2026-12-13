/**
 * @fileoverview Defines the SequencerClock class responsible for managing the timing
 * and scheduling of audio events within an application using the Web Audio API.
 * It utilizes a Web Worker to handle periodic timing events independently of the main thread.
 */
export interface ClockConfig {
  /** The tempo in Beats Per Minute (BPM). */
  bpm: number;
  /** The number of discrete steps per beat. */
  ticksPerBeat: number;
  /** The lookahead time in milliseconds to schedule future events. */
  lookaheadMs: number;
  /** The overlap time in milliseconds between scheduling windows. */
  overlapMs: number;
}

/**
 * Manages the timing and scheduling of audio events based on a defined BPM and tick structure.
 * It uses a dedicated Web Worker to drive the timing loop, ensuring precise scheduling
 * relative to the AudioContext's clock.
 */
export class SequencerClock {
  private worker: Worker | null = null;
  private isRunning = false;
  private currentTick = 0;
  private nextTickTime = 0;
  private onScheduleCallback: ((tick: number, time: number, stepDuration: number) => void) | null = null;

  /**
   * Creates an instance of SequencerClock.
   * @param audioContext The AudioContext instance to synchronize timing against.
   * @param config Configuration object defining timing parameters (BPM, ticksPerBeat, etc.).
   */
  constructor(
    private audioContext: AudioContext,
    private config: ClockConfig = { bpm: 120, ticksPerBeat: 4, lookaheadMs: 150.0, overlapMs: 35.0 }
  ) {}

  /**
   * Starts the sequencer clock, initiating the timing loop and scheduling initial events.
   * @param callback The function to call on every scheduled tick, receiving the current tick number,
   *                 the scheduled time in AudioContext time, and the duration of one step.
   */
  public start(callback: (tick: number, time: number, stepDuration: number) => void): void {
    if (this.isRunning) return;

    this.onScheduleCallback = callback;
    this.isRunning = true;

    this.currentTick = 0;
    // Safe timing offset to ensure first ticks don't schedule in the past
    this.nextTickTime = this.audioContext.currentTime + 0.05;

    // Schedule the first lookahead window immediately instead of waiting for the first Worker interval.
    this.scheduleAhead();

    this.spawnWorker();
    this.worker?.postMessage('start');
  }

  /**
   * Stops the sequencer clock, terminating the associated Web Worker.
   */
  public stop(): void {
    if (!this.isRunning) return;

    this.worker?.postMessage('stop');
    this.worker?.terminate();
    this.worker = null;
    this.isRunning = false;
  }

  /**
   * Sets a new BPM for the sequencer, clamping the value between 20 and 300.
   * @param newBpm The desired new BPM value.
   */
  public setBpm(newBpm: number): void {
    this.config.bpm = Math.max(20, Math.min(300, newBpm));
  }

  /**
   * Retrieves the current BPM setting.
   * @returns The current BPM value.
   */
  public getBpm(): number {
    return this.config.bpm;
  }

  /**
   * Retrieves the current tick count of the sequencer.
   * @returns The current tick number.
   */
  public getTick(): number {
    return this.currentTick;
  }

  /**
   * Calculates the duration of a single step (tick) in seconds.
   * @returns The step duration in seconds.
   * @private
   */
  private getStepDuration(): number {
    const secondsPerBeat = 60.0 / this.config.bpm;
    return secondsPerBeat / this.config.ticksPerBeat;
  }

  /**
   * Schedules upcoming ticks within the lookahead window.
   * It handles potential time drift by skipping stale ticks if the main thread was delayed.
   * @private
   */
  private scheduleAhead(): void {
    const stepDuration = this.getStepDuration();
    const lookaheadSec = this.config.lookaheadMs / 1000.0;
    const now = this.audioContext.currentTime;

    // If the main thread was throttled/backgrounded, skip stale ticks rather than bursting them all at once.
    if (this.nextTickTime < now - stepDuration * 4) {
      const skipped = Math.floor((now - this.nextTickTime) / stepDuration);
      this.currentTick += skipped;
      this.nextTickTime += skipped * stepDuration;
    }

    while (this.nextTickTime < now + lookaheadSec) {
      if (this.onScheduleCallback) {
        this.onScheduleCallback(this.currentTick, this.nextTickTime, stepDuration);
      }
      this.advanceTick();
    }
  }

  /**
   * Advances the internal clock state by one tick.
   * @private
   */
  private advanceTick(): void {
    this.nextTickTime += this.getStepDuration();
    this.currentTick++;
  }

  /**
   * Creates and initializes a Web Worker to handle the periodic timing messages.
   * This isolates the timing loop from the main thread's potential blocking operations.
   * @private
   */
  private spawnWorker(): void {
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return;
    const workerCode = `
      let timerId = null;
      let interval = ${this.config.overlapMs};

      self.onmessage = (e) => {
        if (e.data === 'start') {
          timerId = setInterval(() => self.postMessage('tick'), interval);
        } else if (e.data === 'stop') {
          if (timerId) {
            clearInterval(timerId);
            timerId = null;
          }
        }
      };
    `;

    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    this.worker = new Worker(url);

    this.worker.onmessage = (e) => {
      if (e.data === 'tick' && this.isRunning) {
        this.scheduleAhead();
      }
    };

    URL.revokeObjectURL(url);
  }
}
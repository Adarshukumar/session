"use client";

import type { Preferences } from "@/lib/contracts";

const frequencies = [60, 150, 400, 1000, 2400, 6000, 15000];

/** A single media element owns this graph for the lifetime of the page. */
export class AudioEngine {
  private elements: Array<HTMLMediaElement | null> = [null, null];
  private context: AudioContext | null = null;
  private sources: Array<MediaElementAudioSourceNode | null> = [null, null];
  private deckGains: Array<GainNode | null> = [null, null];
  private filters: BiquadFilterNode[] = [];
  private input: GainNode | null = null;
  private stageInput: GainNode | null = null;
  private stageOutput: GainNode | null = null;
  private spatial: PannerNode | null = null;
  private effectInput: GainNode | null = null;
  private dry: GainNode | null = null;
  private wet: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private volumeGain: GainNode | null = null;
  analyser: AnalyserNode | null = null;
  private preferences: Preferences | null = null;

  constructor(element: HTMLMediaElement) { this.elements[0] = element; }

  attachDeck(element: HTMLMediaElement, index: 0 | 1) {
    if (this.elements[index] === element) return;
    this.elements[index] = element;
    if (this.context && this.input) this.connectDeck(index);
  }

  private connectDeck(index: 0 | 1) {
    const element = this.elements[index];
    if (!this.context || !this.input || !element || this.sources[index]) return;
    const source = this.context.createMediaElementSource(element);
    const gain = this.context.createGain();
    gain.gain.value = index === 0 ? 1 : 0;
    source.connect(gain);
    gain.connect(this.input);
    this.sources[index] = source;
    this.deckGains[index] = gain;
  }

  resetDeck(active: 0 | 1) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.deckGains.forEach((gain, index) => {
      if (!gain) return;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(index === active ? 1 : 0, now, 0.008);
    });
  }

  crossfade(from: 0 | 1, to: 0 | 1, seconds: number) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const end = now + Math.max(0.1, seconds);
    [from, to].forEach((index) => {
      const gain = this.deckGains[index]?.gain;
      if (!gain) return;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(index === from ? 0 : 1, end);
    });
  }

  async ensure() {
    if (!this.context) this.build();
    if (this.context?.state === "suspended") await this.context.resume();
    return this.context;
  }

  private build() {
    const context = new AudioContext({ latencyHint: "interactive" });
    this.context = context;
    this.input = context.createGain();
    this.filters = frequencies.map((frequency, index) => {
      const filter = context.createBiquadFilter();
      filter.type = index === 0 ? "lowshelf" : index === frequencies.length - 1 ? "highshelf" : "peaking";
      filter.frequency.value = frequency;
      filter.Q.value = 0.8;
      return filter;
    });
    this.connectDeck(0);
    this.connectDeck(1);
    let previous: AudioNode = this.input;
    this.filters.forEach((filter) => { previous.connect(filter); previous = filter; });

    this.stageInput = context.createGain();
    this.stageOutput = context.createGain();
    const splitter = context.createChannelSplitter(2);
    const merger = context.createChannelMerger(2);
    const delay = context.createDelay(0.03);
    delay.delayTime.value = 0.009;
    this.stageInput.connect(splitter);
    splitter.connect(merger, 0, 0);
    splitter.connect(delay, 1);
    delay.connect(merger, 0, 1);
    merger.connect(this.stageOutput);

    this.spatial = context.createPanner();
    this.spatial.panningModel = "HRTF";
    this.spatial.distanceModel = "inverse";
    this.spatial.refDistance = 1;
    this.spatial.positionX.value = 0.35;
    this.spatial.positionY.value = 0.1;
    this.spatial.positionZ.value = -1;

    this.effectInput = context.createGain();
    this.dry = context.createGain();
    this.wet = context.createGain();
    const convolver = context.createConvolver();
    convolver.buffer = this.makeImpulse(context, 1.7, 2.8);
    this.effectInput.connect(this.dry);
    this.effectInput.connect(convolver);
    convolver.connect(this.wet);
    this.compressor = context.createDynamicsCompressor();
    this.dry.connect(this.compressor);
    this.wet.connect(this.compressor);
    this.volumeGain = context.createGain();
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.82;
    this.compressor.connect(this.volumeGain);
    this.volumeGain.connect(this.analyser);
    this.analyser.connect(context.destination);
    if (this.preferences) this.update(this.preferences);
  }

  private makeImpulse(context: AudioContext, seconds: number, decay: number) {
    const length = Math.floor(context.sampleRate * seconds);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / length, decay);
    }
    return impulse;
  }

  update(preferences: Preferences) {
    this.preferences = preferences;
    if (!this.context || !this.input || !this.stageInput || !this.stageOutput || !this.effectInput || !this.spatial) return;
    const now = this.context.currentTime;
    this.filters.forEach((filter, index) => filter.gain.setTargetAtTime(preferences.eqEnabled ? preferences.eqBands[index] : 0, now, 0.015));
    const eqOutput = this.filters[this.filters.length - 1];
    eqOutput.disconnect();
    this.stageOutput.disconnect();
    this.spatial.disconnect();
    if (preferences.effects.Stage) {
      eqOutput.connect(this.stageInput);
      // The internal stereo delay path is built once and reused for every update.
      if (preferences.effects.Spatial) { this.stageOutput.connect(this.spatial); this.spatial.connect(this.effectInput); }
      else this.stageOutput.connect(this.effectInput);
    } else if (preferences.effects.Spatial) {
      eqOutput.connect(this.spatial);
      this.spatial.connect(this.effectInput);
    } else eqOutput.connect(this.effectInput);
    this.dry?.gain.setTargetAtTime(preferences.effects.Reverb ? 0.86 : 1, now, 0.02);
    this.wet?.gain.setTargetAtTime(preferences.effects.Reverb ? 0.24 : 0, now, 0.02);
    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(preferences.effects.Loudness ? -24 : 0, now, 0.02);
      this.compressor.knee.setTargetAtTime(preferences.effects.Loudness ? 18 : 0, now, 0.02);
      this.compressor.ratio.setTargetAtTime(preferences.effects.Loudness ? 4 : 1, now, 0.02);
      this.compressor.attack.setTargetAtTime(0.008, now, 0.02);
      this.compressor.release.setTargetAtTime(0.18, now, 0.02);
    }
    this.volumeGain?.gain.setTargetAtTime(preferences.volume ** 1.5, now, 0.015);
  }
}

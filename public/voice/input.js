class Input extends AudioWorkletProcessor {
  constructor() {
    super();
    this.data = new Float32Array(2048);
    this.offset = 0;
    this.port.onmessage = e => { this.enabled = e.data; this.offset = 0; };
  }
  process(inputs) {
    const data = inputs[0]?.[0];
    if (!this.enabled || !data) return true;
    for (const sample of data) {
      this.data[this.offset++] = sample;
      if (this.offset === this.data.length) {
        this.port.postMessage(this.data);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('ilmek-input', Input);

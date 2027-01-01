// 마이크 소리를 작은 조각으로 넘겨 주기만 한다(오디오 작업 스레드)
registerProcessor('tap', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(1024); this.n = 0; } process(i) { const c = i[0]?.[0]; if (c) { this.b.set(c, this.n); this.n += c.length; if (this.n >= 1024) { this.port.postMessage(this.b); this.b = new Float32Array(1024); this.n = 0; } } return true; } });

export async function playPCM(base64Data: string, sampleRate: number = 24000) {
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // The PCM data is usually 16-bit little-endian.
  const buffer = bytes.buffer;
  const dataView = new DataView(buffer);
  const floatArray = new Float32Array(len / 2);

  for (let i = 0; i < len / 2; i++) {
    const int16 = dataView.getInt16(i * 2, true);
    floatArray[i] = int16 / 32768.0;
  }

  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioBuffer = audioContext.createBuffer(1, floatArray.length, sampleRate);
  audioBuffer.getChannelData(0).set(floatArray);

  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);
  source.start();

  return {
    stop: () => source.stop(),
    context: audioContext,
    source: source,
  };
}

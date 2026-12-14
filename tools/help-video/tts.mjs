// Kokoro voice (free, runs on this Mac): text → WAV. Same voice as the Good / Better / Best video (af_heart).
import { KokoroTTS } from 'kokoro-js';
let tts = null;
// the phonemizer kokoro-js loads takes over Node's error handlers and prints its whole minified source instead of the error: put plain ones back
const plainErrors = () => { for (const ev of ['uncaughtException', 'unhandledRejection']) { process.removeAllListeners(ev); process.on(ev, (e) => { console.error(e && e.stack || e); process.exit(1); }); } };
export async function speak(text, outWav, voice = 'af_heart') {
  tts = tts || await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  plainErrors(); const audio = await tts.generate(text, { voice }); plainErrors();
  await audio.save(outWav);
  return audio.audio.length / audio.sampling_rate; // seconds
}
if (process.argv[1].endsWith('tts.mjs') && process.argv[2]) console.log(await speak(process.argv[2], process.argv[3] || 'out/test.wav'));

plainErrors(); // also when no line is spoken (dry runs)

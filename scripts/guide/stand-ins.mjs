/** Files for the addresses the guide's examples ask for. */
import { readFileSync } from 'node:fs';

/** Half a second of a tone, as a .wav file. */
function tone() {
  const rate = 8000, count = rate / 2, wav = Buffer.alloc(44 + count);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + count, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(count, 40);
  for (let i = 0; i < count; i++) wav[44 + i] = 128 + 60 * Math.sin(i / 4);
  return wav;
}

export function standInFor(name) {
  if (/\.(png|jpe?g)$/.test(name)) return readFileSync('media/lights.jpg');
  if (/\.(wav|mp3)$/.test(name)) return tone();
  if (/\.fbx$/.test(name) && process.env.GUIDE_MODEL) return readFileSync(process.env.GUIDE_MODEL);
  return null;
}

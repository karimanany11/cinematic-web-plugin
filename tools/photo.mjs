// Takes the hidden data out of a photo (phones store the place it was taken) without touching the picture itself.
// Only the note that says which way is up is kept.
const upright = o => Buffer.concat([Buffer.from([0xff, 0xe1, 0, 34]), Buffer.from('Exif\0\0MM\0*\0\0\0\b\0\x01', 'latin1'), Buffer.from([1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0])]);
function orientation(seg) {                              // seg: the Exif block of a JPEG, from "Exif\0\0"
  const t = seg.subarray(6), le = t.toString('latin1', 0, 2) === 'II', u16 = i => le ? t.readUInt16LE(i) : t.readUInt16BE(i), u32 = i => le ? t.readUInt32LE(i) : t.readUInt32BE(i);
  try { const d = u32(4); for (let i = 0; i < u16(d); i++) { const e = d + 2 + i * 12; if (u16(e) === 0x112) { const o = u16(e + 8); return o > 1 && o < 9 ? o : 1; } } } catch {} return 1;
}
export const kind = b => b.length < 16 ? null : b.readUInt16BE(0) === 0xffd8 ? '.jpg' : b.readUInt32BE(0) === 0x89504e47 ? '.png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? '.webp' : null;
export function clean(b) {
  const type = kind(b), out = [];
  if (type === '.jpg') {
    out.push(b.subarray(0, 2)); let i = 2, turn = 1;
    while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
      if (b[i + 1] === 0xff) { i++; continue; } const m = b[i + 1], n = 2 + b.readUInt16BE(i + 2), seg = b.subarray(i, i + n);
      if (m === 0xe1 && seg.toString('latin1', 4, 8) === 'Exif') turn = orientation(seg.subarray(4));
      if (!(m === 0xe1 || m === 0xed || m === 0xfe)) out.push(seg); i += n;                       // Exif and XMP, Photoshop, comments
    }
    if (turn > 1) out.splice(1, 0, upright(turn)); out.push(b.subarray(i));
  } else if (type === '.png') {
    out.push(b.subarray(0, 8)); for (let i = 8; i + 12 <= b.length;) { const n = 12 + b.readUInt32BE(i); if (!['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'].includes(b.toString('latin1', i + 4, i + 8))) out.push(b.subarray(i, i + n)); i += n; }
  } else if (type === '.webp') {
    const head = Buffer.from(b.subarray(0, 12)); out.push(head);
    for (let i = 12; i + 8 <= b.length;) { const id = b.toString('latin1', i, i + 4), n = 8 + b.readUInt32LE(i + 4), end = i + n + n % 2, part = Buffer.from(b.subarray(i, end)); if (id === 'VP8X') part[8] &= ~0x0c; if (id !== 'EXIF' && id !== 'XMP ') out.push(part); i = end; }
    head.writeUInt32LE(out.reduce((s, x) => s + x.length, 0) - 8, 4);
  } else return null;
  return Buffer.concat(out);
}

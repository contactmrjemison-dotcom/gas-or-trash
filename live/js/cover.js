function synchsafe(b0, b1, b2, b3) {
  return ((b0 & 127) << 21) | ((b1 & 127) << 14) | ((b2 & 127) << 7) | (b3 & 127);
}

function u32(b0, b1, b2, b3) {
  return ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
}

function cstr(bytes, start, end) {
  let i = start;
  while (i < end && bytes[i] !== 0) i += 1;
  return i;
}

function blobOf(bytes, type) {
  return new Blob([bytes], { type: type || "image/jpeg" });
}

function coverFromId3(bytes) {
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null;
  const ver = bytes[3];
  if (ver < 2 || ver > 4) return null;
  let offset = 10;
  if (bytes[5] & 0x40) {
    const ext = ver === 4 ? synchsafe(bytes[10], bytes[11], bytes[12], bytes[13]) : u32(bytes[10], bytes[11], bytes[12], bytes[13]);
    offset += ext;
  }
  const tagEnd = Math.min(bytes.length, 10 + synchsafe(bytes[6], bytes[7], bytes[8], bytes[9]));
  while (offset + 6 < tagEnd) {
    if (ver === 2) {
      const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
      const size = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
      const start = offset + 6;
      const end = Math.min(tagEnd, start + size);
      if (id === "PIC" && end > start + 6) {
        const mimeEnd = cstr(bytes, start + 1, end);
        const pic = bytes.slice(mimeEnd + 1 + 1 + 1, end);
        const type = bytes[start + 1] === 0x50 ? "image/png" : "image/jpeg";
        if (pic.length > 8) return blobOf(pic, type);
      }
      if (!size) break;
      offset = end;
      continue;
    }
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    if (id === "\0\0\0\0") break;
    const size = ver === 4
      ? synchsafe(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
      : u32(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const start = offset + 10;
    const end = Math.min(tagEnd, start + size);
    if (id === "APIC" && end > start + 4) {
      const mimeEnd = cstr(bytes, start + 1, end);
      const mime = new TextDecoder("latin1").decode(bytes.slice(start + 1, mimeEnd)) || "image/jpeg";
      let cursor = mimeEnd + 1;
      cursor += 1;
      const descEnd = bytes[start] === 1 || bytes[start] === 2 ? (() => {
        let i = cursor;
        while (i + 1 < end && !(bytes[i] === 0 && bytes[i + 1] === 0)) i += 2;
        return i + 2;
      })() : cstr(bytes, cursor, end) + 1;
      const pic = bytes.slice(Math.min(descEnd, end), end);
      if (pic.length > 8) return blobOf(pic, mime);
    }
    if (!size) break;
    offset = end;
  }
  return null;
}

function findSeq(bytes, from, seq) {
  outer: for (let i = from; i <= bytes.length - seq.length; i++) {
    for (let j = 0; j < seq.length; j++) if (bytes[i + j] !== seq[j]) continue outer;
    return i;
  }
  return -1;
}

function coverFromMp4(bytes) {
  const covr = findSeq(bytes, 0, [0x63, 0x6f, 0x76, 0x72]);
  if (covr < 0) return null;
  const jpeg = findSeq(bytes, covr, [0xff, 0xd8, 0xff]);
  if (jpeg > covr && jpeg < covr + 64) {
    for (let j = jpeg + 3; j < bytes.length - 1; j++) {
      if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) return blobOf(bytes.slice(jpeg, j + 2), "image/jpeg");
    }
  }
  const png = findSeq(bytes, covr, [0x89, 0x50, 0x4e, 0x47]);
  if (png > covr && png < covr + 64) {
    const end = findSeq(bytes, png + 8, [0x49, 0x45, 0x4e, 0x44]);
    if (end > png) return blobOf(bytes.slice(png, end + 8), "image/png");
  }
  return null;
}

export async function coverFromFile(file) {
  if (!file) return null;
  const max = Math.min(file.size || 0, 2 * 1024 * 1024);
  if (!max) return null;
  const bytes = new Uint8Array(await file.slice(0, max).arrayBuffer());
  return coverFromId3(bytes) || coverFromMp4(bytes);
}

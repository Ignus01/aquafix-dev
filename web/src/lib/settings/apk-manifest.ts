// Reads an APK's package name, versionName and versionCode in the browser,
// so the admin can't type a version that doesn't match the file (a wrong
// version code would make phones offer the update forever, or never).
//
// An APK is a zip. AndroidManifest.xml inside it is Android's binary XML:
// a string pool, a resource-id map, then element chunks. Only the root
// <manifest> element is read.

export type ApkManifest = { packageName: string; versionName: string; versionCode: number };

type Blobish = { size: number; slice(start?: number, end?: number): Blob };

const MANIFEST = "AndroidManifest.xml";
// android:versionCode / android:versionName resource ids.
const ATTR_VERSION_CODE = 0x0101021b;
const ATTR_VERSION_NAME = 0x0101021c;

async function bytes(file: Blobish, start: number, end: number): Promise<DataView> {
  return new DataView(await file.slice(start, end).arrayBuffer());
}

async function inflateRaw(data: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).arrayBuffer();
}

// Finds AndroidManifest.xml in the zip's central directory and returns it uncompressed.
async function manifestBytes(file: Blobish): Promise<DataView> {
  // End of central directory: 22 bytes plus a comment of up to 64 KB.
  const tailStart = Math.max(0, file.size - 22 - 0xffff);
  const tail = await bytes(file, tailStart, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This isn't an APK file.");
  const cdSize = tail.getUint32(eocd + 12, true);
  const cdOffset = tail.getUint32(eocd + 16, true);
  const cd = await bytes(file, cdOffset, cdOffset + cdSize);

  const decoder = new TextDecoder();
  for (let p = 0; p + 46 <= cd.byteLength && cd.getUint32(p, true) === 0x02014b50; ) {
    const method = cd.getUint16(p + 10, true);
    const compressed = cd.getUint32(p + 20, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    const localOffset = cd.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    if (name === MANIFEST) {
      const local = await bytes(file, localOffset, localOffset + 30);
      const dataStart = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
      const raw = await file.slice(dataStart, dataStart + compressed).arrayBuffer();
      if (method === 0) return new DataView(raw);
      if (method === 8) return new DataView(await inflateRaw(raw));
      throw new Error("This APK's manifest uses an unsupported compression.");
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("This APK has no AndroidManifest.xml.");
}

function readStringPool(v: DataView, start: number): string[] {
  const headerSize = v.getUint16(start + 2, true);
  const count = v.getUint32(start + 8, true);
  const utf8 = (v.getUint32(start + 16, true) & (1 << 8)) !== 0;
  const stringsStart = start + v.getUint32(start + 20, true);
  const strings: string[] = [];
  for (let i = 0; i < count; i++) {
    let p = stringsStart + v.getUint32(start + headerSize + i * 4, true);
    if (utf8) {
      // UTF-16 length, then UTF-8 byte length; each 1 or 2 bytes.
      p += v.getUint8(p) & 0x80 ? 2 : 1;
      let len = v.getUint8(p);
      if (len & 0x80) {
        len = ((len & 0x7f) << 8) | v.getUint8(p + 1);
        p += 2;
      } else p += 1;
      strings.push(new TextDecoder().decode(new Uint8Array(v.buffer, v.byteOffset + p, len)));
    } else {
      let len = v.getUint16(p, true);
      if (len & 0x8000) {
        len = ((len & 0x7fff) << 16) | v.getUint16(p + 2, true);
        p += 4;
      } else p += 2;
      let s = "";
      for (let c = 0; c < len; c++) s += String.fromCharCode(v.getUint16(p + c * 2, true));
      strings.push(s);
    }
  }
  return strings;
}

export function parseBinaryManifest(v: DataView): ApkManifest {
  if (v.byteLength < 8 || v.getUint16(0, true) !== 0x0003) throw new Error("The APK's manifest can't be read.");
  let strings: string[] = [];
  let resIds: number[] = [];
  for (let p = v.getUint16(2, true); p + 8 <= v.byteLength; ) {
    const type = v.getUint16(p, true);
    const headerSize = v.getUint16(p + 2, true);
    const size = v.getUint32(p + 4, true);
    if (size === 0) break;
    if (type === 0x0001) strings = readStringPool(v, p);
    else if (type === 0x0180) {
      resIds = [];
      for (let q = p + headerSize; q < p + size; q += 4) resIds.push(v.getUint32(q, true));
    } else if (type === 0x0102) {
      const ext = p + headerSize;
      const name = strings[v.getUint32(ext + 4, true)];
      if (name !== "manifest") throw new Error("The APK's manifest can't be read.");
      const attrStart = v.getUint16(ext + 8, true);
      const attrSize = v.getUint16(ext + 10, true);
      const attrCount = v.getUint16(ext + 12, true);
      let packageName = "";
      let versionName = "";
      let versionCode = NaN;
      for (let i = 0; i < attrCount; i++) {
        const a = ext + attrStart + i * attrSize;
        const nameIdx = v.getUint32(a + 4, true);
        const raw = v.getUint32(a + 8, true);
        const dataType = v.getUint8(a + 15);
        const data = v.getUint32(a + 16, true);
        const attrName = strings[nameIdx];
        const resId = resIds[nameIdx];
        const str = raw !== 0xffffffff ? strings[raw] : dataType === 0x03 ? strings[data] : undefined;
        if (resId === ATTR_VERSION_CODE || attrName === "versionCode") {
          // TYPE_INT_DEC (0x10) or TYPE_INT_HEX (0x11).
          versionCode = dataType === 0x10 || dataType === 0x11 ? data : Number(str);
        } else if (resId === ATTR_VERSION_NAME || attrName === "versionName") {
          versionName = str ?? "";
        } else if (attrName === "package") {
          packageName = str ?? "";
        }
      }
      if (!packageName || !versionName || !Number.isInteger(versionCode) || versionCode <= 0) {
        throw new Error("The APK's version couldn't be read from its manifest.");
      }
      return { packageName, versionName, versionCode };
    }
    p += size;
  }
  throw new Error("The APK's manifest can't be read.");
}

export async function readApkManifest(file: Blobish): Promise<ApkManifest> {
  return parseBinaryManifest(await manifestBytes(file));
}

import type { ParsedPointCloud } from "./parsePLY";

interface LASHeader {
  versionMajor: number;
  versionMinor: number;
  headerSize: number;
  offsetToPointData: number;
  pointDataRecordLength: number;
  pointDataRecordFormat: number;
  numberOfPointRecords: number;
  xScaleFactor: number;
  yScaleFactor: number;
  zScaleFactor: number;
  xOffset: number;
  yOffset: number;
  zOffset: number;
}

function readHeader(view: DataView): LASHeader {
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  if (magic !== "LASF") {
    throw new Error(`Invalid LAS file: magic = "${magic}", expected "LASF"`);
  }

  const versionMajor = view.getUint8(24);
  const versionMinor = view.getUint8(25);
  const headerSize = view.getUint16(94, true);
  const offsetToPointData = view.getUint32(96, true);
  const pointDataRecordLength = view.getUint16(100, true);
  const pointDataRecordFormat = view.getUint8(104) & 0x0f;
  const numberOfPointRecords = view.getUint32(107, true);

  const xScaleFactor = view.getFloat64(131, true);
  const yScaleFactor = view.getFloat64(139, true);
  const zScaleFactor = view.getFloat64(147, true);
  const xOffset = view.getFloat64(155, true);
  const yOffset = view.getFloat64(163, true);
  const zOffset = view.getFloat64(171, true);

  return {
    versionMajor,
    versionMinor,
    headerSize,
    offsetToPointData,
    pointDataRecordLength,
    pointDataRecordFormat,
    numberOfPointRecords,
    xScaleFactor,
    yScaleFactor,
    zScaleFactor,
    xOffset,
    yOffset,
    zOffset,
  };
}

const POINT_FORMAT_SIZES: Record<number, number> = {
  0: 20,
  1: 28,
  2: 26,
  3: 34,
  4: 57,
  5: 63,
  6: 30,
  7: 36,
  8: 38,
  9: 59,
  10: 67,
};

const FORMATS_WITH_RGB = new Set([2, 3, 5, 7, 8, 10]);

export function parseLAS(data: ArrayBuffer): ParsedPointCloud {
  const view = new DataView(data);
  const header = readHeader(view);

  if (header.versionMajor > 1 || (header.versionMajor === 1 && header.versionMinor > 4)) {
    console.warn(
      `[LAS] Version ${header.versionMajor}.${header.versionMinor} may not be fully supported`,
    );
  }

  const hasRGB = FORMATS_WITH_RGB.has(header.pointDataRecordFormat);

  let rgbOffset: number;
  switch (header.pointDataRecordFormat) {
    case 2:
      rgbOffset = 20;
      break;
    case 3:
      rgbOffset = 20;
      break;
    case 5:
      rgbOffset = 20;
      break;
    case 7:
      rgbOffset = 30;
      break;
    case 8:
      rgbOffset = 30;
      break;
    case 10:
      rgbOffset = 30;
      break;
    default:
      rgbOffset = 20;
  }

  const count = header.numberOfPointRecords;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const baseOffset = header.offsetToPointData + i * header.pointDataRecordLength;

    const rawX = view.getInt32(baseOffset, true);
    const rawY = view.getInt32(baseOffset + 4, true);
    const rawZ = view.getInt32(baseOffset + 8, true);

    positions[i * 3] = rawX * header.xScaleFactor + header.xOffset;
    positions[i * 3 + 1] = rawY * header.yScaleFactor + header.yOffset;
    positions[i * 3 + 2] = rawZ * header.zScaleFactor + header.zOffset;

    if (hasRGB) {
      const r = view.getUint16(baseOffset + rgbOffset, true);
      const g = view.getUint16(baseOffset + rgbOffset + 2, true);
      const b = view.getUint16(baseOffset + rgbOffset + 4, true);
      colors[i * 3] = r / 65535;
      colors[i * 3 + 1] = g / 65535;
      colors[i * 3 + 2] = b / 65535;
    } else {
      colors[i * 3] = 0.7;
      colors[i * 3 + 1] = 0.7;
      colors[i * 3 + 2] = 0.7;
    }
  }

  return { positions, colors, count };
}

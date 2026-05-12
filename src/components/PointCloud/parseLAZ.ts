import { parseLAS } from "./parseLAS";
import type { ParsedPointCloud } from "./parsePLY";

export async function parseLAZ(data: ArrayBuffer): Promise<ParsedPointCloud> {
  const { LASLoader } = await import("@loaders.gl/las");
  const { parse } = await import("@loaders.gl/core");

  const parsed = await parse(data, LASLoader, {
    las: { skip: 1 },
  });

  if (parsed && parsed.loaderData && parsed.loaderData.header) {
    const header = parsed.loaderData.header;
    const attributes = parsed.attributes;
    const posAttr = attributes.POSITION;
    const colorAttr = attributes.RGB || attributes.COLOR_0;

    const count = header.totalPoints || (posAttr ? posAttr.value.length / 3 : 0);
    if (count === 0) {
      throw new Error("LAZ file contains no points");
    }

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    if (posAttr) {
      const src = posAttr.value;
      for (let i = 0; i < count; i++) {
        positions[i * 3] = src[i * 3];
        positions[i * 3 + 1] = src[i * 3 + 1];
        positions[i * 3 + 2] = src[i * 3 + 2];
      }
    }

    if (colorAttr) {
      const src = colorAttr.value;
      const components = colorAttr.size || 3;
      for (let i = 0; i < count; i++) {
        if (components === 3) {
          colors[i * 3] = src[i * 3] / 65535;
          colors[i * 3 + 1] = src[i * 3 + 1] / 65535;
          colors[i * 3 + 2] = src[i * 3 + 2] / 65535;
        } else if (components === 4) {
          colors[i * 3] = src[i * 4] / 65535;
          colors[i * 3 + 1] = src[i * 4 + 1] / 65535;
          colors[i * 3 + 2] = src[i * 4 + 2] / 65535;
        }
      }
    } else {
      colors.fill(0.7);
    }

    return { positions, colors, count };
  }

  try {
    return parseLAS(data);
  } catch {
    throw new Error("Failed to parse LAZ file: unexpected data structure from @loaders.gl/las");
  }
}

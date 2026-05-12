import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { Color, LinearSRGBColorSpace } from "three";

export interface ParsedPointCloud {
  positions: Float32Array;
  colors: Float32Array;
  count: number;
}

const _color = new Color();

export async function parsePLY(data: ArrayBuffer): Promise<ParsedPointCloud> {
  return new Promise((resolve, reject) => {
    const loader = new PLYLoader();
    const geometry = loader.parse(data);

    const posAttr = geometry.getAttribute("position");
    if (!posAttr) {
      reject(new Error("PLY file has no position data"));
      return;
    }

    const count = posAttr.count;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = posAttr.getX(i);
      positions[i * 3 + 1] = posAttr.getY(i);
      positions[i * 3 + 2] = posAttr.getZ(i);
    }

    let colors: Float32Array;
    const colorAttr = geometry.getAttribute("color");
    if (colorAttr) {
      colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        _color.setRGB(
          colorAttr.getX(i),
          colorAttr.getY(i),
          colorAttr.getZ(i),
          LinearSRGBColorSpace,
        );
        _color.convertLinearToSRGB();
        colors[i * 3] = _color.r;
        colors[i * 3 + 1] = _color.g;
        colors[i * 3 + 2] = _color.b;
      }
    } else {
      colors = new Float32Array(count * 3).fill(0.7);
    }

    geometry.dispose();
    resolve({ positions, colors, count });
  });
}

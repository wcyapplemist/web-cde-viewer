import type { ParsedPointCloud } from "./parsePLY";

export function computeHeightColors(
  positions: Float32Array,
  count: number,
): Float32Array {
  const colors = new Float32Array(count * 3);
  if (count === 0) return colors;

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = positions[i * 3 + 1];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const range = maxY - minY || 1;

  for (let i = 0; i < count; i++) {
    const t = (positions[i * 3 + 1] - minY) / range;
    const [r, g, b] = heightGradient(t);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  return colors;
}

function heightGradient(t: number): [number, number, number] {
  if (t < 0.25) {
    const s = t / 0.25;
    return [0, s, 1];
  } else if (t < 0.5) {
    const s = (t - 0.25) / 0.25;
    return [0, 1, 1 - s];
  } else if (t < 0.75) {
    const s = (t - 0.5) / 0.25;
    return [s, 1, 0];
  } else {
    const s = (t - 0.75) / 0.25;
    return [1, 1 - s, 0];
  }
}

export function computeSolidColor(
  count: number,
  r: number,
  g: number,
  b: number,
): Float32Array {
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  return colors;
}

export function downsample(
  positions: Float32Array,
  colors: Float32Array,
  count: number,
  percentage: number,
): ParsedPointCloud {
  const targetCount = Math.max(1, Math.round(count * (percentage / 100)));
  const step = count / targetCount;

  const newPositions = new Float32Array(targetCount * 3);
  const newColors = new Float32Array(targetCount * 3);

  for (let i = 0; i < targetCount; i++) {
    const srcIdx = Math.min(Math.floor(i * step), count - 1);
    newPositions[i * 3] = positions[srcIdx * 3];
    newPositions[i * 3 + 1] = positions[srcIdx * 3 + 1];
    newPositions[i * 3 + 2] = positions[srcIdx * 3 + 2];
    newColors[i * 3] = colors[srcIdx * 3];
    newColors[i * 3 + 1] = colors[srcIdx * 3 + 1];
    newColors[i * 3 + 2] = colors[srcIdx * 3 + 2];
  }

  return { positions: newPositions, colors: newColors, count: targetCount };
}

import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "public", "pointclouds", "sample.ply");

const NUM_POINTS = 50000;

const positions = new Float32Array(NUM_POINTS * 3);
const colors = new Uint8Array(NUM_POINTS * 3);

for (let i = 0; i < NUM_POINTS; i++) {
  const t = i / NUM_POINTS;

  const theta = t * Math.PI * 20;
  const phi = t * Math.PI * 8;

  const r = 2 + 0.8 * Math.sin(theta * 3);
  const x = r * Math.sin(phi) * Math.cos(theta);
  const y = r * Math.sin(phi) * Math.sin(theta);
  const z = r * Math.cos(phi) + (Math.random() - 0.5) * 0.08;

  positions[i * 3] = x;
  positions[i * 3 + 1] = y;
  positions[i * 3 + 2] = z;

  colors[i * 3] = Math.floor((Math.sin(t * Math.PI * 4) * 0.5 + 0.5) * 255);
  colors[i * 3 + 1] = Math.floor((Math.cos(t * Math.PI * 6) * 0.5 + 0.5) * 255);
  colors[i * 3 + 2] = Math.floor((Math.sin(t * Math.PI * 2 + 2) * 0.5 + 0.5) * 255);
}

let ply = "";
ply += "ply\n";
ply += "format ascii 1.0\n";
ply += `element vertex ${NUM_POINTS}\n`;
ply += "property float x\n";
ply += "property float y\n";
ply += "property float z\n";
ply += "property uchar red\n";
ply += "property uchar green\n";
ply += "property uchar blue\n";
ply += "end_header\n";

for (let i = 0; i < NUM_POINTS; i++) {
  ply += `${positions[i * 3]} ${positions[i * 3 + 1]} ${positions[i * 3 + 2]} ${colors[i * 3]} ${colors[i * 3 + 1]} ${colors[i * 3 + 2]}\n`;
}

writeFileSync(OUT, ply);
console.log(`Generated ${NUM_POINTS} points → ${OUT}`);

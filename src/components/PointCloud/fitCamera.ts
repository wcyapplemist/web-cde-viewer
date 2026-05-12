import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export function fitCamera(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  positions: Float32Array,
  count: number,
): void {
  if (count === 0) return;

  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    v.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    box.expandByPoint(v);
  }

  const center = new THREE.Vector3();
  box.getCenter(center);

  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;

  const fov = camera.fov * (Math.PI / 180);
  let cameraZ = Math.abs(maxDim / (2 * Math.tan(fov / 2)));
  cameraZ *= 1.8;

  camera.position.set(
    center.x + cameraZ * 0.4,
    center.y + cameraZ * 0.3,
    center.z + cameraZ,
  );
  camera.lookAt(center);

  controls.target.copy(center);
  controls.update();

  const far = cameraZ * 10;
  camera.near = maxDim * 0.001;
  camera.far = far;
  camera.updateProjectionMatrix();
}

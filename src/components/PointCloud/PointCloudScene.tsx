"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { parsePLY } from "./parsePLY";
import { parseLAS } from "./parseLAS";
import { parseLAZ } from "./parseLAZ";
import { fitCamera } from "./fitCamera";
import { computeHeightColors, computeSolidColor, downsample } from "./colorModes";
import { FilePicker } from "./FilePicker";
import { PointCloudItem, type PointCloudEntry } from "./PointCloudItem";
import { LoadingOverlay, ErrorOverlay } from "./Overlays";
import {
  ControlPanel,
  DEFAULTS,
  BG_COLORS,
  type ControlState,
} from "./ControlPanel";
import type { ParsedPointCloud } from "./parsePLY";

interface SceneState {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  grid: THREE.GridHelper;
}

interface StoredModel {
  id: string;
  points: THREE.Points;
  originalData: ParsedPointCloud;
}

function getAutoPointSize(count: number): number {
  if (count < 100_000) return 3;
  if (count < 1_000_000) return 2;
  return 1;
}

function extname(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const VERTEX_SHADER = /* glsl */ `
precision highp float;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

uniform float uSize;

attribute vec3 position;
attribute vec3 aColor;

varying vec3 vColor;

void main() {
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform float uOpacity;
uniform float uCircle;

varying vec3 vColor;

void main() {
  float alpha = uOpacity;

  if (uCircle > 0.5) {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    alpha *= 1.0 - smoothstep(0.35, 0.5, dist);
  }

  gl_FragColor = vec4(vColor, alpha);
}
`;

function makeMaterial(ctrl: ControlState, size: number): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({
    uniforms: {
      uSize: { value: size },
      uOpacity: { value: ctrl.opacity },
      uCircle: { value: ctrl.pointShape === "circle" ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: ctrl.opacity < 1,
    depthWrite: ctrl.opacity >= 1,
    depthTest: true,
  });
}

function createPointsMesh(
  sampled: ParsedPointCloud,
  colors: Float32Array,
  ctrl: ControlState,
  autoSize: number,
): THREE.Points {
  const size = ctrl.pointSize === DEFAULTS.pointSize ? autoSize : ctrl.pointSize;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(sampled.positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));

  const points = new THREE.Points(geometry, makeMaterial(ctrl, size));
  points.frustumCulled = false;
  return points;
}

function applyMaterialProps(points: THREE.Points, ctrl: ControlState) {
  const mat = points.material as THREE.RawShaderMaterial;
  mat.uniforms.uSize.value = ctrl.pointSize;
  mat.uniforms.uOpacity.value = ctrl.opacity;
  mat.uniforms.uCircle.value = ctrl.pointShape === "circle" ? 1.0 : 0.0;
  mat.transparent = ctrl.opacity < 1;
  mat.depthWrite = ctrl.opacity >= 1;
}

export function PointCloudScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneState | null>(null);
  const modelsRef = useRef<Map<string, StoredModel>>(new Map());
  const controlsRef = useRef<ControlState>(DEFAULTS);
  const rebuildRafRef = useRef<number | null>(null);

  const [entries, setEntries] = useState<PointCloudEntry[]>([]);
  const [globalStatus, setGlobalStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [controls, setControls] = useState<ControlState>(DEFAULTS);

  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  const disposePoints = useCallback((points: THREE.Points) => {
    points.geometry.dispose();
    (points.material as THREE.RawShaderMaterial).dispose();
  }, []);

  const rebuildPoints = useCallback(
    (id: string, ctrl: ControlState) => {
      const model = modelsRef.current.get(id);
      const scene = sceneRef.current?.scene;
      if (!model || !scene) return;

      scene.remove(model.points);
      disposePoints(model.points);

      const { originalData } = model;
      const sampled = downsample(
        originalData.positions,
        originalData.colors,
        originalData.count,
        ctrl.downsamplePercent,
      );

      let colors: Float32Array;
      switch (ctrl.colorMode) {
        case "height":
          colors = computeHeightColors(sampled.positions, sampled.count);
          break;
        case "solid": {
          const [r, g, b] = hexToRgb(ctrl.solidColor);
          colors = computeSolidColor(sampled.count, r / 255, g / 255, b / 255);
          break;
        }
        default:
          colors = sampled.colors;
      }

      const autoSize = getAutoPointSize(originalData.count);
      const newPoints = createPointsMesh(sampled, colors, ctrl, autoSize);
      scene.add(newPoints);
      model.points = newPoints;
    },
    [disposePoints],
  );

  const needsRebuild = (
    prev: ControlState,
    next: ControlState,
  ): boolean =>
    prev.colorMode !== next.colorMode ||
    prev.solidColor !== next.solidColor ||
    prev.downsamplePercent !== next.downsamplePercent;

  const scheduleRebuild = useCallback((ctrl: ControlState) => {
    if (rebuildRafRef.current != null) return;
    rebuildRafRef.current = requestAnimationFrame(() => {
      rebuildRafRef.current = null;
      for (const [id, model] of modelsRef.current) {
        const entry = entriesRef.current.find((e) => e.id === id);
        if (!entry || entry.status !== "loaded") continue;
        rebuildPoints(id, ctrl);
      }
    });
  }, [rebuildPoints]);

  const handleControlsChange = useCallback(
    (newControls: ControlState) => {
      const prevControls = controlsRef.current;
      controlsRef.current = newControls;
      setControls(newControls);

      if (sceneRef.current) {
        sceneRef.current.scene.background = new THREE.Color(BG_COLORS[newControls.bgPreset]);
      }

      if (needsRebuild(prevControls, newControls)) {
        scheduleRebuild(newControls);
      } else {
        for (const [, model] of modelsRef.current) {
          applyMaterialProps(model.points, newControls);
        }
      }
    },
    [scheduleRebuild],
  );

  const removePointCloud = useCallback((id: string) => {
    const model = modelsRef.current.get(id);
    if (model && sceneRef.current) {
      sceneRef.current.scene.remove(model.points);
      disposePoints(model.points);
      modelsRef.current.delete(id);
    }
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, [disposePoints]);

  const handleFiles = useCallback(async (files: FileList) => {
    if (!sceneRef.current) return;
    const { scene, camera, controls: camControls } = sceneRef.current;

    setGlobalStatus("loading");

    for (const file of Array.from(files)) {
      const id = `${file.name.replace(/\.[^.]+$/, "")}-${Date.now()}`;
      const entry: PointCloudEntry = { id, fileName: file.name, status: "loading" };
      setEntries((prev) => [...prev, entry]);

      try {
        const buffer = await file.arrayBuffer();
        const ext = extname(file.name);

        let result;
        switch (ext) {
          case ".ply":
            result = await parsePLY(buffer);
            break;
          case ".las":
            result = parseLAS(buffer);
            break;
          case ".laz":
            result = await parseLAZ(buffer);
            break;
          default:
            throw new Error(`Unsupported format: ${ext}`);
        }

        const ctrl = controlsRef.current;
        const sampled = downsample(
          result.positions,
          result.colors,
          result.count,
          ctrl.downsamplePercent,
        );

        let colors: Float32Array;
        switch (ctrl.colorMode) {
          case "height":
            colors = computeHeightColors(sampled.positions, sampled.count);
            break;
          case "solid": {
            const [r, g, b] = hexToRgb(ctrl.solidColor);
            colors = computeSolidColor(sampled.count, r / 255, g / 255, b / 255);
            break;
          }
          default:
            colors = sampled.colors;
        }

        const autoSize = getAutoPointSize(result.count);
        const points = createPointsMesh(sampled, colors, ctrl, autoSize);

        scene.add(points);
        modelsRef.current.set(id, { id, points, originalData: result });

        if (modelsRef.current.size === 1) {
          fitCamera(camera, camControls, result.positions, result.count);
        }

        setEntries((prev) =>
          prev.map((e) =>
            e.id === id ? { ...e, status: "loaded", pointCount: result.count } : e,
          ),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load point cloud";
        setEntries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, status: "error", error: message } : e)),
        );
      }
    }

    setGlobalStatus("idle");
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG_COLORS[DEFAULTS.bgPreset]);

    const camera = new THREE.PerspectiveCamera(
      75,
      mount.clientWidth / mount.clientHeight,
      0.01,
      10000,
    );
    camera.position.set(5, 5, 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;

    const grid = new THREE.GridHelper(20, 20, 0x444444, 0x333333);
    scene.add(grid);

    sceneRef.current = { scene, camera, renderer, controls, grid };

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(frameId);
      if (rebuildRafRef.current != null) cancelAnimationFrame(rebuildRafRef.current);
      controls.dispose();
      for (const [, model] of modelsRef.current) {
        disposePoints(model.points);
      }
      modelsRef.current.clear();
      grid.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [disposePoints]);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <div ref={mountRef} style={{ width: "100%", height: "100%" }} />

      <ControlPanel values={controls} onChange={handleControlsChange} />

      {globalStatus === "idle" && entries.length === 0 && (
        <FilePicker onSelect={handleFiles} />
      )}

      {globalStatus === "loading" && <LoadingOverlay />}

      {globalStatus === "error" && (
        <ErrorOverlay
          message={errorMsg}
          onRetry={() => {
            setGlobalStatus("idle");
            setErrorMsg("");
          }}
        />
      )}

      {entries.length > 0 && (
        <div className="pointer-events-auto absolute bottom-4 left-4 right-4 z-10 max-h-80 overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-900/95 p-4 backdrop-blur-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-neutral-400">
              Point Clouds ({entries.length})
            </span>
            <button
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = ".ply,.PLY,.las,.LAS,.laz,.LAZ";
                input.multiple = true;
                input.onchange = (e) => {
                  if (e.target instanceof HTMLInputElement && e.target.files) {
                    handleFiles(e.target.files);
                  }
                };
                input.click();
              }}
              className="rounded border border-neutral-600 px-3 py-1 text-xs text-neutral-400 transition hover:border-neutral-500 hover:text-white"
            >
              + Add Files
            </button>
          </div>
          <div className="space-y-2">
            {entries.map((entry) => (
              <PointCloudItem
                key={entry.id}
                entry={entry}
                onRemove={() => removePointCloud(entry.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

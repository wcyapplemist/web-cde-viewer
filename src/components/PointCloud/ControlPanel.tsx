"use client";

import { useState } from "react";

export type ColorMode = "original" | "height" | "solid";
export type PointShape = "square" | "circle";
export type BgPreset = "dark" | "light" | "gray";

export interface ControlState {
  pointSize: number;
  opacity: number;
  pointShape: PointShape;
  colorMode: ColorMode;
  solidColor: string;
  downsamplePercent: number;
  bgPreset: BgPreset;
}

export interface ControlPanelProps {
  values: ControlState;
  onChange: (values: ControlState) => void;
}

const DEFAULTS: ControlState = {
  pointSize: 3,
  opacity: 1,
  pointShape: "square",
  colorMode: "original",
  solidColor: "#00aaff",
  downsamplePercent: 100,
  bgPreset: "dark",
};

const BG_COLORS: Record<BgPreset, string> = {
  dark: "#111111",
  light: "#e7e0d6",
  gray: "#555555",
};

export { DEFAULTS, BG_COLORS };

export function ControlPanel({ values, onChange }: ControlPanelProps) {
  const [open, setOpen] = useState(false);

  const set = <K extends keyof ControlState>(key: K, val: ControlState[K]) => {
    onChange({ ...values, [key]: val });
  };

  const reset = () => onChange(DEFAULTS);

  return (
    <div className="pointer-events-auto absolute top-4 right-4 z-20">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900/90 text-neutral-300 backdrop-blur-sm transition hover:border-neutral-500 hover:text-white"
        title="Toggle Controls"
      >
        <svg
          className={`h-5 w-5 transition-transform ${open ? "rotate-90" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75"
          />
        </svg>
      </button>

      {open && (
        <div className="mt-2 w-64 rounded-lg border border-neutral-700 bg-neutral-900/95 p-4 backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-widest text-neutral-400">
              Controls
            </span>
            <button
              onClick={reset}
              className="text-xs text-neutral-500 transition hover:text-white"
            >
              Reset
            </button>
          </div>

          <div className="space-y-4">
            <SliderRow
              label="Point Size"
              value={values.pointSize}
              min={0.5}
              max={20}
              step={0.5}
              onChange={(v) => set("pointSize", v)}
            />

            <SliderRow
              label="Opacity"
              value={values.opacity}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => set("opacity", v)}
            />

            <SliderRow
              label="Downsample"
              value={values.downsamplePercent}
              min={10}
              max={100}
              step={5}
              onChange={(v) => set("downsamplePercent", v)}
              suffix="%"
            />

            <div>
              <p className="mb-1.5 text-xs text-neutral-400">Shape</p>
              <div className="flex gap-2">
                {(["square", "circle"] as PointShape[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => set("pointShape", s)}
                    className={`flex-1 rounded border px-2 py-1 text-xs capitalize transition ${
                      values.pointShape === s
                        ? "border-sky-600 bg-sky-900/40 text-sky-300"
                        : "border-neutral-700 text-neutral-400 hover:border-neutral-500"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs text-neutral-400">Color Mode</p>
              <select
                value={values.colorMode}
                onChange={(e) => set("colorMode", e.target.value as ColorMode)}
                className="w-full rounded border border-neutral-700 bg-neutral-800 px-2 py-1.5 text-xs text-neutral-200 outline-none focus:border-sky-600"
              >
                <option value="original">Original</option>
                <option value="height">Height Gradient</option>
                <option value="solid">Solid Color</option>
              </select>
              {values.colorMode === "solid" && (
                <input
                  type="color"
                  value={values.solidColor}
                  onChange={(e) => set("solidColor", e.target.value)}
                  className="mt-2 h-8 w-full cursor-pointer rounded border border-neutral-700 bg-transparent"
                />
              )}
            </div>

            <div>
              <p className="mb-1.5 text-xs text-neutral-400">Background</p>
              <div className="flex gap-2">
                {(["dark", "gray", "light"] as BgPreset[]).map((preset) => (
                  <button
                    key={preset}
                    onClick={() => set("bgPreset", preset)}
                    className={`flex-1 rounded border px-2 py-1 text-xs capitalize transition ${
                      values.bgPreset === preset
                        ? "border-sky-600 bg-sky-900/40 text-sky-300"
                        : "border-neutral-700 text-neutral-400 hover:border-neutral-500"
                    }`}
                  >
                    <span
                      className="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                      style={{ backgroundColor: BG_COLORS[preset] }}
                    />
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-neutral-400">{label}</span>
        <span className="text-xs tabular-nums text-neutral-300">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-sky-500"
      />
    </div>
  );
}

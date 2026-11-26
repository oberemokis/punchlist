import { isFiniteNumber, isRecord } from "./json-shape.ts";
import { failure, type ParseResult, success } from "./parse-result.ts";

// A rectangle in CSS pixels relative to the viewport, as getBoundingClientRect reports it.
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// The visible area of the page without scroll bars, in CSS pixels.
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export function parseBox(value: unknown): ParseResult<Box> {
  if (!isRecord(value)) {
    return failure("");
  }

  const { x, y, width, height } = value;

  if (!isFiniteNumber(x)) return failure("x");
  if (!isFiniteNumber(y)) return failure("y");
  if (!isFiniteNumber(width) || width < 0) return failure("width");
  if (!isFiniteNumber(height) || height < 0) return failure("height");

  return success({ x, y, width, height });
}

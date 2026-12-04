import { SIGNATURE_MIN_COVERAGE_THRESHOLD } from '@documenso/lib/constants/signatures';
import type { StrokeOptions } from 'perfect-freehand';
import { getStroke } from 'perfect-freehand';
import type { RefObject } from 'react';

import type { PointLike } from './point';

/**
 * Checks whether the signature covers enough of the canvas to be considered
 * valid, by measuring the percentage of non-transparent pixels against
 * SIGNATURE_MIN_COVERAGE_THRESHOLD.
 */
export const checkSignatureValidity = (element: RefObject<HTMLCanvasElement | null>) => {
  if (!element.current) {
    return false;
  }

  const ctx = element.current.getContext('2d');

  if (!ctx) {
    return false;
  }

  const imageData = ctx.getImageData(0, 0, element.current.width, element.current.height);
  const data = imageData.data;
  let filledPixels = 0;
  const totalPixels = data.length / 4;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0) {
      filledPixels++;
    }
  }

  const filledPercentage = filledPixels / totalPixels;
  const isValid = filledPercentage > SIGNATURE_MIN_COVERAGE_THRESHOLD;

  return isValid;
};

export const average = (a: number, b: number) => (a + b) / 2;

export const getSvgPathFromStroke = (points: number[][], closed = true) => {
  const len = points.length;

  if (len < 4) {
    return ``;
  }

  let a = points[0];
  let b = points[1];
  const c = points[2];

  let result = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(
    2,
  )} ${average(b[0], c[0]).toFixed(2)},${average(b[1], c[1]).toFixed(2)} T`;

  for (let i = 2, max = len - 1; i < max; i++) {
    a = points[i];
    b = points[i + 1];
    result += `${average(a[0], b[0]).toFixed(2)},${average(a[1], b[1]).toFixed(2)} `;
  }

  if (closed) {
    result += 'Z';
  }

  return result;
};

/**
 * The outline of a drawn line, as an SVG path to fill. A line no longer than its own width (a
 * tap) is a round dot: perfect-freehand tapers the end of a line to a point, which leaves
 * nothing of so short a line, so a tap drew nothing (no dot on an i).
 */
export const getLinePath = (line: PointLike[], options: StrokeOptions) => {
  const [first] = line;
  const size = options.size ?? 16;

  if (first && line.every((point) => Math.hypot(point.x - first.x, point.y - first.y) <= size / 2)) {
    const radius = size / 2;

    return `M${first.x - radius},${first.y} a${radius},${radius} 0 1,0 ${size},0 a${radius},${radius} 0 1,0 ${-size},0 Z`;
  }

  return getSvgPathFromStroke(getStroke(line, options));
};

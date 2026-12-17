// Bakes src/assets/portrait.svg into a compact pre-triangulated mesh (src/assets/portrait.bin)
// so the page skips SVG parsing, hole sorting, and triangulation at startup.
//
//   npm run bake:portrait
//
// Steps: parse each <path d> (the tracer only emits M m c C Z) into a ShapePath, let
// SVGLoader.createShapes sort outlines and holes, flatten curves, drop points within
// SIMPLIFY_TOLERANCE of a straight line, triangulate, then normalise to a y-up mesh one unit
// tall, centred on the origin, facing +z.
//
// File layout (little-endian):
//   char[4]  "PRT1"
//   uint32   vertex count
//   uint32   index count
//   float32  width (height is 1)
//   uint16[vertexCount * 2]  x, y quantised over the bounds, delta-coded mod 2^16
//   uint16[indexCount]       triangle indices, delta-coded mod 2^16
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { ShapePath, ShapeUtils, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

const SOURCE = fileURLToPath(new URL('../src/assets/portrait.svg', import.meta.url));
const TARGET = fileURLToPath(new URL('../src/assets/portrait.bin', import.meta.url));
const CURVE_SEGMENTS = 3;
// In SVG units; the drawing is ~1460 units tall, so 1 unit stays well under a screen pixel.
const SIMPLIFY_TOLERANCE = 1;

function parsePathData(d) {
  const path = new ShapePath();
  path.userData = { style: { fillRule: 'nonzero' } };
  const tokens = d.match(/[MmCcZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g);
  const current = new Vector2();
  const start = new Vector2();
  let command = null;
  let index = 0;
  const number = () => Number(tokens[index++]);

  while (index < tokens.length) {
    if (/[A-Za-z]/.test(tokens[index])) command = tokens[index++];
    switch (command) {
      case 'M':
      case 'm': {
        const x = number();
        const y = number();
        if (command === 'm') current.add(new Vector2(x, y));
        else current.set(x, y);
        start.copy(current);
        path.moveTo(current.x, current.y);
        // Further coordinate pairs after a move are implicit line segments.
        command = command === 'm' ? 'l' : 'L';
        break;
      }
      case 'L':
      case 'l': {
        const x = number();
        const y = number();
        if (command === 'l') current.add(new Vector2(x, y));
        else current.set(x, y);
        path.lineTo(current.x, current.y);
        break;
      }
      case 'C':
      case 'c': {
        const values = [number(), number(), number(), number(), number(), number()];
        if (command === 'c') {
          for (let k = 0; k < 6; k += 2) {
            values[k] += current.x;
            values[k + 1] += current.y;
          }
        }
        path.bezierCurveTo(...values);
        current.set(values[4], values[5]);
        break;
      }
      case 'Z':
      case 'z':
        path.currentPath.autoClose = true;
        current.copy(start);
        path.currentPath.currentPoint.copy(current);
        command = null;
        break;
      default:
        throw new Error(`Unsupported path command "${command}" near token ${index}`);
    }
  }
  return path;
}

// Ramer–Douglas–Peucker on an open polyline (first and last points are kept).
function simplifyPolyline(points, tolerance) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const dx = points[b].x - points[a].x;
    const dy = points[b].y - points[a].y;
    const length = Math.hypot(dx, dy) || 1e-9;
    let farthest = -1;
    let distance = 0;
    for (let i = a + 1; i < b; i += 1) {
      const d = Math.abs(dy * (points[i].x - points[a].x) - dx * (points[i].y - points[a].y)) / length;
      if (d > distance) {
        distance = d;
        farthest = i;
      }
    }
    if (distance > tolerance) {
      keep[farthest] = 1;
      stack.push([a, farthest], [farthest, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// Closed rings: drop a repeated closing point, then simplify the two halves split at the
// point farthest from the start, so the ring never collapses onto a zero-length baseline.
function simplify(ring, tolerance) {
  const points = ring.length > 1 && ring[0].equals(ring[ring.length - 1]) ? ring.slice(0, -1) : ring;
  if (points.length < 4) return points;
  let split = 1;
  for (let i = 2; i < points.length; i += 1) {
    if (points[i].distanceToSquared(points[0]) > points[split].distanceToSquared(points[0])) split = i;
  }
  const first = simplifyPolyline(points.slice(0, split + 1), tolerance);
  const second = simplifyPolyline([...points.slice(split), points[0]], tolerance);
  return [...first, ...second.slice(1, -1)];
}

const svg = readFileSync(SOURCE, 'utf8');
const shapes = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)]
  .flatMap(([, d]) => SVGLoader.createShapes(parsePathData(d)));

const positions = [];
const indices = [];
let vertexCount = 0;
let holeCount = 0;
for (const shape of shapes) {
  const { shape: outline, holes } = shape.extractPoints(CURVE_SEGMENTS);
  // SVG is y-down; flip to y-up, then orient like ShapeGeometry (outline CCW, holes CW)
  // so triangles face +z.
  const flip = (ring) => ring.map((p) => new Vector2(p.x, -p.y));
  let contour = simplify(flip(outline), SIMPLIFY_TOLERANCE);
  if (contour.length < 3) continue;
  if (ShapeUtils.isClockWise(contour)) contour = contour.reverse();
  const holeRings = holes
    .map((hole) => simplify(flip(hole), SIMPLIFY_TOLERANCE))
    .filter((hole) => hole.length >= 3)
    .map((hole) => (ShapeUtils.isClockWise(hole) ? hole : hole.reverse()));
  holeCount += holeRings.length;

  // triangulateShape trims duplicate end points in place, so read the rings afterwards.
  const faces = ShapeUtils.triangulateShape(contour, holeRings);
  const base = vertexCount;
  for (const point of [contour, ...holeRings].flat()) {
    positions.push(point.x, point.y);
    vertexCount += 1;
  }
  for (const [a, b, c] of faces) indices.push(base + a, base + b, base + c);
}

if (vertexCount > 0xffff) throw new Error(`Too many vertices for 16-bit indices: ${vertexCount}`);

let minX = Infinity;
let minY = Infinity;
let maxX = -Infinity;
let maxY = -Infinity;
for (let i = 0; i < positions.length; i += 2) {
  minX = Math.min(minX, positions[i]);
  maxX = Math.max(maxX, positions[i]);
  minY = Math.min(minY, positions[i + 1]);
  maxY = Math.max(maxY, positions[i + 1]);
}
const width = (maxX - minX) / (maxY - minY);

const header = 16;
const buffer = Buffer.alloc(header + positions.length * 2 + indices.length * 2);
buffer.write('PRT1', 0, 'ascii');
buffer.writeUInt32LE(vertexCount, 4);
buffer.writeUInt32LE(indices.length, 8);
buffer.writeFloatLE(width, 12);

let offset = header;
let previousX = 0;
let previousY = 0;
for (let i = 0; i < positions.length; i += 2) {
  const x = Math.round(((positions[i] - minX) / (maxX - minX)) * 0xffff);
  const y = Math.round(((positions[i + 1] - minY) / (maxY - minY)) * 0xffff);
  buffer.writeUInt16LE((x - previousX) & 0xffff, offset);
  buffer.writeUInt16LE((y - previousY) & 0xffff, offset + 2);
  previousX = x;
  previousY = y;
  offset += 4;
}
let previousIndex = 0;
for (const value of indices) {
  buffer.writeUInt16LE((value - previousIndex) & 0xffff, offset);
  previousIndex = value;
  offset += 2;
}

writeFileSync(TARGET, buffer);
console.log(
  `portrait.bin: ${shapes.length} shapes, ${holeCount} holes, ${vertexCount} vertices, `
  + `${indices.length / 3} triangles, ${(buffer.length / 1024).toFixed(1)} KB `
  + `(${(gzipSync(buffer, { level: 9 }).length / 1024).toFixed(1)} KB gzip)`,
);

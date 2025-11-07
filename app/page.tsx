"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { mergePolygonsWithShortestBridges, sampleInput } from '../lib/geometry';
import type { Feature, FeatureCollection, Polygon, MultiPolygon, Geometry } from 'geojson';

export default function Page() {
  const [inputText, setInputText] = useState<string>(JSON.stringify(sampleInput, null, 2));
  const [bridgeWidth, setBridgeWidth] = useState<number>(20); // meters
  const [result, setResult] = useState<Feature<Polygon | MultiPolygon> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const parsed: FeatureCollection | null = useMemo(() => {
    try {
      const obj = JSON.parse(inputText);
      if (obj && obj.type === 'FeatureCollection') return obj as FeatureCollection;
      return null;
    } catch {
      return null;
    }
  }, [inputText]);

  const polygons: Feature<Polygon>[] = useMemo(() => {
    if (!parsed) return [];
    return parsed.features.filter((f): f is Feature<Polygon> => f.geometry?.type === 'Polygon') as Feature<Polygon>[];
  }, [parsed]);

  const onMerge = () => {
    setError(null);
    try {
      const out = mergePolygonsWithShortestBridges(polygons, bridgeWidth);
      setResult(out);
    } catch (e: any) {
      setError(e?.message ?? 'Unknown error');
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const features: Feature<Geometry>[] = [];
    if (polygons.length > 0) features.push(...polygons);
    if (result) features.push(result);

    if (features.length === 0) return;

    // Compute bounds
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const addCoords = (coords: number[][]) => {
      for (const [x, y] of coords) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    };

    const walkGeom = (geom: Geometry) => {
      if (geom.type === 'Polygon') {
        for (const ring of geom.coordinates) addCoords(ring as any);
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates) {
          for (const ring of poly) addCoords(ring as any);
        }
      }
    };

    for (const f of features) if (f.geometry) walkGeom(f.geometry);

    if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) return;

    const pad = 0.05;
    const w = canvas.width, h = canvas.height;
    const dx = maxX - minX, dy = maxY - minY;
    const sx = (1 - 2 * pad) * w / (dx || 1);
    const sy = (1 - 2 * pad) * h / (dy || 1);
    const s = Math.min(sx, sy);
    const ox = pad * w - s * minX + (w - 2 * pad * w - s * dx) / 2;
    const oy = pad * h + s * maxY - (h - 2 * pad * h - s * dy) / 2;

    const project = ([lon, lat]: number[]) => {
      const x = ox + s * lon;
      const y = oy - s * lat; // flip y for screen
      return [x, y];
    };

    const drawPolygon = (geom: Geometry, fill: string, stroke: string, lw: number) => {
      const drawRing = (ring: number[][]) => {
        ctx.beginPath();
        for (let i = 0; i < ring.length; i++) {
          const [x, y] = project(ring[i]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      if (geom.type === 'Polygon') {
        const coords = geom.coordinates as number[][][];
        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        drawRing(coords[0]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (geom.type === 'MultiPolygon') {
        const polys = geom.coordinates as number[][][][];
        for (const poly of polys) {
          ctx.save();
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          drawRing(poly[0]);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    // Draw input polygons
    for (const f of polygons) if (f.geometry) drawPolygon(f.geometry, 'rgba(66, 135, 245, 0.2)', '#4287f5', 2);

    // Draw result on top
    if (result?.geometry) drawPolygon(result.geometry, 'rgba(16, 185, 129, 0.25)', '#10b981', 3);
  }, [polygons, result]);

  const download = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'merged-polygon.geojson';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid">
      <section className="controls">
        <label className="label">Input GeoJSON FeatureCollection (Polygon features)</label>
        <textarea className="textarea" value={inputText} onChange={e => setInputText(e.target.value)} rows={20} />
        <div className="row">
          <label>Bridge width (meters)</label>
          <input type="number" min={1} step={1} value={bridgeWidth}
                 onChange={e => setBridgeWidth(Number(e.target.value))} />
          <button className="btn" onClick={onMerge} disabled={polygons.length === 0}>Merge</button>
          <button className="btn" onClick={download} disabled={!result}>Download Result</button>
        </div>
        {error && <div className="error">{error}</div>}
      </section>
      <section className="canvasWrap">
        <canvas ref={canvasRef} width={900} height={600} className="canvas" />
      </section>
    </div>
  );
}

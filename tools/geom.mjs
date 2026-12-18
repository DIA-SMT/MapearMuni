// Aplana entidades DWG (espacio modelo + bloques insertados) en polilíneas 2D y textos.
// Coordenadas en las unidades del dibujo (en el Palacio: metros).

const TAU = Math.PI * 2;

export function cleanText(s = '') {
  return s
    .replace(/\\[ACcFfHQTWp][^;]*;/g, '')
    .replace(/\\[LlOoKk]/g, '')
    .replace(/\\P/g, ' ')
    .replace(/\\S([^;]*);/g, '$1')
    .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function arcPts(cx, cy, r, a0, a1, segPerTurn = 48) {
  while (a1 <= a0) a1 += TAU;
  const n = Math.max(2, Math.ceil(((a1 - a0) / TAU) * segPerTurn));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function bulgePts(vs, closed) {
  const out = [];
  const n = vs.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = vs[i], b = vs[(i + 1) % n];
    out.push([a.x, a.y]);
    const bulge = a.bulge || 0;
    if (Math.abs(bulge) > 1e-9) {
      const th = 4 * Math.atan(bulge);
      const dx = b.x - a.x, dy = b.y - a.y, c = Math.hypot(dx, dy);
      if (c < 1e-9) continue;
      const r = c / (2 * Math.sin(th / 2));
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const h = r * Math.cos(th / 2);
      // centro a la izquierda del segmento para bulge>0
      const cx = mx - (h * dy) / c, cy = my + (h * dx) / c;
      const sa = Math.atan2(a.y - cy, a.x - cx);
      const k = Math.max(2, Math.ceil(Math.abs(th) / (TAU / 32)));
      for (let j = 1; j < k; j++) {
        const t = sa + (th * j) / k;
        out.push([cx + Math.abs(r) * Math.cos(t) * Math.sign(r) * Math.sign(r), cy + Math.abs(r) * Math.sin(t)]);
      }
    }
  }
  if (!closed && n) out.push([vs[n - 1].x, vs[n - 1].y]);
  return out;
}

// Matriz afín 2D [a,b,c,d,e,f]: x' = a x + c y + e ; y' = b x + d y + f
const I = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

export function flatten(db, { layers = null, owner = null, includeHatch = false, maxDepth = 6 } = {}) {
  const blocks = new Map();
  let modelHandle = null;
  for (const b of db.tables.BLOCK_RECORD.entries) {
    blocks.set(b.name, b);
    if (b.name === '*MODEL_SPACE') modelHandle = String(b.handle);
  }
  const top = db.entities.filter((e) => String(e.ownerBlockRecordSoftId) === (owner ?? modelHandle));
  const polylines = [], texts = [], inserts = [];

  function walk(ents, m, depth, parentLayer, path) {
    for (const e of ents) {
      if (e.isVisible === false) continue;
      const layer = e.layer === '0' && parentLayer ? parentLayer : e.layer;
      const push = (pts, closed = false, kind = e.type) => {
        if (layers && !layers.has(layer)) return;
        if (pts.length < 2) return;
        polylines.push({ layer, closed, kind, pts: pts.map((p) => apply(m, p)), block: path });
      };
      switch (e.type) {
        case 'LINE': push([[e.startPoint.x, e.startPoint.y], [e.endPoint.x, e.endPoint.y]]); break;
        case 'LWPOLYLINE': {
          const closed = !!(e.flag & 1) || !!(e.flag & 512);
          push(bulgePts(e.vertices, closed), closed);
          break;
        }
        case 'POLYLINE2D': {
          const closed = !!(e.flag & 1);
          push(bulgePts(e.vertices, closed), closed);
          break;
        }
        case 'ARC': {
          const flip = e.extrusionDirection && e.extrusionDirection.z < 0;
          let pts = arcPts(e.center.x, e.center.y, e.radius, e.startAngle, e.endAngle);
          if (flip) pts = pts.map(([x, y]) => [-x + 2 * 0, y]);
          push(pts);
          { const last = polylines[polylines.length - 1]; if (last && last.kind === 'ARC') { let sw = e.endAngle - e.startAngle; while (sw <= 0) sw += TAU; last.arc = { r: e.radius * Math.hypot(m[0], m[1]), sweep: sw }; } }
          break;
        }
        case 'CIRCLE': push(arcPts(e.center.x, e.center.y, e.radius, 0, TAU), true); break;
        case 'ELLIPSE': {
          const c = e.center, ma = e.majorAxisEndPoint, r = e.axisRatio;
          const pts = [];
          let a0 = e.startAngle ?? 0, a1 = e.endAngle ?? TAU;
          while (a1 <= a0) a1 += TAU;
          for (let i = 0; i <= 32; i++) {
            const t = a0 + ((a1 - a0) * i) / 32;
            pts.push([c.x + ma.x * Math.cos(t) - ma.y * r * Math.sin(t), c.y + ma.y * Math.cos(t) + ma.x * r * Math.sin(t)]);
          }
          push(pts);
          break;
        }
        case 'HATCH': {
          if (!includeHatch) break;
          for (const bp of e.boundaryPaths || []) {
            if (bp.vertices) push(bulgePts(bp.vertices, true), true, 'HATCH');
            else if (bp.edges) {
              const pts = [];
              for (const ed of bp.edges) {
                if (ed.start && ed.end) { pts.push([ed.start.x, ed.start.y]); pts.push([ed.end.x, ed.end.y]); }
                else if (ed.center && ed.radius) pts.push(...arcPts(ed.center.x, ed.center.y, ed.radius, ed.startAngle, ed.endAngle));
              }
              push(pts, true, 'HATCH');
            }
          }
          break;
        }
        case 'TEXT':
        case 'MTEXT': {
          if (layers && !layers.has(layer)) break;
          const p = e.insertionPoint || e.startPoint;
          if (!p) break;
          const [x, y] = apply(m, [p.x, p.y]);
          const text = cleanText(e.text ?? e.contents);
          if (text) texts.push({ layer, x, y, h: (e.textHeight || 0.2) * Math.hypot(m[0], m[1]), text, w: e.rectWidth || e.extentsWidth || 0 });
          break;
        }
        case 'INSERT': {
          const b = blocks.get(e.name);
          if (!b || depth >= maxDepth || e.name.startsWith('*D')) break;
          const bp = b.basePoint || { x: 0, y: 0 };
          const rot = e.rotation || 0;
          const sx = e.xScale ?? 1, sy = e.yScale ?? 1;
          const cos = Math.cos(rot), sin = Math.sin(rot);
          const cols = e.columnCount || 1, rows = e.rowCount || 1;
          for (let ci = 0; ci < cols; ci++) for (let ri = 0; ri < rows; ri++) {
            const ox = ci * (e.columnSpacing || 0), oy = ri * (e.rowSpacing || 0);
            const tx = e.insertionPoint.x + cos * ox - sin * oy, ty = e.insertionPoint.y + sin * ox + cos * oy;
            let local = [cos * sx, sin * sx, -sin * sy, cos * sy, tx, ty];
            local = mul(local, [1, 0, 0, 1, -bp.x, -bp.y]);
            const mm = mul(m, local);
            if (depth === 0) inserts.push({ name: e.name, layer, x: tx, y: ty, rot });
            walk(b.entities || [], mm, depth + 1, layer, path ? path + '/' + e.name : e.name);
          }
          break;
        }
      }
    }
  }
  walk(top, I, 0, null, '');
  return { polylines, texts, inserts };
}

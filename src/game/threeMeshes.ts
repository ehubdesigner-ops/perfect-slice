import * as THREE from 'three';
import {
  dot,
  normalize,
  pointInPolygon,
  transformLocalToWorld,
} from './geometry';
import {
  getHeavyCoreTexture,
  getInnerTexture,
  getOuterTexture,
  getSideRindTexture,
} from './textures';
import type {
  CutChord,
  CutLine,
  ObjectDecoration,
  SliceableObjectDef,
  Vec2,
} from './types';

function makeShapeFromPoly(poly: Vec2[]): THREE.Shape {
  const shape = new THREE.Shape();
  if (poly.length === 0) return shape;
  shape.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i].x, poly[i].y);
  }
  shape.closePath();
  return shape;
}

/**
 * Clips a circle polygon against a piece polygon (using simple intersection sampling)
 * so heavy-core inlays slice cleanly right along the cutting line too!
 */
function makeCirclePoly(cx: number, cy: number, r: number, segs = 22): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

/**
 * Builds a complete, composite multi-part cartoonish 3D Group for a sliceable object
 * or one of its freshly sliced pieces (including juicy cut-chord cross-section faces,
 * visible density-region inlays, and cute 3D surface decorations).
 */
export function buildObjectPieceMesh(
  obj: SliceableObjectDef,
  polygonWorld: Vec2[],
  chordsWorld: CutChord[] = [],
  maxAnisotropy = 4,
  isSlicedHalf = false,
  cutLine?: CutLine,
  pieceSide?: 'left' | 'right'
): THREE.Group {
  const group = new THREE.Group();
  if (polygonWorld.length < 3) return group;

  const depth = obj.depth * obj.scale;
  const bevel = isSlicedHalf ? Math.min(0.032, depth * 0.055) : Math.min(0.06, depth * 0.1);

  const shape = makeShapeFromPoly(polygonWorld);
  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.14, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.65,
    bevelSegments: isSlicedHalf ? 2 : 3,
    curveSegments: 8,
  });

  // Center extrusion around Z = 0
  extrudeGeom.translate(0, 0, -(depth - bevel * 2) * 0.5);

  // Remap UVs smoothly to the WHOLE original object's bounding box in world space
  // so there are ZERO quadrant seams and sliced halves keep their exact texture slice!
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const lp of obj.polygon) {
    const wp = transformLocalToWorld(lp, obj.position, obj.rotation, obj.scale);
    if (wp.x < minX) minX = wp.x;
    if (wp.x > maxX) maxX = wp.x;
    if (wp.y < minY) minY = wp.y;
    if (wp.y > maxY) maxY = wp.y;
  }
  const spanX = Math.max(0.2, maxX - minX);
  const spanY = Math.max(0.2, maxY - minY);
  const posAttr = extrudeGeom.attributes.position;
  const uvAttr = extrudeGeom.attributes.uv;
  if (posAttr && uvAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, (px - minX) / spanX, (py - minY) / spanY);
    }
    uvAttr.needsUpdate = true;
  }

  const outerTex = getOuterTexture(obj.material, obj.outerColor, obj.accentColor, maxAnisotropy);
  const sideTex = getSideRindTexture(obj.material, obj.outerColor, obj.accentColor, maxAnisotropy);

  const envIntensity = obj.category === 'metal' ? 0.95 : 0.42;

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: outerTex,
    color: 0xffffff,
    roughness: obj.roughness,
    metalness: obj.metalness,
    clearcoat: obj.clearcoat ?? 0.35,
    clearcoatRoughness: 0.2,
    envMapIntensity: envIntensity,
  });

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    color:
      obj.material === 'watermelon'
        ? 0xffffff
        : new THREE.Color(obj.outerColor).offsetHSL(0, 0.04, -0.08),
    roughness: Math.min(1, obj.roughness + 0.06),
    metalness: obj.metalness,
    clearcoat: (obj.clearcoat ?? 0.3) * 0.7,
    clearcoatRoughness: 0.26,
    envMapIntensity: envIntensity,
  });

  const bodyMesh = new THREE.Mesh(extrudeGeom, [frontMat, sideMat]);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Subtle dark outline edge for crisp cartoonish readability on pastel backgrounds
  const edges = new THREE.EdgesGeometry(extrudeGeom, 42);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x2b2338,
    transparent: true,
    opacity: 0.24,
  });
  const outline = new THREE.LineSegments(edges, lineMat);
  group.add(outline);

  // Watermelon white inner pith accent around front cap!
  if (obj.material === 'watermelon' && !isSlicedHalf) {
    const rindGeo = new THREE.TorusGeometry(1.12 * obj.scale, 0.08 * obj.scale, 10, 28, Math.PI);
    const rindMat = new THREE.MeshPhysicalMaterial({
      color: 0x16a34a,
      roughness: 0.32,
      clearcoat: 0.5,
    });
    const rind = new THREE.Mesh(rindGeo, rindMat);
    rind.rotation.z = Math.PI;
    rind.position.set(obj.position.x, obj.position.y + 0.38 * obj.scale, 0);
    rind.rotation.z += obj.rotation;
    rind.scale.set(1.12, 0.9, depth * 1.6);
    // Keep simple — main side texture already shows green stripes cleanly
    rindGeo.dispose();
    rindMat.dispose();
  }

  // Freshly sliced interior cross-section cap along each cut chord!
  if (chordsWorld.length > 0) {
    const innerTex = getInnerTexture(
      obj.material,
      obj.innerColor,
      obj.innerAccentColor,
      maxAnisotropy
    );
    const innerMat = new THREE.MeshPhysicalMaterial({
      map: innerTex,
      color: 0xffffff,
      roughness: obj.category === 'metal' ? 0.22 : 0.36,
      metalness: obj.category === 'metal' ? 0.72 : 0.0,
      clearcoat: obj.category === 'fruit' ? 0.65 : 0.2,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    for (const ch of chordsWorld) {
      const dx = ch.b.x - ch.a.x;
      const dy = ch.b.y - ch.a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.04) continue;
      const angle = Math.atan2(dy, dx);
      const midX = (ch.a.x + ch.b.x) * 0.5;
      const midY = (ch.a.y + ch.b.y) * 0.5;

      // Cross-section face spans the chord length x full object thickness
      const capGeo = new THREE.PlaneGeometry(len + 0.02, depth + 0.01);
      const capMesh = new THREE.Mesh(capGeo, innerMat);
      capMesh.position.set(midX, midY, 0);
      capMesh.rotation.z = angle;
      capMesh.rotateX(Math.PI * 0.5);
      // Slight normal shift away from the interior isn't needed with DoubleSide, offset tiny bit
      group.add(capMesh);
    }
  }

  // Diegetic visual indicators for uneven internal weight distribution (density regions)
  if (obj.densityRegions && obj.densityRegions.length > 0) {
    const zFront = depth * 0.5 + 0.02;
    const zBack = -(depth * 0.5 + 0.02);

    for (const region of obj.densityRegions) {
      if (region.kind === 'circle') {
        const wCenter = transformLocalToWorld(
          region.center,
          obj.position,
          obj.rotation,
          obj.scale
        );
        const wRad = region.radius * obj.scale;

        // Only mount whole disc if its center falls on this piece (or draw a clipped inlay on sliced halves)
        if (!isSlicedHalf || pointInPolygon(wCenter, polygonWorld)) {
          const tex = getHeavyCoreTexture(region.visual ?? 'iron', maxAnisotropy);
          const inlayMat = new THREE.MeshPhysicalMaterial({
            map: tex,
            color: 0xffffff,
            roughness: 0.25,
            metalness: region.visual === 'knot' ? 0.0 : 0.72,
            clearcoat: 0.55,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          });
          const discGeo = new THREE.CylinderGeometry(wRad, wRad, depth + 0.055, 28);
          discGeo.rotateX(Math.PI * 0.5);
          // Rotate around Z so 'kg' text cap reads upright!
          discGeo.rotateZ(Math.PI * 0.5);
          const disc = new THREE.Mesh(discGeo, inlayMat);
          disc.position.set(wCenter.x, wCenter.y, 0);
          disc.castShadow = true;
          group.add(disc);
        } else {
          // Small clipped rim indicator if cut right near the boundary
          const samplePoly = makeCirclePoly(wCenter.x, wCenter.y, wRad, 16);
          const hasInside = samplePoly.some((p) => pointInPolygon(p, polygonWorld));
          if (hasInside) {
            const inlayMat = new THREE.MeshStandardMaterial({
              color: region.color,
              roughness: 0.35,
              metalness: 0.65,
              side: THREE.DoubleSide,
            });
            const markerGeo = new THREE.CircleGeometry(wRad * 0.45, 14);
            const mFront = new THREE.Mesh(markerGeo, inlayMat);
            // Find nearest point inside polygonWorld
            let best = polygonWorld[0];
            let bestD = Infinity;
            for (const pv of polygonWorld) {
              const d = Math.hypot(pv.x - wCenter.x, pv.y - wCenter.y);
              if (d < bestD) {
                bestD = d;
                best = pv;
              }
            }
            mFront.position.set(
              wCenter.x * 0.3 + best.x * 0.7,
              wCenter.y * 0.3 + best.y * 0.7,
              zFront
            );
            const mBack = mFront.clone();
            mBack.position.z = zBack;
            group.add(mFront, mBack);
          }
        }
      } else if (region.kind === 'half_plane') {
        // Draw crisp riveted metallic / dense stone plate badge over the heavy half
        const pLocal = region.point;
        const nLocal = normalize(region.normal);
        const wPt = transformLocalToWorld(pLocal, obj.position, obj.rotation, obj.scale);
        const wAhead = transformLocalToWorld(
          { x: pLocal.x + nLocal.x, y: pLocal.y + nLocal.y },
          obj.position,
          obj.rotation,
          obj.scale
        );
        const wNorm = normalize({ x: wAhead.x - wPt.x, y: wAhead.y - wPt.y });

        // Place chunky rivets on vertices inside the piece AND inside the heavy half-plane
        const heavyVertices = polygonWorld.filter(
          (pv) => dot({ x: pv.x - wPt.x, y: pv.y - wPt.y }, wNorm) >= -0.02
        );
        if (heavyVertices.length >= 3) {
          // Draw a translucent dark-steel overlay plate
          let cx = 0;
          let cy = 0;
          for (const hv of heavyVertices) {
            cx += hv.x;
            cy += hv.y;
          }
          cx /= heavyVertices.length;
          cy /= heavyVertices.length;

          const plateGeo = new THREE.CylinderGeometry(0.11 * obj.scale, 0.11 * obj.scale, depth + 0.08, 16);
          plateGeo.rotateX(Math.PI * 0.5);
          const plateMat = new THREE.MeshPhysicalMaterial({
            color: region.color,
            roughness: 0.25,
            metalness: 0.85,
            clearcoat: 0.5,
          });
          // Put 3 crisp heavy rivet studs on the heavy half
          const tangent = { x: -wNorm.y, y: wNorm.x };
          const offsets = [
            { u: 0.0, v: 0.0 },
            { u: 0.26 * obj.scale, v: 0.14 * obj.scale },
            { u: -0.24 * obj.scale, v: 0.14 * obj.scale },
          ];
          for (const off of offsets) {
            const rx = cx + tangent.x * off.u + wNorm.x * off.v;
            const ry = cy + tangent.y * off.u + wNorm.y * off.v;
            if (pointInPolygon({ x: rx, y: ry }, polygonWorld)) {
              const stud = new THREE.Mesh(plateGeo, plateMat);
              stud.position.set(rx, ry, 0);
              group.add(stud);
            }
          }
        }
      }
    }
  }

  // Cute 3D decorations (stems, leaves, pineapple crown, berry cap, duck eye/beak, gear hole)
  if (obj.decorations && obj.decorations.length > 0) {
    for (const dec of obj.decorations) {
      const wPos = transformLocalToWorld(dec.pos, obj.position, obj.rotation, obj.scale);
      // On sliced pieces, assign each decoration cleanly to ONE side using exact cutLine signed distance
      if (isSlicedHalf && cutLine && pieceSide) {
        const n = { x: -cutLine.dir.y, y: cutLine.dir.x };
        const sd = (wPos.x - cutLine.point.x) * n.x + (wPos.y - cutLine.point.y) * n.y;
        const owner: 'left' | 'right' = sd >= 0 ? 'left' : 'right';
        if (owner !== pieceSide) continue;
      } else if (isSlicedHalf) {
        if (!pointInPolygon(wPos, polygonWorld)) continue;
      }
      const dMesh = buildDecorationMesh(dec, obj, wPos, depth);
      if (dMesh) group.add(dMesh);
    }
  }

  return group;
}

function buildDecorationMesh(
  dec: ObjectDecoration,
  obj: SliceableObjectDef,
  wPos: Vec2,
  depth: number
): THREE.Object3D | null {
  const s = (dec.scale ?? 1) * obj.scale;
  const g = new THREE.Group();
  g.position.set(wPos.x, wPos.y, dec.zOffset ?? 0);
  g.rotation.z = obj.rotation + (dec.rot ?? 0);

  switch (dec.kind) {
    case 'stem':
    case 'pumpkin_stem': {
      const geo = new THREE.CylinderGeometry(
        dec.kind === 'pumpkin_stem' ? 0.08 * s : 0.055 * s,
        dec.kind === 'pumpkin_stem' ? 0.14 * s : 0.075 * s,
        dec.kind === 'pumpkin_stem' ? 0.42 * s : 0.34 * s,
        12
      );
      const mat = new THREE.MeshStandardMaterial({
        color: dec.kind === 'pumpkin_stem' ? 0x3f6212 : 0x6b3f1d,
        roughness: 0.78,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.y = 0.14 * s;
      m.castShadow = true;
      g.add(m);
      return g;
    }

    case 'leaf': {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(0.24 * s, 0.24 * s, 0.48 * s, 0.08 * s);
      shape.quadraticCurveTo(0.24 * s, -0.14 * s, 0, 0);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.05 * s,
        bevelEnabled: true,
        bevelThickness: 0.02 * s,
        bevelSize: 0.02 * s,
        bevelSegments: 2,
      });
      const mat = new THREE.MeshPhysicalMaterial({
        color: dec.color ?? '#22c55e',
        roughness: 0.35,
        clearcoat: 0.4,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.z = -0.025 * s;
      m.castShadow = true;
      g.add(m);
      return g;
    }

    case 'crown': {
      // Spiky cute pineapple crown leaves
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x16a34a,
        roughness: 0.42,
        clearcoat: 0.25,
      });
      const angles = [-0.65, -0.32, 0, 0.32, 0.65];
      angles.forEach((a, i) => {
        const h = (i === 2 ? 0.66 : i === 1 || i === 3 ? 0.56 : 0.44) * s;
        const cone = new THREE.ConeGeometry(0.14 * s, h, 8);
        const m = new THREE.Mesh(cone, mat);
        m.rotation.z = -a;
        m.position.set(Math.sin(a) * 0.2 * s, Math.cos(a) * h * 0.42, (i % 2 === 0 ? 0.05 : -0.05) * s);
        m.castShadow = true;
        g.add(m);
      });
      return g;
    }

    case 'berry_cap': {
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x22c55e,
        roughness: 0.36,
        clearcoat: 0.35,
      });
      const angles = [-0.95, -0.45, 0, 0.45, 0.95];
      angles.forEach((a) => {
        const cone = new THREE.ConeGeometry(0.13 * s, 0.34 * s, 7);
        const m = new THREE.Mesh(cone, mat);
        m.rotation.z = a + Math.PI;
        m.position.set(Math.sin(-a) * 0.2 * s, 0.05 * s, 0.14 * s);
        g.add(m);
      });
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05 * s, 0.06 * s, 0.22 * s, 8),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 })
      );
      stem.position.y = 0.18 * s;
      g.add(stem);
      return g;
    }

    case 'carrot_tuft': {
      const mat = new THREE.MeshPhysicalMaterial({ color: 0x22c55e, roughness: 0.48 });
      [-0.45, 0, 0.45].forEach((a, i) => {
        const m = new THREE.Mesh(
          new THREE.ConeGeometry(0.11 * s, (i === 1 ? 0.52 : 0.4) * s, 7),
          mat
        );
        m.rotation.z = a;
        m.position.set(-Math.sin(a) * 0.14 * s, 0.2 * s, 0);
        g.add(m);
      });
      return g;
    }

    case 'banana_tip': {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065 * s, 0.08 * s, 0.18 * s, 10),
        new THREE.MeshStandardMaterial({ color: 0x5c3415, roughness: 0.85 })
      );
      g.add(m);
      return g;
    }

    case 'onion_tip': {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(0.09 * s, 0.26 * s, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.5 })
      );
      g.add(m);
      return g;
    }

    case 'gear_hole': {
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x334155,
        roughness: 0.3,
        metalness: 0.8,
      });
      const cyl = new THREE.CylinderGeometry(0.32 * s, 0.32 * s, depth + 0.06, 20);
      cyl.rotateX(Math.PI * 0.5);
      const m = new THREE.Mesh(cyl, mat);
      g.add(m);
      return g;
    }

    case 'duck_eye': {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.085 * s, 12, 12),
        new THREE.MeshPhysicalMaterial({ color: 0x1e1b2e, roughness: 0.1, clearcoat: 1 })
      );
      eye.position.z = depth * 0.5 + 0.02;
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.03 * s, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(0.025 * s, 0.028 * s, depth * 0.5 + 0.09);
      const eyeBack = eye.clone();
      eyeBack.position.z = -depth * 0.5 - 0.02;
      g.add(eye, glint, eyeBack);
      return g;
    }

    case 'duck_beak': {
      const beak = new THREE.Mesh(
        new THREE.ConeGeometry(0.14 * s, 0.32 * s, 10),
        new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.3, clearcoat: 0.5 })
      );
      beak.rotation.z = -Math.PI * 0.5;
      beak.position.set(0.1 * s, 0, 0);
      g.add(beak);
      return g;
    }

    default:
      return null;
  }
}

/**
 * Builds the chunky, playful 3D cartoon chef's knife used for the slicing swoosh!
 */
export function buildChefKnife(): THREE.Group {
  const knife = new THREE.Group();

  // Blade profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.06);
  bladeShape.lineTo(1.55, -0.08);
  bladeShape.quadraticCurveTo(1.92, -0.04, 2.02, 0.16);
  bladeShape.lineTo(0.05, 0.34);
  bladeShape.quadraticCurveTo(-0.02, 0.2, 0, -0.06);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.02);

  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8edf5,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 0.7,
    clearcoatRoughness: 0.1,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  knife.add(blade);

  // Brass bolster
  const bolster = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.16),
    new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.2 })
  );
  bolster.position.set(-0.08, 0.16, 0);
  knife.add(bolster);

  // Chunky rounded wooden handle
  const handle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.125, 0.78, 8, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x9a3412, roughness: 0.48, clearcoat: 0.3 })
  );
  handle.rotation.z = Math.PI * 0.5;
  handle.position.set(-0.56, 0.18, 0);
  knife.add(handle);

  // Cute brass rivets
  const rivetMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    metalness: 0.9,
    roughness: 0.2,
  });
  const rivetGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.28, 10);
  rivetGeo.rotateX(Math.PI * 0.5);
  [-0.36, -0.62].forEach((rx) => {
    const r = new THREE.Mesh(rivetGeo, rivetMat);
    r.position.set(rx, 0.18, 0);
    knife.add(r);
  });

  // Shift pivot near center of blade
  knife.children.forEach((c) => {
    c.position.x -= 0.75;
    c.position.y -= 0.1;
  });

  return knife;
}

export function disposeGroup(group: THREE.Object3D) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry?.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

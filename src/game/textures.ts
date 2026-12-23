import * as THREE from 'three';
import type { MaterialKind } from './types';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat = 1,
  maxAnisotropy = 4,
  isColor = true,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  const wrap = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function getOuterTexture(
  material: MaterialKind,
  primary: string,
  accent: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `outer_${material}_${primary}_${accent}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  // Base gradient fill for rich cartoonish warmth
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, primary);
  grad.addColorStop(0.55, primary);
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  switch (material) {
    case 'apple': {
      // Rich glossy red radial depth + warm top-left blush + crisp speckles
      const base = ctx.createRadialGradient(92, 82, 16, 128, 128, 175);
      base.addColorStop(0, '#ff5c5c');
      base.addColorStop(0.42, '#dc2626');
      base.addColorStop(0.88, '#b91c1c');
      base.addColorStop(1, '#991b1b');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);

      // Cute glossy cartoon shine arc
      ctx.save();
      ctx.translate(78, 86);
      ctx.rotate(-0.55);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < 38; i++) {
        const rx = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
        const ry = Math.abs(Math.sin(i * 78.233 + 4.56) * 43758.5453) % 1;
        const x = 22 + rx * (size - 44);
        const y = 26 + ry * (size - 52);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,245,210,0.4)' : 'rgba(100,15,15,0.16)';
        ctx.beginPath();
        ctx.arc(x, y, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'watermelon': {
      // Iconic juicy red face with green rim border? Better: bright red flesh on front cap,
      // glossy dark green striped rind along extruded side wall!
      const faceGrad = ctx.createRadialGradient(size * 0.5, size * 0.45, 20, size * 0.5, size * 0.45, size * 0.58);
      faceGrad.addColorStop(0, '#ff6b81');
      faceGrad.addColorStop(0.75, '#f43f5e');
      faceGrad.addColorStop(1, '#e11d48');
      ctx.fillStyle = faceGrad;
      ctx.fillRect(0, 0, size, size);

      // Cute black watermelon seeds arranged softly
      ctx.fillStyle = '#23172b';
      for (let i = 0; i < 16; i++) {
        const x = 32 + ((i * 59) % 192);
        const y = 38 + ((i * 97) % 178);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((i % 5) - 2) * 0.35);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(-1.5, -2.5, 1.8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#23172b';
      }
      break;
    }

    case 'orange': {
      // Citrus dimples
      for (let i = 0; i < 190; i++) {
        const x = (i * 47) % size;
        const y = (i * 89) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(194,65,12,0.24)' : 'rgba(255,237,213,0.22)';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pineapple': {
      // Diamond golden scale pattern
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
      ctx.lineWidth = 4;
      const step = 36;
      for (let x = -size; x < size * 2; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + size, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + size, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
      for (let y = 18; y < size; y += step) {
        for (let x = 18; x < size; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'strawberry': {
      // Cute golden strawberry seeds
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 7; col++) {
          const x = col * 38 + (row % 2 === 0 ? 12 : 30);
          const y = row * 34 + 14;
          ctx.save();
          ctx.translate(x % size, y % size);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.ellipse(0, 0, 3.2, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(159, 18, 57, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }

    case 'banana': {
      // Smooth warm yellow with subtle fiber streaks
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254,249,195,0.35)' : 'rgba(161,98,7,0.12)';
        ctx.fillRect(0, i * 14, size, 4);
      }
      break;
    }

    case 'carrot': {
      // Horizontal carrot ridges
      for (let i = 0; i < 24; i++) {
        const x = i * 12;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(194,65,12,0.2)' : 'rgba(255,237,213,0.16)';
        ctx.fillRect(x, 0, 4, size);
      }
      break;
    }

    case 'pumpkin': {
      // Soft vertical ribbed shading
      for (let i = 0; i < 6; i++) {
        const x = (i / 6) * size;
        const g = ctx.createLinearGradient(x, 0, x + size / 6, 0);
        g.addColorStop(0, 'rgba(154, 52, 18, 0.28)');
        g.addColorStop(0.5, 'rgba(255, 237, 213, 0.2)');
        g.addColorStop(1, 'rgba(154, 52, 18, 0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, size / 6 + 1, size);
      }
      break;
    }

    case 'wood_log':
    case 'wood_plank':
    case 'wood_branch':
    case 'wood_block':
    case 'mixed_block': {
      // Cozy stylized wood grain lines
      ctx.strokeStyle = 'rgba(78, 42, 16, 0.26)';
      ctx.lineWidth = 3;
      for (let y = 8; y < size; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + Math.sin(x * 0.04 + y * 0.15) * 4.5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      break;
    }

    case 'metal_gear':
    case 'metal_bolt':
    case 'metal_pipe':
    case 'metal_block': {
      // Brushed machined metal lines + specular streak
      const mg = ctx.createLinearGradient(0, 0, size, size);
      mg.addColorStop(0, accent);
      mg.addColorStop(0.35, primary);
      mg.addColorStop(0.52, '#f8fafc');
      mg.addColorStop(0.7, primary);
      mg.addColorStop(1, accent);
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
        ctx.fillRect(0, y, size, 1.5);
      }
      break;
    }

    case 'stone': {
      // Granite speckles
      for (let i = 0; i < 220; i++) {
        const x = (i * 61) % size;
        const y = (i * 113) % size;
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(55,65,81,0.34)'
            : i % 3 === 1
              ? 'rgba(243,244,246,0.36)'
              : 'rgba(107,114,128,0.28)';
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'cheese': {
      // Cute Swiss cheese holes
      const holes = [
        [52, 66, 20],
        [156, 82, 16],
        [98, 178, 22],
        [196, 176, 14],
        [44, 152, 12],
      ];
      for (const [x, y, r] of holes) {
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(x + r * 0.16, y + r * 0.16, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'cucumber': {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(74,222,128,0.22)' : 'rgba(20,83,45,0.22)';
        ctx.fillRect(0, i * 22, size, 10);
      }
      break;
    }

    case 'potato': {
      for (let i = 0; i < 110; i++) {
        const x = (i * 53) % size;
        const y = (i * 97) % size;
        ctx.fillStyle = i % 4 === 0 ? 'rgba(92,56,28,0.34)' : 'rgba(255,235,205,0.18)';
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'onion': {
      for (let x = 0; x < size; x += 14) {
        ctx.fillStyle = x % 28 === 0 ? 'rgba(126,34,206,0.24)' : 'rgba(243,232,255,0.22)';
        ctx.fillRect(x, 0, 5, size);
      }
      break;
    }

    default: {
      // Soft glossy diagonal sheen for toys / crystals
      const sheen = ctx.createLinearGradient(0, 0, size, size);
      sheen.addColorStop(0, 'rgba(255,255,255,0.35)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, size, size);
      break;
    }
  }

  const tex = finalizeTexture(canvas, 1, maxAnisotropy, true, true);
  textureCache.set(key, tex);
  return tex;
}

export function getInnerTexture(
  material: MaterialKind,
  innerColor: string,
  innerAccent: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `inner_${material}_${innerColor}_${innerAccent}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = innerColor;
  ctx.fillRect(0, 0, size, size);

  if (material === 'apple' || material === 'strawberry' || material === 'orange') {
    // Soft radial juicy core highlight
    const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, innerColor);
    g.addColorStop(1, innerAccent);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    if (material === 'apple') {
      // Subtle brown apple seed fleck pattern
      ctx.fillStyle = '#5c2d0c';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(size * 0.5 + Math.cos(i * 1.1) * 18, size * 0.5 + Math.sin(i * 1.1) * 34, 4, 8, i * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (material === 'watermelon') {
    // Bright crisp juicy watermelon interior with seeds
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#ff758f');
    g.addColorStop(0.84, '#fb3b64');
    g.addColorStop(0.92, '#dcfce7');
    g.addColorStop(1, '#16a34a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#23172b';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(30 + i * 28, 86 + (i % 2) * 38, 4, 8, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (material.startsWith('wood_')) {
    // Concentric warm wood growth rings
    ctx.strokeStyle = innerAccent;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 4;
    for (let r = 18; r < 180; r += 20) {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (material.startsWith('metal_')) {
    // Crisp machined diagonal hatch
    ctx.strokeStyle = innerAccent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (material === 'carrot' || material === 'onion') {
    ctx.strokeStyle = innerAccent;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 7;
    for (let r = 22; r < 160; r += 28) {
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Crisp subtle inner edge highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = finalizeTexture(canvas, 1, maxAnisotropy, true, true);
  textureCache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow_radial';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, 'rgba(60, 35, 65, 0.36)');
  g.addColorStop(0.55, 'rgba(60, 35, 65, 0.16)');
  g.addColorStop(1, 'rgba(60, 35, 65, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getSideRindTexture(
  material: MaterialKind,
  outerColor: string,
  accentColor: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  if (material === 'watermelon') {
    const key = 'side_watermelon_rind';
    const cached = textureCache.get(key);
    if (cached) return cached;
    const size = 256;
    const [canvas, ctx] = makeCanvas(size);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#14532d';
    for (let x = 0; x < size; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 22, size);
      ctx.lineTo(x + 6, size);
      ctx.closePath();
      ctx.fill();
    }
    const tex = finalizeTexture(canvas, 0.6, maxAnisotropy, true);
    textureCache.set(key, tex);
    return tex;
  }
  return getOuterTexture(material, outerColor, accentColor, maxAnisotropy);
}

export function getHeavyCoreTexture(
  visual: 'lead' | 'iron' | 'gold' | 'knot' | 'seed_core' | 'stone_inlay' = 'iron',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `heavy_core_${visual}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  const colors = {
    iron: { bg: '#475569', hi: '#94a3b8', rim: '#1e293b', mark: '#e2e8f0' },
    lead: { bg: '#334155', hi: '#64748b', rim: '#0f172a', mark: '#cbd5e1' },
    gold: { bg: '#d97706', hi: '#fde047', rim: '#78350f', mark: '#fef9c3' },
    knot: { bg: '#5c2808', hi: '#8b4513', rim: '#3b1803', mark: '#deb887' },
    seed_core: { bg: '#78350f', hi: '#b45309', rim: '#451a03', mark: '#fef3c7' },
    stone_inlay: { bg: '#52525b', hi: '#a1a1aa', rim: '#27272a', mark: '#f4f4f5' },
  }[visual];

  ctx.fillStyle = colors.rim;
  ctx.fillRect(0, 0, size, size);

  const g = ctx.createRadialGradient(cx - 12, cy - 12, 6, cx, cy, 56);
  g.addColorStop(0, colors.hi);
  g.addColorStop(0.7, colors.bg);
  g.addColorStop(1, colors.rim);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.fill();

  // Concentric rivet ring / crisp visual weight cue
  ctx.strokeStyle = colors.mark;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  if (visual === 'knot') {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Bold small weight icon / crossbolt mark
    ctx.fillStyle = colors.mark;
    ctx.globalAlpha = 0.85;
    ctx.font = 'bold 28px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('kg', cx, cy + 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { normalize, perpLeft, sub } from '../game/geometry';
import { evaluateSlice, findOptimalCut } from '../game/physics';
import { getContactShadowTexture } from '../game/textures';
import { buildChefKnife, buildObjectPieceMesh, disposeGroup } from '../game/threeMeshes';
import type {
  CutLine,
  GameScreen,
  LevelDef,
  SliceEvaluation,
  Vec2,
  WorldTheme,
} from '../game/types';

interface ThemePalette {
  bgHex: string;
  accentHex: string;
  floorHex: string;
  hemiSky: number;
  hemiGround: number;
  keyColor: number;
}

const THEME_PALETTES: Record<WorldTheme, ThemePalette> = {
  orchard: {
    bgHex: '#FFEEDB',
    accentHex: '#FFD5BE',
    floorHex: '#FFF6EA',
    hemiSky: 0xfff5e8,
    hemiGround: 0xf4c3a3,
    keyColor: 0xfff3dc,
  },
  garden: {
    bgHex: '#E6F9EE',
    accentHex: '#C3F0D8',
    floorHex: '#F3FCF7',
    hemiSky: 0xf0fff7,
    hemiGround: 0xb2e3c8,
    keyColor: 0xfff9e6,
  },
  workshop: {
    bgHex: '#E5F2FF',
    accentHex: '#C7E2FF',
    floorHex: '#F2F8FF',
    hemiSky: 0xf0f7ff,
    hemiGround: 0xbcd4ec,
    keyColor: 0xfff1dc,
  },
  foundry: {
    bgHex: '#FFF3CF',
    accentHex: '#FFE2A1',
    floorHex: '#FFF9E8',
    hemiSky: 0xfff8e6,
    hemiGround: 0xe6c896,
    keyColor: 0xffe8c2,
  },
  gallery: {
    bgHex: '#EFE8FF',
    accentHex: '#DCCFFF',
    floorHex: '#F7F3FF',
    hemiSky: 0xf8f4ff,
    hemiGround: 0xcab8eb,
    keyColor: 0xfff4ea,
  },
};

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  vrot: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
}

interface ScreenBadgePos {
  left: { x: number; y: number } | null;
  right: { x: number; y: number } | null;
}

export interface SliceViewportProps {
  level: LevelDef;
  screen: GameScreen;
  showHint: boolean;
  resetToken: number;
  evaluation: SliceEvaluation | null;
  onSliceComplete: (ev: SliceEvaluation) => void;
  onSliceStartAudio?: (category: 'fruit' | 'vegetable' | 'wood' | 'metal' | 'other') => void;
  badgePositionsRef?: React.MutableRefObject<ScreenBadgePos>;
  onBadgeUpdate?: (pos: ScreenBadgePos) => void;
}

// Reusable scratch math objects (zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const MAX_PARTICLES = 64;

export function SliceViewport({
  level,
  screen,
  showHint,
  resetToken,
  evaluation,
  onSliceComplete,
  onSliceStartAudio,
  onBadgeUpdate,
}: SliceViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgOverlayRef = useRef<SVGSVGElement | null>(null);

  // Store latest props in refs so WebGL scene never tears down on React state changes
  const levelRef = useRef(level);
  const screenRef = useRef(screen);
  const showHintRef = useRef(showHint);
  const evalRef = useRef(evaluation);
  const onSliceCompleteRef = useRef(onSliceComplete);
  const onSliceStartAudioRef = useRef(onSliceStartAudio);
  const onBadgeUpdateRef = useRef(onBadgeUpdate);

  levelRef.current = level;
  screenRef.current = screen;
  showHintRef.current = showHint;
  evalRef.current = evaluation;
  onSliceCompleteRef.current = onSliceComplete;
  onSliceStartAudioRef.current = onSliceStartAudio;
  onBadgeUpdateRef.current = onBadgeUpdate;

  // Drag line state stored in DOM/SVG state for crisp zero-blur preview
  const [dragLine, setDragLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const [hintScreenLine, setHintScreenLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  // Imperative scene control bridge ref
  const sceneApiRef = useRef<{
    loadLevel: (lv: LevelDef) => void;
    performSlice: (line: CutLine, ev: SliceEvaluation) => void;
    updateHintLine: (visible: boolean, lv: LevelDef) => void;
    triggerCelebration: (isPerfect: boolean) => void;
  } | null>(null);

  const dragStartRef = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);
  const dragCurrRef = useRef<{ sx: number; sy: number; wx: number; wy: number } | null>(null);

  const screenToWorldRef = useRef<((clientX: number, clientY: number) => Vec2) | null>(null);
  const worldToScreenRef = useRef<((wp: Vec2) => { x: number; y: number }) | null>(null);

  const palette = THEME_PALETTES[level.theme];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) for rendering cost only
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio environment map for glossy fruits & shiny metals on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera framed for 9:16 mobile portrait and wide desktop equally nicely
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 45);
    const computeCameraDist = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      // Fit ~4.2 world units horizontally even on narrow 390px phone screens with breathing room
      if (aspect < 0.72) {
        return 8.3 + (0.72 - aspect) * 7.2;
      }
      return 7.35;
    };
    const baseCamZ = { value: computeCameraDist(width, height) };
    camera.position.set(0, -0.35, baseCamZ.value);
    camera.lookAt(0, 0, 0);

    // 3-point warm/cool studio lighting (balanced for saturated, glossy toy colors)
    const hemi = new THREE.HemisphereLight(0xfff6ea, 0xdeb69a, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.25);
    keyLight.position.set(4.5, 6.5, 6.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9e8ff, 0.62);
    rimLight.position.set(-4.5, -2.5, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffeedd, 0.28);
    fillLight.position.set(-4, 2.5, 5);
    scene.add(fillLight);

    // Soft radial contact shadow floating below the hero object(s)
    const shadowTex = getContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.35),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    shadowPlane.position.set(0, -1.68, -0.35);
    scene.add(shadowPlane);

    // Decorative soft background pastel spheres (far behind, subtle parallax depth)
    const bgDecorGroup = new THREE.Group();
    const sphereGeo = new THREE.SphereGeometry(1, 18, 14);
    const bgSpecs = [
      { pos: [-3.4, 2.6, -5.8], r: 0.85, color: 0xffffff, op: 0.34 },
      { pos: [3.2, -2.4, -6.2], r: 1.05, color: 0xffffff, op: 0.28 },
      { pos: [2.8, 2.9, -6.8], r: 0.55, color: 0xffd6a5, op: 0.26 },
      { pos: [-2.9, -2.7, -5.4], r: 0.62, color: 0xffadad, op: 0.2 },
    ];
    bgSpecs.forEach((sp) => {
      const m = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshBasicMaterial({
          color: sp.color,
          transparent: true,
          opacity: sp.op,
          depthWrite: false,
        })
      );
      m.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      m.scale.setScalar(sp.r);
      bgDecorGroup.add(m);
    });
    scene.add(bgDecorGroup);

    // Root groups for active whole objects vs sliced left/right halves
    const wholeGroup = new THREE.Group();
    const leftGroup = new THREE.Group();
    const rightGroup = new THREE.Group();
    const stageGroup = new THREE.Group();
    stageGroup.add(wholeGroup, leftGroup, rightGroup);
    scene.add(stageGroup);

    // 3D Cartoon Chef's Knife (animated along cut chord on slice!)
    const knife = buildChefKnife();
    knife.visible = false;
    knife.scale.setScalar(0.86);
    scene.add(knife);

    // Pooled InstancedMesh particles (juice droplets / wood chips / metallic sparks / celebration stars)
    const partGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const partMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.1,
    });
    const particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    particleMesh.frustumCulled = false;
    particleMesh.count = MAX_PARTICLES;
    scene.add(particleMesh);

    const particles: ParticleSlot[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        vrot: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 1,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      particleMesh.setMatrixAt(i, _dummy.matrix);
      particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    let particleCursor = 0;
    const spawnBurst = (
      origin: Vec2,
      dir: Vec2,
      hexColor: string,
      count: number,
      speed = 3.2
    ) => {
      const col = new THREE.Color(hexColor);
      const norm = perpLeft(dir);
      for (let i = 0; i < count; i++) {
        const slot = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        slot.active = true;
        slot.life = 0;
        slot.maxLife = 0.5 + Math.random() * 0.45;
        const spreadAlong = (Math.random() - 0.5) * 1.4;
        slot.pos.set(
          origin.x + dir.x * spreadAlong,
          origin.y + dir.y * spreadAlong,
          (Math.random() - 0.5) * 0.4
        );
        const sideSign = Math.random() < 0.5 ? 1 : -1;
        const spd = speed * (0.55 + Math.random() * 0.75);
        slot.vel.set(
          norm.x * sideSign * spd * 0.75 + dir.x * (Math.random() - 0.5) * 2.1,
          norm.y * sideSign * spd * 0.75 + dir.y * (Math.random() - 0.5) * 2.1 + 1.4,
          (Math.random() - 0.35) * 2.6
        );
        slot.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        slot.vrot.set(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        );
        slot.scale = 0.65 + Math.random() * 0.8;
        _color.copy(col).offsetHSL(
          (Math.random() - 0.5) * 0.04,
          (Math.random() - 0.5) * 0.08,
          (Math.random() - 0.5) * 0.12
        );
        particleMesh.setColorAt(
          (particleCursor - 1 + MAX_PARTICLES) % MAX_PARTICLES,
          _color
        );
      }
      if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
    };

    // Animation state variables
    let elapsed = 0;
    let sliceAnim = {
      active: false,
      knifeProgress: 0,
      knifeStart: new THREE.Vector3(),
      knifeEnd: new THREE.Vector3(),
      knifeAngle: 0,
      sepNormal: new THREE.Vector2(1, 0),
      sepAmount: 0,
      targetSep: 0,
      leftTilt: 0,
      rightTilt: 0,
      hitstop: 0,
      trauma: 0,
      isSliced: false,
      leftCenter: { x: -0.6, y: 0 },
      rightCenter: { x: 0.6, y: 0 },
      lastBadgeEmit: 0,
    };

    // Helper: screen client coords <-> Z=0 world plane
    const raycaster = new THREE.Raycaster();
    const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const ndc = new THREE.Vector2();
    const hitPt = new THREE.Vector3();

    const screenToWorld = (clientX: number, clientY: number): Vec2 => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      raycaster.ray.intersectPlane(zPlane, hitPt);
      return { x: hitPt.x, y: hitPt.y };
    };

    const worldToScreen = (wp: Vec2): { x: number; y: number } => {
      const rect = renderer.domElement.getBoundingClientRect();
      _vec3.set(wp.x, wp.y, 0.35).project(camera);
      return {
        x: ((_vec3.x + 1) * 0.5) * rect.width,
        y: ((-_vec3.y + 1) * 0.5) * rect.height,
      };
    };

    screenToWorldRef.current = screenToWorld;
    worldToScreenRef.current = worldToScreen;

    const applyThemeLighting = (theme: WorldTheme) => {
      const p = THEME_PALETTES[theme];
      hemi.color.setHex(p.hemiSky);
      hemi.groundColor.setHex(p.hemiGround);
      keyLight.color.setHex(p.keyColor);
    };

    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        const c = g.children[0];
        g.remove(c);
        disposeGroup(c);
      }
    };

    const loadLevel = (lv: LevelDef) => {
      clearGroup(wholeGroup);
      clearGroup(leftGroup);
      clearGroup(rightGroup);
      applyThemeLighting(lv.theme);

      for (const obj of lv.objects) {
        const worldPoly = obj.polygon.map((pt) => {
          const cos = Math.cos(obj.rotation);
          const sin = Math.sin(obj.rotation);
          const sx = pt.x * obj.scale;
          const sy = pt.y * obj.scale;
          return {
            x: sx * cos - sy * sin + obj.position.x,
            y: sx * sin + sy * cos + obj.position.y,
          };
        });
        const mesh = buildObjectPieceMesh(obj, worldPoly, [], maxAnisotropy, false);
        wholeGroup.add(mesh);
      }

      wholeGroup.visible = true;
      leftGroup.visible = false;
      rightGroup.visible = false;
      leftGroup.position.set(0, 0, 0);
      rightGroup.position.set(0, 0, 0);
      leftGroup.rotation.set(0, 0, 0);
      rightGroup.rotation.set(0, 0, 0);
      if (screenRef.current !== 'title') {
        stageGroup.scale.setScalar(1);
        stageGroup.position.set(0, 0, 0);
        stageGroup.rotation.set(0, 0, 0);
      }
      knife.visible = false;

      sliceAnim = {
        ...sliceAnim,
        active: false,
        knifeProgress: 0,
        sepAmount: 0,
        targetSep: 0,
        leftTilt: 0,
        rightTilt: 0,
        hitstop: 0,
        isSliced: false,
      };

      onBadgeUpdateRef.current?.({ left: null, right: null });
    };

    const performSlice = (_line: CutLine, ev: SliceEvaluation) => {
      // Use canonical cut line from ev so separation direction matches left/right labels
      const cLine = ev.cutLine;
      const dir = normalize(cLine.dir);
      const norm = perpLeft(dir);

      // Build actual sliced left/right 3D groups with cross-section caps
      clearGroup(leftGroup);
      clearGroup(rightGroup);

      for (const piece of ev.leftPieces) {
        const m = buildObjectPieceMesh(
          piece.objectDef,
          piece.polygonWorld,
          piece.chordsWorld,
          maxAnisotropy,
          true,
          cLine,
          'left'
        );
        leftGroup.add(m);
      }
      for (const piece of ev.rightPieces) {
        const m = buildObjectPieceMesh(
          piece.objectDef,
          piece.polygonWorld,
          piece.chordsWorld,
          maxAnisotropy,
          true,
          cLine,
          'right'
        );
        rightGroup.add(m);
      }

      wholeGroup.visible = false;
      leftGroup.visible = true;
      rightGroup.visible = true;
      leftGroup.position.set(0, 0, 0);
      rightGroup.position.set(0, 0, 0);
      leftGroup.rotation.set(0, 0, 0);
      rightGroup.rotation.set(0, 0, 0);

      // Animate 3D chef's knife swoosh along cut line
      knife.visible = true;
      sliceAnim.active = true;
      sliceAnim.isSliced = true;
      sliceAnim.knifeProgress = 0;
      sliceAnim.knifeStart.set(cLine.point.x - dir.x * 3.1, cLine.point.y - dir.y * 3.1, 0.72);
      sliceAnim.knifeEnd.set(cLine.point.x + dir.x * 3.1, cLine.point.y + dir.y * 3.1, 0.72);
      sliceAnim.knifeAngle = Math.atan2(dir.y, dir.x);
      sliceAnim.sepNormal.set(norm.x, norm.y);
      sliceAnim.sepAmount = 0;
      sliceAnim.targetSep = ev.didSliceAnything ? 0.36 : 0.08;
      sliceAnim.hitstop = 0.045;
      sliceAnim.trauma = ev.didSliceAnything ? 0.42 : 0.16;
      sliceAnim.leftCenter = ev.leftCenterWorld;
      sliceAnim.rightCenter = ev.rightCenterWorld;
      sliceAnim.lastBadgeEmit = 0;

      // Spawn juicy material-matched slice particles
      const primaryObj = levelRef.current.objects[0];
      const juiceColor =
        primaryObj.category === 'metal' ? '#fef08a' : primaryObj.innerColor;
      const accentColor = primaryObj.outerColor;
      spawnBurst(cLine.point, dir, juiceColor, 16, 3.0);
      spawnBurst(cLine.point, dir, accentColor, 10, 2.4);

      if (ev.passed) {
        onBadgeUpdateRef.current?.({
          left: worldToScreen({
            x: ev.leftCenterWorld.x + norm.x * 0.34,
            y: ev.leftCenterWorld.y + norm.y * 0.34,
          }),
          right: worldToScreen({
            x: ev.rightCenterWorld.x - norm.x * 0.34,
            y: ev.rightCenterWorld.y - norm.y * 0.34,
          }),
        });
      }
    };

    const triggerCelebration = (isPerfect: boolean) => {
      spawnBurst({ x: -0.7, y: 0.4 }, { x: 1, y: 0.2 }, '#fbbf24', isPerfect ? 14 : 8, 3.6);
      spawnBurst({ x: 0.7, y: 0.4 }, { x: 1, y: -0.2 }, '#22c55e', isPerfect ? 12 : 6, 3.2);
      if (isPerfect) {
        spawnBurst({ x: 0, y: 0.6 }, { x: 0.5, y: 0.86 }, '#ff6b4a', 10, 3.8);
      }
    };

    const updateHintLine = (visible: boolean, lv: LevelDef) => {
      if (!visible) {
        setHintScreenLine(null);
        return;
      }
      const solved = findOptimalCut(lv);
      const p = solved.line.point;
      const d = solved.line.dir;
      const s1 = worldToScreen({ x: p.x - d.x * 1.9, y: p.y - d.y * 1.9 });
      const s2 = worldToScreen({ x: p.x + d.x * 1.9, y: p.y + d.y * 1.9 });
      setHintScreenLine({ x1: s1.x, y1: s1.y, x2: s2.x, y2: s2.y });
    };

    sceneApiRef.current = {
      loadLevel,
      performSlice,
      updateHintLine,
      triggerCelebration,
    };

    loadLevel(levelRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize observer
    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      baseCamZ.value = computeCameraDist(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (showHintRef.current) {
        updateHintLine(true, levelRef.current);
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // WebGL context loss guard
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    // Software-WebGL safe animation loop (`afterDraw` instead of blind `setTimeout`)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const isPaused = screenRef.current === 'paused';
      const dt = isPaused ? 0 : rawDt;
      elapsed += dt;

      // Title screen gentle showcase; gameplay object stays completely still for accurate slicing
      if (screenRef.current === 'title') {
        stageGroup.scale.setScalar(THREE.MathUtils.damp(stageGroup.scale.x, 0.84, 6, rawDt));
        stageGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.34;
        stageGroup.rotation.x = Math.sin(elapsed * 0.55) * 0.08 + 0.09;
        stageGroup.position.y = Math.sin(elapsed * 1.6) * 0.08 - 0.32;
      } else if (!sliceAnim.isSliced) {
        stageGroup.scale.setScalar(1);
        stageGroup.rotation.set(0, 0, 0);
        stageGroup.position.set(0, 0, 0);
      } else {
        stageGroup.scale.setScalar(THREE.MathUtils.damp(stageGroup.scale.x, 0.96, 6, rawDt));
        // Slightly tilt scene after slicing so user admires freshly sliced cross-sections
        stageGroup.rotation.y = THREE.MathUtils.damp(stageGroup.rotation.y, 0, 5, rawDt);
        stageGroup.rotation.x = THREE.MathUtils.damp(stageGroup.rotation.x, 0.14, 5, rawDt);
        stageGroup.position.y = THREE.MathUtils.damp(stageGroup.position.y, 0.36, 4, rawDt);
      }

      // Shadow pulse synced with float height
      const shadowScale = 1 - stageGroup.position.y * 0.14;
      shadowPlane.scale.set(shadowScale, shadowScale, 1);

      // Gentle ambient drift for soft pastel background spheres
      bgDecorGroup.rotation.z = Math.sin(elapsed * 0.14) * 0.05;

      // Knife animation & piece separation
      if (sliceAnim.isSliced) {
        if (sliceAnim.hitstop > 0) {
          sliceAnim.hitstop = Math.max(0, sliceAnim.hitstop - rawDt);
        } else {
          if (knife.visible) {
            sliceAnim.knifeProgress += dt * 4.4;
            const p = Math.min(1, sliceAnim.knifeProgress);
            const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            knife.position.lerpVectors(sliceAnim.knifeStart, sliceAnim.knifeEnd, eased);
            knife.rotation.set(0.28, -0.35, sliceAnim.knifeAngle);
            if (p >= 1) {
              knife.visible = false;
            }
          }

          sliceAnim.sepAmount = THREE.MathUtils.damp(
            sliceAnim.sepAmount,
            sliceAnim.targetSep,
            7.5,
            dt
          );
          const sn = sliceAnim.sepNormal;
          leftGroup.position.set(sn.x * sliceAnim.sepAmount, sn.y * sliceAnim.sepAmount, 0);
          rightGroup.position.set(-sn.x * sliceAnim.sepAmount, -sn.y * sliceAnim.sepAmount, 0);

          // Tilt the two halves gently outward so the juicy interior cut face pops!
          const tiltTarget = 0.22;
          leftGroup.rotation.y = THREE.MathUtils.damp(
            leftGroup.rotation.y,
            sn.x * tiltTarget,
            6.5,
            dt
          );
          rightGroup.rotation.y = THREE.MathUtils.damp(
            rightGroup.rotation.y,
            -sn.x * tiltTarget,
            6.5,
            dt
          );
          leftGroup.rotation.x = THREE.MathUtils.damp(
            leftGroup.rotation.x,
            -sn.y * tiltTarget * 0.7,
            6.5,
            dt
          );
          rightGroup.rotation.x = THREE.MathUtils.damp(
            rightGroup.rotation.x,
            sn.y * tiltTarget * 0.7,
            6.5,
            dt
          );

          // Emit updated screen coordinates for hovering gram weight pills (throttled ~15Hz)
          sliceAnim.lastBadgeEmit += dt;
          if (sliceAnim.lastBadgeEmit >= 0.065 && onBadgeUpdateRef.current) {
            sliceAnim.lastBadgeEmit = 0;
            const sep = sliceAnim.sepAmount;
            onBadgeUpdateRef.current({
              left: worldToScreen({
                x: sliceAnim.leftCenter.x + sn.x * sep,
                y: sliceAnim.leftCenter.y + sn.y * sep + stageGroup.position.y,
              }),
              right: worldToScreen({
                x: sliceAnim.rightCenter.x - sn.x * sep,
                y: sliceAnim.rightCenter.y - sn.y * sep + stageGroup.position.y,
              }),
            });
          }
        }
      }

      // Camera shake (decaying trauma * trauma)
      if (sliceAnim.trauma > 0) {
        sliceAnim.trauma = Math.max(0, sliceAnim.trauma - rawDt * 1.9);
      }
      const shake = sliceAnim.trauma * sliceAnim.trauma * 0.18;
      camera.position.set(
        (Math.random() - 0.5) * shake,
        -0.35 + (Math.random() - 0.5) * shake,
        baseCamZ.value
      );
      camera.lookAt(0, 0, 0);

      // Update pooled particles in-place (zero GC)
      let anyParticleDirty = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const s = particles[i];
        if (!s.active) continue;
        anyParticleDirty = true;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          particleMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        s.vel.y -= 7.8 * dt;
        s.pos.addScaledVector(s.vel, dt);
        s.rot.addScaledVector(s.vrot, dt);
        const k = 1 - s.life / s.maxLife;
        _dummy.position.copy(s.pos);
        _dummy.rotation.set(s.rot.x, s.rot.y, s.rot.z);
        _dummy.scale.setScalar(s.scale * Math.pow(k, 0.7));
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
      }
      if (anyParticleDirty) {
        particleMesh.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      clearGroup(wholeGroup);
      clearGroup(leftGroup);
      clearGroup(rightGroup);
      disposeGroup(knife);
      partGeo.dispose();
      partMat.dispose();
      sphereGeo.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Load new level whenever level number or resetToken changes
  useEffect(() => {
    sceneApiRef.current?.loadLevel(level);
    sceneApiRef.current?.updateHintLine(showHint && screen === 'playing', level);
  }, [level.level, resetToken]);

  // Update hint guide visibility
  useEffect(() => {
    sceneApiRef.current?.updateHintLine(showHint && screen === 'playing', level);
  }, [showHint, screen, level]);

  // Trigger celebratory star particles when result is a pass
  useEffect(() => {
    if (screen === 'result' && evaluation?.passed) {
      sceneApiRef.current?.triggerCelebration(evaluation.verdict === 'perfect');
    }
  }, [screen, evaluation]);

  // Pointer drag-to-slice handlers (works smoothly with mouse AND touch!)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screenRef.current !== 'playing' || evalRef.current) return;
    if (!screenToWorldRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const w = screenToWorldRef.current(e.clientX, e.clientY);

    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStartRef.current = { sx, sy, wx: w.x, wy: w.y };
    dragCurrRef.current = { sx, sy, wx: w.x, wy: w.y };
    setDragLine({ x1: sx, y1: sy, x2: sx, y2: sy });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !screenToWorldRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const w = screenToWorldRef.current(e.clientX, e.clientY);
    dragCurrRef.current = { sx, sy, wx: w.x, wy: w.y };
    setDragLine({
      x1: dragStartRef.current.sx,
      y1: dragStartRef.current.sy,
      x2: sx,
      y2: sy,
    });
  };

  const finishDrag = () => {
    const start = dragStartRef.current;
    const curr = dragCurrRef.current;
    dragStartRef.current = null;
    dragCurrRef.current = null;
    setDragLine(null);

    if (!start || !curr) return;
    const distPx = Math.hypot(curr.sx - start.sx, curr.sy - start.sy);
    if (distPx < 24) return; // ignore tiny accidental taps

    const dir = normalize(sub({ x: curr.wx, y: curr.wy }, { x: start.wx, y: start.wy }));
    const mid: Vec2 = { x: (start.wx + curr.wx) * 0.5, y: (start.wy + curr.wy) * 0.5 };
    const line: CutLine = { point: mid, dir };

    const ev = evaluateSlice(levelRef.current, line);
    if (!ev.didSliceAnything && ev.weightLeft === 0) return;
    if (!ev.didSliceAnything && ev.weightRight === 0) return;

    onSliceStartAudioRef.current?.(levelRef.current.objects[0]?.category ?? 'fruit');
    sceneApiRef.current?.performSlice(line, ev);
    setHintScreenLine(null);
    onSliceCompleteRef.current(ev);
  };

  const handlePointerUp = () => {
    finishDrag();
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
    dragCurrRef.current = null;
    setDragLine(null);
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{
        background: `radial-gradient(circle at 50% 38%, #FFFFFF 0%, ${palette.bgHex} 56%, ${palette.accentHex} 100%)`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={containerRef}
        data-testid="slice-canvas-container"
        className="absolute inset-0 w-full h-full cursor-crosshair"
      />

      {/* Razor-sharp SVG overlay for live drag-to-slice line & hint guide */}
      <svg
        ref={svgOverlayRef}
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
      >
        {hintScreenLine && !evaluation && (
          <g>
            <line
              x1={hintScreenLine.x1}
              y1={hintScreenLine.y1}
              x2={hintScreenLine.x2}
              y2={hintScreenLine.y2}
              stroke="#d97706"
              strokeWidth="8"
              strokeDasharray="12 10"
              strokeLinecap="round"
              opacity="0.32"
            />
            <line
              x1={hintScreenLine.x1}
              y1={hintScreenLine.y1}
              x2={hintScreenLine.x2}
              y2={hintScreenLine.y2}
              stroke="#fbbf24"
              strokeWidth="4"
              strokeDasharray="12 10"
              strokeLinecap="round"
            />
          </g>
        )}

        {dragLine && (
          <g>
            {/* Outer dark outline for contrast on any bright pastel background */}
            <line
              x1={dragLine.x1}
              y1={dragLine.y1}
              x2={dragLine.x2}
              y2={dragLine.y2}
              stroke="#2b2338"
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.35"
            />
            <line
              x1={dragLine.x1}
              y1={dragLine.y1}
              x2={dragLine.x2}
              y2={dragLine.y2}
              stroke="#ffffff"
              strokeWidth="5"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
            <circle
              cx={dragLine.x1}
              cy={dragLine.y1}
              r="7"
              fill="#ff6b4a"
              stroke="#2b2338"
              strokeWidth="2.5"
            />
            <circle
              cx={dragLine.x2}
              cy={dragLine.y2}
              r="8"
              fill="#fbbf24"
              stroke="#2b2338"
              strokeWidth="2.5"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

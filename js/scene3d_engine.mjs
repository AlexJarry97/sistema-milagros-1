/* ==========================================================================
   Motor 3D WebGL2 — Estudio «Teenage Engineering × Zacatecas»
   Sistema Milagros 1 (OpenLab MX · IPN-UPIIG)

   Capacidades:
     1. Iluminación fotográfica PMREM (RoomEnvironment) para metales anodizados reales
     2. Canvas transparente + Shadow Catcher (sombras suaves directo sobre Cantera)
     3. Cinemática real 60 FPS (ejes X-Y-Z, T1–T4, rotor C-101, flujo PTFE, haces UV-Vis)
     4. Vista Explosionada interactiva (Despiece 0 -> 1 con damping suave)
     5. Modo Rayos X (carcasas exteriores translúcidas para inspeccionar el interior)
     6. Encuadre adaptativo automático para móvil vertical (390x844) y escritorio
   ========================================================================== */

import {
  ACESFilmicToneMapping,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  GLTFLoader,
  OrbitControls,
  RoomEnvironment,
} from "./three_engine.mjs";

function smoothstep(t) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function makeFloorLabel(text, opts = {}) {
  const cw = opts.cw || 512;
  const ch = opts.ch || 112;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = opts.color || "#0B1E33";
    ctx.font = opts.font || '700 66px "Atkinson Hyperlegible", "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cw / 2, ch / 2);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: opts.opacity ?? 0.78,
    side: DoubleSide,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(opts.w || 0.30, opts.h || 0.066), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function createSubtleUpiigZone() {
  const grp = new Group();
  // Volumen translúcido ultralimpio que enmarca "TU EQUIPO UPIIG" sin tapar el microscopio
  const w = 0.50;
  const h = 0.43;
  const d = 0.42;
  const cx = 0.258;
  const cz = -0.004;

  const boxGeo = new BoxGeometry(w, h, d);
  const edges = new EdgesGeometry(boxGeo);
  const wire = new LineSegments(
    edges,
    new LineBasicMaterial({ color: 0x065e72, transparent: true, opacity: 0.48 })
  );
  wire.position.set(cx, h / 2 + 0.002, cz);
  grp.add(wire);

  const pad = new Mesh(
    new PlaneGeometry(w + 0.02, d + 0.02),
    new MeshBasicMaterial({ color: 0xd7efef, transparent: true, opacity: 0.42 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(cx, 0.0012, cz);
  grp.add(pad);

  // Etiqueta arquitectónica en el piso delantero (nunca tapa los objetivos del microscopio)
  const zoneLabel = makeFloorLabel("TU EQUIPO UPIIG", {
    color: "#065E72",
    font: '700 54px "Atkinson Hyperlegible", "Segoe UI", sans-serif',
    cw: 560,
    ch: 96,
    w: 0.34,
    h: 0.058,
    opacity: 0.88,
  });
  zoneLabel.position.set(cx, 0.0025, cz + d / 2 + 0.042);
  grp.add(zoneLabel);

  return grp;
}

function createFloorFlowTrack() {
  const grp = new Group();

  // Pista dorada Oro Maíz Tau (ENTRADA -> MILAGROS 1 -> TU EQUIPO UPIIG -> SALIDA)
  const pts = [
    new Vector3(-0.88, 0.0025, 0.34),
    new Vector3(-0.34, 0.0025, 0.34),
    new Vector3(-0.10, 0.0025, 0.30),
    new Vector3(0.48, 0.0025, 0.30),
    new Vector3(0.68, 0.0025, 0.34),
    new Vector3(0.90, 0.0025, 0.34),
  ];
  const trackCurve = new CatmullRomCurve3(pts, false, "catmullrom", 0.16);
  const trackMesh = new Mesh(
    new TubeGeometry(trackCurve, 64, 0.0055, 6, false),
    new MeshBasicMaterial({ color: 0xe6a82e })
  );
  grp.add(trackMesh);

  const arrowGeo = new ConeGeometry(0.013, 0.028, 4);
  arrowGeo.rotateZ(-Math.PI / 2);
  const arrowMat = new MeshBasicMaterial({ color: 0x0b1e33 });
  const arrows = [];
  for (let i = 0; i < 8; i++) {
    const m = new Mesh(arrowGeo, arrowMat);
    grp.add(m);
    arrows.push(m);
  }

  // Línea fluídica PTFE conectando Milagros 1 -> UV-Vis Flow-Spec A-201
  const ptfePts = [
    new Vector3(-0.038, 0.245, 0.04),
    new Vector3(0.022, 0.275, 0.02),
    new Vector3(0.078, 0.16, 0.03),
    new Vector3(0.122, 0.078, 0.028),
  ];
  const ptfeCurve = new CatmullRomCurve3(ptfePts);
  const ptfeTube = new Mesh(
    new TubeGeometry(ptfeCurve, 32, 0.0036, 8, false),
    new MeshStandardMaterial({
      color: 0x00c4c4,
      emissive: 0x005252,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.18,
    })
  );
  grp.add(ptfeTube);

  const droplets = [];
  const dropGeo = new SphereGeometry(0.0058, 10, 10);
  for (let i = 0; i < 4; i++) {
    const dMesh = new Mesh(
      dropGeo,
      new MeshBasicMaterial({ color: i % 2 === 0 ? 0x00d4d4 : 0xe6a82e })
    );
    grp.add(dMesh);
    droplets.push(dMesh);
  }

  // Etiquetas minimalistas grabadas sobre el piso
  const lblEntrada = makeFloorLabel("ENTRADA", {
    w: 0.28,
    h: 0.062,
    opacity: 0.72,
  });
  lblEntrada.position.set(-0.68, 0.0022, 0.25);
  grp.add(lblEntrada);

  const lblSalida = makeFloorLabel("SALIDA", {
    w: 0.24,
    h: 0.058,
    opacity: 0.72,
  });
  lblSalida.position.set(0.69, 0.0022, 0.25);
  grp.add(lblSalida);

  return { group: grp, trackCurve, arrows, ptfeCurve, droplets };
}

// Vectores deterministas de Vista Explosionada (en metros glTF) por prefijo de nodo
function getExplodeOffset(nodeName) {
  if (nodeName.startsWith("shell_canopy")) return [0.0, 0.13, 0.0];
  if (nodeName === "shell_side_panels") return [0.0, 0.07, -0.08];
  if (nodeName.startsWith("shell_front_console")) return [0.0, -0.02, 0.14];
  if (nodeName === "shell_hardware_bolts") return [0.0, 0.10, 0.0];
  if (nodeName.startsWith("grp_mili_frame")) return [0.0, 0.06, 0.0];
  if (nodeName.startsWith("grp_mili_tray")) return [-0.03, 0.07, 0.02];
  if (nodeName.startsWith("grp_mili_labware")) return [-0.04, 0.11, 0.03];
  if (nodeName.startsWith("grp_mili_thermal")) return [0.0, 0.10, -0.02];
  if (nodeName.startsWith("grp_mili_sorbothane")) return [0.05, -0.06, 0.03];
  if (nodeName.startsWith("grp_mili_drawer")) return [-0.03, -0.03, 0.12];
  if (nodeName.startsWith("shell_uvvis")) return [0.0, 0.13, 0.0];
  if (nodeName.startsWith("grp_uvvis_optics")) return [0.0, 0.05, 0.0];
  if (nodeName.startsWith("grp_scope_retrofit")) return [0.0, 0.11, 0.0];
  if (nodeName === "node_openscope_gt2" || nodeName === "node_openscope_leds") return [0.0, 0.11, 0.0];
  return [0.0, 0.0, 0.0];
}

function isOuterShellNode(nodeName) {
  return (
    nodeName.startsWith("shell_canopy") ||
    nodeName === "shell_side_panels" ||
    nodeName.startsWith("shell_front_console_body") ||
    nodeName.startsWith("shell_uvvis_hood") ||
    nodeName.startsWith("shell_uvvis_glass")
  );
}

export async function enciende(stageEl, options = {}) {
  const cfg = window.MILAGROS_SITE_CONFIG || {};
  const sceneCfg = cfg.scene_3d || {};
  const practices = Array.isArray(cfg.practices) ? cfg.practices : [];
  const practiceById = new Map(practices.map((p) => [p.id, p]));

  const canvasHost = stageEl.querySelector("[data-webgl-host]");
  if (!canvasHost) return null;

  const width = Math.max(300, canvasHost.clientWidth || 1200);
  const height = Math.max(260, canvasHost.clientHeight || 520);

  // Canvas transparente para fundirse sin bordes con el papel Cantera #F6F1E9
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.className = "webgl-canvas";
  renderer.domElement.setAttribute(
    "aria-label",
    "Modelo 3D interactivo de Sistema Milagros 1, UV-Vis Flow-Spec y OpenScope MX"
  );

  canvasHost.innerHTML = "";
  canvasHost.appendChild(renderer.domElement);

  const scene = new Scene();

  // Iluminación de estudio real por mapa de entorno PMREM (RoomEnvironment)
  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.72;

  const camera = new PerspectiveCamera(33, width / height, 0.03, 16);
  camera.position.set(0.10, 0.72, 1.50);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(0.0, 0.25, 0.0);
  controls.minDistance = 0.42;
  controls.maxDistance = 2.8;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = 0.12;
  controls.update();

  // Luces físicas suaves + sombra de contacto limpia sobre ShadowMaterial
  const hemiLight = new HemisphereLight(0xfffdf8, 0xd8cec0, 0.85);
  scene.add(hemiLight);

  const keyLight = new DirectionalLight(0xfff9f0, 1.55);
  keyLight.position.set(1.35, 2.45, 1.55);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.4;
  keyLight.shadow.camera.far = 6.5;
  keyLight.shadow.camera.left = -1.15;
  keyLight.shadow.camera.right = 1.15;
  keyLight.shadow.camera.top = 1.05;
  keyLight.shadow.camera.bottom = -1.05;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  const rimLight = new DirectionalLight(0xd4f2f2, 0.45);
  rimLight.position.set(-1.5, 1.15, -1.35);
  scene.add(rimLight);

  const hotLight = new PointLight(0xd84c26, 0.0, 0.36);
  hotLight.position.set(-0.29, 0.22, -0.058);
  scene.add(hotLight);

  const uvLight = new PointLight(0x8838f0, 0.42, 0.42);
  uvLight.position.set(0.128, 0.09, 0.025);
  scene.add(uvLight);

  const scopeLight = new PointLight(0x00c4c4, 0.32, 0.38);
  scopeLight.position.set(0.37, 0.14, -0.01);
  scene.add(scopeLight);

  // Shadow Catcher invisible: proyecta sombras reales directo sobre el fondo Cantera del sitio
  const shadowFloor = new Mesh(
    new PlaneGeometry(8, 8),
    new ShadowMaterial({ opacity: 0.15 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  // Sutil guía de piso y zona "TU EQUIPO UPIIG"
  scene.add(createSubtleUpiigZone());
  const flow = createFloorFlowTrack();
  scene.add(flow.group);

  // Cargar modelo Hero 3D industrial (.glb)
  const glbUrl = sceneCfg.glb_src || "assets/milagros1_workcell_3d.glb";
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(glbUrl);
  const root = gltf.scene;

  const nodes = {};
  const restPositions = new Map();
  const explodeVectors = new Map();
  const shellMaterialBackups = [];

  root.traverse((obj) => {
    if (obj.name) {
      nodes[obj.name] = obj;
      restPositions.set(obj.name, obj.position.clone());
      const vec = getExplodeOffset(obj.name);
      if (vec[0] !== 0 || vec[1] !== 0 || vec[2] !== 0) {
        explodeVectors.set(obj.name, new Vector3(vec[0], vec[1], vec[2]));
      }
    }
    if (obj.isMesh) {
      const isGlass = obj.material && obj.material.transparent && obj.material.opacity < 0.5;
      obj.castShadow = !isGlass;
      obj.receiveShadow = true;
      if (obj.name && isOuterShellNode(obj.name) && obj.material) {
        obj.material = obj.material.clone();
        shellMaterialBackups.push({
          mat: obj.material,
          transparent: obj.material.transparent,
          opacity: obj.material.opacity,
          depthWrite: obj.material.depthWrite,
          wireframe: obj.material.wireframe,
        });
      }
    }
  });
  scene.add(root);

  const hx0 = -20.0;
  const gy0 = -25.0;
  const miliOff = [-270.0, 0.0, 168.0];

  let activePracticeId = options.practica || sceneCfg.default_practice || "cinetica";
  let isPaused = Boolean(options.paused);
  let isVisible = true;
  let simClock = typeof options.qa === "number" ? options.qa : 0.8;
  let targetExplode = 0;
  let currentExplode = 0;
  let xrayActive = false;
  let camGoalPos = null;
  let camGoalTarget = null;
  let userDragging = false;
  let hasOrbited = false;
  let needsRender = true;
  let rafId = 0;
  let lastTs = 0;

  controls.addEventListener("change", () => {
    needsRender = true;
  });
  controls.addEventListener("start", () => {
    userDragging = true;
    needsRender = true;
    camGoalPos = null;
    camGoalTarget = null;
    if (!hasOrbited) {
      hasOrbited = true;
      stageEl.dispatchEvent(new CustomEvent("milagros:camera-orbited"));
    }
  });
  controls.addEventListener("end", () => {
    userDragging = false;
  });

  function computeResponsiveCamera(basePos, baseTarget) {
    const aspect = camera.aspect || 1.6;
    const pos = new Vector3(...basePos);
    const tgt = new Vector3(...baseTarget);
    if (aspect < 1.25) {
      // En móvil vertical aleja la cámara para mostrar ENTRADA y SALIDA con aire lateral
      const scale = Math.min(1.85, 1.45 / Math.max(0.65, aspect));
      const dir = pos.clone().sub(tgt).multiplyScalar(scale);
      pos.copy(tgt).add(dir);
    }
    return { pos, tgt };
  }

  function setCameraPreset(practiceId, immediate = false) {
    const pr = practiceById.get(practiceId) || practices[0];
    if (!pr || !pr.camera_pos || !pr.camera_target) return;
    const { pos, tgt } = computeResponsiveCamera(pr.camera_pos, pr.camera_target);
    if (immediate) {
      camera.position.copy(pos);
      controls.target.copy(tgt);
      controls.update();
      camGoalPos = null;
      camGoalTarget = null;
    } else {
      camGoalPos = pos;
      camGoalTarget = tgt;
    }
  }

  function applyXray(active) {
    xrayActive = Boolean(active);
    shellMaterialBackups.forEach((b) => {
      if (xrayActive) {
        b.mat.transparent = true;
        b.mat.opacity = 0.14;
        b.mat.depthWrite = false;
      } else {
        b.mat.transparent = b.transparent;
        b.mat.opacity = b.opacity;
        b.mat.depthWrite = b.depthWrite;
      }
      b.mat.needsUpdate = true;
    });
  }

  function applyExplodeAndKinematics(t, ex) {
    // 1. Aplica desplazamiento de Vista Explosionada (0 -> 1) a todos los grupos estáticos/carenados
    explodeVectors.forEach((offset, name) => {
      const obj = nodes[name];
      const base = restPositions.get(name);
      if (obj && base) {
        obj.position.set(
          base.x + offset.x * ex,
          base.y + offset.y * ex,
          base.z + offset.z * ex
        );
      }
    });

    // 2. Cinemática real de los ejes y herramientas
    const cycle = t % 12.0;
    const pr = practiceById.get(activePracticeId) || { id: "cinetica", tool: "T1" };
    const activeTool = pr.tool || "T1";

    let hx = -20.0;
    let gy = -25.0;
    let dz = 0.0;
    let tubeCad = [-18.0, -122.0, 12.0];
    let doorSlideZ = 0.0;
    let rotorSpeed = 2.0;

    if (activePracticeId === "choque") {
      if (cycle < 3.0) {
        const u = smoothstep(cycle / 3.0);
        hx = lerp(-18.0, -40.0, u);
        gy = lerp(-43.0, 137.0, u);
        dz = -Math.sin(u * Math.PI) * 65.0;
        tubeCad = [lerp(-18.0, -40.0, u), lerp(-122.0, 58.0, u), 18.0 + Math.sin(u * Math.PI) * 58.0];
      } else if (cycle < 6.0) {
        const u = smoothstep((cycle - 3.0) / 3.0);
        hx = lerp(-40.0, 6.0, u);
        gy = 137.0;
        dz = -Math.sin(u * Math.PI) * 62.0;
        tubeCad = [lerp(-40.0, 6.0, u), 58.0, 18.0 + Math.sin(u * Math.PI) * 52.0];
      } else if (cycle < 9.0) {
        const u = smoothstep((cycle - 6.0) / 3.0);
        hx = lerp(6.0, 130.0, u);
        gy = lerp(137.0, 44.0, u);
        dz = -Math.sin(u * Math.PI) * 58.0;
        tubeCad = [lerp(6.0, 130.0, u), lerp(58.0, -35.0, u), 18.0 + Math.sin(u * Math.PI) * 64.0];
      } else {
        const u = smoothstep((cycle - 9.0) / 3.0);
        hx = lerp(130.0, -18.0, u);
        gy = lerp(44.0, -43.0, u);
        dz = 0.0;
        tubeCad = [130.0, -35.0, -24.0];
        doorSlideZ = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5) * 0.115;
        rotorSpeed = 16.0;
      }
    } else if (activePracticeId === "uvvis") {
      const u = (cycle % 6.0) / 6.0;
      if (u < 0.5) {
        const k = smoothstep(u * 2.0);
        hx = lerp(-130.0, 45.0, k);
        gy = lerp(-45.0, 20.0, k);
        dz = -Math.sin(k * Math.PI) * 48.0;
      } else {
        const k = smoothstep((u - 0.5) * 2.0);
        hx = lerp(45.0, -130.0, k);
        gy = lerp(20.0, -45.0, k);
        dz = -Math.sin(k * Math.PI) * 42.0;
      }
      rotorSpeed = 1.4;
    } else if (activePracticeId === "microscopia") {
      const u = (cycle % 6.0) / 6.0;
      const lane = Math.floor(cycle / 6.0) === 0 ? -20.0 : 20.0;
      hx = -82.0 + lane;
      gy = lerp(14.0, 56.0, smoothstep(u));
      dz = -46.0 + Math.abs(u - 0.5) * 26.0;
      rotorSpeed = 1.0;
    } else {
      if (cycle < 4.0) {
        const u = smoothstep(cycle / 4.0);
        hx = lerp(-136.0, -18.0, u);
        gy = lerp(-60.0, -43.0, u);
        dz = -Math.sin(u * Math.PI) * 56.0;
      } else if (cycle < 8.0) {
        const u = smoothstep((cycle - 4.0) / 4.0);
        hx = lerp(-18.0, 128.0, u);
        gy = lerp(-43.0, 44.0, u);
        dz = -Math.sin(u * Math.PI) * 44.0;
        doorSlideZ = u > 0.65 ? (u - 0.65) * 0.32 : 0.0;
      } else {
        const u = smoothstep((cycle - 8.0) / 4.0);
        hx = lerp(128.0, -136.0, u);
        gy = lerp(44.0, -60.0, u);
        dz = 0.0;
        doorSlideZ = 0.112 * (1.0 - smoothstep(Math.max(0, (u - 0.6) / 0.4)));
        rotorSpeed = 14.0;
      }
    }

    const dxM = (hx - hx0) * 0.001;
    const dyM = dz * 0.001 + 0.08 * ex; // En despiece el pórtico se eleva limpio
    const dzGltf = -(gy - gy0) * 0.001;

    if (nodes.node_bridge_y) nodes.node_bridge_y.position.set(0, 0.08 * ex, dzGltf);
    if (nodes.node_carriage_xy) nodes.node_carriage_xy.position.set(dxM, 0.08 * ex, dzGltf);
    if (nodes.node_zstage_xyz) nodes.node_zstage_xyz.position.set(dxM, dyM, dzGltf);

    if (nodes.node_tool_t2) {
      if (activeTool === "T2") {
        nodes.node_tool_t2.position.set(dxM, dyM, dzGltf);
      } else {
        nodes.node_tool_t2.position.set(-0.028, 0.022 + 0.09 * ex, -0.233);
      }
    }
    if (nodes.node_tool_t1) {
      if (activeTool === "T1") {
        nodes.node_tool_t1.position.set((hx - -144.0) * 0.001, dyM, -((gy - 79.0) - 127.0) * 0.001);
      } else {
        nodes.node_tool_t1.position.set(0, 0.09 * ex, 0);
      }
    }
    if (nodes.node_tool_t3) {
      if (activeTool === "T3") {
        nodes.node_tool_t3.position.set((hx - 48.0) * 0.001, dyM, -((gy - 79.0) - 129.0) * 0.001);
      } else {
        nodes.node_tool_t3.position.set(0, 0.09 * ex, 0);
      }
    }
    if (nodes.node_tool_t4) {
      if (activeTool === "T4") {
        nodes.node_tool_t4.position.set((hx - 144.0) * 0.001, dyM, -((gy - 79.0) - 129.0) * 0.001);
      } else {
        nodes.node_tool_t4.position.set(0, 0.09 * ex, 0);
      }
    }

    if (nodes.node_sample_tube) {
      nodes.node_sample_tube.position.set(
        (tubeCad[0] + miliOff[0]) * 0.001,
        (tubeCad[2] + miliOff[2]) * 0.001 + 0.06 * ex,
        -(tubeCad[1] + miliOff[1]) * 0.001
      );
    }

    if (nodes.node_centrifuge_door) {
      nodes.node_centrifuge_door.position.set(0.03 * ex, 0.04 * ex, doorSlideZ);
    }

    if (nodes.node_centrifuge_rotor) {
      const rBase = restPositions.get("node_centrifuge_rotor");
      if (rBase) {
        nodes.node_centrifuge_rotor.position.set(
          rBase.x + 0.05 * ex,
          rBase.y - 0.06 * ex,
          rBase.z + 0.03 * ex
        );
      }
      nodes.node_centrifuge_rotor.rotation.y = (t * rotorSpeed) % (Math.PI * 2);
    }

    // Pulsos ópticos UV-Vis y OpenScope
    const uvBoost = activePracticeId === "uvvis" || activePracticeId === "cinetica" ? 1.0 : 0.45;
    if (nodes.node_uvvis_beam_uv && nodes.node_uvvis_beam_uv.material) {
      nodes.node_uvvis_beam_uv.position.set(0, 0.05 * ex, 0);
      nodes.node_uvvis_beam_uv.material.emissiveIntensity = 0.5 + (0.5 + 0.5 * Math.sin(t * 7.0)) * 1.1 * uvBoost;
    }
    if (nodes.node_uvvis_beam_vis && nodes.node_uvvis_beam_vis.material) {
      nodes.node_uvvis_beam_vis.position.set(0, 0.05 * ex, 0);
      nodes.node_uvvis_beam_vis.material.emissiveIntensity = 0.3 + (0.5 + 0.5 * Math.cos(t * 5.0)) * 0.85 * uvBoost;
    }
    if (nodes.node_openscope_leds && nodes.node_openscope_leds.material) {
      const scopeBoost = activePracticeId === "microscopia" ? 1.4 : 0.55;
      nodes.node_openscope_leds.material.emissiveIntensity = (0.5 + 0.4 * Math.sin(t * 6.0)) * scopeBoost;
    }

    hotLight.intensity = activePracticeId === "choque" ? 0.55 + 0.3 * Math.sin(t * 6.0) : 0.14;
    uvLight.intensity = activePracticeId === "uvvis" ? 0.85 + 0.3 * Math.sin(t * 8.0) : 0.32;
    scopeLight.intensity = activePracticeId === "microscopia" ? 0.8 + 0.25 * Math.sin(t * 6.0) : 0.25;

    const dirVec = new Vector3();
    flow.arrows.forEach((arrow, i) => {
      const u = (t * 0.08 + i / flow.arrows.length) % 1.0;
      const p = flow.trackCurve.getPointAt(u);
      const pNext = flow.trackCurve.getPointAt(Math.min(0.999, u + 0.01));
      arrow.position.set(p.x, 0.007, p.z);
      dirVec.subVectors(pNext, p);
      arrow.rotation.y = Math.atan2(-dirVec.z, dirVec.x);
    });

    const ptfeRate = activePracticeId === "uvvis" ? 0.40 : 0.22;
    flow.droplets.forEach((drop, i) => {
      const u = (t * ptfeRate + i / flow.droplets.length) % 1.0;
      drop.position.copy(flow.ptfeCurve.getPointAt(u));
    });
  }

  const io = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
    },
    { threshold: 0.05 }
  );
  io.observe(stageEl);

  const ro = new ResizeObserver(() => {
    const w = Math.max(300, canvasHost.clientWidth || 1200);
    const h = Math.max(260, canvasHost.clientHeight || 520);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!hasOrbited) setCameraPreset(activePracticeId, true);
  });
  ro.observe(canvasHost);

  setCameraPreset(activePracticeId, true);
  applyExplodeAndKinematics(simClock, currentExplode);
  renderer.render(scene, camera);

  // Permite scroll vertical táctil natural sobre el visor en móviles sin quedar atrapado
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
    renderer.domElement.style.touchAction = "pan-y";
  }

  function animate(ts) {
    rafId = requestAnimationFrame(animate);
    if (!isVisible && options.qa === null) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const explodeDelta = Math.abs(targetExplode - currentExplode);
    if (explodeDelta > 0.001) {
      currentExplode = lerp(currentExplode, targetExplode, 1 - Math.exp(-7.5 * dt));
      if (Math.abs(targetExplode - currentExplode) <= 0.001) currentExplode = targetExplode;
      needsRender = true;
    }

    if (!isPaused) {
      simClock += dt;
      needsRender = true;
    }

    if (!isPaused || explodeDelta > 0.001) {
      applyExplodeAndKinematics(simClock, currentExplode);
    }

    if (camGoalPos && camGoalTarget && !userDragging) {
      const k = 1 - Math.exp(-4.8 * dt);
      camera.position.lerp(camGoalPos, k);
      controls.target.lerp(camGoalTarget, k);
      needsRender = true;
      if (camera.position.distanceTo(camGoalPos) < 0.004) {
        camGoalPos = null;
        camGoalTarget = null;
      }
    }
    controls.update();
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  }

  rafId = requestAnimationFrame(animate);

  return {
    ponPractica(id) {
      if (!practiceById.has(id)) return;
      activePracticeId = id;
      hasOrbited = false;
      needsRender = true;
      setCameraPreset(id, false);
      applyExplodeAndKinematics(simClock, currentExplode);
      renderer.render(scene, camera);
    },
    setExplode(val) {
      targetExplode = Math.max(0, Math.min(1, Number(val) || 0));
      needsRender = true;
      if (isPaused) {
        currentExplode = targetExplode;
        applyExplodeAndKinematics(simClock, currentExplode);
        renderer.render(scene, camera);
      }
    },
    setXray(active) {
      applyXray(active);
      needsRender = true;
      renderer.render(scene, camera);
    },
    pausa(_el, state) {
      isPaused = Boolean(state);
      needsRender = true;
    },
    resetCamera() {
      hasOrbited = false;
      needsRender = true;
      setCameraPreset(activePracticeId, false);
    },
    seek(seconds) {
      simClock = Number(seconds) || 0;
      applyExplodeAndKinematics(simClock, currentExplode);
      renderer.render(scene, camera);
    },
    getState() {
      return {
        practica: activePracticeId,
        paused: isPaused,
        explode: Number(currentExplode.toFixed(2)),
        xray: xrayActive,
        clock: Number(simClock.toFixed(3)),
        nodes: Object.keys(nodes).length,
      };
    },
    destroy() {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
    },
  };
}

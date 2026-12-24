// 첫 화면 3D: 똑같은 선물 상자 세 개 = "선물 겹침".
// 하나가 둘로, 셋으로 갈라져 나란히 서고(겹침 이야기), 그다음엔 셋이 똑같이 천천히 돈다.
// 이 파일은 첫 화면에서만 늦게 불러온다(three.js가 커서 결과 화면 속도에 영향 없게).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const PAPER = 0xfcfbf8;
const RIBBON = 0xd2372b;

function makeGift(mats) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(2, 1.55, 2, 4, 0.1), mats.paper);
  body.position.y = 0.775;
  const lid = new THREE.Group();
  const lidBox = new THREE.Mesh(new RoundedBoxGeometry(2.14, 0.42, 2.14, 4, 0.09), mats.paper);
  lid.add(lidBox);
  lid.position.y = 1.55 + 0.17;

  // 리본 띠 (상자와 뚜껑에 십자로)
  const bandW = 0.3;
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(bandW, 1.5, 2.02), mats.ribbon);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.5, bandW), mats.ribbon);
  b1.position.y = b2.position.y = 0.775;
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(bandW, 0.43, 2.16), mats.ribbon);
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.43, bandW), mats.ribbon);
  lid.add(l1, l2);

  // 나비 리본: 고리 둘 + 매듭
  const loopGeo = new THREE.TorusGeometry(0.34, 0.085, 14, 44);
  const bow = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, mats.ribbon);
    loop.scale.set(1.25, 0.78, 0.7);
    loop.rotation.set(0, s * 0.25, s * 0.42);
    loop.position.set(s * 0.4, 0.2, 0);
    bow.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), mats.ribbon);
  knot.scale.set(1, 0.8, 0.9);
  knot.position.y = 0.12;
  bow.add(knot);
  bow.position.y = 0.21;
  lid.add(bow);

  // 바닥 그림자: 실시간 그림자 대신 부드러운 그림 한 장 (훨씬 가볍다)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), mats.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(-0.12, 0.005, -0.12);
  g.add(body, b1, b2, lid, shadow);
  return { group: g, lid };
}

const easeOut = (t) => 1 - (1 - t) ** 3;
function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.34)');
  grd.addColorStop(0.5, 'rgba(0,0,0,0.16)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 무거운 준비 작업 사이에 브라우저에 숨 돌릴 틈을 준다 (한 번에 오래 막지 않게)
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const clamp01 = (t) => Math.min(1, Math.max(0, t));

export async function mountGiftScene(container, { reduced = false, allowSoftware = false, settled = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  // 그래픽 칩 없이 소프트웨어로 그리는 환경이면 그만두고 정지 이미지를 쓰게 한다
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  if (!allowSoftware && /swiftshader|llvmpipe|software|basic render/i.test(gpuName)) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw new Error('software-webgl');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  await breathe();

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const lookAt = new THREE.Vector3(0, 0.95, -0.4);

  // 반사 환경(PMREM)과 실시간 그림자 없이 조명 셋으로: 휴대폰에서도 바로 뜨게
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d3cb, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(3.5, 7, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xfff4ee, 0.8);
  fill.position.set(-6, 3, 2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7);
  rim.position.set(0, 4, -8);
  scene.add(rim);

  const mats = {
    paper: new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.7 }),
    ribbon: new THREE.MeshStandardMaterial({ color: RIBBON, roughness: 0.42 }),
    shadow: new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, depthWrite: false }),
  };

  // 가운데 하나 + 뒤로 똑같은 둘
  const SPOTS = [
    { x: 0, z: 0.35, s: 1, delay: 0 },
    { x: -2.55, z: -1.35, s: 0.9, delay: 0.35 },
    { x: 2.55, z: -1.35, s: 0.9, delay: 0.5 },
  ];
  const gifts = SPOTS.map((spot) => {
    const { group, lid } = makeGift(mats);
    scene.add(group);
    return { group, lid, spot };
  });

  // 화면 비율에 맞춰 카메라 거리 조절 (좁은 휴대폰에서도 셋이 다 보이게)
  function fit() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const needW = 8.2; // 상자 셋이 들어갈 가로 폭
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = Math.max(9.5, needW / 2 / (Math.tan(halfV) * camera.aspect) + 1.5);
    camera.position.set(0, dist * 0.3, dist);
    camera.lookAt(lookAt);
    camera.updateProjectionMatrix();
  }
  fit();
  // 셰이더를 미리, 가능하면 병렬로 컴파일한 뒤에 화면에 붙인다
  await breathe();
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  await breathe();
  if (settled) renderer.domElement.classList.add('fade');
  container.appendChild(renderer.domElement);

  // 포인터를 따라 살짝 돌기 (움직임은 render 루프에서 보간)
  let targetYaw = 0;
  let yaw = 0;
  const onMove = (e) => {
    const r = container.getBoundingClientRect();
    targetYaw = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
  };
  const onLeave = () => { targetYaw = 0; };
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerleave', onLeave);

  const INTRO = 1.6; // 초
  let t0 = null;
  function pose(t) {
    const intro = reduced ? 1 : clamp01(t / INTRO);
    const idle = reduced ? 0 : Math.max(0, t - INTRO);
    yaw += (targetYaw - yaw) * 0.06;
    for (const { group, lid, spot } of gifts) {
      const p = easeOut(clamp01((intro * INTRO - spot.delay) / (INTRO - spot.delay)));
      // 가운데에서 출발해 제자리로 (하나가 셋이 되는 장면)
      group.position.set(spot.x * p, 0, 0.35 + (spot.z - 0.35) * p);
      const s = spot.s * (0.6 + 0.4 * p);
      group.scale.setScalar(s);
      // 셋이 똑같이 움직인다: 같은 선물이라는 뜻
      group.rotation.y = -0.55 + Math.sin(idle * 0.45) * 0.28 + yaw;
      group.position.y = Math.sin(idle * 1.1) * 0.06;
      lid.position.y = 1.72 + Math.max(0, Math.sin(idle * 1.1 + 0.6)) * 0.05;
    }
  }

  let raf = 0;
  let running = false;
  function frame(now) {
    if (!running) return;
    if (t0 == null) t0 = now;
    pose((now - t0) / 1000 + (settled ? INTRO : 0)); // settled: 정지 이미지에서 이어받을 때는 갈라지는 장면을 건너뛴다
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (reduced) { pose(INTRO); renderer.render(scene, camera); return; }
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  const ro = new ResizeObserver(() => { fit(); if (reduced || !running) renderer.render(scene, camera); });
  ro.observe(container);
  // 화면 밖이거나 탭이 가려지면 멈춘다 (배터리·성능)
  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()), { threshold: 0.01 });
  io.observe(container);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVis);

  start();

  return {
    /** 지금 장면을 PNG로 (공유 이미지·OG 만들 때) */
    snapshot() { pose(INTRO + 2.2); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
    dispose() {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
      Object.values(mats).forEach((m) => m.dispose());
      mats.shadow.map.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

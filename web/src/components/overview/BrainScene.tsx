'use client';

// The living "money brain" — a glowing core with each of the user's dreams in
// orbit around it. Planet colour = dream status; hover a planet to see it.
// three.js is loaded lazily (never blocks first paint), pauses when off-screen,
// follows the pointer + page scroll, and renders a single still frame when the
// user prefers reduced motion. If WebGL is unavailable we fall back to the CSS orb.
//
// Launch intro (`intro` prop, once per app-open, Overview only): the canvas moves into a full-screen stage, the
// orb spins alone, then each dream flies in, shows its name for ~1 s and clips onto its ring (the core "gulps"
// each time). After the last one the orb spins once and the stage shrinks back into the hero slot; then
// `onIntroDone(true)` lets the page pop its headline and numbers. Click / Esc / "Skip" jumps to the end.
// The stage is built imperatively in document.body so no transformed ancestor can trap the fixed layer.

import { useEffect, useRef, useState } from 'react';

export interface ScenePlanet { id: string; name: string; status: string; progress: number }

/** Set when the launch intro has started this app-open, so it never plays twice. */
const INTRO_KEY = 'neodreams_orb_intro';
/** Same event name as WelcomeSplash's SPLASH_DONE (kept here so this chunk doesn't pull the splash UI in). */
const SPLASH_DONE = 'nd:splash-done';
let introState: 'idle' | 'running' | 'done' = 'idle';
export function introAlreadyPlayed(): boolean {
  if (typeof window === 'undefined') return true;
  if (introState !== 'idle') return true;
  try { return !!sessionStorage.getItem(INTRO_KEY); } catch { return true; }
}
const ease = {
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const STATUS_COLOR: Record<string, number> = {
  achieved: 0xf2c14e, on_track: 0x2fbc9b, stretch: 0xf59e0b, needs_tradeoff: 0xf87171,
};

const VERT = `
  uniform float uTime; uniform float uPulse;
  varying vec3 vNormal; varying vec3 vView; varying float vWave;
  void main() {
    vec3 p = position;
    float w = sin(p.x * 4.1 + uTime * 1.3) * cos(p.y * 3.7 + uTime * 1.1) * sin(p.z * 3.3 + uTime * 0.9);
    vWave = w;
    p += normal * (w * 0.035 + uPulse * 0.10);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  uniform float uTime;
  varying vec3 vNormal; varying vec3 vView; varying float vWave;
  void main() {
    float f = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.2);
    vec3 deep = vec3(0.04, 0.20, 0.18);
    vec3 mint = vec3(0.50, 0.88, 0.78);
    vec3 teal = vec3(0.27, 0.79, 0.88);
    vec3 c = mix(deep, mix(mint, teal, 0.5 + 0.5 * sin(uTime * 0.6 + vWave * 4.0)), 0.35 + vWave * 0.6);
    c += f * vec3(0.55, 1.0, 0.9) * 1.2;
    gl_FragColor = vec4(c, 1.0);
  }`;

function glowTexture(THREE: typeof import('three')) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}

export function BrainScene({ planets, pulseKey = 0, className = '', intro = false, onIntroDone }: {
  planets: ScenePlanet[]; pulseKey?: number; className?: string;
  /** Play the launch intro (Overview, first view this app-open). */
  intro?: boolean;
  /** Called once: `true` after the intro played, `false` when it was skipped entirely (reduced motion, no dreams…). */
  onIntroDone?: (played: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onIntroDone); doneRef.current = onIntroDone;
  const pulseRef = useRef(0);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{ name: string; x: number; y: number; status: string } | null>(null);
  const sig = planets.map((p) => `${p.id}:${p.status}:${Math.round(p.progress * 20)}`).join('|');

  useEffect(() => { pulseRef.current = 1; }, [pulseKey]);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let disposed = false; let raf = 0; let cleanup = () => {};
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    import('three').then((THREE) => {
      if (disposed) return;
      let renderer: import('three').WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
      catch { setFailed(true); if (intro) doneRef.current?.(false); return; }
      // Browsers cap live WebGL contexts; if ours is lost (or never really started) show the CSS orb.
      const gl = renderer.getContext();
      if (!gl || (gl as any).isContextLost?.()) { renderer.dispose(); setFailed(true); if (intro) doneRef.current?.(false); return; }
      renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setFailed(true); }, { once: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      el.appendChild(renderer.domElement);
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(0, 0.4, 7.2);
      const world = new THREE.Group(); scene.add(world);

      // Core
      const coreMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: false, uniforms: { uTime: { value: 0 }, uPulse: { value: 0 } } });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 6), coreMat);
      world.add(core);
      let spinOffset = 0;        // the intro's one full turn stays added afterwards so the orb never unwinds
      const glowTex = glowTexture(THREE);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x2fbc9b, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(4.6, 4.6, 1); world.add(halo);
      const shell = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.45, 1)), new THREE.LineBasicMaterial({ color: 0x7fe0c8, transparent: true, opacity: 0.12 }));
      world.add(shell);

      // Stardust
      const N = 700; const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const r = 3.2 + Math.random() * 5; const th = Math.random() * Math.PI * 2; const ph = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.cos(ph) * 0.6; pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      }
      const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, color: 0x9ff0dc, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(dust);

      // Dreams in orbit
      const list = planets.length ? planets.slice(0, 7) : [{ id: 'empty', name: '', status: 'on_track', progress: 0 }];
      const orbiters: { pivot: import('three').Group; mesh: import('three').Mesh; speed: number; p: ScenePlanet; radius: number; arc?: import('three').Mesh; attached: boolean }[] = [];
      list.forEach((p, i) => {
        const radius = 1.8 + i * 0.36;
        const tilt = new THREE.Group();
        tilt.rotation.order = 'YXZ'; // tilt the ring flat first, then spin it around the vertical axis
        tilt.rotation.x = Math.PI / 2 - 0.22 - (i % 3) * 0.16; tilt.rotation.y = i * 0.95; tilt.rotation.z = (i % 2 ? 1 : -1) * 0.12; world.add(tilt);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.006, 6, 160), new THREE.MeshBasicMaterial({ color: 0x7fe0c8, transparent: true, opacity: 0.24 }));
        tilt.add(ring);
        // Progress arc: brighter section of the orbit = how funded the dream is
        let arc: import('three').Mesh | undefined;
        if (p.progress > 0.02) {
          arc = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.014, 6, 120, Math.PI * 2 * Math.min(1, p.progress)), new THREE.MeshBasicMaterial({ color: STATUS_COLOR[p.status] ?? 0x2fbc9b, transparent: true, opacity: 0.75 }));
          tilt.add(arc);
        }
        if (p.id === 'empty') return;
        const pivot = new THREE.Group(); tilt.add(pivot);
        const color = STATUS_COLOR[p.status] ?? 0x2fbc9b;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13 + Math.min(0.08, p.progress * 0.08), 24, 24), new THREE.MeshBasicMaterial({ color }));
        mesh.position.set(radius, 0, 0); mesh.userData = p; pivot.add(mesh);
        const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.scale.set(0.9, 0.9, 1); mesh.add(g);
        pivot.rotation.z = 0.9 + (i / list.length) * Math.PI * 2; // start beside the core, not in front of it
        orbiters.push({ pivot, mesh, speed: 0.18 / (1 + i * 0.35), p, radius, arc, attached: true });
      });

      // ── Launch intro ─────────────────────────────────────────────────────────────
      const canIntro = intro && !reduced && orbiters.length > 0 && !introAlreadyPlayed();
      if (intro && !canIntro && introState !== 'running') { introState = introState === 'idle' ? 'done' : introState; setTimeout(() => doneRef.current?.(false), 0); }
      type Phase = 'wait' | 'play' | 'spin' | 'fly' | 'off';
      let phase: Phase = canIntro ? 'wait' : 'off';
      let introT0 = 0, spinT0 = 0, gulpT = -9, skip = false;
      let stage: HTMLDivElement | null = null, backdrop: HTMLDivElement | null = null, label: HTMLDivElement | null = null, skipBtn: HTMLButtonElement | null = null;
      const n = orbiters.length;
      const STAGGER = n <= 4 ? 1.25 : Math.max(0.75, 5 / n);
      const ARRIVE = 0.38, HOLD = n <= 4 ? 0.85 : 0.55, ATTACH = 0.36, LEAD = 0.75;
      const sched = orbiters.map((o, i) => { const s = LEAD + i * STAGGER; return { s, a: s + ARRIVE, h: s + ARRIVE + HOLD, e: s + ARRIVE + HOLD + ATTACH }; });
      const playEnd = sched.length ? sched[sched.length - 1].e + 0.25 : LEAD;
      const SPIN = 1.2, FLY = 1.1;
      const show = new THREE.Vector3(0, 1.7, 2.0);   // where a dream pauses to show its name (scene space, above the orb)
      const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
      const fromDir = [[-1, 0.35], [1, 0.25], [-0.6, 1], [0.7, -0.6], [-1, -0.5], [1, 0.9], [0, 1]];
      let lastLabel = '';
      if (canIntro) orbiters.forEach((o) => { o.attached = false; o.mesh.visible = false; if (o.arc) (o.arc.material as any).opacity = 0; });

      const setLabel = (o: (typeof orbiters)[number] | null) => {
        if (!label) return;
        const key = o ? o.p.id : '';
        if (key === lastLabel) return;
        lastLabel = key;
        if (!o) { label.style.opacity = '0'; return; }
        const hex = `#${(STATUS_COLOR[o.p.status] ?? 0x2fbc9b).toString(16).padStart(6, '0')}`;
        label.innerHTML = '';
        const dot = document.createElement('span'); dot.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:999px;margin-right:8px;background:${hex};box-shadow:0 0 12px ${hex}`;
        const txt = document.createElement('span'); txt.textContent = o.p.name;
        label.append(dot, txt);
        label.style.opacity = '1';
        label.classList.remove('pw-pop-in'); void label.offsetWidth; label.classList.add('pw-pop-in');
      };
      const lockScroll = (on: boolean) => { document.documentElement.style.overflow = on ? 'hidden' : ''; };

      const startIntro = () => {
        if (disposed || phase !== 'wait') return;
        introState = 'running';
        try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* storage blocked */ }
        window.scrollTo(0, 0); lockScroll(true);
        backdrop = document.createElement('div');
        backdrop.className = 'pw-voice-bg';
        backdrop.style.cssText = 'position:fixed;inset:0;z-index:140;transition:opacity 1s ease;';
        backdrop.addEventListener('click', () => { skip = true; });
        stage = document.createElement('div');
        stage.style.cssText = `position:fixed;left:0;top:0;width:${window.innerWidth}px;height:${window.innerHeight}px;z-index:141;pointer-events:none;`;
        stage.appendChild(renderer.domElement);
        label = document.createElement('div');
        label.setAttribute('data-no-translate', '');
        label.style.cssText = 'position:absolute;left:50%;top:0;transform:translate(-50%,-150%);opacity:0;transition:opacity .2s ease;white-space:nowrap;pointer-events:none;';
        label.className = 'rounded-full bg-white/95 text-pine-950 text-base sm:text-lg font-bold px-4 py-2 shadow-lift';
        stage.appendChild(label);
        skipBtn = document.createElement('button');
        skipBtn.type = 'button'; skipBtn.textContent = 'Skip';
        skipBtn.className = 'fixed right-5 bottom-6 z-[142] rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/80 text-sm font-semibold px-4 py-2 transition-colors';
        skipBtn.addEventListener('click', (e) => { e.stopPropagation(); skip = true; });
        document.body.append(backdrop, stage, skipBtn);
        phase = 'play'; introT0 = clock.getElapsedTime();
        resize(); loop();
      };
      const finishIntro = (played: boolean) => {
        if (phase === 'off') return;
        phase = 'off';
        if (renderer.domElement.parentElement !== el) el.appendChild(renderer.domElement);
        backdrop?.remove(); stage?.remove(); skipBtn?.remove(); backdrop = stage = label = skipBtn = null;
        lockScroll(false);
        orbiters.forEach((o) => { o.attached = true; o.mesh.visible = true; o.mesh.position.set(o.radius, 0, 0); o.mesh.scale.setScalar(1); if (o.arc) (o.arc.material as any).opacity = 0.75; });
        core.scale.setScalar(1);
        if (introState === 'running') introState = 'done';
        resize();
        doneRef.current?.(played);
      };
      const flyHome = () => {
        if (!stage || !backdrop) { finishIntro(true); return; }
        phase = 'fly'; setLabel(null); skipBtn?.remove(); skipBtn = null;
        const r = el.getBoundingClientRect();
        stage.style.transition = `left ${FLY}s cubic-bezier(.32,.72,0,1), top ${FLY}s cubic-bezier(.32,.72,0,1), width ${FLY}s cubic-bezier(.32,.72,0,1), height ${FLY}s cubic-bezier(.32,.72,0,1)`;
        requestAnimationFrame(() => {
          if (!stage || !backdrop) return;
          stage.style.left = `${r.left}px`; stage.style.top = `${r.top}px`; stage.style.width = `${r.width}px`; stage.style.height = `${r.height}px`;
          backdrop.style.opacity = '0';
        });
        setTimeout(() => finishIntro(true), FLY * 1000 + 60);
      };
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && (phase === 'play' || phase === 'spin')) skip = true; };
      window.addEventListener('keydown', onKey);

      // Per-frame intro animation (returns true while the intro owns the scene).
      const introFrame = (t: number) => {
        if (phase === 'off' || phase === 'wait') return false;
        const it = t - introT0;
        if (skip && (phase === 'play' || phase === 'spin')) {
          skip = false;
          orbiters.forEach((o) => { o.attached = true; o.mesh.visible = true; o.mesh.position.set(o.radius, 0, 0); o.mesh.scale.setScalar(1); if (o.arc) (o.arc.material as any).opacity = 0.75; });
          setLabel(null); flyHome(); return true;
        }
        if (phase === 'play') {
          let showing: (typeof orbiters)[number] | null = null;
          orbiters.forEach((o, i) => {
            const s = sched[i];
            if (o.attached) return;
            if (it < s.s) { o.mesh.visible = false; return; }
            o.mesh.visible = true;
            o.pivot.updateWorldMatrix(true, false);
            if (it < s.a) {                       // fly in from off-screen
              const k = ease.out(clamp01((it - s.s) / ARRIVE));
              const d = fromDir[i % fromDir.length];
              tmpA.set(show.x + d[0] * 7, show.y + d[1] * 4, show.z - 1);
              tmpB.lerpVectors(tmpA, show, k);
              o.mesh.scale.setScalar(1.8);
            } else if (it < s.h) {                // pause and show its name
              tmpB.copy(show); tmpB.y += Math.sin((it - s.a) * 6) * 0.04;
              o.mesh.scale.setScalar(1.8); showing = o;
            } else if (it < s.e) {                // clip onto its ring, still spinning
              const k = ease.inOut(clamp01((it - s.h) / ATTACH));
              tmpC.set(o.radius, 0, 0); o.pivot.localToWorld(tmpC);
              tmpB.lerpVectors(show, tmpC, k);
              o.mesh.scale.setScalar(1.8 - 0.8 * k);
            } else {
              o.attached = true; o.mesh.position.set(o.radius, 0, 0); o.mesh.scale.setScalar(1);
              gulpT = it; pulseRef.current = Math.max(pulseRef.current, 0.7);
              return;
            }
            o.mesh.position.copy(o.pivot.worldToLocal(tmpB.clone()));
            if (showing === o && label && stage) {
              tmpA.copy(tmpB).project(camera);
              label.style.left = `${(tmpA.x * 0.5 + 0.5) * stage.clientWidth}px`;
              label.style.top = `${(-tmpA.y * 0.5 + 0.5) * stage.clientHeight - 26}px`;
            }
          });
          orbiters.forEach((o) => { if (o.attached && o.arc) { const m = o.arc.material as any; m.opacity = Math.min(0.75, m.opacity + 0.03); } });
          setLabel(showing);
          if (it >= playEnd) { phase = 'spin'; spinT0 = it; }
        }
        // the gulp: a quick swell of the core each time a dream clips on
        const g = it - gulpT;
        core.scale.setScalar(g >= 0 && g < 0.32 ? 1 + 0.16 * Math.sin(Math.PI * (g / 0.32)) : 1);
        if (phase === 'spin') {
          const k = clamp01((it - spinT0) / SPIN);
          spinOffset = Math.PI * 2 * ease.inOut(k);
          if (k >= 1) flyHome();
        }
        return true;
      };

      // Sizing
      const resize = () => {
        const box = renderer.domElement.parentElement || el;
        const w = box.clientWidth || 1, h = box.clientHeight || 1;
        renderer.setSize(w, h, false); camera.aspect = w / h;
        camera.position.z = Math.max(7.2, 7.2 * (1.25 / Math.max(0.5, w / h)));
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(el);
      const roStage = new ResizeObserver(resize);

      // Pointer parallax + hover picking
      const mouse = new THREE.Vector2(9, 9); let tx = 0, ty = 0;
      const ray = new THREE.Raycaster();
      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        tx = mouse.x * 0.35; ty = mouse.y * 0.2;
      };
      const onLeave = () => { mouse.set(9, 9); tx = 0; ty = 0; setHover(null); };
      el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave);

      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduced) loop(); }, { threshold: 0 });
      io.observe(el);

      const clock = new THREE.Clock(); let lastHover = '';
      const frame = () => {
        const t = clock.getElapsedTime();
        coreMat.uniforms.uTime.value = t;
        pulseRef.current *= 0.94; coreMat.uniforms.uPulse.value = pulseRef.current;
        const inIntro = introFrame(t);
        if (inIntro && stage && !(stage as any).__ro) { roStage.observe(stage); (stage as any).__ro = true; }
        const scroll = inIntro ? 0 : Math.min(1, window.scrollY / 700);
        if (inIntro) { tx = 0; ty = 0; }
        world.rotation.y += (tx + t * 0.06 + spinOffset - world.rotation.y) * (inIntro ? 0.2 : 0.04);
        world.rotation.x += (-ty + scroll * 0.5 - world.rotation.x) * 0.05;
        world.position.y = scroll * 0.8;
        shell.rotation.y = -t * 0.08; dust.rotation.y = t * 0.012;
        halo.material.opacity = 0.45 + Math.sin(t * 1.4) * 0.08 + pulseRef.current * 0.4;
        for (const o of orbiters) o.pivot.rotation.z += reduced ? 0 : o.speed * 0.016;
        renderer.render(scene, camera);

        if (mouse.x < 5 && !inIntro) {
          ray.setFromCamera(mouse, camera);
          const hit = ray.intersectObjects(orbiters.map((o) => o.mesh), false)[0];
          const key = hit ? (hit.object.userData as ScenePlanet).id : '';
          if (hit) {
            const v = new THREE.Vector3(); hit.object.getWorldPosition(v); v.project(camera);
            const r = el.getBoundingClientRect();
            const p = hit.object.userData as ScenePlanet;
            setHover({ name: p.name, status: p.status, x: (v.x * 0.5 + 0.5) * r.width, y: (-v.y * 0.5 + 0.5) * r.height });
            el.style.cursor = 'pointer';
          } else if (lastHover) { setHover(null); el.style.cursor = ''; }
          lastHover = key;
        }
      };
      const loop = () => { cancelAnimationFrame(raf); if (disposed || (!visible && phase === 'off') || document.hidden) return; frame(); raf = requestAnimationFrame(loop); };
      const onVis = () => { if (!document.hidden && !reduced) loop(); };
      document.addEventListener('visibilitychange', onVis);
      if (reduced) frame(); else loop();

      // Start the intro once the welcome greeting has lifted (or right away if there isn't one).
      if (phase === 'wait') {
        const go = () => setTimeout(startIntro, 120);
        if ((window as any).__ndSplashActive) window.addEventListener(SPLASH_DONE, go, { once: true });
        else go();
        // never leave the page hidden if something goes wrong
        setTimeout(() => { if (!disposed && phase === 'wait') { introState = 'done'; finishIntro(false); } }, 12000);
      }

      cleanup = () => {
        // Still waiting for the greeting (e.g. fresher data re-rendered the scene): let the next scene play it.
        if (phase !== 'off' && phase !== 'wait') finishIntro(false);
        window.removeEventListener('keydown', onKey);
        cancelAnimationFrame(raf); ro.disconnect(); roStage.disconnect(); io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave);
        scene.traverse((o: any) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x: any) => x.dispose?.()); });
        glowTex.dispose(); renderer.dispose(); renderer.domElement.remove();
      };
    }).catch(() => { setFailed(true); if (intro) doneRef.current?.(false); });

    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  if (failed) {
    return (
      <div className={`relative grid place-items-center ${className}`} aria-hidden>
        <span className="relative w-48 h-48 rounded-full pw-orb" />
      </div>
    );
  }
  return (
    <div ref={host} className={`relative ${className}`} aria-hidden={!planets.length}>
      {hover && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[140%] rounded-full bg-white/95 text-pine-950 text-xs font-bold px-3 py-1.5 shadow-lift whitespace-nowrap pw-pop-in"
          style={{ left: hover.x, top: hover.y }}>
          <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ background: `#${(STATUS_COLOR[hover.status] ?? 0x2fbc9b).toString(16).padStart(6, '0')}` }} />
          {hover.name}
        </div>
      )}
    </div>
  );
}

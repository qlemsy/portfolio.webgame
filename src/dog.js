import * as THREE from 'three';

const ROOT = new THREE.Color('#9C4210'), TIP = new THREE.Color('#E98A30'), CREAM = new THREE.Color('#FFDCA8');
const wind = { uTime: { value: 0 }, uPull: { value: new THREE.Vector3() } };

function furMaterial(density) {
  const m = new THREE.MeshLambertMaterial({ alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind, { uRoot: { value: ROOT }, uTip: { value: TIP }, uCream: { value: CREAM }, uDensity: { value: density } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float shell; attribute float len; attribute float cream;
        uniform float uTime; uniform vec3 uPull;
        varying float vShell; varying float vCream; varying vec3 vRoot; varying vec3 vDir;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShell = shell; vCream = cream; vRoot = position; vDir = normal;
        float bend = shell * shell * len;
        transformed += normal * len * shell;
        transformed += uPull * bend;
        transformed.y -= bend * 0.35;
        transformed.x += sin(uTime * 2.2 + position.z * 5.0 + position.y * 4.0) * bend * 0.09;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vShell; varying float vCream; varying vec3 vRoot; varying vec3 vDir;
        uniform vec3 uRoot; uniform vec3 uTip; uniform vec3 uCream; uniform float uDensity;
        vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 clump = sin(vRoot.yzx * 8.0 + sin(vRoot.zxy * 5.0)) * 0.07;
        vec3 q = (vRoot + clump * vShell * vShell) * uDensity, id = floor(q), f = fract(q) - 0.5;
        vec3 r = h3(id + 7.0), n = normalize(vDir);
        f -= (r - 0.5) * 0.35; f -= n * dot(f, n);
        float strand = min(0.8 * (1.12 - vShell) - length(f), (r.x * 0.45 + 0.6 - vShell) * 1.5);
        float edge = max(fwidth(strand), 0.02);
        float cover = vShell < 0.01 ? 1.0 : smoothstep(-edge, edge, strand);
        if (cover < 0.05) discard;
        diffuseColor.a = cover;
        vec3 tip = mix(uTip, uCream, vCream), root = mix(uRoot, uCream * vec3(0.86, 0.66, 0.46), vCream);
        diffuseColor.rgb = mix(root, tip, pow(vShell, 0.8)) * mix(0.72, 0.94, vShell) * (0.93 + 0.14 * r.y);`);
  };
  return m;
}

const materials = new Map();
function fur(geometry, { len, cream = () => 0, density = 15, shells }) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  g.setAttribute('position', geometry.attributes.position);
  g.setAttribute('normal', geometry.attributes.normal);
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const L = new Float32Array(p.count), K = new Float32Array(p.count), v = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); d.fromBufferAttribute(n, i);
    L[i] = typeof len === 'function' ? len(v, d) : len;
    K[i] = Math.min(1, Math.max(0, cream(v, d)));
  }
  g.setAttribute('len', new THREE.BufferAttribute(L, 1));
  g.setAttribute('cream', new THREE.BufferAttribute(K, 1));
  g.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => i / (shells - 1)), 1));
  g.instanceCount = shells;
  if (!materials.has(density)) materials.set(density, furMaterial(density));
  const m = new THREE.Mesh(g, materials.get(density));
  m.frustumCulled = false;
  m.receiveShadow = true;
  const shade = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  shade.castShadow = true;
  shade.scale.setScalar(1.18);
  m.add(shade);
  return m;
}

const ball = (x, y, z, w = 40, h = 28) => new THREE.SphereGeometry(1, w, h).scale(x, y, z);
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeDog(shells) {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group();
  root.add(body);

  const torso = fur(ball(0.52, 0.5, 0.74), { shells, len: 0.32, cream: v => ramp(0.05, -0.42, v.y) });
  torso.position.y = 0.98;
  const ruff = fur(ball(0.5, 0.52, 0.44), { shells, len: 0.38, cream: (v, d) => ramp(0.35, 0.95, d.z - d.y * 0.5) });
  ruff.position.set(0, 1.16, 0.5);
  const hips = fur(ball(0.5, 0.46, 0.42), { shells, len: 0.32, cream: (v, d) => ramp(0.3, 0.95, -d.z - d.y * 0.4) });
  hips.position.set(0, 0.98, -0.42);
  body.add(torso, ruff, hips);

  const skull = fur(ball(0.47, 0.42, 0.44), {
    shells, density: 17,
    len: (v, d) => 0.27 - 0.2 * ramp(0.35, 0.8, d.z) * ramp(0.75, 0.1, d.y),
    cream: (v, d) => Math.max(ramp(-0.05, -0.5, d.y), ramp(0.55, 0.8, Math.abs(d.x)) * ramp(-0.2, 0.2, d.z) * 0.6),
  });
  const snout = fur(ball(0.2, 0.15, 0.24, 24, 18), { shells: Math.ceil(shells * 0.6), density: 30, len: 0.05, cream: (v, d) => 0.95 - 0.5 * ramp(0.5, 1, d.y) });
  snout.position.set(0, -0.12, 0.46);
  head.add(skull, snout);

  const black = new THREE.MeshStandardMaterial({ color: '#17111A', roughness: 0.18 });
  const white = new THREE.MeshBasicMaterial({ color: '#fff' });
  const nose = new THREE.Mesh(ball(0.085, 0.065, 0.06, 18, 12), black);
  nose.position.set(0, -0.05, 0.72);
  head.add(nose);
  const lids = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(ball(0.085, 0.09, 0.06, 20, 14), black);
    eye.position.set(s * 0.185, 0.07, 0.475);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), white);
    glint.position.set(0.03, 0.035, 0.05);
    eye.add(glint);
    head.add(eye);
    lids.push(eye);

    const cone = new THREE.ConeGeometry(0.17, 0.36, 24, 6);
    cone.scale(1, 1, 0.55);
    const ear = fur(cone, { shells: Math.ceil(shells * 0.7), density: 22, len: v => 0.1 - 0.04 * ramp(0, 0.18, v.y), cream: (v, d) => 0.7 * ramp(0.4, 0.9, d.z) });
    ear.position.set(s * 0.29, 0.44, 0.02);
    ear.rotation.z = -s * 0.32;
    ear.name = 'ear';
    head.add(ear);
  }
  const tongue = new THREE.Mesh(ball(0.07, 0.025, 0.12, 16, 10), new THREE.MeshStandardMaterial({ color: '#FF7C8B', roughness: 0.5 }));
  tongue.position.set(0, -0.26, 0.6);
  tongue.rotation.x = 0.55;
  head.add(tongue);
  head.position.set(0, 1.72, 0.74);
  body.add(head);

  const plume = fur(ball(0.2, 0.36, 0.26), { shells, len: 0.36, cream: (v, d) => 0.2 + 0.8 * ramp(-0.3, 0.7, -d.z + d.y * 0.4) });
  plume.position.set(0, 0.32, -0.02);
  tail.add(plume);
  tail.position.set(0, 1.32, -0.72);
  tail.rotation.x = 0.3;
  body.add(tail);

  const legs = [];
  const sock = new THREE.MeshLambertMaterial({ color: '#F0C48A' }), upper = new THREE.MeshLambertMaterial({ color: '#D9873A' });
  for (const [x, z] of [[-0.25, 0.48], [0.25, 0.48], [-0.26, -0.5], [0.26, -0.5]]) {
    const leg = new THREE.Group();
    const bone = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 6, 14), upper);
    bone.position.y = -0.28;
    const paw = new THREE.Mesh(ball(0.145, 0.1, 0.18, 16, 12), sock);
    paw.position.set(0, -0.52, 0.05);
    bone.castShadow = paw.castShadow = true;
    leg.add(bone, paw);
    leg.position.set(x, 0.62, z);
    body.add(leg);
    legs.push(leg);
  }

  const ears = head.children.filter(o => o.name === 'ear');
  const pull = new THREE.Vector3(), s = { phase: 0, run: 0, squash: 0, squashV: 0, lie: 0, blink: 2, bark: 0, turn: 0 };

  return {
    root, head, state: s,
    land(power) { s.squashV -= power; },
    bark() { s.bark = 0.32; },
    update(dt, t, { speed, turn, grounded, vy, idle, look }) {
      const k = Math.min(1, dt * 9);
      s.run += (Math.min(1, speed / 9) - s.run) * k;
      s.turn += (THREE.MathUtils.clamp(turn, -4, 4) - s.turn) * k;
      s.lie += ((idle > 9 ? 1 : 0) - s.lie) * Math.min(1, dt * 3);
      s.phase += dt * (7 + speed * 1.35) * (speed > 0.3 ? 1 : 0);
      s.squashV += (-s.squash * 260 - s.squashV * 15) * dt;
      s.squash += s.squashV * dt;
      s.bark = Math.max(0, s.bark - dt);

      const hop = Math.abs(Math.sin(s.phase)) * 0.2 * s.run, breath = Math.sin(t * 2.4) * 0.012;
      root.scale.set(1 - s.squash * 0.5, 1 + s.squash + breath, 1 - s.squash * 0.5);
      body.position.y = (grounded ? hop : 0.05) - s.lie * 0.4;
      body.rotation.x = grounded ? Math.sin(s.phase * 2) * 0.05 * s.run : THREE.MathUtils.clamp(-vy * 0.03, -0.35, 0.35);
      body.rotation.z = -s.turn * 0.05 * s.run;

      legs.forEach((l, i) => {
        const front = i < 2, gait = s.phase + (front ? 0 : Math.PI * 0.8) + (i % 2) * 0.55;
        const swing = grounded ? Math.sin(gait) * 0.85 * s.run : (front ? -0.9 : 0.9);
        l.rotation.x = swing * (1 - s.lie) + s.lie * (front ? -1.35 : -1.15);
        l.position.y = 0.62 + (grounded ? Math.max(0, Math.cos(gait)) * 0.12 * s.run : 0);
      });

      const wag = s.lie > 0.5 ? 3 : 11 + speed;
      tail.rotation.z = Math.sin(t * wag) * (0.32 - s.lie * 0.2);
      tail.rotation.x = 0.3 - s.run * 0.25 + s.lie * 0.3;
      const barkUp = s.bark > 0 ? Math.sin(s.bark / 0.32 * Math.PI) : 0;
      head.rotation.y += ((look ?? Math.sin(t * 0.7) * 0.28 * (1 - s.run)) - head.rotation.y) * Math.min(1, dt * 6);
      head.rotation.x = -barkUp * 0.4 + s.lie * 0.12 + Math.sin(s.phase * 2 + 1) * 0.05 * s.run;
      head.rotation.z = Math.sin(t * 0.43) * 0.1 * (1 - s.run);
      head.position.y = 1.72 - s.lie * 0.16;
      ears.forEach((e, i) => { e.rotation.x = -s.run * 0.35 - (grounded ? 0 : vy * 0.03) + Math.sin(t * 5 + i * 2) * 0.03; });
      tongue.visible = s.run > 0.3 || idle < 5;
      s.blink -= dt;
      if (s.blink < 0) s.blink = 2 + Math.random() * 3;
      const shut = s.blink < 0.12 || s.lie > 0.8 ? 0.12 : 1;
      lids.forEach(e => { e.scale.y = shut; });

      pull.set(-s.turn * 0.12, grounded ? 0 : -vy * 0.05, -s.run * 0.75);
      wind.uPull.value.lerp(pull, k);
      wind.uTime.value = t;
    },
  };
}

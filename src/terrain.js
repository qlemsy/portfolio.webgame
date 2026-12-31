import * as THREE from 'three';

export const HALF_W = 34, HALF_D = 25, CORNER = 7, PATCH = 4;
const ROLL = 3, DRAPE = 15;

const flats = [];
export function flatten(x, z, rx, rz, y, rot = 0) {
  flats.push({ x, z, rx, rz, y, c: Math.cos(rot), s: Math.sin(rot) });
}

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function heightAt(x, z) {
  const puff = 0.42 * Math.pow(Math.abs(Math.sin(Math.PI * x / PATCH) * Math.sin(Math.PI * z / PATCH)), 0.42);
  const waves = 0.5 * Math.sin(x * 0.16 + 0.7) * Math.cos(z * 0.19) + 0.28 * Math.sin(x * 0.29 + z * 0.23);
  const fold = 0.55 * Math.exp(-(((z - 3 - x * 0.35 - 2 * Math.sin(x * 0.2)) / 1.3) ** 2)) * smooth(12, 24, Math.abs(x));
  let y = puff + waves + fold;
  for (const f of flats) {
    const dx = x - f.x, dz = z - f.z;
    const d = Math.max(Math.abs(dx * f.c - dz * f.s) / f.rx, Math.abs(dx * f.s + dz * f.c) / f.rz);
    if (d < 1.5) y += (f.y - y) * (1 - smooth(0.95, 1.5, d));
  }
  return y;
}

function edge(x, z, inset = 0) {
  const w = HALF_W - inset - CORNER, d = HALF_D - inset - CORNER;
  const ox = Math.max(Math.abs(x) - w, 0), oz = Math.max(Math.abs(z) - d, 0);
  const len = Math.hypot(ox, oz) || 1e-6;
  return { over: len - CORNER, nx: Math.sign(x) * ox / len, nz: Math.sign(z) * oz / len };
}

export function clampToBed(p, inset = 1) {
  const e = edge(p.x, p.z, inset);
  if (e.over > 0) { p.x -= e.nx * e.over; p.z -= e.nz * e.over; return true; }
  return false;
}
export const isOnBed = (x, z, inset = 1) => edge(x, z, inset).over <= 0;

export const softness = {
  uDog: { value: new THREE.Vector3(0, 0, 0) },
  uBall: { value: new THREE.Vector3(0, 0, 0) },
  uRipple: { value: new THREE.Vector4(0, 0, 9, 0) },
};

export function makeSoft(material) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, softness);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uDog; uniform vec3 uBall; uniform vec4 uRipple;
        vec3 press(vec2 p, vec3 d, float k){ vec2 v = p - d.xy; float e = d.z * exp(-dot(v, v) * k); return vec3(2.0 * k * v * e, e); }
        vec3 dents(vec2 p){
          vec3 r = press(p, uDog, 0.55) + press(p, uBall, 1.1);
          vec2 v = p - uRipple.xy; float l = length(v) + 1e-3, w = l - uRipple.z * 15.0;
          float a = uRipple.w * exp(-w * w * 0.35) * exp(-uRipple.z * 3.2);
          return r + vec3(0.7 * w * a * v / l * -1.0, -a);
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 dent = position.y > -3.0 ? dents(position.xz) : vec3(0.0);
        objectNormal = normalize(objectNormal - vec3(dent.x, 0.0, dent.y));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y -= dent.z;`);
  };
  return material;
}

export function makeQuilt(map, step) {
  const U = HALF_W + DRAPE, V = HALF_D + DRAPE;
  const nx = Math.round(2 * U / step), nz = Math.round(2 * V / step);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
  let i = 0, j = 0;
  for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) {
    const u = -U + 2 * U * a / nx, v = -V + 2 * V * b / nz;
    const e = edge(u, v);
    let x = u, z = v, y = heightAt(u, v);
    const d = e.over + 1.5;
    if (d > 0) {
      const ang = d / ROLL, quarter = ang < Math.PI / 2;
      let out = quarter ? ROLL * Math.sin(ang) : ROLL;
      const down = quarter ? ROLL * (1 - Math.cos(ang)) : ROLL + (d - ROLL * Math.PI / 2);
      const along = Math.abs(e.nx) > Math.abs(e.nz) ? v : u;
      out += Math.sin(along * 1.15 + Math.sin(along * 0.4)) * 0.75 * smooth(0, 9, down) + down * 0.06;
      x = u - e.nx * d + e.nx * out;
      z = v - e.nz * d + e.nz * out;
      y = y * (1 - smooth(1, 6, down)) - down;
    }
    pos[i++] = x; pos[i++] = y; pos[i++] = z;
    uv[j++] = a / nx; uv[j++] = 1 - b / nz;
  }
  const idx = new Uint32Array(nx * nz * 6);
  let k = 0;
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
    const p = b * (nx + 1) + a, q = p + nx + 1;
    idx[k++] = p; idx[k++] = q; idx[k++] = p + 1;
    idx[k++] = p + 1; idx[k++] = q; idx[k++] = q + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, makeSoft(new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide, shadowSide: THREE.BackSide })));
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

export function makeDecal(map, x, z, w, d, rot) {
  const g = new THREE.PlaneGeometry(w, d, Math.ceil(w * 4), Math.ceil(d * 4));
  const p = g.attributes.position, c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = -p.getY(i);
    const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
    p.setXYZ(i, wx, heightAt(wx, wz) + 0.035, wz);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, makeSoft(new THREE.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  })));
  m.receiveShadow = true;
  return m;
}

export const quiltExtent = { u: HALF_W + DRAPE, v: HALF_D + DRAPE };

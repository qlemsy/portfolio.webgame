import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { glyphs } from './glyphs.js';
import * as T from './textures.js';
import { flatten, heightAt, makeQuilt, makeDecal, isOnBed, HALF_W, HALF_D } from './terrain.js';

const { C } = T;
const STEP_UP = 1.2;
const std = (color, roughness = 0.6, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const cast = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

export function createWorld(cfg, projects, { lite }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.coral);
  scene.fog = new THREE.Fog(C.coral, 48, 100);

  const solids = [], stations = [], updates = [];
  const solid = (x, z, hw, hd, rot, top, extra) => {
    const s = { x, z, hw, hd, c: Math.cos(rot), s: Math.sin(rot), top, ...extra };
    solids.push(s);
    return s;
  };
  const toLocal = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; };
  const local = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];

  const LAPTOP = { x: -14, z: -13, rot: 0.16, y: 0.75 }, NOTE = { x: 0, z: 16, rot: 0, y: 0.7 }, PHONE = { x: 17, z: -14, rot: -0.12 };
  flatten(LAPTOP.x, LAPTOP.z, 8, 5.6, LAPTOP.y, LAPTOP.rot);
  flatten(NOTE.x, NOTE.z, 6.2, 4.2, NOTE.y);

  const words = [['Projects', -17.5, 11.3, 1.9, 0.03], ['Contacts', 18, 11.6, 1.9, 0], ['About', 0, 10.9, 1.5, 0], ['Laptop', -17.5, -5, 1.6, 0.16], ['Telegram', 16.5, -6, 1.9, -0.05]];
  scene.add(makeQuilt(T.quiltTexture(lite ? 2048 : 4096, [
    [[-5, 6], [-9, 6.5], [-13, 11.2]],
    [[5, 6], [9, 6], [13, 10.5]],
    [[0, 8], [0.4, 9], [0, 10.4]],
    [[-6, 4], [-14, 2], [-13, -5]],
    [[6, 4], [14, 2], [16, -7.5]],
  ], words), lite ? 0.36 : 0.24));
  for (const [text, x, z, h, rot] of words) {
    const e = T.embroidery(text);
    scene.add(makeDecal(e.map, x, z, h * e.ratio, h, rot));
  }

  /* Room */
  const floor = mesh(new THREE.PlaneGeometry(400, 400), std('#F58D7B', 1));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -13;
  scene.add(floor);
  const board = new THREE.Shape();
  board.moveTo(-39, -13); board.lineTo(-39, 8); board.quadraticCurveTo(-39, 13, -34, 13);
  board.lineTo(34, 13); board.quadraticCurveTo(39, 13, 39, 8); board.lineTo(39, -13);
  const headboard = mesh(new THREE.ExtrudeGeometry(board, { depth: 1.6, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 5 }), std(C.sun, 0.55));
  headboard.position.z = -32;
  scene.add(headboard);

  const pillow = (w, h, t, map, color) => {
    const parts = [1, -1].map(side => {
      const g = new THREE.PlaneGeometry(2, 2, 44, 32), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = p.getY(i);
        const e = Math.max(0, (1 - u * u) * (1 - v * v));
        const wrinkle = Math.sin(u * 9 + v * 4) * 0.04 * e;
        p.setXYZ(i, side * u * w / 2 * (1 - 0.1 * (1 - v * v)), v * h / 2 * (1 - 0.12 * (1 - u * u)), side * (Math.pow(e, 0.42) * t / 2 + wrinkle));
      }
      g.computeVertexNormals();
      return g;
    });
    return mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ map, color: color ?? '#fff', roughness: 0.95 }));
  };
  const striped = T.pillowTexture(C.white, '#FFC9BE'), blue = T.pillowTexture(C.pale, C.white);
  for (const [x, z, w, h, t, map, rx, rz] of [[-28.5, -21, 12, 9, 5, striped, -0.6, 0.12], [1.5, -21.5, 15, 9.5, 5.5, blue, -0.55, -0.05], [28.5, -20.5, 11, 9, 5, striped, -0.6, -0.15]]) {
    const p = pillow(w, h, t, map);
    p.position.set(x, heightAt(x, z) + 2.9, z); p.rotation.set(rx, 0, rz);
    scene.add(p);
    solid(x, z + 0.4, w * 0.44, 3.1, 0, 5);
  }

  /* Name */
  const letters = [];
  {
    const size = 5.6, chars = [...cfg.name.toUpperCase()].filter(c => glyphs[c]);
    const total = chars.reduce((s, c) => s + glyphs[c].w * size, 0), cloth = std(C.white, 0.9);
    let x = -total / 2;
    for (const c of chars) {
      const path = new THREE.ShapePath();
      for (const [op, ...a] of glyphs[c].d) {
        const v = a.map(n => n * size);
        if (op === 'M') path.moveTo(...v); else if (op === 'L') path.lineTo(...v); else if (op === 'Q') path.quadraticCurveTo(...v); else path.bezierCurveTo(...v);
      }
      const g = new THREE.ExtrudeGeometry(path.toShapes(), { depth: 0.7, curveSegments: 10, bevelSize: 0.34, bevelOffset: -0.24, bevelThickness: 0.5, bevelSegments: 9 });
      const w = glyphs[c].w * size;
      g.translate(-w / 2, 0.1, -0.35);
      const m = mesh(g, cloth), pivot = new THREE.Group();
      pivot.add(m);
      const z = -3 + Math.abs(x + w / 2) * 0.05, cx = x + w / 2;
      pivot.position.set(cx, heightAt(cx, z) - 0.25, z);
      pivot.rotation.y = -cx * 0.012;
      scene.add(pivot);
      const L = { pivot, tilt: -0.08, tv: 0, roll: 0, rv: 0, duck: 1, x: cx, z, w };
      L.solid = solid(cx, z, w / 2 - 0.15, 0.75, 0, 4.4, { hit(vx, vz) { L.tv += vz * 0.32; L.rv -= vx * 0.2; } });
      letters.push(L);
      x += w;
    }
  }
  updates.push((dt, t, dog) => {
    for (const L of letters) {
      L.tv += (-(L.tilt + 0.08) * 90 - L.tv * 6) * dt; L.tilt += L.tv * dt;
      L.rv += (-L.roll * 90 - L.rv * 6) * dt; L.roll += L.rv * dt;
      const hidden = dog.z < L.z && dog.z > L.z - 8.5 && Math.abs(dog.x - L.x) < L.w * 0.5 + 2.2;
      L.duck += ((hidden ? 0.24 : 1) - L.duck) * Math.min(1, dt * 7);
      L.pivot.rotation.x = THREE.MathUtils.clamp(L.tilt, -0.6, 0.6);
      L.pivot.rotation.z = THREE.MathUtils.clamp(L.roll, -0.4, 0.4);
      L.pivot.scale.set(1 + (1 - L.duck) * 0.08, L.duck, 1 + (1 - L.duck) * 0.5);
    }
  });

  /* Laptop */
  const laptop = { found: 0, typed: '', x: LAPTOP.x, z: LAPTOP.z, visited: false };
  {
    const { x, z, rot, y } = LAPTOP, g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rot;
    const shell = std('#C9D2F2', 0.35, { metalness: 0.25 });
    const base = mesh(new RoundedBoxGeometry(15.4, 0.7, 10.4, 5, 0.32), shell);
    base.position.y = 0.3;
    const well = mesh(new RoundedBoxGeometry(14.5, 0.1, 5.5, 2, 0.05), std('#8E9BD0', 0.6));
    well.position.set(0, 0.63, -1.95);
    const pad = mesh(new RoundedBoxGeometry(5, 0.08, 3, 2, 0.04), std('#B4BFE8', 0.4));
    pad.position.set(0, 0.65, 3.05);
    g.add(base, well, pad);

    const screenEl = document.createElement('canvas');
    screenEl.width = 1152; screenEl.height = 720;
    const ctx = screenEl.getContext('2d'), map = T.texture(screenEl);
    const lid = new THREE.Group();
    const back = mesh(new RoundedBoxGeometry(15.4, 9.9, 0.42, 5, 0.2), shell);
    back.position.set(0, 4.95, -0.21);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 9.125), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    glass.position.set(0, 4.98, 0.02);
    lid.add(back, glass);
    lid.position.set(0, 0.55, -5.05); lid.rotation.x = -0.3;
    g.add(lid);
    scene.add(g);
    laptop.redraw = () => { T.drawScreen(ctx, laptop.found, laptop.typed); map.needsUpdate = true; };
    laptop.redraw();

    const rows = ['`1234567890-=~', '\\qwertyuiop[]|', '^asdfghjkl;\'@#', '*zxcvbnm,./?!&'], chars = [...new Set(rows.join(''))];
    const keyGeo = new RoundedBoxGeometry(0.88, 0.34, 0.88, 3, 0.09), kp = keyGeo.attributes.position, kn = keyGeo.attributes.normal, kuv = keyGeo.attributes.uv;
    for (let i = 0; i < kp.count; i++) kn.getY(i) > 0.9 ? kuv.setXY(i, kp.getX(i) / 0.88 + 0.5, 0.5 - kp.getZ(i) / 0.88) : kuv.setXY(i, 0.04, 0.04);
    const keys = rows.flatMap((r, b) => [...r].map((c, a) => ({ c, x: a - 6.5, z: b - 4.15, w: 1, p: 0, down: false })));
    const cell = new Float32Array(keys.length * 2);
    keys.forEach((k, i) => { const n = chars.indexOf(k.c); cell[i * 2] = n % 8 / 8; cell[i * 2 + 1] = 1 - (Math.floor(n / 8) + 1) / 8; });
    keyGeo.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
    const keyMat = std(C.white, 0.5, { map: T.legendAtlas(chars) });
    keyMat.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv / 8.0 + cell;'); };
    const inst = new THREE.InstancedMesh(keyGeo, keyMat, keys.length);
    inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
    const wide = [[-6.5, 1], [-5.5, 1], [-4.5, 1], [0, 8, ' '], [4.5, 1], [5.5, 1], [6.5, 1]].map(([kx, w, c]) => {
      const m = mesh(new RoundedBoxGeometry(w - 0.12, 0.34, 0.88, 3, 0.09), std(c ? C.sun : '#DDE5FF', 0.5));
      m.position.set(kx, 0.82, -0.15); g.add(m);
      return { c: c ?? '', x: kx, z: -0.15, w, p: 0, down: false, m };
    });
    const all = [...keys, ...wide], M = new THREE.Matrix4();
    const deck = solid(x, z, 7.7, 5.2, rot, y + 0.98, { hard: true });
    const [hx, hz] = local(x, z, rot, 0, -5.9);
    solid(hx, hz, 7.7, 0.9, rot, y + 10);
    updates.push((dt, t, dog, on) => {
      const [lx, lz] = toLocal(deck, dog.x, dog.z), near = Math.abs(lx) < 9 && Math.abs(lz) < 7;
      laptop.near = near;
      if (!near && !laptop.busy) return;
      laptop.busy = false;
      all.forEach((k, i) => {
        const down = near && dog.grounded && Math.abs(lx - k.x) < k.w / 2 + 0.12 && Math.abs(lz - k.z) < 0.62;
        if (down && !k.down) {
          on.key();
          if (k.c) { laptop.typed = (laptop.typed + k.c).slice(-60); laptop.redraw(); }
        }
        k.down = down;
        k.p += ((down ? 1 : 0) - k.p) * Math.min(1, dt * 22);
        if (k.p > 0.01) laptop.busy = true;
        const ky = 0.82 - k.p * 0.17;
        if (k.m) k.m.position.y = ky; else inst.setMatrixAt(i, M.makeTranslation(k.x, ky, k.z));
      });
      inst.instanceMatrix.needsUpdate = true;
    });
    keys.forEach((k, i) => inst.setMatrixAt(i, M.makeTranslation(k.x, 0.82, k.z)));
    stations.push({ id: 'laptop', x: x + 0.3, z: z + 0.4, r: 0, box: new THREE.Box3(new THREE.Vector3(x - 7, 0, z - 7), new THREE.Vector3(x + 7, 10, z - 4)), walkOnly: true });
  }

  /* Phone */
  {
    const { x, z, rot } = PHONE, y = heightAt(x, z), g = new THREE.Group();
    g.position.set(x, y - 0.2, z); g.rotation.y = rot;
    const tilt = new THREE.Group(); tilt.rotation.x = -0.3;
    const body = mesh(new RoundedBoxGeometry(6, 11.6, 0.8, 8, 0.38), std(C.ink, 0.35));
    body.position.y = 5.8;
    const rr = new THREE.Shape(), w = 2.72, h = 5.44, r = 0.55;
    rr.moveTo(-w + r, -h); rr.lineTo(w - r, -h); rr.quadraticCurveTo(w, -h, w, -h + r); rr.lineTo(w, h - r); rr.quadraticCurveTo(w, h, w - r, h);
    rr.lineTo(-w + r, h); rr.quadraticCurveTo(-w, h, -w, h - r); rr.lineTo(-w, -h + r); rr.quadraticCurveTo(-w, -h, -w + r, -h);
    const sg = new THREE.ShapeGeometry(rr, 10), sp = sg.attributes.position, su = sg.attributes.uv;
    for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i) / w / 2 + 0.5, sp.getY(i) / h / 2 + 0.5);
    const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: T.phoneScreen(cfg.name, '@' + cfg.telegram), toneMapped: false }));
    screen.position.set(0, 5.8, 0.41);
    tilt.add(body, screen); g.add(tilt); scene.add(g);
    const p = pillow(10, 8, 4.5, null, C.coral);
    p.position.set(x + 0.4, y + 3, z - 4.6); p.rotation.set(-0.5, 0, 0.1);
    scene.add(p);
    solid(x, z - 0.6, 3.1, 1.3, rot, 11);
    solid(x + 0.4, z - 4.6, 4.4, 2.8, 0, 6);
    stations.push({ id: 'telegram', x: x + 3, z: z + 2.6, r: 5, cx: x, cz: z, label: 'Message ' + cfg.name, cam: [0, 7, 19], aim: [0, 5.4, 0], box: new THREE.Box3(new THREE.Vector3(x - 3.2, 0, z - 3), new THREE.Vector3(x + 3.2, 11.5, z + 0.8)) });

    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 1.5, -1.1, 0.12, -1, -0.12, 0, -1, 0, 0, 1.5, 0.12, 0, -1, 1.1, 0.12, -1,
      0, 0, 1.5, -0.12, 0, -1, 0, -0.45, -0.95, 0, 0, 1.5, 0, -0.45, -0.95, 0.12, 0, -1,
    ], 3));
    pg.computeVertexNormals();
    const plane = mesh(pg, new THREE.MeshStandardMaterial({ color: C.white, roughness: 0.8, side: THREE.DoubleSide, emissive: C.pale, emissiveIntensity: 0.25 }));
    scene.add(plane);
    const next = new THREE.Vector3(), path = t => next.set(x + Math.sin(t) * 7, y + 9.5 + Math.sin(t * 2.3) * 1.6, z + 0.5 + Math.cos(t) * 5.5);
    updates.push((dt, t) => {
      plane.position.copy(path(t * 0.75));
      plane.lookAt(path(t * 0.75 + 0.12));
      plane.rotateZ(-0.45);
    });
  }

  /* Boxes */
  {
    const spots = [[-12, 7, 0.12], [-18.5, 5.6, -0.06], [-25.2, 6.6, 0.18], [-13, 16, -0.1], [-19, 16.5, 0.08], [-26, 15, 0.2]];
    const card = std('#D9A066', 0.95), inner = std('#B97F47', 1), toys = [
      new THREE.TorusKnotGeometry(0.55, 0.2, 90, 14), new THREE.IcosahedronGeometry(0.85), new THREE.TorusGeometry(0.62, 0.26, 18, 40),
      new RoundedBoxGeometry(1.2, 1.2, 1.2, 4, 0.2), new THREE.ConeGeometry(0.75, 1.3, 5), new THREE.OctahedronGeometry(0.95)];
    projects.slice(0, spots.length).forEach((p, i) => {
      const [x, z, rot] = spots[i], y = heightAt(x, z) - 0.1, g = new THREE.Group(), S = 3.6, H = 2.7, t = 0.12;
      g.position.set(x, y, z); g.rotation.y = rot;
      const wall = (w, h, d, px, py, pz, m = card) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); g.add(o); return o; };
      wall(S, t, S, 0, 0.1, 0, inner);
      wall(S, H, t, 0, H / 2, S / 2); wall(S, H, t, 0, H / 2, -S / 2);
      wall(t, H, S, S / 2, H / 2, 0); wall(t, H, S, -S / 2, H / 2, 0);
      const flaps = [[S / 2, 0, Math.PI / 2], [0, -S / 2, Math.PI], [-S / 2, 0, -Math.PI / 2]].map(([fx, fz, fr]) => {
        const hinge = new THREE.Group(), f = mesh(new THREE.BoxGeometry(S - 0.1, t * 0.8, 1.5), card);
        f.position.z = 0.75; hinge.add(f); hinge.position.set(fx, H, fz); hinge.rotation.order = 'YXZ'; hinge.rotation.y = fr;
        g.add(hinge); return hinge;
      });
      const label = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 1.906), std(C.white, 0.7, { map: T.boxLabel(p) }));
      label.position.set(0, H / 2 - 0.12, S / 2 + t / 2 + 0.012); label.receiveShadow = true; g.add(label);
      const toy = mesh(toys[i], std([C.sun, C.coral, C.white, C.sky, C.red, C.pale][i], 0.35, { flatShading: [1, 4, 5].includes(i) }));
      g.add(toy); scene.add(g);
      solid(x, z, S / 2, S / 2, rot, y + H, { hit(vx, vz) { st.shake = 1; } });
      const st = { id: 'project-' + i, project: p, x: x + 2.1, z: z + 3.1, r: 3.6, cx: x, cz: z, label: p.name, cam: [0, 6.5, 13.5], aim: [0, 1.7, 0], shake: 0, near: 0,
        box: new THREE.Box3(new THREE.Vector3(x - 2, 0, z - 2), new THREE.Vector3(x + 2, 3.8, z + 2)) };
      stations.push(st);
      updates.push((dt, tm, dog, on, active) => {
        st.near += ((active === st ? 1 : 0) - st.near) * Math.min(1, dt * 6);
        st.shake = Math.max(0, st.shake - dt * 2.5);
        g.rotation.z = Math.sin(tm * 38) * 0.035 * st.shake;
        flaps.forEach((f, k) => { f.rotation.x = 0.62 + (k % 2) * 0.16 - st.near * 0.35 + Math.sin(tm * 1.6 + k + i) * 0.03 + st.shake * 0.25; });
        toy.position.y = 1.9 + st.near * 2 + Math.sin(tm * 2 + i) * 0.14;
        toy.rotation.y = tm * (0.5 + st.near); toy.rotation.x = 0.3;
      });
    });
  }

  /* Collar and tags */
  {
    const cx = 18, cz = 14, R = 10.6, span = 1.28, n = 84, h = 1.7, th = 0.22;
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = -span + 2 * span * i / n;
      for (const [r, y] of [[R - th, 0], [R - th, h], [R + th, h], [R + th, 0]]) {
        const x = cx + Math.sin(a) * r, z = cz - Math.cos(a) * r;
        pos.push(x, heightAt(cx + Math.sin(a) * R, cz - Math.cos(a) * R) - 0.15 + y, z);
      }
      if (i < n) for (let k = 0; k < 3; k++) { const p = i * 4 + k; idx.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    scene.add(mesh(flat, std(C.red, 0.55, { side: THREE.DoubleSide })));
    const stud = new THREE.SphereGeometry(0.24, 14, 10), gold = std(C.sun, 0.25, { metalness: 0.35 });
    for (let i = 0; i < 17; i++) {
      const a = -span * 0.94 + 2 * span * 0.94 * i / 16, s = mesh(stud, gold), x = cx + Math.sin(a) * R, z = cz - Math.cos(a) * R;
      s.position.set(cx + Math.sin(a) * (R - th), heightAt(x, z) + 0.7, cz - Math.cos(a) * (R - th)); s.scale.set(1, 1, 0.7); s.rotation.y = -a; scene.add(s);
      solid(x, z, 0.72, 0.3, -a, heightAt(x, z) + h - 0.1);
    }
    for (const s of [-1, 1]) {
      const a = s * (span + 0.03), b = mesh(new THREE.TorusGeometry(0.95, 0.2, 14, 4), gold), x = cx + Math.sin(a) * R, z = cz - Math.cos(a) * R;
      b.position.set(x, heightAt(x, z) + 0.75, z); b.rotation.set(0, -a, 0); b.rotateZ(Math.PI / 4); scene.add(b);
    }

    const tags = cfg.links.filter(l => l.color), profile = [];
    for (const [x, y] of [[0, 0.16], [1.42, 0.16], [1.55, 0.1], [1.6, 0], [1.55, -0.1], [1.42, -0.16], [0, -0.16]]) profile.push(new THREE.Vector2(x, y));
    const disc = new THREE.LatheGeometry(profile, 56).rotateX(Math.PI / 2), ring = new THREE.TorusGeometry(0.42, 0.09, 12, 30);
    tags.forEach((link, i) => {
      const a = (i - (tags.length - 1) / 2) * 0.46, x = cx + Math.sin(a) * 8.1, z = cz - Math.cos(a) * 8.1 + 0.3, y = heightAt(x, z), g = new THREE.Group();
      const m = mesh(disc, std(link.color, 0.35, { metalness: 0.1 })), r = mesh(ring, gold);
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.42, 48), std(C.white, 0.4, { map: T.tagFace(link) }));
      face.position.z = 0.165; face.receiveShadow = true;
      const swing = new THREE.Group(); swing.add(m, face); r.position.y = 1.85; r.rotation.y = 0.9; swing.add(r);
      swing.position.y = 1.5; swing.rotation.x = -0.26; g.add(swing);
      g.position.set(x, y, z); g.rotation.y = -a * 0.45; scene.add(g);
      const st = { id: 'link-' + link.id, link, x: x + 1.3, z: z + 2.1, r: 2.4, cx: x, cz: z, label: 'Open ' + link.label, cam: [0, 5.5, 11.5], aim: [0, 1.6, 0], spin: 0, sv: 0,
        box: new THREE.Box3(new THREE.Vector3(x - 1.5, 0, z - 0.8), new THREE.Vector3(x + 1.5, y + 3.5, z + 0.5)) };
      solid(x, z, 1.35, 0.35, -a * 0.45, y + 3.2, { hit(vx, vz) { st.sv += (vx || vz) * 0.9; } });
      stations.push(st);
      updates.push((dt, t, dog, on, active) => {
        const near = active === st;
        st.sv += (-st.spin * 30 - st.sv * 2.4) * dt; st.spin += st.sv * dt;
        swing.rotation.y = st.spin + Math.sin(t * 1.3 + i) * 0.05;
        swing.position.y += ((near ? 1.85 : 1.5) - swing.position.y) * Math.min(1, dt * 8);
      });
    });
  }

  /* Notebook */
  {
    const { x, z, y } = NOTE, g = new THREE.Group();
    g.position.set(x, y, z);
    const cover = mesh(new RoundedBoxGeometry(12.4, 0.3, 8.4, 4, 0.14), std(C.coral, 0.6)), paper = mesh(new RoundedBoxGeometry(11.9, 0.3, 7.95, 3, 0.1), std(C.white, 0.9));
    cover.position.y = 0.12; paper.position.y = 0.36;
    const page = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 7.867), std(C.white, 0.9, { map: T.notePages(cfg) }));
    page.rotation.x = -Math.PI / 2; page.position.y = 0.516; page.receiveShadow = true;
    g.add(cover, paper, page);
    const wire = new THREE.TorusGeometry(0.32, 0.06, 8, 20), steel = std('#8E9BD0', 0.3, { metalness: 0.3 });
    for (let i = 0; i < 13; i++) { const w = mesh(wire, steel); w.position.set(0, 0.5, -3.6 + i * 0.6); w.rotation.y = 0.1; g.add(w); }
    const pencil = new THREE.Group(), wood = mesh(new THREE.CylinderGeometry(0.24, 0.24, 6, 6), std(C.sun, 0.5)), tip = mesh(new THREE.ConeGeometry(0.24, 0.7, 6), std('#FFE2B4', 0.8)), rub = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.5, 16), std(C.coral, 0.7));
    tip.position.y = 3.35; rub.position.y = -3.2; pencil.add(wood, tip, rub);
    pencil.rotation.set(Math.PI / 2, 0, 0.35); pencil.position.set(7.6, 0.35, 0.3); g.add(pencil);
    scene.add(g);
    solid(x, z, 6.2, 4.2, 0, y + 0.52, { hard: true });
    stations.push({ id: 'about', x: x + 3.4, z: z + 2.4, cx: x, cz: z, r: 5.6, label: 'About ' + cfg.name, cam: [0, 13, 9], aim: [0, 0, 0.2], box: new THREE.Box3(new THREE.Vector3(x - 6, 0, z - 4), new THREE.Vector3(x + 6, 1.4, z + 4)) });
  }

  const groundAt = (x, z, y = 99) => {
    let top = heightAt(x, z), hard = false;
    for (const s of solids) {
      if (s.top <= top || s.top > y + STEP_UP) continue;
      const [lx, lz] = toLocal(s, x, z);
      if (Math.abs(lx) < s.hw + 0.12 && Math.abs(lz) < s.hd + 0.12) { top = s.top; hard = true; }
    }
    return { y: top, hard };
  };
  const collide = (p, r, vel) => {
    for (const s of solids) {
      if (s.top <= p.y + STEP_UP) continue;
      const [lx, lz] = toLocal(s, p.x, p.z), ox = s.hw + r - Math.abs(lx), oz = s.hd + r - Math.abs(lz);
      if (ox <= 0 || oz <= 0) continue;
      let px = 0, pz = 0;
      if (ox < oz) px = Math.sign(lx) * ox; else pz = Math.sign(lz) * oz;
      const wx = px * s.c + pz * s.s, wz = -px * s.s + pz * s.c;
      p.x += wx; p.z += wz;
      const l = Math.hypot(wx, wz) || 1, vn = (vel.x * wx + vel.z * wz) / l;
      if (vn < 0) {
        if (vn < -4 && s.hit) { s.hit(vel.x, vel.z); vel.bumped = true; }
        vel.x -= vn * wx / l; vel.z -= vn * wz / l;
      }
    }
  };

  /* Cookies */
  const cookies = [];
  {
    const parts = [], tint = (g, c) => {
      const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    const prof = [[0, 0.14], [0.45, 0.16], [0.68, 0.1], [0.78, 0], [0.68, -0.1], [0, -0.12]].map(p => new THREE.Vector2(...p));
    const dough = new THREE.LatheGeometry(prof, 28), dp = dough.attributes.position;
    for (let i = 0; i < dp.count; i++) { const a = Math.atan2(dp.getZ(i), dp.getX(i)), k = 1 + 0.045 * Math.sin(a * 5) + 0.03 * Math.sin(a * 3 + 1); dp.setX(i, dp.getX(i) * k); dp.setZ(i, dp.getZ(i) * k); }
    dough.computeVertexNormals();
    parts.push(tint(dough, '#E5A25C'));
    for (const [x, z, r] of [[0.1, 0.08, 0.13], [-0.32, 0.2, 0.12], [0.38, -0.2, 0.12], [-0.12, -0.36, 0.13], [0.2, 0.46, 0.1], [-0.5, -0.12, 0.09]])
      for (const s of [1, -1]) parts.push(tint(new THREE.SphereGeometry(r, 10, 8).scale(1, 0.7, 1).translate(x, s * 0.14, z * s), '#4A2616'));
    const geo = mergeGeometries(parts).rotateX(Math.PI / 2), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    for (const [x, z] of [[-9, 0.8], [7.5, 6.5], [12.5, 1.5], [-20, -3], [-12, -13.5], [26, -8], [8.5, -13], [-31, 1], [-22.5, 11.5], [-3.4, 18.4], [18, 9.4], [1.5, -10]]) {
      const m = mesh(geo, mat), y = groundAt(x, z).y + 1.25;
      m.position.set(x, y, z); m.scale.setScalar(1.05); scene.add(m);
      cookies.push({ m, x, z, y, got: 0, seed: x + z });
    }
  }
  updates.push((dt, t, dog, on) => {
    for (const c of cookies) {
      if (c.got) {
        if (c.got < 1) { c.got = Math.min(1, c.got + dt * 3.2); c.m.position.y = c.y + c.got * 2.4; c.m.scale.setScalar(1.05 * (1 - c.got ** 3)); c.m.rotation.y += dt * 22; if (c.got >= 1) c.m.visible = false; }
        continue;
      }
      c.m.rotation.y = t * 1.5 + c.seed; c.m.position.y = c.y + Math.sin(t * 2.2 + c.seed) * 0.16;
      if (Math.hypot(dog.x - c.x, dog.z - c.z) < 1.5 && Math.abs(dog.y + 1 - c.y) < 2) { c.got = 0.01; on.cookie(c); }
    }
  });

  /* Tennis ball */
  const ball = { p: new THREE.Vector3(9, 6, 9.5), v: new THREE.Vector3(), r: 0.85, gone: 0 };
  {
    const m = mesh(new THREE.SphereGeometry(ball.r, 36, 24), std(C.white, 0.95, { map: T.ballTexture() })), axis = new THREE.Vector3(), q = new THREE.Quaternion();
    ball.p.y = heightAt(9, 9.5) + ball.r;
    scene.add(m);
    updates.push((dt, t, dog, on) => {
      const { p, v, r } = ball;
      const dx = p.x - dog.x, dz = p.z - dog.z, d = Math.hypot(dx, dz) || 1;
      if (d < r + 0.8 && Math.abs(dog.y + 0.8 - p.y) < 1.6) {
        const push = Math.max(5, Math.hypot(dog.vx, dog.vz) * 1.55);
        v.x = dx / d * push; v.z = dz / d * push; v.y = 3.2;
        p.x = dog.x + dx / d * (r + 0.82); p.z = dog.z + dz / d * (r + 0.82);
        if (!ball.cool) on.bump();
        ball.cool = 0.3;
      }
      ball.cool = Math.max(0, (ball.cool ?? 0) - dt);
      v.y -= 26 * dt;
      const e = 0.4, hx = heightAt(p.x + e, p.z) - heightAt(p.x - e, p.z), hz = heightAt(p.x, p.z + e) - heightAt(p.x, p.z - e);
      const inside = isOnBed(p.x, p.z, -1.5), g = inside ? groundAt(p.x, p.z, p.y - r).y + r : -13 + r;
      if (p.y <= g + 0.04) {
        if (inside) { v.x -= hx * 5 * dt; v.z -= hz * 5 * dt; }
        const f = Math.exp(-dt * 0.95); v.x *= f; v.z *= f;
      }
      p.addScaledVector(v, dt);
      if (p.y < g) { p.y = g; v.y = v.y < -3 ? -v.y * 0.5 : 0; }
      if (inside) { p.y -= r; collide(p, r * 0.9, v); p.y += r; }
      if (!isOnBed(p.x, p.z, -1.5)) { ball.gone += dt; if (ball.gone > 2.6) { ball.gone = 0; p.set(6, 12, 9); v.set(0, 0, 0); } }
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0.02) m.quaternion.premultiply(q.setFromAxisAngle(axis.set(v.z / sp, 0, -v.x / sp), sp * dt / r));
      m.position.copy(p);
    });
  }

  /* Light */
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#8494F0', 1.7));
  const sun = new THREE.DirectionalLight('#FFF7EC', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -20, near: 1, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5;
  const fill = new THREE.DirectionalLight('#FFFFFF', 1.0);
  fill.position.set(4, 9, 30);
  scene.add(sun, sun.target, fill);

  /* Crumbs, feathers, confetti */
  const N = 220, bits = Array.from({ length: N }, () => ({ life: 0 })), flake = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.55), std('#fff', 0.8), N);
  flake.frustumCulled = false; flake.castShadow = true;
  let cursor = 0;
  const dummy = new THREE.Object3D(), tone = new THREE.Color();
  const burst = (x, y, z, count, colors, { size = 0.16, up = 6, spread = 4, float = 1, life = 1.2 } = {}) => {
    for (let i = 0; i < count; i++) {
      const b = bits[cursor], a = Math.random() * 6.28, s = Math.random() * spread;
      Object.assign(b, { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.4 + Math.random() * 0.6), life: life * (0.6 + Math.random() * 0.4), size: size * (0.6 + Math.random() * 0.8), float, spin: Math.random() * 9 });
      flake.setColorAt(cursor, tone.set(colors[i % colors.length]));
      cursor = (cursor + 1) % N;
    }
    flake.instanceColor.needsUpdate = true;
  };
  for (let i = 0; i < N; i++) { flake.setColorAt(i, tone.set('#fff')); flake.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); }
  scene.add(flake);
  updates.push((dt, t) => {
    bits.forEach((b, i) => {
      if (b.life <= 0) { flake.setMatrixAt(i, dummy.matrix.makeScale(0, 0, 0)); return; }
      b.life -= dt;
      b.vy -= 18 * b.float * dt; if (b.vy < -2.2 / b.float ** 0.1 && b.float < 0.6) b.vy = -2.2;
      const drag = Math.exp(-dt * 1.6); b.vx *= drag; b.vz *= drag;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const g = heightAt(b.x, b.z) + 0.05; if (b.y < g && isOnBed(b.x, b.z)) { b.y = g; b.vx *= 0.8; b.vz *= 0.8; }
      dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(t * b.spin, b.spin, t * b.spin * 0.6);
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 4)); dummy.updateMatrix(); flake.setMatrixAt(i, dummy.matrix);
    });
    flake.instanceMatrix.needsUpdate = true;
  });

  /* Walkable grid for click-to-run */
  const GW = HALF_W * 2, GD = HALF_D * 2, blocked = new Uint8Array(GW * GD);
  for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) {
    const x = i - HALF_W + 0.5, z = j - HALF_D + 0.5, h = heightAt(x, z);
    blocked[j * GW + i] = !isOnBed(x, z, 1) || solids.some(s => { if (s.hard || s.top < h + STEP_UP) return false; const [a, b] = toLocal(s, x, z); return Math.abs(a) < s.hw + 1 && Math.abs(b) < s.hd + 1; });
  }
  const cellAt = (x, z) => [Math.min(GW - 1, Math.max(0, Math.floor(x + HALF_W))), Math.min(GD - 1, Math.max(0, Math.floor(z + HALF_D)))];
  const free = (x, z) => { const [i, j] = cellAt(x, z); return !blocked[j * GW + i]; };
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); for (let i = 1; i < n; i++) if (!free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  const nearest = (x, z) => {
    if (free(x, z)) return cellAt(x, z);
    let best = null, bd = 1e9;
    for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) if (!blocked[j * GW + i]) { const d = (i + 0.5 - HALF_W - x) ** 2 + (j + 0.5 - HALF_D - z) ** 2; if (d < bd) { bd = d; best = [i, j]; } }
    return best;
  };
  const route = (fx, fz, tx, tz) => {
    const [si, sj] = nearest(fx, fz), [ti, tj] = nearest(tx, tz), start = sj * GW + si, goal = tj * GW + ti;
    const end = free(tx, tz) ? [tx, tz] : [ti + 0.5 - HALF_W, tj + 0.5 - HALF_D];
    const cost = new Float32Array(GW * GD).fill(Infinity), from = new Int32Array(GW * GD).fill(-1), open = [start];
    const guess = k => Math.hypot(k % GW - ti, Math.floor(k / GW) - tj);
    cost[start] = 0;
    while (open.length) {
      let b = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] + guess(open[i]) < cost[open[b]] + guess(open[b])) b = i;
      const k = open.splice(b, 1)[0]; if (k === goal) break;
      const i = k % GW, j = Math.floor(k / GW);
      for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) {
        const x = i + a, z = j + c, n = z * GW + x;
        if (!(a || c) || x < 0 || z < 0 || x >= GW || z >= GD || blocked[n] || (a && c && (blocked[j * GW + x] || blocked[z * GW + i]))) continue;
        const v = cost[k] + Math.hypot(a, c); if (v < cost[n] - 1e-4) { if (cost[n] === Infinity) open.push(n); cost[n] = v; from[n] = k; }
      }
    }
    if (from[goal] < 0) return [end];
    const pts = [end]; for (let k = from[goal]; k !== start && k >= 0; k = from[k]) pts.unshift([k % GW + 0.5 - HALF_W, Math.floor(k / GW) + 0.5 - HALF_D]);
    const out = []; let at = [fx, fz], i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !clear(at, pts[j])) j--; out.push(pts[j]); at = pts[j]; i = j + 1; }
    return out;
  };

  return { scene, sun, stations, cookies, laptop, letters, groundAt, collide, route, burst, update: (...a) => updates.forEach(u => u(...a)) };
}

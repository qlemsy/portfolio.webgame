import * as THREE from 'three';
import { config as cfg } from '../config.js';
import { createWorld } from './world.js';
import { makeDog } from './dog.js';
import { clampToBed, softness } from './terrain.js';
import { play, unlock, setSound } from './sound.js';
import { loadProjects } from './github.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const coarse = matchMedia('(pointer:coarse)').matches;

async function start() {
  if (location.protocol === 'file:') return;
  $('intro').querySelector('h1').textContent = `${cfg.name}, ${cfg.role.toLowerCase()}`;
  $('lead').textContent = cfg.intro;

  const [projects] = await Promise.all([
    loadProjects(cfg),
    ...['800 40px Unbounded', '600 40px Onest'].map(f => document.fonts.load(f, 'AБ').catch(() => {})),
  ]);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
  } catch {
    showPlain('This browser cannot show the 3D version, so here is the short one.');
    return;
  }
  const lite = coarse || renderer.capabilities.maxTextureSize < 8192;
  let ratio = Math.min(devicePixelRatio, lite ? 1.6 : 2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;

  const world = createWorld(cfg, projects, { lite });
  const dog = makeDog(lite ? 16 : 26);
  world.scene.add(dog.root);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 220);

  const me = { x: 4.2, z: 3.6, y: 0, vx: 0, vz: 0, vy: 0, heading: -0.35, grounded: true, idle: 0, step: 0 };
  me.y = world.groundAt(me.x, me.z).y;
  const keys = new Set(), stick = { x: 0, z: 0, on: false };
  let playing = false, path = null, arrive = null, active = null, opened = null, found = 0, coyote = 0, zoom = 1, shift = 0, time = 0, party = 0, finale = 0;
  const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantAim = new THREE.Vector3();

  function resize() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 52 : 36;
    zoom = camera.aspect < 0.8 ? 1.12 : Math.max(1, Math.min(1.5, 1.45 / camera.aspect));
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function aimCamera() {
    if (!playing) {
      const k = Math.max(1, (camera.aspect < 0.8 ? 1.14 : 1.55) / camera.aspect);
      wantPos.set(1 + Math.sin(time * 0.25) * (calm ? 0 : 0.8), 6.6 + (k - 1) * 2.5, 19 * k);
      wantAim.set(0, camera.aspect > 1 ? 0.2 : -3.2, -1.5);
      return;
    }
    const at = opened?.station;
    if (at?.cam) {
      const wide = innerWidth > 720 ? 1 : 1.45;
      wantPos.set(at.cx + at.cam[0], at.cam[1] * wide, at.cz + at.cam[2] * wide);
      wantAim.set(at.cx + at.aim[0], at.aim[1], at.cz + at.aim[2] + (wide > 1 ? 2.5 : 0));
      return;
    }
    if (world.laptop.near) {
      wantPos.set(world.laptop.x + 4 + (me.x - world.laptop.x) * 0.25, 12.5 * zoom, world.laptop.z + 21.5 * zoom);
      wantAim.set(world.laptop.x + (me.x - world.laptop.x) * 0.12, 4.3, world.laptop.z - 1.5);
      return;
    }
    wantPos.set(me.x * 0.94, me.y * 0.5 + 11.5 * zoom, me.z + 17.5 * zoom);
    wantAim.set(me.x, me.y * 0.5 + 1.6, me.z - 1.2);
  }

  /* Interface */
  const link = (label, href, cls) => {
    const a = document.createElement('a');
    a.textContent = label; a.href = href; a.className = cls ?? '';
    if (!href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const copyButton = text => {
    const b = el('button', 'Copy', 'copy');
    b.type = 'button';
    b.setAttribute('aria-label', 'Copy ' + text);
    b.onclick = async () => { try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Failed'; } setTimeout(() => { b.textContent = 'Copy'; }, 1500); };
    return b;
  };
  const bigLink = (text, url) => { const a = link(text, url, 'btn sun wide'); return a; };
  const telegram = cfg.links.find(l => l.id === 'telegram');

  const linkList = links => {
    const ul = el('ul', '', 'list');
    for (const l of links) {
      const li = el('li'), a = link('', l.url);
      a.append(el('b', l.label), el('span', l.handle));
      li.append(a, copyButton(l.handle));
      ul.append(li);
    }
    return ul;
  };
  const pages = {
    about: () => {
      const does = el('ul', '', 'does');
      cfg.help.forEach(t => does.append(el('li', t)));
      return ['About me', ...cfg.about.map(t => el('p', t)), does, bigLink('Message me on Telegram', telegram.url)];
    },
    projects: () => {
      const ul = el('ul', '', 'list');
      projects.forEach(p => { const li = el('li'), a = link('', p.url); a.append(el('b', p.name), el('span', p.desc || p.lang || 'Open source')); li.append(a); ul.append(li); });
      return ['Projects', ul, bigLink('All repositories on GitHub', 'https://github.com/' + cfg.github.user)];
    },
    contacts: () => ['Contacts', linkList(cfg.links)],
    finale: () => {
      const again = el('button', 'Keep playing', 'btn pale wide');
      again.type = 'button';
      again.onclick = close;
      return [`All ${world.cookies.length} found`, el('p', `The code on the laptop is shipped. ${cfg.name} is fed and ready to work on your idea.`), bigLink('Message me on Telegram', telegram.url), again];
    },
    telegram: () => ['Message me', el('p', 'Tell me what you need: a website, an app or a small tool. Telegram is the fastest way to reach me.'), linkList([telegram]), bigLink('Open Telegram', telegram.url)],
  };
  const pageFor = st => st.project
    ? [st.project.name, el('p', st.project.desc || 'An open-source project by ' + cfg.name + '.'), el('p', [st.project.lang, st.project.stars ? st.project.stars + (st.project.stars === 1 ? ' star' : ' stars') : ''].filter(Boolean).join(', '), 'meta'), bigLink('Open on GitHub', st.project.url)]
    : st.link ? [st.link.label, linkList([st.link]), bigLink(st.link.id === 'email' ? 'Write an email' : 'Open ' + st.link.label, st.link.url)]
      : pages[st.id]();

  function open(page, station, section) {
    const [title, ...nodes] = page;
    $('ptitle').textContent = title;
    $('pbody').replaceChildren(...nodes.filter(n => n.childNodes.length));
    $('panel').hidden = true; void $('panel').offsetWidth; $('panel').hidden = false;
    $('panel').scrollTop = 0;
    opened = { station, since: time };
    document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.go === section));
    $('hint').classList.remove('on');
    play.open();
    $('close').focus({ preventScroll: true });
  }
  function close() {
    if (!opened) return;
    opened = null;
    $('panel').hidden = true;
    document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', false));
    document.activeElement?.blur();
  }
  $('close').onclick = close;

  let hintTimer;
  const hint = (text, ms = 6000) => { $('hint').textContent = text; $('hint').classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => $('hint').classList.remove('on'), ms); };

  function begin() {
    if (playing) return;
    playing = true;
    unlock();
    document.body.classList.add('playing');
    hint(coarse ? 'Drag to run, tap things to open them.' : 'WASD or arrows to run, Space to jump, B to bark. You can also click where to go.', 8000);
  }
  $('play').onclick = () => { begin(); $('play').blur(); };

  function goTo(st, done) {
    path = world.route(me.x, me.z, st.x, st.z);
    arrive = done ? { st, done } : null;
  }
  const homes = { about: 'about', telegram: 'telegram', projects: 'project-0', contacts: 'link-github' };
  document.querySelectorAll('[data-go]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.go, st = world.stations.find(s => s.id === homes[id]) ?? world.stations.find(s => s.link);
      close();
      if (st) goTo(st);
      open(pages[id](), null, id);
    };
  });
  $('sound').onclick = () => { const v = $('sound').getAttribute('aria-pressed') !== 'true'; $('sound').setAttribute('aria-pressed', v); setSound(v); };
  $('prompt').onclick = () => active && open(pageFor(active), active);

  function bark() {
    dog.bark(); play.bark();
    $('bark').classList.add('on');
    clearTimeout(bark.t); bark.t = setTimeout(() => $('bark').classList.remove('on'), 520);
    me.idle = 0;
  }
  function jump() {
    if (coyote <= 0 || opened) return;
    me.vy = 11.5; me.grounded = false; coyote = 0; me.idle = 0;
    dog.land(-2.2); play.jump();
  }

  const moves = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { close(); return; }
    const control = e.target.closest?.('a,button');
    if (moves[e.code]) {
      if ($('panel').contains(e.target) && e.code.startsWith('Arrow') && $('panel').scrollHeight > $('panel').clientHeight) return;
      e.preventDefault();
      if (opened && (e.repeat || time - opened.since < (opened.hold ?? 0))) return;
      begin(); keys.add(e.code); path = arrive = null; if (opened) close(); return;
    }
    if (!playing || e.repeat) return;
    if (e.code === 'Space' && !control) { e.preventDefault(); jump(); }
    if ((e.code === 'KeyE' || (e.code === 'Enter' && !control)) && active && !opened) open(pageFor(active), active);
    if (e.code === 'KeyB') bark();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  /* Pointer: tap to go, drag to steer on touch */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3(), tmp = new THREE.Vector3();
  function pick(e) {
    ray.setFromCamera(ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    let best = null, bd = Infinity;
    for (const s of world.stations) if (ray.ray.intersectBox(s.box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = s; } }
    let ground = null;
    for (let d = 4; d < 90; d += 0.3) { ray.ray.at(d, tmp); if (tmp.y <= world.groundAt(tmp.x, tmp.z, 1).y) { ground = tmp.clone(); if (d < bd - 1.5) best = null; break; } }
    const near = Math.hypot(...['x', 'z'].map(a => (ground?.[a] ?? 99) - me[a])) < 1.1;
    return { station: best, ground, dog: near };
  }
  const canvasEl = $('scene');
  let press = null;
  canvasEl.addEventListener('pointerdown', e => {
    if (!playing) { if (e.pointerType !== 'mouse') return; }
    if (press) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', drag: false };
    canvasEl.setPointerCapture(e.pointerId);
  });
  canvasEl.addEventListener('pointermove', e => {
    if (!press) { if (playing && e.pointerType === 'mouse') { const p = pick(e); canvasEl.style.cursor = p.station || p.dog ? 'pointer' : 'default'; } return; }
    if (e.pointerId !== press.id || !press.touch || !playing) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y, l = Math.hypot(dx, dy);
    if (l > 10) press.drag = true;
    if (!press.drag) return;
    if (opened && time - opened.since < (opened.hold ?? 0)) return;
    if (opened) close();
    path = arrive = null;
    const k = Math.min(1, l / 52) / (l || 1);
    stick.on = true; stick.x = dx * k; stick.z = dy * k;
    $('stick').classList.add('on');
    $('stick').style.transform = `translate(${press.x}px,${press.y}px)`;
    $('stick').firstElementChild.style.transform = `translate(${stick.x * 44}px,${stick.z * 44}px)`;
  });
  const release = e => {
    if (!press || e.pointerId !== press.id) return;
    const was = press;
    press = null; stick.on = false; stick.x = stick.z = 0;
    $('stick').classList.remove('on');
    if (was.drag || e.type === 'pointercancel' || !playing) return;
    const p = pick(e);
    if (opened) close();
    if (p.dog && !p.station) { bark(); return; }
    if (p.station) { const st = p.station; goTo(st, st.walkOnly ? null : () => open(pageFor(st), st)); }
    else if (p.ground) { const g = { x: p.ground.x, z: p.ground.z }; clampToBed(g, 1); goTo(g); }
  };
  canvasEl.addEventListener('pointerup', release);
  canvasEl.addEventListener('pointercancel', release);
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); unlock(); }, true);
  if (coarse) document.body.classList.add('touch');
  $('jump').addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
  $('jump').addEventListener('click', e => { if (e.detail === 0) jump(); });

  /* Events from the world */
  const events = {
    key: play.key,
    bump: play.bump,
    cookie: c => {
      found++;
      play.cookie(found);
      world.burst(c.x, c.y, c.z, 14, ['#CF8544', '#E8A766', '#4A2616'], { size: 0.17, up: 6, spread: 4 });
      $('count').textContent = `${found}/${world.cookies.length}`;
      $('cookies').classList.remove('bump'); void $('cookies').offsetWidth; $('cookies').classList.add('bump');
      world.laptop.found = Math.round(found / world.cookies.length * 12);
      world.laptop.redraw();
      if (found === 1) hint('A new line of code just appeared on the laptop.');
      if (found === world.cookies.length) {
        party = calm ? 0 : 3.2; play.win();
        world.burst(me.x, me.y + 2, me.z, 70, ['#FFCF3F', '#FF9C8A', '#fff', '#8CA6FF', '#E8433F'], { size: 0.45, up: 15, spread: 9, float: 0.5, life: 3 });
finale = 1.8;
      }
    },
  };

  const screenPoint = new THREE.Vector3();
  function pin(node, x, y, z, dx, dy) {
    screenPoint.set(x, y, z).project(camera);
    const px = (screenPoint.x + 1) / 2 * innerWidth, py = (1 - screenPoint.y) / 2 * innerHeight;
    const w = node.offsetWidth, h = node.offsetHeight;
    node.style.transform = `translate(${Math.round(Math.min(innerWidth - w - 8, Math.max(8, px + w * dx)))}px,${Math.round(Math.min(innerHeight - h - 8, Math.max(innerWidth > 720 ? 96 : 150, py + h * dy)))}px)`;
  }

  function step(dt) {
    let ix = stick.x, iz = stick.z;
    for (const k of keys) { ix += moves[k][0]; iz += moves[k][1]; }
    let auto = false;
    if (!ix && !iz && path) {
      const [tx, tz] = path[0], dx = tx - me.x, dz = tz - me.z, d = Math.hypot(dx, dz), last = path.length === 1;
      if (d < (last ? 0.35 : 0.8)) { path.shift(); if (!path.length) { path = null; if (arrive) { const { done } = arrive; arrive = null; done(); } } }
      else { const k = last ? Math.min(1, d / 1.6 + 0.15) : 1; ix = dx / d * k; iz = dz / d * k; auto = true; }
      if (path && Math.hypot(me.vx, me.vz) < 0.6) { path.stuck = (path.stuck ?? 0) + dt; if (path.stuck > 1) { const a = arrive; path = arrive = null; a?.done(); } }
    }
    const len = Math.hypot(ix, iz), top = auto ? 11 : 10;
    if (len > 1) { ix /= len; iz /= len; }
    const grip = me.grounded ? (len ? 9 : 11) : 3.5, k = 1 - Math.exp(-grip * dt);
    me.vx += (ix * top - me.vx) * k; me.vz += (iz * top - me.vz) * k;
    const speed = Math.hypot(me.vx, me.vz);
    let turn = 0;
    if (len > 0.05) {
      let da = Math.atan2(me.vx, me.vz) - me.heading;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const r = da * (1 - Math.exp(-11 * dt));
      me.heading += r; turn = r / dt; me.idle = 0;
    } else {
      me.idle += dt;
      if (active && active.id !== 'about') {
        let da = Math.atan2(active.cx - me.x, active.cz - me.z) - me.heading;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        me.heading += da * (1 - Math.exp(-3 * dt));
      }
    }

    me.x += me.vx * dt; me.z += me.vz * dt;
    const vel = { x: me.vx, z: me.vz };
    world.collide(me, 0.72, vel);
    me.vx = vel.x; me.vz = vel.z;
    if (vel.bumped && !(me.bump > 0)) { play.bump(); dog.land(1.4); me.bump = 0.35; }
    me.bump = Math.max(0, (me.bump ?? 0) - dt);
    clampToBed(me, 1);

    const g = world.groundAt(me.x, me.z, me.y);
    me.vy -= 30 * dt;
    me.y += me.vy * dt;
    if (me.y <= g.y || (me.grounded && me.vy <= 0 && me.y - g.y < 0.6)) {
      if (!me.grounded && me.vy < -4) {
        dog.land(Math.min(5, -me.vy * 0.36)); play.land();
        if (!g.hard) { softness.uRipple.value.set(me.x, me.z, 0, Math.min(0.55, -me.vy * 0.045)); world.burst(me.x, me.y + 0.3, me.z, 5, ['#fff', '#D5DFFF'], { size: 0.3, up: 4, spread: 4, float: 0.25, life: 2.2 }); }
      }
      me.y = me.grounded ? me.y + (g.y - me.y) * Math.min(1, dt * 18) : g.y;
      me.vy = 0; me.grounded = true; coyote = 0.12;
    } else if (me.y - g.y > 0.05) { me.grounded = false; coyote -= dt; }
    me.soft = !g.hard;
    if (me.grounded && speed > 3) { me.step += speed * dt; if (me.step > 1.7) { me.step = 0; play.step(); } }
    return { speed, turn };
  }

  let slow = 0, frames = 0;
  function frame(now) {
    const raw = Math.min(0.1, (now - (frame.last ?? now)) / 1000);
    frame.last = now;
    time += raw;
    if (++frames > 60) {
      slow = slow * 0.95 + raw * 0.05;
      if (frames % 90 === 0 && slow > 0.026 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.82); resize(); }
    }

    let motion = { speed: 0, turn: 0 };
    const n = Math.max(1, Math.ceil(raw / 0.02));
    for (let i = 0; i < n && raw > 0; i++) motion = step(raw / n);

    active = null;
    let bd = Infinity;
    if (playing) for (const s of world.stations) { if (s.walkOnly) continue; const d = Math.hypot(me.x - s.x, me.z - s.z); if (d < s.r && d < bd) { bd = d; active = s; } }
    const focus = active ?? opened?.station;
    let look;
    if (focus && motion.speed < 1) { const a = Math.atan2(focus.cx - me.x, focus.cz - me.z) - me.heading; look = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.9, 0.9); }
    else if (!playing) look = 0.12;

    const dent = me.soft !== false ? THREE.MathUtils.clamp(1 - (me.y - world.groundAt(me.x, me.z, me.y).y), 0, 1) * 0.3 : 0;
    softness.uDog.value.set(me.x, me.z, dent);
    softness.uRipple.value.z += raw;
    dog.root.position.set(me.x, me.y - dent * 0.7, me.z);
    dog.root.rotation.y = me.heading;
    dog.update(Math.max(raw, 1e-4), time, { ...motion, grounded: me.grounded, vy: me.vy, idle: playing && !opened ? me.idle : 0, look });
    world.update(Math.min(raw, 0.04), time, me, events, active);
    if (world.laptop.near && !world.laptop.visited) { world.laptop.visited = true; hint('Run on the keys to type.'); }
    if (finale > 0 && !opened) {
      finale -= raw;
      if (finale <= 0) {
        keys.clear(); path = arrive = null; stick.x = stick.z = 0;
        $('stick').classList.remove('on');
        open(pages.finale(), null);
        opened.hold = 1.5;
      }
    }
    if (party > 0 && !calm && me.grounded && me.idle > 0.15) { me.vy = 7; me.grounded = false; }
    if (party > 0) { party -= raw; world.burst(me.x + (Math.random() - 0.5) * 10, me.y + 6.5, me.z + (Math.random() - 0.5) * 6, 2, ['#FFCF3F', '#FF9C8A', '#fff', '#8CA6FF', '#E8433F'], { size: 0.42, up: 2, spread: 5, float: 0.22, life: 3.2 }); }

    world.sun.position.set(me.x - 13, 30, me.z + 13);
    world.sun.target.position.set(me.x, 0, me.z - 3);

    aimCamera();
    const follow = frame.ready ? 1 - Math.exp(-raw * (calm ? 60 : playing ? 4.2 : 2)) : 1;
    frame.ready = true;
    camPos.lerp(wantPos, follow); camAim.lerp(wantAim, follow);
    camera.position.copy(camPos); camera.lookAt(camAim);
    const wantShift = opened && innerWidth > 720 ? Math.min(220, innerWidth * 0.14) : 0;
    shift += (wantShift - shift) * follow;
    if (shift > 0.5) camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();

    renderer.render(world.scene, camera);

    const show = active && !opened && !path;
    if ($('prompt').hidden === !!show) $('prompt').hidden = !show;
    if (show) {
      if ($('prompt').firstElementChild.textContent !== active.label) $('prompt').firstElementChild.textContent = active.label;
      pin($('prompt'), me.x, me.y + 3.1, me.z, -0.5, -1);
    }
    pin($('bark'), me.x, me.y + 3, me.z, 0.1, -1);
    requestAnimationFrame(frame);
  }

  renderer.compile(world.scene, camera);
  requestAnimationFrame(t => {
    frame(t);
    document.body.classList.remove('loading');
    $('play').disabled = false;
    $('play').textContent = 'Start playing';
  });
}

start().catch(e => { console.error(e); showPlain('The 3D version did not load, so here is the short one.'); });

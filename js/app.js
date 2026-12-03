(function pageApp() {
    const COLORS = { W: '#ffffff', Y: '#ffd500', G: '#22b14c', B: '#1f5fe0', R: '#e3262b', O: '#ff8a1f' };
    const HOME = [[[0,1,0],'W'], [[0,-1,0],'Y'], [[0,0,1],'G'], [[0,0,-1],'B'], [[1,0,0],'R'], [[-1,0,0],'O']];
    const FACE_CSS = {
      '0,0,1': 'translateZ(H)', '0,0,-1': 'rotateY(180deg) translateZ(H)',
      '1,0,0': 'rotateY(90deg) translateZ(H)', '-1,0,0': 'rotateY(-90deg) translateZ(H)',
      '0,1,0': 'rotateX(90deg) translateZ(H)', '0,-1,0': 'rotateX(-90deg) translateZ(H)'
    };
    // Axes: x → R, y → U, z → F. dir -1 = clockwise looking at that face.
    const DEFS = {
      R: { axis: 'x', layers: [1], dir: -1 },  L: { axis: 'x', layers: [-1], dir: 1 },
      U: { axis: 'y', layers: [1], dir: -1 },  D: { axis: 'y', layers: [-1], dir: 1 },
      F: { axis: 'z', layers: [1], dir: -1 },  B: { axis: 'z', layers: [-1], dir: 1 },
      M: { axis: 'x', layers: [0], dir: 1 },   E: { axis: 'y', layers: [0], dir: 1 },
      S: { axis: 'z', layers: [0], dir: -1 },
      x: { axis: 'x', layers: [-1,0,1], dir: -1 }, y: { axis: 'y', layers: [-1,0,1], dir: -1 },
      z: { axis: 'z', layers: [-1,0,1], dir: -1 }
    };
    const WIDE = { R: [0,1], L: [-1,0], U: [0,1], D: [-1,0], F: [0,1], B: [-1,0] };
    const AX = { x: 0, y: 1, z: 2 };

    const $ = s => document.querySelector(s);
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const store = {
      get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const tokens = a => (a || '').replace(/[’‘`´]/g, "'").replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean);

    function parseMove(t) {
      const m = t.match(/^([URFDLBMESxyzurfdlb])(w?)(\d?)('?)$/);
      if (!m) return null;
      let [, f, w, num, pr] = m;
      if ('urfdlb'.includes(f)) { f = f.toUpperCase(); w = 'w'; }
      const d = DEFS[f];
      const sign = d.dir * (pr ? -1 : 1);
      const n = (num ? +num : 1) % 4;
      if (!n) return null;
      const q = n === 2 ? 2 * sign : (n === 1 ? sign : -sign);
      return { axis: d.axis, ai: AX[d.axis], layers: w ? WIDE[f] : d.layers, q };
    }
    const invertMove = t => /2'?$/.test(t) ? t.replace("'", "") : (t.endsWith("'") ? t.slice(0, -1) : t + "'");

    function rotM(axis, th) {
      const c = Math.cos(th), s = Math.sin(th);
      if (axis === 'x') return [[1,0,0],[0,c,-s],[0,s,c]];
      if (axis === 'y') return [[c,0,s],[0,1,0],[-s,0,c]];
      return [[c,-s,0],[s,c,0],[0,0,1]];
    }
    const mul = (A, B) => A.map(r => [0,1,2].map(j => r[0]*B[0][j] + r[1]*B[1][j] + r[2]*B[2][j]));
    const mulV = (A, v) => A.map(r => r[0]*v[0] + r[1]*v[1] + r[2]*v[2]);
    const ident = () => [[1,0,0],[0,1,0],[0,0,1]];
    const ease = k => k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;
    const r5 = v => +v.toFixed(5);

    // ---------- Beginner's method solver (facelet model) ----------
    const FACES = 'URFDLB';
    const FPOS = [];
    for (const f of FACES) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      FPOS.push({
        U: [[j-1, 1, i-1], [0,1,0]], R: [[1, 1-i, 1-j], [1,0,0]], F: [[j-1, 1-i, 1], [0,0,1]],
        D: [[j-1, -1, 1-i], [0,-1,0]], L: [[-1, 1-i, j-1], [-1,0,0]], B: [[1-j, 1-i, -1], [0,0,-1]]
      }[f]);
    }
    const FKEY = new Map(FPOS.map(([p, n], i) => [p.join() + '|' + n.join(), i]));
    const PERMS = {};
    function permOf(m) {
      if (PERMS[m]) return PERMS[m];
      const p = parseMove(m); if (!p) return null;
      const R = rotM(p.axis, p.q * Math.PI / 2).map(r => r.map(Math.round));
      return PERMS[m] = FPOS.map(([pos, n], i) => p.layers.includes(pos[p.ai])
        ? FKEY.get(mulV(R, pos).map(Math.round).join() + '|' + mulV(R, n).map(Math.round).join()) : i);
    }
    function applyF(st, m) { const P = permOf(m); if (!P) return st; const ns = st.slice(); for (let i = 0; i < 54; i++) ns[P[i]] = st[i]; return ns; }
    const solvedState = () => [...'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'];
    const isSolved = st => [0,1,2,3,4,5].every(f => st.slice(f*9, f*9+9).every(c => c === st[f*9+4]));
    const GROUPS = (() => { const g = new Map(); FPOS.forEach(([p], i) => { if (p.filter(v => v).length < 2) return; const k = p.join(); if (!g.has(k)) g.set(k, { pos: p, f: [] }); g.get(k).f.push(i); }); return [...g.values()]; })();
    const centerOfNormal = n => FKEY.get(n.join() + '|' + n.join());
    const pieceAt = pos => GROUPS.find(g => g.pos.join() === pos.join());
    const findPiece = (st, cols) => GROUPS.find(g => g.f.length === cols.length && cols.every(c => g.f.some(i => st[i] === c)));
    const stickerOn = (st, g, n) => st[g.f.find(i => FPOS[i][1].join() === n.join())];
    const pieceSolved = (st, g) => g.f.every(i => st[i] === st[centerOfNormal(FPOS[i][1])]);
    const piecePlaced = (st, g) => { const want = g.f.map(i => st[centerOfNormal(FPOS[i][1])]).sort().join(); return g.f.map(i => st[i]).sort().join() === want; };
    const ctr = (st, f) => st[FACES.indexOf(f) * 9 + 4];
    const fc = (st, f, i) => st[FACES.indexOf(f) * 9 + i];
    const NAMES = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };
    const turnStr = (f, k) => ['', f, f + '2', f + "'"][((k % 4) + 4) % 4];
    const FMOVES = [...'UDRLFB'].flatMap(f => [f, f + '2', f + "'"]);
    const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

    function randomScramble(n = 22) {
      const out = []; let last = '', prev = '';
      while (out.length < n) {
        const m = FMOVES[Math.floor(Math.random() * FMOVES.length)], f = m[0];
        if (f === last || (f === prev && OPP[f] === last)) continue;
        out.push(m); prev = last; last = f;
      }
      return out;
    }

    // IDA* to place one cross edge while keeping the already placed ones
    function edgeSearch(tracked) {
      const P = FMOVES.map(m => [m, permOf(m)]);
      const dists = tracked.map(t => {
        const d = new Map([[t.goal.join(), 0]]); let frontier = [t.goal];
        while (frontier.length) { const nx = []; for (const s of frontier) for (const [, p] of P) { const k = p[s[0]] + ',' + p[s[1]]; if (!d.has(k)) { d.set(k, d.get(s.join()) + 1); nx.push([p[s[0]], p[s[1]]]); } } frontier = nx; }
        return d;
      });
      const path = [];
      const h = sts => Math.max(...sts.map((s, i) => dists[i].get(s.join())));
      const dfs = (sts, depth, last) => {
        const hv = h(sts); if (hv === 0) return true; if (hv > depth) return false;
        for (const [m, p] of P) {
          const f = m[0];
          if (f === last || (OPP[f] === last && f < last)) continue;
          path.push(m);
          if (dfs(sts.map(s => [p[s[0]], p[s[1]]]), depth - 1, f)) return true;
          path.pop();
        }
        return false;
      };
      const start = tracked.map(t => t.cur);
      for (let d = 0; d <= 12; d++) if (dfs(start, d, '')) return path.slice();
      return [];
    }

    function solveBeginner(scramble) {
      let st = solvedState();
      scramble.forEach(m => st = applyF(st, m));
      const segs = []; let stage = 1;
      const run = (label, mv) => { const list = (Array.isArray(mv) ? mv : tokens(mv)).filter(Boolean); if (!list.length) return; list.forEach(m => st = applyF(st, m)); segs.push({ stage, label, moves: list }); };
      const findK = (f, pred) => { let s = st; for (let k = 0; k < 4; k++) { if (pred(s)) return k; s = applyF(s, f); } return -1; };
      const turnUntil = (f, label, pred) => { const k = findK(f, pred); if (k > 0) run(label, turnStr(f, k)); return k >= 0; };

      // 1. White cross
      run('Flip the cube so the white center is on the bottom', ctr(st, 'D') === 'W' ? [] : ctr(st, 'F') === 'W' ? ["x'"] : ctr(st, 'B') === 'W' ? ['x'] : ctr(st, 'R') === 'W' ? ['z'] : ctr(st, 'L') === 'W' ? ["z'"] : ['z2']);
      const done = [];
      for (const f of 'FRBL') {
        const col = ctr(st, f);
        const n = { F: [0,0,1], R: [1,0,0], B: [0,0,-1], L: [-1,0,0] }[f];
        const target = pieceAt([n[0], -1, n[2]]);
        const goal = [target.f.find(i => FPOS[i][1][1] === -1), target.f.find(i => FPOS[i][1][1] !== -1)];
        const g = findPiece(st, ['W', col]);
        const cur = [g.f.find(i => st[i] === 'W'), g.f.find(i => st[i] === col)];
        done.push({ cur, goal });
        const tracked = done.map(t => ({ cur: [t.goal, t.cur][1] === cur ? cur : t.cur, goal: t.goal }));
        const path = edgeSearch(tracked);
        run(pieceSolved(st, g) ? '' : `Bring the white-${NAMES[col]} edge down next to the ${NAMES[col]} center`, path);
        done.forEach(t => { t.cur = t.goal; });
      }

      // 2. White corners
      stage = 2;
      const POP = { '1,-1,1': "R U R'", '1,-1,-1': "B U B'", '-1,-1,-1': "L U L'", '-1,-1,1': "F U F'" };
      const sides = 'FRBL'.split('').map(f => ctr(st, f));
      for (let i = 0; i < 4; i++) {
        const a = sides[i], b = sides[(i + 1) % 4];
        const solvedNow = s => { const g = findPiece(s, ['W', a, b]); return g.pos[1] === -1 && pieceSolved(s, g); };
        if (solvedNow(st)) continue;
        turnUntil('y', `Turn the cube so the ${NAMES[a]}/${NAMES[b]} slot is front-right`, s => [ctr(s, 'F'), ctr(s, 'R')].sort().join() === [a, b].sort().join());
        for (let guard = 0; guard < 6 && !solvedNow(st); guard++) {
          const g = findPiece(st, ['W', a, b]);
          if (g.pos[1] === -1) { run('Pop the corner up into the top layer', POP[g.pos.join()]); continue; }
          turnUntil('U', 'Move the corner right above its slot', s => findPiece(s, ['W', a, b]).pos.join() === '1,1,1');
          let s = st, reps = 0;
          while (reps < 6) { reps++; tokens("R U R' U'").forEach(m => s = applyF(s, m)); const gg = findPiece(s, ['W', a, b]); if (gg.pos[1] === -1 && pieceSolved(s, gg)) break; }
          run(`Repeat R U R' U' until the corner drops in (×${reps})`, Array(reps).fill("R U R' U'").join(' '));
        }
      }

      // 3. Middle layer
      stage = 3;
      const RIGHT = "U R U' R' U' F' U F", LEFT = "U' L' U L U F U' F'";
      const midEdges = s => GROUPS.filter(g => g.f.length === 2 && g.pos[1] === 0);
      for (let guard = 0; guard < 12; guard++) {
        const pieces = [];
        for (let i = 0; i < 4; i++) pieces.push(findPiece(st, [sides[i], sides[(i + 1) % 4]]));
        if (pieces.every(g => g.pos[1] === 0 && pieceSolved(st, g))) break;
        const top = GROUPS.find(g => g.f.length === 2 && g.pos[1] === 1 && g.f.every(i => st[i] !== 'Y'));
        if (top) {
          const topCol = stickerOn(st, top, [0,1,0]);
          const side = top.f.map(i => st[i]).find((c, k) => FPOS[top.f[k]][1][1] === 0);
          turnUntil('y', `Turn the cube so the ${NAMES[side]} center faces you`, s => ctr(s, 'F') === side);
          turnUntil('U', `Line the ${NAMES[side]}-${NAMES[topCol]} edge up with its center`, s => { const g = findPiece(s, [side, topCol]); return g.pos.join() === '0,1,1' && stickerOn(s, g, [0,0,1]) === side; });
          if (topCol === ctr(st, 'R')) run(`Send it down to the right: ${RIGHT}`, RIGHT);
          else run(`Send it down to the left: ${LEFT}`, LEFT);
        } else {
          const stuck = pieces.find(g => !(g.pos[1] === 0 && pieceSolved(st, g)));
          const cols = stuck.f.map(i => st[i]);
          turnUntil('y', 'Turn the cube so the stuck edge is front-right', s => findPiece(s, cols).pos.join() === '1,0,1');
          run('Pop the wrong edge out to the top layer', RIGHT);
        }
      }

      // 4. Yellow cross
      stage = 4;
      const YC = "F R U R' U' F'";
      const yE = s => [1, 3, 5, 7].map(i => fc(s, 'U', i) === 'Y');
      for (let guard = 0; guard < 5; guard++) {
        const e = yE(st), n = e.filter(Boolean).length;
        if (n === 4) break;
        if (n === 2 && ((e[0] && e[3]) || (e[1] && e[2]))) {
          turnUntil('U', 'Turn the top so the yellow line is horizontal', s => { const x = yE(s); return x[1] && x[2]; });
          run(`Line → cross: ${YC}`, YC);
        } else if (n === 2) {
          turnUntil('U', 'Hold the yellow "L" at the back-left', s => { const x = yE(s); return x[0] && x[1]; });
          run(`L-shape → line: ${YC}`, YC);
        } else run(`Dot → L-shape: ${YC}`, YC);
      }

      // 5. Yellow edges
      stage = 5;
      const SUNE = "R U R' U R U2 R' U";
      const matched = s => 'FRBL'.split('').filter(f => fc(s, f, 1) === ctr(s, f));
      for (let guard = 0; guard < 6; guard++) {
        let best = 0, bk = 0, s = st;
        for (let k = 0; k < 4; k++) { const m = matched(s).length; if (m > best) { best = m; bk = k; } s = applyF(s, 'U'); }
        if (bk) run('Turn the top so the most edges match their centers', turnStr('U', bk));
        if (best === 4) break;
        const m = matched(st).join('');
        const adjacent = m.length === 2 && !['FB', 'RL'].includes(m);
        if (adjacent) {
          turnUntil('y', 'Hold the two matching edges at the back and right', s => { const x = matched(s); return x.includes('B') && x.includes('R'); });
          run(`Swap the other two edges: ${SUNE}`, SUNE);
        } else run(`Mix the edges up so two neighbours match: ${SUNE}`, SUNE);
      }

      // 6. Position yellow corners
      stage = 6;
      const NIK = "U R U' L' U R' U' L";
      const UC = [[1,1,1], [1,1,-1], [-1,1,-1], [-1,1,1]];
      for (let guard = 0; guard < 6; guard++) {
        const placed = UC.filter(p => piecePlaced(st, pieceAt(p)));
        if (placed.length === 4) break;
        if (placed.length) {
          turnUntil('y', 'Hold a corner that is in the right spot at front-right', s => piecePlaced(s, pieceAt([1,1,1])));
          run(`Cycle the other three corners: ${NIK}`, NIK);
        } else run(`No corner is in place yet, cycle once: ${NIK}`, NIK);
      }

      // 7. Orient yellow corners
      stage = 7;
      let pendingU = 0;
      for (let i = 0; i < 4; i++) {
        let s = st, reps = 0;
        for (let k = 0; k < pendingU; k++) s = applyF(s, 'U');
        while (fc(s, 'U', 8) !== 'Y' && reps < 6) { reps++; tokens("R' D' R D").forEach(m => s = applyF(s, m)); }
        if (reps) {
          if (pendingU) { run('Bring the next unfinished corner to the front-right (top layer only)', turnStr('U', pendingU)); pendingU = 0; }
          run(`Repeat R' D' R D until yellow faces up (×${reps})`, Array(reps).fill("R' D' R D").join(' '));
        }
        pendingU++;
      }
      turnUntil('U', 'Turn the top layer to finish. Solved!', isSolved);
      return { segs, solved: isSolved(st) };
    }

    const isRot = t => /^[xyz]/.test(t);
    const turnsOf = list => list.filter(t => !isRot(t)).length;
    const invertSeq = a => tokens(a).reverse().map(invertMove).join(' ');
    DATA.forEach(d => {
      if (!d.short) return;
      let a = solvedState(), b = solvedState();
      tokens(d.create).forEach(m => a = applyF(a, m));
      tokens(d.short).forEach(m => b = applyF(b, m));
      if (a.join('') !== b.join('')) d.short = null;
      else { d.shortSolve = invertSeq(d.short); d.shortTurns = turnsOf(tokens(d.short)); }
    });

    // generic step-by-step player used by the solver section
    class Player {
      constructor(cube, hooks) { Object.assign(this, { cube, hooks, start: [], moves: [], idx: 0, playing: false, busy: false }); }
      load(start, moves) { this.start = start; this.moves = moves; this.jumpTo(0); }
      restore(i) { this.idx = i; this.cube.reset(); this.cube.instant(this.start); this.cube.instant(this.moves.slice(0, i)); this.busy = false; this.hooks.update(this); }
      jumpTo(i) { this.playing = false; this.restore(Math.max(0, Math.min(i, this.moves.length))); }
      async step(dir) {
        if (this.busy) return false;
        if (dir > 0 && this.idx >= this.moves.length) return false;
        if (dir < 0 && this.idx <= 0) return false;
        this.busy = true;
        const t = dir > 0 ? this.moves[this.idx] : invertMove(this.moves[this.idx - 1]);
        this.hooks.update(this, dir > 0 ? this.idx : this.idx - 1);
        const ok = await this.cube.animate(t, this.hooks.dur());
        if (!ok) return false;
        this.busy = false; this.idx += dir; this.hooks.update(this);
        if (dir > 0 && this.idx === this.moves.length && this.hooks.done) this.hooks.done();
        return true;
      }
      async play(until) {
        if (this.playing) { this.playing = false; this.hooks.update(this); return; }
        if (this.busy) return;
        if (this.idx >= this.moves.length) this.restore(0);
        const end = until == null ? this.moves.length : until;
        this.playing = true; this.hooks.update(this);
        while (this.playing && this.idx < end) {
          if (!await this.step(1)) break;
          if (this.playing && this.idx < end) await sleep(this.hooks.dur() * 0.12);
        }
        this.playing = false; this.hooks.update(this);
      }
    }

    // ---------- 3D cube made of 26 cubies (CSS 3D) ----------
    class Cube {
      constructor(host, S, { interior = false, rx = -28, ry = -40 } = {}) {
        Object.assign(this, { S, rx, ry, rx0: rx, ry0: ry, token: 0, moved: false });
        this.scene = el('div', 'scene');
        this.view = el('div', 'view');
        this.scene.append(this.view);
        host.append(this.scene);
        this.cubies = [];
        for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
          if (!x && !y && !z) continue;
          const c = { home: [x,y,z], pos: [x,y,z], ori: ident(), el: el('div', 'cubie') };
          for (const [n, col] of HOME) {
            const ext = [x,y,z].some((v, i) => n[i] && v === n[i]);
            if (!ext && !interior) continue;
            const f = el('div', ext ? 'f s' : 'f');
            f.style.cssText = `width:${S}px;height:${S}px;margin:${-S/2}px 0 0 ${-S/2}px;transform:${FACE_CSS[n.join()].replace('H', S/2 + 'px')}`;
            if (ext) f.style.setProperty('--c', COLORS[col]);
            c.el.append(f);
          }
          this.view.append(c.el);
          this.cubies.push(c);
        }
        this.renderAll(); this.updateView(); this.enableDrag();
      }
      place(c, R) {
        const M = R ? mul(R, c.ori) : c.ori, t = R ? mulV(R, c.pos) : c.pos, S = this.S;
        const m = (i, j) => r5(M[i][j] * (((i === 1) !== (j === 1)) ? -1 : 1)); // y-up → CSS y-down
        c.el.style.transform = `matrix3d(${m(0,0)},${m(1,0)},${m(2,0)},0,${m(0,1)},${m(1,1)},${m(2,1)},0,${m(0,2)},${m(1,2)},${m(2,2)},0,${r5(t[0]*S)},${r5(-t[1]*S)},${r5(t[2]*S)},1)`;
      }
      renderAll() { this.cubies.forEach(c => this.place(c)); }
      updateView() { this.view.style.transform = `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`; }
      resetView() {
        this.rx = this.rx0; this.ry = this.ry0;
        this.view.classList.add('ease'); this.updateView();
        setTimeout(() => this.view.classList.remove('ease'), 550);
      }
      reset() { this.token++; this.cubies.forEach(c => { c.pos = c.home.slice(); c.ori = ident(); }); this.renderAll(); }
      commit(c, p) {
        const R = rotM(p.axis, p.q * Math.PI / 2).map(r => r.map(Math.round));
        c.pos = mulV(R, c.pos).map(Math.round);
        c.ori = mul(R, c.ori).map(r => r.map(Math.round));
      }
      instant(list) {
        for (const t of list) {
          const p = parseMove(t); if (!p) continue;
          this.cubies.forEach(c => { if (p.layers.includes(c.pos[p.ai])) this.commit(c, p); });
        }
        this.renderAll();
      }
      animate(t, ms) {
        const p = parseMove(t);
        if (!p) return Promise.resolve(true);
        const sel = this.cubies.filter(c => p.layers.includes(c.pos[p.ai]));
        const token = this.token, target = p.q * Math.PI / 2;
        ms *= Math.abs(p.q) === 2 ? 1.4 : 1;
        return new Promise(res => {
          const t0 = performance.now();
          const frame = now => {
            if (token !== this.token) return res(false);
            const k = Math.min(1, (now - t0) / ms);
            const R = rotM(p.axis, target * ease(k));
            sel.forEach(c => this.place(c, R));
            if (k < 1) return requestAnimationFrame(frame);
            sel.forEach(c => { this.commit(c, p); this.place(c); });
            res(true);
          };
          requestAnimationFrame(frame);
        });
      }
      enableDrag() {
        let sx = 0, sy = 0, drag = false;
        const sc = this.scene;
        sc.addEventListener('pointerdown', e => { drag = true; this.moved = false; sx = e.clientX; sy = e.clientY; sc.setPointerCapture(e.pointerId); this.onGrab && this.onGrab(); });
        sc.addEventListener('pointermove', e => {
          if (!drag) return;
          const dx = e.clientX - sx, dy = e.clientY - sy;
          if (Math.abs(dx) + Math.abs(dy) > 2) this.moved = true;
          sx = e.clientX; sy = e.clientY;
          this.ry += dx * 0.6;
          this.rx = Math.max(-89, Math.min(89, this.rx - dy * 0.6));
          this.updateView();
        });
        const end = () => { drag = false; };
        sc.addEventListener('pointerup', end);
        sc.addEventListener('pointercancel', end);
        sc.addEventListener('dblclick', () => this.resetView());
      }
    }

    // ---------- Gallery ----------
    const favs = new Set(store.get('rcp-favs'));
    const done = new Set(store.get('rcp-done'));
    let favOnly = false;
    const spinning = new Set();
    (function loop() { spinning.forEach(c => { c.ry += 0.7; c.updateView(); }); requestAnimationFrame(loop); })();

    const diff = n => n <= 8 ? ['Easy', 'easy'] : n <= 14 ? ['Medium', 'med'] : ['Hard', 'hard'];

    const cards = DATA.map((d, i) => {
      d.list = tokens(d.create);
      const card = el('article', 'card');
      card.style.animationDelay = (i * 0.04) + 's';

      const fav = el('button', 'fav');
      fav.title = 'Add to favorites';
      fav.onclick = e => {
        e.stopPropagation();
        favs.has(d.slug) ? favs.delete(d.slug) : favs.add(d.slug);
        store.set('rcp-favs', [...favs]);
        fav.classList.add('pop'); setTimeout(() => fav.classList.remove('pop'), 300);
        refreshCard(c); if (favOnly) renderGrid();
      };
      const badge = el('span', 'done-badge', '✓ Created');

      const thumb = el('div', 'thumb');
      const cube = new Cube(thumb, 26);
      cube.instant(d.list);
      cube.onGrab = () => spinning.delete(cube);
      card.addEventListener('mouseenter', () => spinning.add(cube));
      card.addEventListener('mouseleave', () => spinning.delete(cube));

      const content = el('div', 'card-content');
      const meta = el('div', 'meta');
      const [dl, dc] = diff(d.moves);
      meta.append(el('span', 'diff ' + dc, dl), el('span', 'count', d.moves + ' moves'));
      const code = el('div', 'algos');
      const easy = el('div', 'algo-code');
      easy.append(el('span', 'algo-tag', `Easy · ${d.moves} moves`), document.createTextNode(d.create));
      code.append(easy);
      if (d.short) {
        const adv = el('div', 'algo-code adv');
        adv.append(el('span', 'algo-tag', `⚡ Advanced · ${d.shortTurns} moves (−${d.moves - d.shortTurns})`), document.createTextNode(d.short));
        code.append(adv);
      }
      const btn = el('button', 'btn', '▶  Play in 3D');
      content.append(el('h2', null, d.name), meta, code, btn);
      card.append(fav, badge, thumb, content);

      card.addEventListener('click', () => {
        if (cube.moved) { cube.moved = false; return; }
        openModal(d);
      });
      const c = { d, card, fav, cube };
      refreshCard(c);
      return c;
    });

    function refreshCard(c) {
      const f = favs.has(c.d.slug);
      c.fav.textContent = f ? '★' : '☆';
      c.fav.classList.toggle('on', f);
      c.card.classList.toggle('is-done', done.has(c.d.slug));
    }
    function refreshProgress() {
      $('#ptext').textContent = `${done.size} / ${DATA.length} patterns created`;
      $('#pbar').style.width = (DATA.length ? done.size / DATA.length * 100 : 0) + '%';
    }
    function visibleCards() {
      const q = $('#q').value.trim().toLowerCase();
      const mode = $('#sort').value;
      const list = cards.filter(c => c.d.name.toLowerCase().includes(q) && (!favOnly || favs.has(c.d.slug)));
      if (mode === 'asc') list.sort((a, b) => a.d.moves - b.d.moves);
      if (mode === 'desc') list.sort((a, b) => b.d.moves - a.d.moves);
      return list;
    }
    function renderGrid() {
      const list = visibleCards();
      $('#grid').replaceChildren(...list.map(c => c.card));
      $('#empty').hidden = list.length > 0;
    }
    $('#q').addEventListener('input', renderGrid);
    $('#sort').addEventListener('change', renderGrid);
    $('#favOnly').onclick = () => { favOnly = !favOnly; $('#favOnly').classList.toggle('on', favOnly); renderGrid(); };
    $('#random').onclick = () => { const l = visibleCards().length ? visibleCards() : cards; openModal(l[Math.floor(Math.random() * l.length)].d); };
    renderGrid(); refreshProgress();

    // ---------- 3D player ----------
    const modal = $('#modal'), stage = $('#stage');
    let big = null, cur = null, mode = 'create', method = 'std', moves = [], idx = 0, playing = false, busy = false, offScript = false;
    const dur = () => 950 - (+$('#speed').value) * 85;

    function openModal(d) {
      cur = d;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (!big) {
        const S = Math.max(34, Math.min(62, Math.floor(stage.clientWidth / 6.2)));
        big = new Cube(stage, S, { interior: true, rx: -26, ry: -38 });
        big.scene.classList.add('big');
      }
      big.resetView();
      $('#mName').textContent = d.name;
      const [dl, dc] = diff(d.moves);
      $('#mMeta').replaceChildren(el('span', 'diff ' + dc, dl), el('span', 'count', d.moves + ' moves'));
      $('#guide').href = d.url;
      method = 'std';
      $('#methodSeg').hidden = !d.short;
      $('#raceBtn').hidden = !d.short;
      if (practice) stopPractice(true);
      $('#mStd').textContent = `Easy · ${d.moves}`;
      if (d.short) $('#mShort').textContent = `⚡ Advanced · ${d.shortTurns}`;
      setMode('create');
    }
    function closeModal() {
      if (practice) stopPractice(true);
      playing = false;
      stage.querySelectorAll('.race').forEach(r => { r.querySelectorAll('.race-exit').forEach(b => b.click()); });
      if (big) big.token++;
      busy = false;
      modal.hidden = true;
      document.body.style.overflow = '';
    }
    function setMode(m) {
      if (practice) stopPractice(true);
      mode = m;
      document.querySelectorAll('.seg.mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
      document.querySelectorAll('.seg.method button').forEach(b => b.classList.toggle('on', b.dataset.method === method));
      $('#shortInfo').hidden = method !== 'short';
      moves = method === 'short'
        ? tokens(m === 'create' ? cur.short : cur.shortSolve)
        : tokens(m === 'create' ? cur.create : cur.solve);
      $('#modeHint').textContent = m === 'create'
        ? 'Starts from a solved cube and builds the pattern.'
        : 'Starts from the pattern and brings the cube back to solved.';
      const box = $('#mMoves');
      box.replaceChildren(...moves.map((mv, i) => {
        const chip = el('button', isRot(mv) ? 'mv rot' : 'mv', mv);
        if (isRot(mv)) chip.title = 'Whole-cube turn (not counted)';
        chip.onclick = () => { if (!practice) jumpTo(i + 1); };
        return chip;
      }));
      $('#scrub').max = moves.length;
      jumpTo(0);
    }
    function restore(i) {
      idx = i; offScript = false;
      big.reset();
      if (mode === 'solve') big.instant(cur.list);
      big.instant(moves.slice(0, i));
      busy = false;
      ui();
    }
    function jumpTo(i) { playing = false; restore(i); }

    async function step(dir) {
      if (busy) return false;
      if (offScript) restore(idx);
      if (dir > 0 && idx >= moves.length) return false;
      if (dir < 0 && idx <= 0) return false;
      busy = true;
      const t = dir > 0 ? moves[idx] : invertMove(moves[idx - 1]);
      highlight(dir > 0 ? idx : idx - 1);
      const ok = await big.animate(t, dur());
      if (!ok) return false;
      busy = false;
      idx += dir;
      ui();
      if (dir > 0 && idx === moves.length) finished();
      return true;
    }
    async function play() {
      if (playing) { playing = false; ui(); return; }
      if (busy) return;
      if (offScript) restore(idx);
      if (idx >= moves.length) restore(0);
      playing = true; ui();
      while (playing && idx < moves.length) {
        const ok = await step(1);
        if (!ok) break;
        if (playing && idx < moves.length) await sleep(dur() * 0.15);
      }
      playing = false; ui();
    }
    async function freeMove(t) {
      if (busy || playing || modal.hidden) return;
      busy = true; offScript = true; ui();
      const ok = await big.animate(t, Math.min(dur(), 300));
      if (ok) busy = false;
    }

    function highlight(active) {
      [...$('#mMoves').children].forEach((c, i) => {
        c.classList.toggle('done', i < idx);
        c.classList.toggle('cur', i === active);
      });
      const a = $('#mMoves').children[active];
      if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function ui() {
      highlight(idx < moves.length ? idx : -1);
      $('#scrub').value = idx;
      $('#counter').textContent = `${idx} / ${moves.length}`;
      $('#play').textContent = playing ? '⏸' : '▶';
      $('#play').title = playing ? 'Pause (Space)' : 'Play (Space)';
      $('#prev').disabled = idx <= 0;
      $('#next').disabled = idx >= moves.length;
      $('#offscript').hidden = !offScript;
    }
    function finished() {
      if (mode === 'create') {
        const first = !done.has(cur.slug);
        done.add(cur.slug); store.set('rcp-done', [...done]);
        cards.forEach(refreshCard); refreshProgress();
        celebrate(stage, first ? 'Pattern unlocked! 🎉' : 'Pattern complete! 🎉');
      } else {
        celebrate(stage, 'Solved! ✨');
      }
    }
    function celebrate(host, msg) {
      const toast = el('div', 'toast', msg);
      host.append(toast);
      setTimeout(() => toast.remove(), 2200);
      const cols = Object.values(COLORS);
      for (let i = 0; i < 70; i++) {
        const p = el('i', 'confetti');
        p.style.left = (50 + (Math.random() - 0.5) * 30) + '%';
        p.style.background = cols[i % cols.length];
        p.style.setProperty('--dx', ((Math.random() - 0.5) * 520) + 'px');
        p.style.setProperty('--dy', (-120 - Math.random() * 260) + 'px');
        p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
        p.style.animationDelay = (Math.random() * 0.15) + 's';
        host.append(p);
        setTimeout(() => p.remove(), 1800);
      }
    }


    // ---------- Try it yourself (practice) ----------
    let practice = null;
    const best = (() => { try { return JSON.parse(localStorage.getItem('rcp-best')) || {}; } catch (e) { return {}; } })();
    const bestKey = () => `${cur.slug}|${method}|${mode}`;
    $('#pPad').replaceChildren(...['U','D','R','L','F','B','M','E','S'].flatMap(f => [f, f + "'", f + '2']).map(t => {
      const b = el('button', 'mv', t); b.onclick = () => pInput(t); return b;
    }));
    document.querySelectorAll('.try-slices [data-try]').forEach(b => b.onclick = () => freeMove(b.dataset.try));
    $('#tryBtn').onclick = () => practice ? stopPractice() : startPractice();
    $('#pStop').onclick = () => stopPractice();
    $('#pHide').onchange = () => { if (practice) { practice.hide = $('#pHide').checked; pUI(); } };
    $('#pHint').onclick = () => {
      if (!practice || practice.i >= moves.length) return;
      practice.hints++; practice.reveal = practice.i;
      $('#pMsg').textContent = `Next move: ${moves[practice.i]}${practice.half ? ' (one more quarter turn)' : ''}`;
      $('#pMsg').className = 'p-msg hint';
      pUI();
    };
    const turnNo = i => turnsOf(moves.slice(0, i));

    async function startPractice() {
      playing = false;
      restore(0);
      practice = { i: 0, mistakes: 0, stepMistakes: 0, hints: 0, half: null, reveal: -1, hide: $('#pHide').checked, t0: performance.now(), over: false };
      $('#practice').hidden = false; $('#ctrlBox').hidden = true;
      $('#tryBtn').textContent = '↺ Restart try-out';
      $('#pMsg').textContent = 'Your turn! Press the next move on the pad or your keyboard.';
      $('#pMsg').className = 'p-msg';
      await skipRots();
      pUI();
    }
    function stopPractice(silent) {
      practice = null;
      $('#practice').hidden = true; $('#ctrlBox').hidden = false;
      $('#tryBtn').textContent = '🎯 Try it yourself';
      [...$('#mMoves').children].forEach((c, i) => c.textContent = moves[i]);
      if (!silent) restore(0);
    }
    async function skipRots() {
      while (practice && practice.i < moves.length && isRot(moves[practice.i])) {
        busy = true; await big.animate(moves[practice.i], 350); busy = false;
        practice.i++; idx = practice.i;
      }
      if (practice && practice.i >= moves.length && !practice.over) finishPractice();
    }
    async function pInput(t) {
      if (!practice || practice.over || busy) return;
      const exp = moves[practice.i];
      if (!exp) return;
      const base = s => s.replace(/['2]/g, '');
      let ok = false, complete = false;
      if (exp.endsWith('2') || exp.endsWith("2'")) {
        if (base(t) === base(exp)) {
          if (t.includes('2')) { ok = complete = true; }
          else if (!practice.half) { ok = true; practice.half = t; }
          else if (practice.half === t) { ok = complete = true; }
        }
      } else if (t === exp) ok = complete = true;

      busy = true;
      const done = await big.animate(t, 260);
      busy = false;
      if (!done || !practice) return;
      const msg = $('#pMsg');
      if (ok && complete) {
        practice.i++; practice.half = null; practice.stepMistakes = 0; idx = practice.i;
        msg.textContent = ['Nice! ✓', 'Correct! ✓', 'Great move! ✓', 'Yes! ✓'][practice.i % 4];
        msg.className = 'p-msg good';
        await skipRots();
      } else if (ok) {
        msg.textContent = 'Half way: turn it once more the same way.';
        msg.className = 'p-msg';
      } else {
        practice.mistakes++; practice.stepMistakes++;
        msg.textContent = practice.stepMistakes >= 2 ? `Not quite. The move is ${exp}. Undoing…` : 'Not quite. Undoing… try again!';
        msg.className = 'p-msg bad';
        if (practice.stepMistakes >= 2) practice.reveal = practice.i;
        $('#stage').classList.remove('shake'); void $('#stage').offsetWidth; $('#stage').classList.add('shake');
        busy = true; await sleep(120); await big.animate(invertMove(t), 220); busy = false;
      }
      pUI();
    }
    function finishPractice() {
      practice.over = true;
      const secs = ((performance.now() - practice.t0) / 1000).toFixed(1);
      const k = bestKey(), prev = best[k];
      const clean = practice.mistakes === 0 && practice.hints === 0;
      let msg = clean ? `Perfect! ${secs}s, no mistakes 🏆` : `Done in ${secs}s · ${practice.mistakes} mistake${practice.mistakes === 1 ? '' : 's'}`;
      if (clean && (!prev || +secs < prev)) { best[k] = +secs; try { localStorage.setItem('rcp-best', JSON.stringify(best)); } catch (e) {} if (prev) msg += ' · new best!'; }
      $('#pMsg').textContent = msg + (best[k] ? `  (best clean run: ${best[k]}s)` : '');
      $('#pMsg').className = 'p-msg good';
      celebrate(stage, clean ? 'Perfect run! 🏆' : 'Pattern done! 🎉');
      if (mode === 'create') { done.add(cur.slug); store.set('rcp-done', [...done]); cards.forEach(refreshCard); refreshProgress(); }
      pUI();
    }
    function pUI() {
      if (!practice) return;
      const total = turnsOf(moves);
      $('#pPrompt').textContent = practice.over ? 'Finished!' : `Your turn: move ${turnNo(practice.i) + 1} of ${total}`;
      $('#pStats').textContent = `❌ ${practice.mistakes}  💡 ${practice.hints}`;
      [...$('#mMoves').children].forEach((c, i) => {
        const hidden = practice.hide && i > practice.i - 1 && i !== practice.reveal && !practice.over;
        c.textContent = hidden ? '?' : moves[i];
        c.classList.toggle('done', i < practice.i);
        c.classList.toggle('cur', i === practice.i && !practice.over);
      });
      $('#counter').textContent = `${practice.i} / ${moves.length}`;
    }
    // controls
    $('#play').onclick = play;
    $('#next').onclick = () => { playing = false; step(1); };
    $('#prev').onclick = () => { playing = false; step(-1); };
    $('#first').onclick = () => jumpTo(0);
    $('#last').onclick = () => jumpTo(moves.length);
    $('#scrub').addEventListener('input', e => jumpTo(+e.target.value));
    $('#close').onclick = closeModal;
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.querySelectorAll('.seg.mode button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    document.querySelectorAll('.seg.method button').forEach(b => b.onclick = () => { method = b.dataset.method; setMode(mode); });
    $('#raceBtn').onclick = race;

    async function race() {
      if (!cur || !cur.short) return;
      if (practice) stopPractice(true);
      playing = false; big.token++; busy = false;
      stage.querySelectorAll('.race').forEach(r => r.remove());
      const box = el('div', 'race');
      const exit = el('button', 'race-exit', '✕ Exit race');
      box.append(exit);
      stage.append(box);
      const S = Math.max(22, Math.floor(stage.clientWidth / 2 / 6.8));
      const lanes = [['Easy', cur.create], ['⚡ Advanced', cur.short]].map(([name, alg]) => {
        const lane = el('div', 'lane'), host = el('div', 'lane-cube'), lab = el('div', 'lane-label');
        const list = tokens(alg), total = turnsOf(list);
        const cnt = el('span', 'counter', `0 / ${total}`);
        lab.append(el('b', null, name), cnt);
        lane.append(host, lab);
        box.insertBefore(lane, exit);
        const c = new Cube(host, S, { interior: true });
        c.scene.classList.add('big');
        return { lane, c, list, total, cnt };
      });
      let alive = true;
      exit.onclick = () => { alive = false; lanes.forEach(l => l.c.token++); box.remove(); restore(idx); };
      const go = el('div', 'race-go', '3'); box.append(go);
      for (const t of ['3', '2', '1', 'GO!']) { if (!alive) return; go.textContent = t; go.classList.remove('pulse'); void go.offsetWidth; go.classList.add('pulse'); await sleep(550); }
      go.remove();
      const d = Math.max(200, dur());
      let place = 0;
      await Promise.all(lanes.map(async l => {
        let n = 0;
        for (const t of l.list) {
          if (!alive) return;
          if (isRot(t)) { l.c.instant([t]); continue; }
          if (!await l.c.animate(t, d)) return;
          l.cnt.textContent = `${++n} / ${l.total}`;
          await sleep(d * 0.12);
        }
        if (!alive) return;
        place++;
        l.lane.classList.add('fin');
        l.lane.append(el('div', 'medal', place === 1 ? '🥇 Finished first' : '🥈 Finished'));
      }));
      if (alive) celebrate(box, `⚡ Advanced wins by ${lanes[0].total - lanes[1].total} moves!`);
    }
    $('#resetView').onclick = () => big.resetView();
    $('#copy').onclick = async () => {
      try { await navigator.clipboard.writeText(moves.join(' ')); $('#copy').textContent = 'Copied ✓'; }
      catch (e) { $('#copy').textContent = 'Copy failed'; }
      setTimeout(() => $('#copy').textContent = 'Copy moves', 1400);
    };
    $('#freePad').replaceChildren(...['U','D','R','L','F','B','M','E','S'].flatMap(f => [f, f + "'"]).map(t => {
      const b = el('button', 'mv', t); b.onclick = () => freeMove(t); return b;
    }));


    // ---------- Tabs ----------
    let solverReady = false;
    document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
    function showTab(t) {
      document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
      $('#tab-patterns').hidden = t !== 'patterns';
      $('#tab-solve').hidden = t !== 'solve';
      if (t === 'solve' && !solverReady) initSolver();
      if (t !== 'solve' && sp) sp.playing = false;
    }

    // ---------- Solve a cube ----------
    const STAGES = [
      { t: 'White cross', goal: 'Make a white plus on the bottom, with each edge matching the center next to it.', alg: 'No formula: done by feel', tip: 'One edge at a time. Match its side color to a center first, then turn it down.' },
      { t: 'White corners', goal: 'Fill in the four corners to finish the whole white layer.', alg: "R U R' U'", tip: 'Park the corner above its slot at front-right, then repeat until it drops in white-side down.' },
      { t: 'Middle layer', goal: 'Put the four middle-layer edges in place.', alg: "Right: U R U' R' U' F' U F\nLeft:  U' L' U L U F U' F'", tip: 'Find a top edge with no yellow, line it up with its center, then send it right or left.' },
      { t: 'Yellow cross', goal: 'Make a yellow plus on top (sides don\'t matter yet).', alg: "F R U R' U' F'", tip: 'Dot → L-shape → line → cross. Hold the L at back-left and the line left-to-right.' },
      { t: 'Yellow edges', goal: 'Match each yellow edge with its side center.', alg: "R U R' U R U2 R' U", tip: 'Hold the two edges that already match at the back and right.' },
      { t: 'Place yellow corners', goal: 'Move each yellow corner to the right spot (twisting comes next).', alg: "U R U' L' U R' U' L", tip: 'Hold a corner that is already in the right spot at front-right.' },
      { t: 'Twist yellow corners', goal: 'Turn the corners until yellow faces up. Solved!', alg: "R' D' R D", tip: 'Repeat on the front-right corner, then turn only the top to bring the next one. The bottom looks messy mid-way: keep going!' }
    ];
    let sp = null, sCube = null, sMoves = [], sChips = [], stageStart = [], stageEnd = [], scramble = [];
    const sdur = () => 950 - (+$('#sSpeed').value) * 88;
    const stageOf = i => { for (let s = 0; s < 7; s++) if (i < stageEnd[s]) return s; return 7; };

    function initSolver() {
      solverReady = true;
      const st = $('#sStage');
      const S = Math.max(34, Math.min(62, Math.floor(st.clientWidth / 6.2)));
      sCube = new Cube(st, S, { interior: true, rx: -26, ry: -38 });
      sCube.scene.classList.add('big');
      sp = new Player(sCube, { dur: sdur, update: sUpdate, done: () => celebrate(st, 'Solved! 🎉 You did it!') });
      $('#guideGrid').replaceChildren(...STAGES.map((s, i) => {
        const c = el('div', 'gcard');
        const btn = el('button', 'btn', '▶ Watch this stage');
        btn.onclick = () => { window.scrollTo({ top: $('.solver').offsetTop - 20, behavior: 'smooth' }); sp.jumpTo(stageStart[i]); sp.play(stageEnd[i]); };
        c.append(el('div', 'gnum', String(i + 1)), el('h4', null, s.t), el('p', null, s.goal), el('pre', 'algo-code', s.alg), el('p', 'gtip', '💡 ' + s.tip), btn);
        return c;
      }));
      newSolve(randomScramble());
    }

    function newSolve(scr) {
      scramble = scr;
      $('#sScr').textContent = scr.join(' ');
      const { segs } = solveBeginner(scr);
      sMoves = []; stageStart = []; stageEnd = [];
      const list = $('#sStages');
      list.replaceChildren();
      sChips = [];
      for (let s = 0; s < 7; s++) {
        const li = el('li', 'stg');
        const head = el('button', 'stg-head');
        const body = el('div', 'segs');
        stageStart[s] = sMoves.length;
        for (const seg of segs.filter(x => x.stage === s + 1)) {
          if (!seg.label) { seg.label = 'Already in place'; }
          const item = el('div', 'seg-item');
          const chips = el('div', 'chips');
          for (const m of seg.moves) {
            const gi = sMoves.length;
            const chip = el('button', isRot(m) ? 'mv rot' : 'mv', m);
            chip.onclick = () => sp.jumpTo(gi + 1);
            chips.append(chip); sChips.push(chip); sMoves.push(m);
          }
          item.append(el('span', 'lbl', seg.label), chips);
          body.append(item);
        }
        stageEnd[s] = sMoves.length;
        const n = turnsOf(sMoves.slice(stageStart[s], stageEnd[s]));
        if (!n) body.append(el('div', 'seg-item', 'Nothing to do here, lucky you! 🍀'));
        head.append(el('span', 'num', String(s + 1)), el('b', null, STAGES[s].t), el('span', 'cnt', n + ' moves'));
        head.onclick = () => sp.jumpTo(stageStart[s]);
        li.append(head, body);
        list.append(li);
      }
      $('#sScrub').max = sMoves.length;
      sp.load(scr, sMoves);
    }

    function sUpdate(p, active = p.idx) {
      sChips.forEach((c, i) => { c.classList.toggle('done', i < p.idx); c.classList.toggle('cur', i === active); });
      const cs = stageOf(Math.min(active, sMoves.length));
      [...$('#sStages').children].forEach((li, s) => {
        li.classList.toggle('done', p.idx >= stageEnd[s]);
        li.classList.toggle('cur', s === cs);
      });
      const a = sChips[active];
      if (a) { const box = $('#sStages'); const r = a.getBoundingClientRect(), br = box.getBoundingClientRect(); if (r.top < br.top || r.bottom > br.bottom) box.scrollTop += r.top - br.top - 60; }
      $('#sScrub').value = p.idx;
      $('#sCounter').textContent = `${p.idx} / ${sMoves.length}`;
      $('#sPlay').textContent = p.playing ? '⏸' : '▶';
      $('#sPrev').disabled = p.idx <= 0;
      $('#sNext').disabled = p.idx >= sMoves.length;
    }

    $('#sNew').onclick = () => newSolve(randomScramble());
    $('#sUse').onclick = () => {
      const list = tokens($('#sCustom').value);
      const bad = list.filter(t => !parseMove(t));
      if (!list.length || bad.length) { $('#sCustom').classList.add('err'); $('#sCustom').title = bad.length ? 'Unknown moves: ' + bad.join(' ') : 'Type some moves'; setTimeout(() => $('#sCustom').classList.remove('err'), 1200); return; }
      newSolve(list);
    };
    $('#sCustom').addEventListener('keydown', e => { if (e.key === 'Enter') $('#sUse').click(); e.stopPropagation(); });
    $('#sPlay').onclick = () => sp.play();
    $('#sNext').onclick = () => { sp.playing = false; sp.step(1); };
    $('#sPrev').onclick = () => { sp.playing = false; sp.step(-1); };
    $('#sFirst').onclick = () => { const s = stageOf(sp.idx); sp.jumpTo(sp.idx > stageStart[Math.min(s, 6)] ? stageStart[Math.min(s, 6)] : stageStart[Math.max(0, s - 1)]); };
    $('#sLast').onclick = () => { const s = stageOf(sp.idx); sp.jumpTo(s >= 7 ? sMoves.length : stageEnd[s]); };
    $('#sScrub').addEventListener('input', e => sp.jumpTo(+e.target.value));
    $('#sPlayStage').onclick = () => { if (sp.playing) return sp.play(); const s = stageOf(sp.idx); if (s < 7) sp.play(stageEnd[s]); };
    document.addEventListener('keydown', e => {
      if (!modal.hidden || $('#tab-solve').hidden || !sp || e.target.tagName === 'INPUT') return;
      if (e.key === ' ') { e.preventDefault(); sp.play(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); sp.playing = false; sp.step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); sp.playing = false; sp.step(-1); }
    });

    document.addEventListener('keydown', e => {
      if (modal.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (practice && [' ', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) { e.preventDefault(); return; }
      if (k === 'Escape') return closeModal();
      if (k === ' ') { e.preventDefault(); return play(); }
      if (k === 'ArrowRight') { e.preventDefault(); playing = false; return step(1); }
      if (k === 'ArrowLeft') { e.preventDefault(); playing = false; return step(-1); }
      if (k === 'Home') return jumpTo(0);
      if (k === 'End') return jumpTo(moves.length);
      if (practice && /^[urfdlbmes]$/i.test(k)) return pInput(k.toUpperCase() + (e.shiftKey ? "'" : ''));
      if (practice && [' ', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) return;
      if (/^[urfdlbmes]$/i.test(k)) return freeMove(k.toUpperCase() + (e.shiftKey ? "'" : ''));
      if (/^[xyz]$/i.test(k)) return freeMove(k.toLowerCase() + (e.shiftKey ? "'" : ''));
    });
  })();

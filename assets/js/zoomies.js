// 3AM Zoomies: the one cabinet in Landon's Arcade you can actually play.
// Rosie is loose in the house at 3am. Jump the clutter, loaf under dad's hand, eat the
// dino nuggets. Enough snacks and she gets the zoomies.
//   Zoomies.mount(el)        builds the playable game inside el
//   Zoomies.attract(canvas)  draws the little demo loop on the cabinet's screen
// Everything is drawn in code; scores stay in this browser (localStorage).
(function () {
    const H = 180, GROUND = 152, SCALE = 3;
    const GRAV = 900, JUMP = 305, JUMP2 = 262;
    const STAND = 19, LOAF = 11;
    const MAX_LIVES = 3, SNACKS_FULL = 18, ZOOM_TIME = 5;
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = a => a[Math.floor(Math.random() * a.length)];

    const C = { k: '#39313f', kd: '#251f2b', o: '#e2893a', od: '#b9652a', w: '#fff4e6', p: '#f59ab4', e: '#dbe84e', c: '#ff5fa2' };
    const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

    // ------------------------------------------------------------
    // Rosie's sprite: built from blocks once, then outlined
    // ------------------------------------------------------------
    // Leg poses: [x, lift] for back pair then front pair.
    const LEGS = {
        run0: [[4, 0], [7, 1], [18, 1], [21, 0]],
        run1: [[7, 1], [9, 0], [16, 0], [18, 1]],
        run2: [[9, 0], [11, 1], [14, 1], [16, 0]],
        run3: [[6, 1], [8, 0], [17, 0], [20, 2]],
        jump: [[3, 2], [5, 3], [20, 3], [22, 2]]
    };
    const FW = 36, FH = 28, FOOT = 26;

    function rosieFrame(pose) {
        const cv = document.createElement('canvas');
        cv.width = FW; cv.height = FH;
        const g = cv.getContext('2d');
        const loaf = pose === 'loaf';
        const oy = loaf ? 15 : pose === 'run1' || pose === 'run2' ? 8 : 7;   // top of the body
        const ox = 4;

        // tail
        if (loaf) { R(g, ox - 1, 22, 5, 3, C.k); R(g, ox - 2, 23, 3, 2, C.kd); }
        else {
            const up = { run0: 0, run1: 1, run2: 2, run3: 1, jump: -1 }[pose];
            R(g, ox, oy - 1, 3, 4, C.k); R(g, ox - 2, oy - 5 + up, 3, 6, C.k); R(g, ox - 1, oy - 8 + up, 3, 4, C.kd);
        }
        // legs, far pair darker
        if (!loaf) LEGS[pose].forEach(([x, lift], i) => {
            const top = oy + 7, bottom = FOOT - lift;
            R(g, ox + x, top, 3, bottom - top, i % 2 ? C.k : C.kd);
            R(g, ox + x, bottom - 2, i % 2 ? 4 : 3, 2, C.w);
        });
        // body: black with calico patches and a white belly
        const bh = loaf ? 11 : 10;
        R(g, ox + 2, oy + 1, 20, bh - 2, C.k); R(g, ox + 3, oy, 18, bh, C.k);
        R(g, ox + 5, oy, 6, 4, C.o); R(g, ox + 7, oy + 4, 3, 2, C.od); R(g, ox + 13, oy + 2, 4, 4, C.o); R(g, ox + 3, oy + 6, 3, 2, C.od);
        R(g, ox + 8, oy + bh - 2, 12, 2, C.w); R(g, ox + 17, oy + 4, 5, bh - 4, C.w);
        if (loaf) { R(g, ox + 15, FOOT - 2, 7, 2, C.w); }
        // head
        const hx = ox + 17, hy = oy - (loaf ? 4 : 6);
        R(g, hx, hy - 3, 2, 3, C.k); R(g, hx + 1, hy - 2, 2, 2, C.k); R(g, hx + 8, hy - 3, 2, 3, C.o); R(g, hx + 7, hy - 2, 2, 2, C.o);
        R(g, hx + 1, hy - 1, 1, 1, C.p); R(g, hx + 8, hy - 1, 1, 1, C.p);
        R(g, hx, hy, 10, 8, C.k); R(g, hx + 1, hy + 8, 8, 1, C.k);
        R(g, hx + 5, hy, 5, 4, C.o); R(g, hx + 4, hy + 1, 2, 3, C.od);            // the split face
        R(g, hx + 4, hy + 5, 6, 3, C.w); R(g, hx + 3, hy + 7, 6, 2, C.w);
        R(g, hx + 7, hy + 4, 2, 1, C.p);
        if (pose === 'hurt') { R(g, hx + 2, hy + 3, 2, 1, C.w); }
        R(g, hx + 2, hy + 2, 2, 3, C.e); R(g, hx + 3, hy + 2, 1, 3, '#111');
        R(g, hx + 7, hy + 1, 2, 2, C.e); R(g, hx + 8, hy + 1, 1, 2, '#111');
        R(g, hx + 1, hy + 9, 7, 1, C.c);                                           // collar

        // outline so a black cat reads in a dark house
        const src = g.getImageData(0, 0, FW, FH), a = src.data, out = g.createImageData(FW, FH);
        out.data.set(a);
        const solid = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH && a[(y * FW + x) * 4 + 3] > 0;
        for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
            if (solid(x, y) || !(solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) continue;
            out.data.set([12, 8, 20, 255], (y * FW + x) * 4);
        }
        g.putImageData(out, 0, 0);
        return cv;
    }
    let frames = null;
    const sprite = name => {
        frames = frames || Object.fromEntries([...Object.keys(LEGS), 'loaf'].map(p => [p, rosieFrame(p)]));
        return frames[name];
    };

    // ------------------------------------------------------------
    // The house
    // ------------------------------------------------------------
    const ROOMS = [
        { name: 'BEDROOM', wall: '#4c4f93', dots: '#575aa3', trim: '#8387c9' },
        { name: 'HALLWAY', wall: '#8a4f6b', dots: '#97597a', trim: '#cf8fae' },
        { name: 'KITCHEN', wall: '#3f7a78', dots: '#4a8886', trim: '#8fcbc4' },
        { name: 'LIVING ROOM', wall: '#7b5a3e', dots: '#886648', trim: '#d0a87c' }
    ];
    const ROOM_W = 460, PARALLAX = 0.5;

    const PROPS = {
        window(g, x) {
            R(g, x, 30, 54, 58, '#e9e3f5'); R(g, x + 4, 34, 46, 50, '#141737');
            R(g, x + 33, 39, 8, 12, '#fff3b8'); R(g, x + 31, 41, 12, 8, '#fff3b8'); R(g, x + 35, 43, 2, 2, '#dccb82'); R(g, x + 38, 46, 2, 2, '#dccb82');
            [[10, 42], [17, 58], [40, 64], [12, 74]].forEach(([a, b]) => R(g, x + a, b, 1, 1, '#fff'));
            R(g, x + 26, 34, 2, 50, '#e9e3f5'); R(g, x + 4, 58, 46, 2, '#e9e3f5'); R(g, x - 3, 88, 60, 4, '#fff');
        },
        clock(g, x) {
            R(g, x, 34, 40, 20, '#17121f'); R(g, x + 2, 36, 36, 16, '#2a0c10');
            const seg = (a, b, w, h) => R(g, x + a, 36 + b, w, h, '#ff4b3a');
            seg(7, 3, 6, 2); seg(11, 3, 2, 10); seg(7, 7, 6, 2); seg(7, 11, 6, 2);      // 3
            seg(15, 5, 2, 2); seg(15, 9, 2, 2);
            [19, 28].forEach(o => { seg(o, 3, 6, 2); seg(o, 11, 6, 2); seg(o, 3, 2, 10); seg(o + 4, 3, 2, 10); });   // 00
        },
        frame(g, x, c = '#f5c542') {
            R(g, x, 38, 34, 28, c); R(g, x + 3, 41, 28, 22, '#e8dcc6');
            R(g, x + 9, 47, 16, 12, C.k); R(g, x + 9, 43, 4, 4, C.k); R(g, x + 21, 43, 4, 4, C.o); R(g, x + 17, 47, 8, 6, C.o);      // her school photo
            R(g, x + 13, 54, 8, 5, C.w); R(g, x + 12, 50, 3, 3, C.e); R(g, x + 19, 50, 3, 3, C.e); R(g, x + 13, 50, 1, 3, '#111'); R(g, x + 20, 50, 1, 3, '#111'); R(g, x + 16, 54, 2, 1, C.p);
        },
        lamp(g, x) {
            R(g, x + 11, 74, 3, 74, '#3a2f3f'); R(g, x + 4, 146, 17, 4, '#3a2f3f');
            R(g, x + 4, 56, 17, 6, '#ffe9a6'); R(g, x + 1, 62, 23, 12, '#ffd970');
            g.globalAlpha = 0.12; R(g, x - 12, 74, 49, 74, '#ffe9a6'); g.globalAlpha = 1;
        },
        fridge(g, x) {
            R(g, x, 50, 46, 100, '#cfd8dc'); R(g, x, 82, 46, 2, '#8fa0a8'); R(g, x + 39, 62, 3, 14, '#8fa0a8'); R(g, x + 39, 90, 3, 22, '#8fa0a8');
            R(g, x + 8, 60, 12, 10, '#fff'); R(g, x + 10, 62, 8, 2, '#e34d6f'); R(g, x + 23, 58, 5, 5, '#f5c542');
        },
        shelf(g, x) {
            R(g, x, 78, 62, 4, '#5a3d28');
            [['#e34d6f', 16], ['#46b0d9', 20], ['#f5c542', 14], ['#8bc34a', 18], ['#b07be0', 16]].forEach(([c, h], i) => R(g, x + 4 + i * 8, 78 - h, 7, h, c));
            R(g, x + 48, 66, 9, 12, '#7cc46a'); R(g, x + 50, 60, 5, 6, '#5aa34a');
        },
        tv(g, x) {
            R(g, x, 62, 78, 48, '#15121c'); R(g, x + 3, 65, 72, 42, '#27305e');
            R(g, x + 12, 92, 54, 3, '#e9e3f5'); R(g, x + 12, 86, 54, 1, '#e34d6f'); R(g, x + 24, 78, 7, 14, '#f0b48a'); R(g, x + 44, 78, 7, 14, '#f0b48a');
            R(g, x - 6, 124, 90, 26, '#4a3222'); R(g, x + 34, 110, 10, 14, '#15121c');
        },
        // Rosie's cat tree really is shaped like a shark.
        shark(g, x) {
            R(g, x + 16, 96, 12, 50, '#d8c3a0'); for (let i = 0; i < 6; i++) R(g, x + 16, 100 + i * 8, 12, 1, '#b79d74');
            R(g, x, 144, 46, 6, '#6f8fa8'); R(g, x, 64, 46, 34, '#7fa3bf'); R(g, x + 16, 52, 10, 12, '#7fa3bf'); R(g, x + 20, 46, 6, 8, '#7fa3bf');
            R(g, x + 6, 78, 34, 18, '#b3364f'); for (let i = 0; i < 6; i++) { R(g, x + 7 + i * 6, 78, 3, 4, '#fff'); R(g, x + 7 + i * 6, 92, 3, 4, '#fff'); }
            R(g, x + 9, 70, 3, 3, '#111'); R(g, x + 34, 70, 3, 3, '#111');
        }
    };
    const LAYOUT = [
        [['window', 60], ['clock', 160], ['frame', 250], ['lamp', 350]],
        [['frame', 50], ['lamp', 130], ['frame', 200, '#46b0d9'], ['window', 290], ['frame', 390, '#e34d6f']],
        [['fridge', 60], ['shelf', 150], ['window', 260], ['clock', 360]],
        [['shark', 60], ['frame', 140], ['tv', 220], ['lamp', 360]]
    ];
    const roomAt = dist => Math.floor((dist * PARALLAX + 60) / ROOM_W);

    function drawHouse(g, W, dist) {
        const bx = dist * PARALLAX;
        for (let i = Math.floor(bx / ROOM_W); i * ROOM_W < bx + W; i++) {
            const x0 = Math.round(i * ROOM_W - bx), room = ROOMS[i % ROOMS.length];
            R(g, x0, 0, ROOM_W, GROUND, room.wall);
            for (let x = 0; x < ROOM_W; x += 20) if (x0 + x > -20 && x0 + x < W) for (let y = 10; y < 130; y += 20) R(g, x0 + x + ((y / 10) % 4 === 1 ? 0 : 10), y, 3, 3, room.dots);
            R(g, x0, GROUND - 10, ROOM_W, 10, room.trim); R(g, x0, GROUND - 10, ROOM_W, 1, '#fff');
            LAYOUT[i % ROOMS.length].forEach(([p, x, c]) => { if (x0 + x < W + 20 && x0 + x > -110) PROPS[p](g, x0 + x, c); });
            R(g, x0 - 6, 0, 12, GROUND, '#2b2033'); R(g, x0 - 4, 0, 2, GROUND, '#5a4868');          // doorway
        }
        g.globalAlpha = 0.3; R(g, 0, 0, W, GROUND, '#0b0a2a'); g.globalAlpha = 1;                   // lights are off
        R(g, 0, GROUND, W, H - GROUND, '#6b4630'); R(g, 0, GROUND, W, 2, '#a9754f');
        [[2, 5, 150, 0], [8, 8, 190, 70], [17, 11, 240, 130]].forEach(([top, h, len, off], r) => {    // floorboards, wider up close
            R(g, 0, GROUND + top + h, W, 1, '#54361f');
            for (let i = Math.floor((dist + off) / len); i * len - dist - off < W; i++) {
                const x = Math.round(i * len - dist - off);
                if ((i + r) % 2) R(g, x, GROUND + top, len, h, '#744d35');
                R(g, x, GROUND + top, 1, h, '#54361f');
            }
        });
    }

    // ------------------------------------------------------------
    // Things in the house. x is the left edge, y the top; `hit` is the box that counts.
    // ------------------------------------------------------------
    const THINGS = {
        cup: { w: 11, h: 15, draw(g, x, y) { R(g, x, y, 11, 15, '#dff3ff'); R(g, x + 1, y + 4, 9, 10, '#5cb8ea'); R(g, x + 2, y + 4, 7, 1, '#fff'); R(g, x + 2, y + 1, 1, 12, '#fff'); } },
        spray: { w: 12, h: 22, draw(g, x, y) { R(g, x + 1, y + 9, 10, 13, '#46c9e0'); R(g, x + 3, y + 12, 6, 6, '#fff'); R(g, x + 4, y + 5, 4, 4, '#fff'); R(g, x - 1, y, 10, 5, '#e33b4e'); R(g, x + 1, y + 5, 2, 4, '#e33b4e'); } },
        clippers: { w: 16, h: 18, draw(g, x, y) { R(g, x + 1, y, 3, 8, '#e8edf2'); R(g, x + 12, y, 3, 8, '#e8edf2'); R(g, x + 4, y + 2, 2, 5, '#b9c3cc'); R(g, x + 10, y + 2, 2, 5, '#b9c3cc'); R(g, x + 5, y + 6, 6, 5, '#8d99a5'); R(g, x + 1, y + 10, 5, 8, '#ff5d5d'); R(g, x + 10, y + 10, 5, 8, '#ff5d5d'); } },
        vacuum: { w: 24, h: 10, vx: 34, draw(g, x, y, t) { R(g, x, y + 2, 24, 7, '#20242c'); R(g, x + 2, y, 20, 3, '#3b424f'); R(g, x + 9, y + 1, 6, 1, t % 0.5 < 0.25 ? '#4dff88' : '#1b5c35'); R(g, x + 2, y + 5, 20, 1, '#59616f'); R(g, x + 3, y + 9, 4, 1, '#000'); R(g, x + 17, y + 9, 4, 1, '#000'); } },
        // Dad reaching down to pick her up: she has to loaf under it.
        hand: { w: 24, h: GROUND - 14, top: true, draw(g, x, y, t) {
            const b = GROUND - 14;
            R(g, x + 5, 0, 14, b - 34, '#7a2e45'); R(g, x + 4, b - 36, 16, 5, '#93405a');
            R(g, x + 7, b - 31, 10, 12, '#e8b08a'); R(g, x + 3, b - 20, 18, 11, '#f0bd98');
            [0, 6, 12].forEach((o, i) => R(g, x + 4 + o, b - 9, 4, 8 - (i === 1 ? 0 : 2), '#f0bd98')); R(g, x - 1, b - 18, 5, 8, '#e8b08a');
        } }
    };
    const SOFAS = {
        couch: { w: 92, h: 32, draw(g, x, y) { R(g, x, y, 92, 32, '#b5502c'); R(g, x, y, 92, 3, '#d96c42'); R(g, x + 12, y + 15, 33, 12, '#cc5f38'); R(g, x + 47, y + 15, 33, 12, '#cc5f38'); R(g, x, y + 8, 11, 24, '#9c4122'); R(g, x + 81, y + 8, 11, 24, '#9c4122'); } },
        ottoman: { w: 56, h: 22, draw(g, x, y) { R(g, x, y, 56, 18, '#5a6bb5'); R(g, x, y, 56, 3, '#8294dd'); R(g, x + 4, y + 18, 5, 4, '#2b2033'); R(g, x + 47, y + 18, 5, 4, '#2b2033'); R(g, x + 27, y + 6, 2, 2, '#39467f'); } }
    };
    const SNACKS = {
        nugget: { w: 12, h: 10, pts: 10, snack: 1, draw(g, x, y) { R(g, x + 2, y + 3, 8, 5, '#e0a03c'); R(g, x + 8, y, 4, 4, '#e0a03c'); R(g, x, y + 4, 3, 2, '#c9872a'); R(g, x + 3, y + 8, 2, 2, '#c9872a'); R(g, x + 7, y + 8, 2, 2, '#c9872a'); R(g, x + 3, y + 3, 5, 1, '#f7c96c'); R(g, x + 10, y + 1, 1, 1, '#5a3410'); } },
        ketchup: { w: 10, h: 18, pts: 50, snack: 4, draw(g, x, y) { R(g, x + 3, y, 4, 4, '#fff'); R(g, x + 1, y + 4, 8, 14, '#d92332'); R(g, x + 2, y + 8, 6, 6, '#fff'); R(g, x + 4, y + 9, 2, 3, '#d92332'); R(g, x + 2, y + 5, 1, 2, '#ff8a8f'); } }
    };

    // Little fake "arcade" scores to beat, so the board is never empty.
    const HOUSE = [['ROS', 3000], ['DSY', 1800], ['DAD', 900], ['MLY', 500], ['CIC', 1]];
    const STORE = 'zoomies-scores';
    const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
    const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
    const myScores = () => { const s = load(STORE, []); return Array.isArray(s) ? s.filter(x => Array.isArray(x) && /^[A-Z0-9]{1,3}$/.test(x[0]) && Number.isFinite(x[1])) : []; };
    const board = () => [...myScores().map(s => [...s, true]), ...HOUSE].sort((a, b) => b[1] - a[1]).slice(0, 6);

    const CAUGHT = {
        cup: 'knocked over the water. it was in the way.',
        spray: 'the spray bottle. this is a betrayal.',
        clippers: 'nail clippers. we do not speak of this.',
        vacuum: 'the floor robot won this round.',
        hand: 'dad picked you up. unacceptable.'
    };

    // ------------------------------------------------------------
    // Game rules, separate from the page so they can run on their own
    // ------------------------------------------------------------
    class Run {
        constructor(W, on = () => {}) {
            this.W = W; this.on = on;
            this.px = W < 280 ? 26 : 46;
            this.pace = W < 280 ? 0.82 : 1;       // narrow screens see less of the hallway ahead
            this.t = 0; this.dist = 0; this.points = 0; this.lives = MAX_LIVES; this.snacks = 0;
            this.y = GROUND; this.vy = 0; this.jumps = 0; this.grounded = true; this.coyote = 0; this.buffer = 0;
            this.held = false; this.loafHeld = false; this.loafing = false;
            this.zoom = 0; this.safe = 0; this.over = false; this.lastHit = null;
            this.things = []; this.sofas = []; this.snackList = []; this.bits = []; this.pops = [];
            this.next = W * 0.7; this.room = 0; this.banner = 2.2; this.lastKind = '';
        }
        get speed() { return (112 + Math.min(this.t, 100) * 1.4) * this.pace * (this.zoom > 0 ? 1.45 : 1); }
        get score() { return Math.floor(this.dist / 10) + this.points; }

        press() { this.buffer = 0.12; this.held = true; }
        release() { this.held = false; if (this.vy < -120) this.vy *= 0.5; }
        loaf(on) { this.loafHeld = on; }

        step(dt) {
            if (this.over) return;
            this.t += dt;
            const v = this.speed, dx = v * dt;
            this.dist += dx;
            this.safe = Math.max(0, this.safe - dt); this.banner = Math.max(0, this.banner - dt);
            if (this.zoom > 0) {
                this.zoom -= dt;
                this.snacks = Math.max(0, this.zoom / ZOOM_TIME * SNACKS_FULL);
                if (this.zoom <= 0) { this.zoom = 0; this.snacks = 0; this.safe = 1.2; this.on('zoomEnd'); }
            }
            const room = roomAt(this.dist);
            if (room !== this.room) { this.room = room; this.banner = 2.2; }

            // ---- Rosie ----
            this.buffer = Math.max(0, this.buffer - dt); this.coyote = Math.max(0, this.coyote - dt);
            if (this.buffer > 0) {
                if (this.grounded || this.coyote > 0) { this.vy = -JUMP; this.jumps = 1; this.grounded = false; this.coyote = 0; this.buffer = 0; this.on('jump'); if (!this.held) this.vy *= 0.75; }
                else if (this.jumps < 2) { this.vy = -JUMP2; this.jumps = 2; this.buffer = 0; this.on('jump2'); this.puff(this.px + 12, this.y, 5, '#fff'); }
            }
            const was = this.y;
            if (!this.grounded) {
                this.vy += GRAV * (this.loafHeld && this.vy > -60 ? 2.2 : 1) * dt;      // loaf in the air = drop faster
                this.y += this.vy * dt;
            }
            for (const s of this.sofas) s.x -= dx;
            const under = this.sofas.find(s => this.px + 22 > s.x && this.px + 6 < s.x + s.w && was <= s.y + 0.5 && this.y >= s.y - 0.5);
            const floor = under && this.vy >= 0 ? under.y : GROUND;
            if (this.grounded && this.y < floor - 0.5) { this.grounded = false; this.vy = 0; this.coyote = 0.09; this.jumps = 1; }
            if (!this.grounded && this.vy >= 0 && this.y >= floor) { this.y = floor; this.vy = 0; this.grounded = true; this.jumps = 0; this.puff(this.px + 12, floor, 3, '#d8c6b0'); }
            this.loafing = this.loafHeld && this.grounded;

            // ---- the world ----
            const top = this.y - (this.loafing ? LOAF : STAND), L = this.px + 5, Rt = this.px + 25;
            for (const o of this.things) {
                o.x -= dx + (o.vx || 0) * dt;
                if (o.hit) { o.x += o.kx * dt; o.y += o.ky * dt; o.ky += 700 * dt; continue; }
                const inset = 2, oTop = o.top ? 0 : o.y + inset, oBot = o.top ? o.h : o.y + o.h;
                if (Rt > o.x + inset && L < o.x + o.w - inset && this.y > oTop && top < oBot) {
                    if (this.zoom > 0) { o.hit = true; o.kx = rand(180, 320); o.ky = -rand(220, 320); this.add(25, o.x, GROUND - 40); this.on('smash'); }
                    else if (this.safe <= 0) this.hurt(o);
                }
            }
            for (const s of this.snackList) {
                s.x -= dx;
                if (!s.got && Rt + 2 > s.x && L - 2 < s.x + s.w && this.y + 2 > s.y && top - 3 < s.y + s.h) {
                    s.got = true; this.add(s.pts, s.x, s.y);
                    if (this.zoom <= 0) {
                        this.snacks = Math.min(SNACKS_FULL, this.snacks + s.snack);
                        if (this.snacks >= SNACKS_FULL) { this.zoom = ZOOM_TIME; this.on('zoom'); }
                    }
                    this.on(s.snack > 1 ? 'ketchup' : 'snack');
                }
            }
            const on = o => o.x > -110 && !(o.hit && o.y > H + 60);
            this.things = this.things.filter(on); this.sofas = this.sofas.filter(on); this.snackList = this.snackList.filter(s => on(s) && !s.got);
            for (const b of this.bits) { b.t -= dt; b.x += b.vx * dt - dx * 0.6; b.y += b.vy * dt; b.vy += 300 * dt; }
            for (const p of this.pops) { p.t -= dt; p.y -= 26 * dt; p.x -= dx * 0.4; }
            this.bits = this.bits.filter(b => b.t > 0); this.pops = this.pops.filter(p => p.t > 0);

            this.next -= dx;
            if (this.next <= 0) this.next = this.spawn(this.W + 30) + v / (this.zoom > 0 ? 1.45 : 1) * rand(0.85, 1.5);
        }

        hurt(o) {
            this.lives--; this.safe = 1.6; this.lastHit = o.kind;
            this.puff(this.px + 20, this.y - 10, 10, '#ff5d7d');
            if (this.lives <= 0) { this.over = true; this.on('over'); } else this.on('hurt');
        }
        add(n, x, y) { this.points += n; this.pops.push({ x, y, t: 0.8, s: `+${n}` }); }
        puff(x, y, n, c) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: rand(-50, 50), vy: rand(-80, -10), t: rand(0.2, 0.5), c }); }

        // Adds one set piece starting at x, returns how long it is.
        spawn(x) {
            const menu = ['cup', 'cup', 'row', 'ottoman'];
            if (this.t > 8) menu.push('hand', 'spray', 'couch');
            if (this.t > 18) menu.push('vacuum', 'clippers', 'hand');
            if (this.t > 35) menu.push('double', 'vacuum', 'couch');
            let kind = pick(menu);
            if (kind === this.lastKind) kind = pick(menu);
            this.lastKind = kind;
            const thing = (k, at) => this.things.push({ ...THINGS[k], kind: k, x: at, y: GROUND - THINGS[k].h });
            const snack = (k, at, up) => this.snackList.push({ ...SNACKS[k], kind: k, x: at, y: GROUND - up - SNACKS[k].h });
            const treat = this.t > 12 && Math.random() < 0.22 ? 'ketchup' : 'nugget';
            const arc = (mid, peak) => [-34, -17, 0, 17, 34].forEach(o => snack('nugget', mid + o - 6, peak - Math.abs(o) ** 2 / 48));
            switch (kind) {
                case 'row': [0, 18, 36, 54].forEach(o => snack('nugget', x + o, 6)); return 66;
                case 'hand': thing('hand', x + 30); [0, 34, 68].forEach(o => snack('nugget', x + o, 1)); return 84;
                case 'vacuum': thing('vacuum', x + 70); return 94;
                case 'double': thing('cup', x); thing('cup', x + 13); arc(x + 12, 46); return 30;
                case 'couch': case 'ottoman': {
                    const s = SOFAS[kind];
                    this.sofas.push({ ...s, kind, x, y: GROUND - s.h });
                    for (let i = 0; i < Math.floor(s.w / 24); i++) snack('nugget', x + 10 + i * 24, s.h + 4);
                    if (treat === 'ketchup') snack('ketchup', x + s.w / 2 - 5, s.h + 40);
                    if (kind === 'couch' && this.t > 35 && Math.random() < 0.5) { thing('cup', x + s.w + 46); return s.w + 60; }
                    return s.w;
                }
                default: thing(kind, x); if (treat === 'ketchup') snack('ketchup', x, 48); else if (Math.random() < 0.6) arc(x + 5, 46); return 20;
            }
        }
    }

    function drawRun(g, r, opts = {}) {
        const W = r.W, calm = reduced();
        drawHouse(g, W, r.dist);
        r.sofas.forEach(s => s.draw(g, Math.round(s.x), s.y));
        r.things.forEach(o => o.draw(g, Math.round(o.x), Math.round(o.y), r.t));
        r.snackList.forEach((s, i) => s.draw(g, Math.round(s.x), Math.round(s.y + (calm ? 0 : Math.sin(r.t * 5 + s.x / 30) * 1.5))));
        const pose = r.loafing ? 'loaf' : !r.grounded ? 'jump' : `run${Math.floor(r.dist / 13) % 4}`;
        const im = sprite(pose), x = r.px - 4, y = Math.round(r.y) - FOOT;
        if (r.zoom > 0) {
            ['#ff3d9a', '#ffe14a', '#2ee6ff'].forEach((c, i) => { g.globalAlpha = 0.75; R(g, 0, Math.round(r.y) - 15 + i * 4, r.px + 2 - (calm ? 0 : (r.dist * (i + 2)) % 12), 3, c); });
            g.globalAlpha = 1;
        }
        const blink = r.safe > 0 && r.zoom <= 0 && !r.over && Math.floor(r.t * 12) % 2;
        if (blink) g.globalAlpha = calm ? 0.6 : 0.35;
        g.drawImage(im, x, y);
        g.globalAlpha = 1;
        r.bits.forEach(b => R(g, Math.round(b.x), Math.round(b.y), 2, 2, b.c));
        g.textAlign = 'center';
        g.font = "8px 'Press Start 2P', monospace";
        r.pops.forEach(p => { g.fillStyle = '#000'; g.fillText(p.s, Math.round(p.x) + 7, Math.round(p.y) + 1); g.fillStyle = '#ffe14a'; g.fillText(p.s, Math.round(p.x) + 6, Math.round(p.y)); });
        if (!opts.plain && (r.banner > 0 || r.zoom > 0)) {
            const msg = r.zoom > 0 ? 'ZOOMIES!!' : ROOMS[r.room % ROOMS.length].name;
            g.font = `${r.zoom > 0 ? 14 : 8}px 'Press Start 2P', monospace`;
            g.fillStyle = '#000'; g.fillText(msg, W / 2 + 1, 23); g.fillStyle = r.zoom > 0 ? '#ffe14a' : '#fff'; g.fillText(msg, W / 2, 22);
        }
    }

    function setup(canvas, W) {
        canvas.width = W * SCALE; canvas.height = H * SCALE;
        const g = canvas.getContext('2d');
        g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        g.imageSmoothingEnabled = false;
        return g;
    }

    // ------------------------------------------------------------
    // A simple autopilot for the cabinet's attract screen
    // ------------------------------------------------------------
    function autopilot(r) {
        const ahead = r.things.filter(o => !o.hit && o.x + o.w > r.px).sort((a, b) => a.x - b.x)[0];
        if (!ahead) { r.loaf(false); return; }
        const secs = (ahead.x - (r.px + 25)) / (r.speed + (ahead.vx || 0));
        if (ahead.top) { r.loaf(secs < 0.22); return; }
        r.loaf(false);
        if (secs < 0.17 && secs > -0.05 && r.grounded) r.press();
    }

    function attract(canvas) {
        const W = 220, g = setup(canvas, W);
        let r = new Run(W), last = 0, seen = false, raf = 0;
        r.t = 10;
        for (let i = 0; i < 240; i++) { autopilot(r); r.step(1 / 60); }
        drawRun(g, r, { plain: true });
        if (reduced()) return;
        const tick = now => {
            if (!canvas.isConnected || !seen) { raf = 0; return; }
            if (now - last > 33) {
                const dt = Math.min(0.05, (now - last) / 1000); last = now;
                for (let i = 0; i < 3; i++) { autopilot(r); r.step(dt / 3); }
                if (r.over || r.t > 60) { r = new Run(W); r.t = 10; }
                drawRun(g, r, { plain: true });
            }
            raf = requestAnimationFrame(tick);
        };
        new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }).observe(canvas);
    }

    // ------------------------------------------------------------
    // The playable cabinet
    // ------------------------------------------------------------
    function mount(el) {
        el.innerHTML = `
            <div class="zm">
                <div class="zm-hud">
                    <span class="zm-lives" role="img"></span>
                    <span class="zm-meter" aria-hidden="true"><i></i><b>ZOOMIES</b></span>
                    <span class="zm-score"><small>SCORE</small><b>00000</b></span>
                    <span class="zm-best"><small>HI</small><b>00000</b></span>
                </div>
                <div class="zm-screen">
                    <canvas tabindex="0" aria-label="3AM Zoomies game screen. Space to jump, down arrow to loaf, P to pause."></canvas>
                    <div class="zm-over" data-state="ready"></div>
                </div>
                <div class="zm-panel">
                    <button type="button" class="zm-btn loaf" data-act="loaf"><i></i>LOAF</button>
                    <div class="zm-mini">
                        <button type="button" data-act="pause" disabled>PAUSE</button>
                        <button type="button" data-act="sound" aria-pressed="false">SOUND OFF</button>
                    </div>
                    <button type="button" class="zm-btn jump" data-act="jump"><i></i>JUMP</button>
                </div>
                <div class="zm-info">
                    <div class="zm-board"><h3>Top cats</h3><ol></ol></div>
                    <div class="zm-how">
                        <h3>How to play</h3>
                        <ul>
                            <li><b>Jump</b> with space, the up arrow, or a tap. Hold it to go higher, press again in the air for a second jump.</li>
                            <li><b>Loaf</b> with the down arrow or the yellow button to slide under dad's hand.</li>
                            <li><b>Dino nuggets</b> are 10 points, <b>ketchup</b> is 50. Fill the meter and nothing can stop her for five seconds.</li>
                        </ul>
                    </div>
                </div>
            </div>`;
        const q = s => el.querySelector(s);
        const canvas = q('canvas'), over = q('.zm-over'), root = q('.zm');
        let W = 0, g, r, state = 'ready', last = 0, acc = 0, raf = 0, inView = false, hud = '';

        // ---- sound: tiny square-wave blips, off until asked for ----
        let sound = load('zoomies-sound', false) === true, ac = null;
        const blip = (f0, f1, len, type = 'square', vol = 0.05) => {
            if (!sound) return;
            try {
                ac = ac || new (window.AudioContext || window.webkitAudioContext)();
                if (ac.state === 'suspended') ac.resume();
                const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
                o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
                v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
                o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len);
            } catch { /* no audio, no problem */ }
        };
        const SFX = {
            jump: () => blip(260, 520, 0.12), jump2: () => blip(380, 760, 0.12), snack: () => blip(780, 1180, 0.07), ketchup: () => blip(520, 1560, 0.18),
            hurt: () => blip(420, 90, 0.3, 'sawtooth'), smash: () => blip(180, 60, 0.14, 'sawtooth'), zoom: () => blip(300, 1800, 0.5), over: () => blip(500, 60, 0.7, 'sawtooth')
        };
        const paintSound = () => { const b = q('[data-act="sound"]'); b.textContent = sound ? 'SOUND ON' : 'SOUND OFF'; b.setAttribute('aria-pressed', sound); };

        const pad = n => String(n).padStart(5, '0');
        const best = () => Math.max(...board().map(s => s[1]));
        function paintHud() {
            const key = `${r.score}|${r.lives}|${r.snacks.toFixed(1)}|${r.zoom > 0}`;
            if (key === hud) return;
            hud = key;
            q('.zm-score b').textContent = pad(r.score);
            q('.zm-best b').textContent = pad(Math.max(best(), r.score));
            q('.zm-lives').innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => `<i class="${i < r.lives ? '' : 'gone'}"></i>`).join('');
            q('.zm-lives').setAttribute('aria-label', `${r.lives} of ${MAX_LIVES} lives left`);
            q('.zm-meter i').style.width = `${r.snacks / SNACKS_FULL * 100}%`;
            q('.zm-meter').classList.toggle('on', r.zoom > 0);
        }
        function paintBoard(mine) {
            let marked = false;
            q('.zm-board ol').innerHTML = board().map(([n, s, me]) => {
                const hit = !marked && me && mine && mine[0] === n && mine[1] === s;
                if (hit) marked = true;
                return `<li class="${hit ? 'new' : me ? 'me' : ''}"><span>${n}</span><b>${pad(s)}</b></li>`;
            }).join('');
        }

        function size() {
            const w = q('.zm-screen').clientWidth;
            const want = w && w < 560 ? 216 : 340;
            if (want !== W && state !== 'play' && state !== 'pause') {
                W = want; g = setup(canvas, W);
                canvas.style.aspectRatio = `${W} / ${H}`;
                r = new Run(W, ev => SFX[ev]?.());
                r.banner = 0;
                hud = '';
            }
            if (r) { drawRun(g, r); paintHud(); }
        }

        function show(next, html) {
            state = next;
            over.dataset.state = next;
            over.innerHTML = html || '';
            over.hidden = !html;
            root.classList.toggle('playing', next === 'play');
            const p = q('[data-act="pause"]');
            p.disabled = next !== 'play' && next !== 'pause';
            p.textContent = next === 'pause' ? 'RESUME' : 'PAUSE';
        }
        const ready = () => show('ready', `<p class="zm-title">3AM<br>ZOOMIES</p><p>rosie is loose. dad is asleep.</p><button type="button" class="zm-go" data-act="start">INSERT COIN</button><small>3 lives (she already used the other 6)</small>`);

        function start() {
            W = 0; state = 'ready'; size();
            r.banner = 2.2;
            show('play');
            canvas.focus({ preventScroll: true });
            go();
        }
        function go() { last = performance.now(); acc = 0; if (!raf) raf = requestAnimationFrame(tick); }
        function pause() {
            if (state !== 'play') return;
            r.release(); r.loaf(false);
            show('pause', `<p class="zm-title sm">PAUSED</p><button type="button" class="zm-go" data-act="resume">KEEP RUNNING</button>`);
        }
        function resume() { if (state !== 'pause') return; show('play'); canvas.focus({ preventScroll: true }); go(); }

        function tick(now) {
            raf = 0;
            if (state !== 'play') return;
            acc += Math.min(0.1, (now - last) / 1000); last = now;
            while (acc >= 1 / 120 && !r.over) { r.step(1 / 120); acc -= 1 / 120; }
            drawRun(g, r); paintHud();
            if (r.over) { finish(); return; }
            raf = requestAnimationFrame(tick);
        }

        function finish() {
            const s = r.score, ranks = s > 0 && s > (board()[5]?.[1] ?? 0);
            const line = `<p class="zm-title sm">CAUGHT!</p><p>${CAUGHT[r.lastHit]}</p><p class="zm-final">${pad(s)}</p>`;
            const again = `<button type="button" class="zm-go" data-act="start">PLAY AGAIN</button>`;
            // A short beat first, so a frantic jump press doesn't skip this screen.
            show('wait', line);
            setTimeout(() => {
                if (state !== 'wait') return;
                show('over', ranks
                    ? `${line}<form class="zm-form"><label for="zmIn">NEW HIGH SCORE! INITIALS:</label><span><input id="zmIn" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${(load('zoomies-name', '') + '').replace(/[^A-Z0-9]/g, '').slice(0, 3)}"><button class="zm-go">OK</button></span></form>`
                    : line + again);
                if (inView) over.querySelector('input, button')?.focus({ preventScroll: true });
            }, 650);
        }
        over.addEventListener('submit', e => {
            e.preventDefault();
            const name = (e.target.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'YOU').slice(0, 3);
            const mine = [name, r.score];
            save('zoomies-name', name);
            save(STORE, [...myScores(), mine].sort((a, b) => b[1] - a[1]).slice(0, 6));
            paintBoard(mine);
            hud = ''; paintHud();
            show('over', `<p class="zm-title sm">NICE, ${name}</p><p>you're number ${board().findIndex(b => b[2] && b[0] === name && b[1] === mine[1]) + 1} on this machine.</p><p class="zm-final">${pad(mine[1])}</p><button type="button" class="zm-go" data-act="start">PLAY AGAIN</button>`);
            over.querySelector('button').focus({ preventScroll: true });
        });

        // ---- controls ----
        const act = { start, resume, pause: () => (state === 'pause' ? resume() : pause()), sound: () => { sound = !sound; save('zoomies-sound', sound); paintSound(); SFX.snack(); if (state === 'play') canvas.focus({ preventScroll: true }); } };
        el.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) act[b.dataset.act](); });

        const JUMPS = ['Space', 'ArrowUp', 'KeyW'], LOAFS = ['ArrowDown', 'KeyS'];
        addEventListener('keydown', e => {
            if (!inView || e.ctrlKey || e.metaKey || e.altKey) return;
            if (state === 'pause' && e.code === 'KeyP') { resume(); return; }
            if (state !== 'play') return;
            if (JUMPS.includes(e.code)) { e.preventDefault(); if (!e.repeat) r.press(); }
            else if (LOAFS.includes(e.code)) { e.preventDefault(); r.loaf(true); }
            else if (e.code === 'KeyP' || e.code === 'Escape') pause();
        });
        addEventListener('keyup', e => {
            if (state !== 'play') return;
            if (JUMPS.includes(e.code)) { e.preventDefault(); r.release(); }
            else if (LOAFS.includes(e.code)) r.loaf(false);
        });
        // Tap the screen to jump; the two big buttons work with mouse and touch.
        const hold = (node, down, up) => {
            node.addEventListener('pointerdown', e => {
                if (state !== 'play' || (e.pointerType === 'mouse' && e.button)) return;
                e.preventDefault(); node.classList.add('down'); try { node.setPointerCapture(e.pointerId); } catch { /* fine */ } down();
            });
            ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => node.addEventListener(n, () => { if (node.classList.contains('down')) { node.classList.remove('down'); up(); } }));
            node.addEventListener('contextmenu', e => e.preventDefault());
        };
        hold(canvas, () => r.press(), () => r.release());
        hold(q('.zm-btn.jump'), () => r.press(), () => r.release());
        hold(q('.zm-btn.loaf'), () => r.loaf(true), () => r.loaf(false));

        // Pause whenever nobody can see it.
        document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
        addEventListener('blur', pause);
        new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; if (!inView) pause(); }, { threshold: 0.25 }).observe(canvas);
        new ResizeObserver(size).observe(q('.zm-screen'));

        paintSound(); paintBoard(); size(); ready();
        document.fonts?.load("8px 'Press Start 2P'").then(() => { if (state === 'ready') size(); }).catch(() => {});
    }

    window.Zoomies = { mount, attract, Run, autopilot, draw: drawRun, setup };
})();

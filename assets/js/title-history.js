// Title History: five years of Steam Replay as a championship lineage. Whatever got the most
// playtime in a month holds the belt; pick a month (or a year) and the belt is re-engraved for it.
// Data: data/steam_replay.json. arcade.js calls TitleHistory.mount(section, data).
window.TitleHistory = (function () {
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th');
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    const pctText = p => p ? `${p}%` : '<1%';

    // The belt. Text and art are swapped in by paint().
    const BELT = `
<svg class="th-belt" viewBox="0 0 640 220" role="img" aria-label="Championship belt">
  <defs>
    <linearGradient id="thGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".28" stop-color="#e9b63a"/><stop offset=".5" stop-color="#fbe08a"/><stop offset=".72" stop-color="#b97a14"/><stop offset="1" stop-color="#f3cf6a"/></linearGradient>
    <linearGradient id="thDeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a10"/><stop offset="1" stop-color="#5d3906"/></linearGradient>
    <linearGradient id="thHide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3340"/><stop offset=".5" stop-color="#1c1820"/><stop offset="1" stop-color="#0d0b10"/></linearGradient>
    <clipPath id="thClip"><rect x="222" y="63" width="196" height="92" rx="5"/></clipPath>
  </defs>
  <path d="M10 74Q4 110 10 146Q160 172 320 172T630 146Q636 110 630 74Q480 48 320 48T10 74Z" fill="url(#thHide)" stroke="#000" stroke-width="2"/>
  <path d="M18 82Q160 57 320 57T622 82M18 138Q160 163 320 163T622 138" fill="none" stroke="#8d7f9b" stroke-width="1.6" stroke-dasharray="6 5"/>
  <g fill="url(#thGold)" stroke="#6b430a" stroke-width="1"><circle cx="26" cy="98" r="5"/><circle cx="26" cy="122" r="5"/><circle cx="614" cy="98" r="5"/><circle cx="614" cy="122" r="5"/></g>
  <g class="th-side"><path d="M56 66L156 54L176 74V146L156 166L56 154L44 138V82Z" fill="url(#thGold)" stroke="#5d3906" stroke-width="2"/><path d="M61 76L152 65L166 80V140L152 155L61 144L54 134V86Z" fill="url(#thDeep)" stroke="#f7dc86" stroke-width="1.2"/>
    <text x="110" y="104" class="th-t1" id="thMon"></text><text x="110" y="134" class="th-t2" id="thYr"></text></g>
  <g class="th-side"><path d="M584 66L484 54L464 74V146L484 166L584 154L596 138V82Z" fill="url(#thGold)" stroke="#5d3906" stroke-width="2"/><path d="M579 76L488 65L474 80V140L488 155L579 144L586 134V86Z" fill="url(#thDeep)" stroke="#f7dc86" stroke-width="1.2"/>
    <text x="530" y="108" class="th-t3" id="thPct"></text><text x="530" y="134" class="th-t4" id="thPctL"></text></g>
  <g class="th-main">
    <path d="M320 4L352 14L400 12L430 40L456 62L448 110L456 158L430 180L400 208L352 206L320 216L288 206L240 208L210 180L184 158L192 110L184 62L210 40L240 12L288 14Z" fill="url(#thGold)" stroke="#5d3906" stroke-width="2.5"/>
    <path d="M320 13L350 23L396 21L423 46L446 66L438 110L446 154L423 174L396 199L350 197L320 207L290 197L244 199L217 174L194 154L202 110L194 66L217 46L244 21L290 23Z" fill="none" stroke="#7a4c0c" stroke-width="1.5"/>
    <text x="320" y="47" class="th-eng">LANDON'S ARCADE</text>
    <rect x="216" y="57" width="208" height="104" rx="9" fill="url(#thDeep)" stroke="#fff0b0" stroke-width="1.5"/>
    <rect x="222" y="63" width="196" height="92" rx="5" fill="#120d08"/>
    <image id="thArt" x="222" y="63" width="196" height="92" preserveAspectRatio="xMidYMid slice" clip-path="url(#thClip)"/>
    <text x="320" y="118" class="th-vac" id="thVac"></text>
    <text x="320" y="186" class="th-eng big" id="thTitle">CHAMPION</text>
    <g fill="#d3263c" stroke="#5d3906" stroke-width="1.5"><circle cx="205" cy="110" r="5"/><circle cx="435" cy="110" r="5"/></g>
  </g>
</svg>`;

    // Walk every month in order and work out who held the title and for how long.
    function lineage(data) {
        const months = [], reigns = [], count = {};
        let run = null;
        data.years.forEach(y => y.months.forEach((m, i) => {
            const c = { y: y.year, m: i, share: m.share, games: m.games, more: m.more, i: months.length };
            if (m.games.length) {
                const [key, pct] = m.games[0];
                if (!run || run.key !== key) {
                    count[key] = (count[key] || 0) + 1;
                    run = { key, nth: count[key], from: c, beat: run?.key, months: [] };
                    reigns.push(run);
                }
                run.months.push(c); run.to = c;
                Object.assign(c, { key, pct, reign: run, day: run.months.length, draw: m.games[1]?.[1] === pct });
            } else run = null;
            months.push(c);
        }));
        return { months, reigns, count };
    }

    function mount(root, data) {
        const { months, reigns, count } = lineage(data);
        const name = k => data.names[k].name, art = k => data.names[k].art;
        const $ = s => root.querySelector(s);
        const when = c => `${MONTH[c.m]} ${c.y}`;
        const span = r => r.from === r.to ? `${MON[r.from.m]} ${r.from.y}` : r.from.y === r.to.y ? `${MON[r.from.m]} to ${MON[r.to.m]} ${r.to.y}` : `${MON[r.from.m]} ${r.from.y} to ${MON[r.to.m]} ${r.to.y}`;

        $('#thBelt').innerHTML = BELT;
        $('#thGrid').innerHTML = data.years.map(y => `
            <div class="th-row"><button type="button" class="th-year" data-year="${y.year}">${y.year}</button><div class="th-months">${months.filter(c => c.y === y.year).map(c => {
                const cls = c.key ? `${c.day === 1 ? ' first' : ''}${c === c.reign.to ? ' last' : ''}` : ' vacant';
                const label = c.key ? `${when(c)}: ${name(c.key)}, ${pctText(c.pct)}` : `${when(c)}: vacant`;
                return `<button type="button" class="th-m${cls}" data-i="${c.i}" tabindex="-1" aria-label="${esc(label)}" title="${esc(label)}">${c.key ? `<img src="${esc(art(c.key))}" alt="" loading="lazy">` : '<span></span>'}<i aria-hidden="true"></i><small aria-hidden="true">${MON[c.m]}</small></button>`;
            }).join('')}</div></div>`).join('');

        // ---- painting the belt and the card beside it ----
        const rowsHtml = (rows, unit) => rows.map(([k, p, extra], i) => `<li class="${i ? '' : 'win'}"><span>${esc(name(k))}${extra ? ` <small>${esc(extra)}</small>` : ''}</span><b>${pctText(p)}</b><i style="--w:${Math.max(p, 0.6)}%"></i></li>`).join('');
        function paint({ key, l1, l2, pct, pctLabel, title, head, status, kicker, rows, foot }) {
            const img = $('#thArt');
            if (key) img.setAttribute('href', art(key)); else img.removeAttribute('href');
            $('#thVac').textContent = key ? '' : 'VACANT';
            $('#thMon').textContent = l1; $('#thYr').textContent = l2;
            $('#thPct').textContent = pct; $('#thPctL').textContent = pctLabel;
            $('#thTitle').textContent = title;
            $('.th-belt').setAttribute('aria-label', `Championship belt: ${head}, ${kicker}`);
            $('#thNow').innerHTML = `<em>${esc(kicker)}</em><b>${esc(head)}</b><span>${esc(status)}</span>`;
            $('#thCard').innerHTML = `<h3>${esc(rows.title)}</h3>${rows.html ? `<ol>${rows.html}</ol>` : ''}<p>${foot}</p>`;
        }

        let at = null;
        function mark(btn) {
            root.querySelectorAll('.on').forEach(b => { b.classList.remove('on'); b.removeAttribute('aria-pressed'); });
            btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
        }
        function pickMonth(i, focus) {
            const c = months[i]; at = i;
            const btn = $(`.th-m[data-i="${i}"]`);
            root.querySelectorAll('.th-m').forEach(b => { b.tabIndex = b === btn ? 0 : -1; });
            mark(btn);
            if (focus) btn.focus({ preventScroll: true });
            if (!c.key) {
                return paint({ l1: MON[c.m].toUpperCase(), l2: c.y, pct: '0%', pctLabel: 'PLAYED', title: 'NO CHAMPION', kicker: when(c), head: 'Vacant', status: 'nobody showed up to work',
                    rows: { title: 'on the card' }, foot: 'no games played on Steam this month. the belt went back in the case.' });
            }
            const big = c.games.filter(g => g[1] > 0), small = c.games.filter(g => !g[1]).map(g => name(g[0]));
            const r = c.reign, defense = c.day - 1;
            const status = c.day === 1
                ? `new champion, ${ord(r.nth)} reign${r.beat ? `. took it from ${name(r.beat)}` : c.i ? '. won the vacant title' : ''}`
                : c.draw ? `defense ${defense}: a draw, champion keeps the belt` : `defense ${defense} of ${r.months.length - 1}`;
            const also = [small.join(', '), c.more && 'a few more'].filter(Boolean).join(small.length ? ', and ' : '');
            paint({ key: c.key, l1: MON[c.m].toUpperCase(), l2: c.y, pct: `${c.pct}%`, pctLabel: 'OF PLAYTIME', title: 'CHAMPION', kicker: when(c), head: name(c.key), status,
                rows: { title: `on the card, ${MON[c.m]} ${c.y}`, html: rowsHtml(big) },
                foot: `${also ? `<span class="th-also">under 1%: ${esc(also)}</span>` : ''}${c.share < 1 ? 'less than 1%' : `about ${Math.round(c.share)}%`} of everything I played in ${c.y}.` });
        }
        function pickYear(year) {
            const y = data.years.find(v => v.year === year), [key, pct, sessions] = y.top[0];
            mark($(`.th-year[data-year="${year}"]`));
            const held = months.filter(c => c.y === year && c.key === key).length;
            paint({ key, l1: 'YEAR', l2: year, pct: `${pct}%`, pctLabel: 'OF THE YEAR', title: 'YEAR CHAMP', kicker: `${year}, the whole year`, head: name(key), status: `${plural(sessions, 'session')}, held the belt for ${plural(held, 'month')}`,
                rows: { title: `top five of ${year}`, html: rowsHtml(y.top.map(([k, p, s]) => [k, p, plural(s, 'session')])) },
                foot: `Steam's note on ${esc(name(key))}: “${esc(y.line)}”` });
        }

        // ---- replay button: runs the whole five years ----
        const play = $('#thPlay'), now = $('#thNow');
        let timer = 0;
        function stop() { clearInterval(timer); timer = 0; play.textContent = '▶ play all five years'; now.setAttribute('aria-live', 'polite'); }
        play.addEventListener('click', () => {
            if (timer) return stop();
            now.setAttribute('aria-live', 'off'); play.textContent = '■ stop the tape';
            let i = 0; pickMonth(0);
            timer = setInterval(() => { if (++i >= months.length) return stop(); pickMonth(i); }, 450);
        });
        $('#thGrid').addEventListener('click', e => {
            const m = e.target.closest('.th-m'), y = e.target.closest('.th-year');
            if (m || y) stop();
            if (m) pickMonth(+m.dataset.i); else if (y) pickYear(+y.dataset.year);
        });
        $('#thGrid').addEventListener('keydown', e => {
            const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -12, ArrowDown: 12 }[e.key];
            if (!d || !e.target.closest('.th-m')) return;
            e.preventDefault(); stop();
            const t = at + d; if (months[t]) pickMonth(t, true);
        });

        // ---- record book ----
        const champs = Object.keys(count), held = months.filter(c => c.key);
        const total = k => held.filter(c => c.key === k).length;
        const mostMonths = champs.slice().sort((a, b) => total(b) - total(a))[0];
        const longest = reigns.slice().sort((a, b) => b.months.length - a.months.length)[0];
        const topReigns = Math.max(...Object.values(count)), tied = champs.filter(k => count[k] === topReigns);
        const blowout = held.slice().sort((a, b) => b.pct - a.pct)[0];
        const draw = held.find(c => c.draw);
        const never = held.flatMap(c => c.games.filter(g => !count[g[0]]).map(g => [g[0], g[1], c])).sort((a, b) => b[1] - a[1])[0];
        const rec = (label, big, sub, k) => `<li><img src="${esc(art(k))}" alt="" loading="lazy"><div><em>${esc(label)}</em><b>${esc(big)}</b><span>${esc(sub)}</span></div></li>`;
        $('#thRecords').innerHTML = [
            rec('most months as champ', name(mostMonths), `${total(mostMonths)} of ${held.length} months`, mostMonths),
            rec('longest reign', name(longest.key), `${longest.months.length} months, ${span(longest)}`, longest.key),
            rec('most reigns', tied.map(name).join(' and '), tied.length > 1 ? `tied at ${topReigns}` : `${topReigns} times`, tied[0]),
            rec('biggest squash', name(blowout.key), `${blowout.pct}% of ${when(blowout)}`, blowout.key),
            draw && rec('closest match', `${name(draw.key)} vs ${name(draw.games[1][0])}`, `${draw.pct}% each, ${when(draw)}. champ keeps it on a draw`, draw.key),
            rec('best to never win it', name(never[0]), `${never[1]}% in ${when(never[2])}, lost to ${name(never[2].key)}`, never[0])
        ].filter(Boolean).join('');
        $('#thSum').textContent = `${months.length} months, ${reigns.length} reigns, ${champs.length} champions.`;

        // ---- tale of the tape ----
        const ys = data.years;
        const line = (label, get, fmt = v => v, star) => {
            const vals = ys.map(get), max = Math.max(...vals);
            return `<tr><th scope="row">${label}</th>${ys.map((y, i) => `<td${vals[i] === max ? ' class="best"' : ''}>${fmt(vals[i], y)}${star?.(y) ? '<sup>*</sup>' : ''}</td>`).join('')}</tr>`;
        };
        $('#thTape').innerHTML = `
            <thead><tr><td></td>${ys.map(y => `<th scope="col">${y.year}</th>`).join('')}</tr></thead>
            <tbody><tr class="th-tc"><th scope="row">year champ</th>${ys.map(y => `<td><img src="${esc(art(y.top[0][0]))}" alt="${esc(name(y.top[0][0]))}" loading="lazy"></td>`).join('')}</tr>
            ${line('champ’s share of the year', y => y.top[0][1], v => `${v}%`)}
            ${line('games played', y => y.games)}
            ${line('new to me', y => y.new)}
            ${line('achievements', y => y.achievements, v => v, y => [2022, 2023, 2025].includes(y.year))}
            ${line('longest daily streak', y => y.streak, v => `${v}<small> days</small>`)}
            ${line('played with a controller', y => y.controller, v => `${v}%`)}
            ${line('spent on that year’s new games', y => y.new_releases, v => `${v}%`)}</tbody>`;

        pickMonth(held[held.length - 1].i);
        root.hidden = false;

        // on phones the belt sticks just under the (also sticky) site nav
        const nav = document.querySelector('.site-nav');
        const fit = () => root.style.setProperty('--th-top', `${nav && getComputedStyle(nav).position === 'sticky' ? nav.offsetHeight : 0}px`);
        fit(); addEventListener('resize', fit);
    }
    return { mount, lineage };
})();

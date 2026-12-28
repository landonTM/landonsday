// Games page: Landon's Arcade. Builds the player card, the nine cabinets on the floor,
// the high-score board, the achievement wall, the ticket machine and the prize counter from window.GamesData. Picking a cabinet
// opens its stats on the big screen below; games-channels.js draws those the first time.
(function () {
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const steamArt = (appid, kind = 'library_hero.jpg') => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/${kind}`;
    const local = path => new URL(path, location.href).href;
    const n = v => Math.round(v).toLocaleString();

    // One cabinet per game. `c` is the cabinet's neon colour, `c2` its side-art stripe.
    // `next` is a door to another page on the site.
    const CABS = [
        { key: 'rosie', name: '3AM Zoomies', marquee: 'ZOOMIES', c: '#ff5fa2', c2: '#ffe14a', game: true, next: ['rosie', "meet the star", "Rosie's page"] },
        { key: 'rivals', name: 'Marvel Rivals', marquee: 'RIVALS', c: '#ff3d7f', c2: '#ffb000', next: ['marvel', 'next door', 'Marvel'] },
        { key: 'steam', name: 'Steam Library', marquee: 'STEAM', c: '#28a8ff', c2: '#7af0ff' },
        { key: 'hypixel', name: 'Hypixel', marquee: 'HYPIXEL', c: '#3ddc5a', c2: '#fff04a' },
        { key: 'overwatch', name: 'Overwatch', marquee: 'OVERWATCH', c: '#ff8a1f', c2: '#ffffff' },
        { key: 'realm', name: 'Our Realm', marquee: 'OUR REALM', c: '#c9864a', c2: '#7be36a' },
        { key: 'wwe', name: 'WWE 2K', marquee: 'WWE 2K', c: '#e3172d', c2: '#f5c518', group: true, hero: 2315690, pos: '88% 25%', next: ['wrestling', 'next door', 'Wrestling'] },
        { key: 'gta', name: 'Grand Theft Auto V', marquee: 'GTA V', c: '#ff5ec4', c2: '#46e0ff', group: true, hero: 271590 },
        { key: 'horror', name: 'Horror Night', marquee: 'HORROR', c: '#a64dff', c2: '#7dff6b', group: true, hero: 381210 }
    ];
    // The game groups behind the WWE / GTA / Horror cabinets, matched by Steam name.
    const GROUPS = {
        wwe: g => /^WWE 2K/i.test(g.name),
        gta: g => /Grand Theft Auto/i.test(g.name),
        horror: g => /Dead by Daylight|Phasmophobia|Five Nights at Freddy/i.test(g.name)
    };
    const nextDoor = c => c.next ? `<a class="next-door" href="${c.next[0]}"><small>${esc(c.next[1])}</small><b>${esc(c.next[2])}</b><i aria-hidden="true">▶</i></a>` : '';
    const byKey = Object.fromEntries(CABS.map(c => [c.key, c]));

    let DATA = {}, LIVE = {};
    const rendered = {};

    // ------------------------------------------------------------
    // Facts per game: attract-mode high score + banner chips
    // ------------------------------------------------------------
    function facts(key) {
        const r = DATA.rivals, g = DATA.games, h = DATA.hypixel, o = DATA.overwatch;
        switch (key) {
            case 'rivals': return r && { hi: r.summary.matches, hiL: 'MATCHES', chips: [[`${r.summary.winRate}%`, 'win rate'], [r.summary.matches, 'matches'], [r.heroes.length, 'lord heroes'], [r.summary.highest || '—', 'career best']] };
            case 'steam': return g && { hi: n(g.total_hours), hiL: 'HOURS', chips: [[n(g.total_hours), 'hours'], [g.game_count || g.games.length, 'games'], [DATA.top?.[0]?.name || '—', 'most played']] };
            case 'hypixel': return h && { hi: h.general.network_level, hiL: 'LEVEL', chips: [[h.general.network_level, 'network level'], [h.general.rank || '—', 'rank'], [h.skyblock?.overall_level ?? '—', 'SkyBlock level'], [h.general.guild?.name || '—', 'guild']] };
            case 'overwatch': return o && { hi: n(o.stats.general.time_played / 3600), hiL: 'HOURS', chips: [[n(o.stats.general.time_played / 3600), 'hours'], [o.stats.general.games_played.toLocaleString(), 'games'], [`${Math.round(o.stats.general.winrate)}%`, 'win rate'], [o.stats.general.kda, 'KDA']] };
            case 'realm': return { hi: '3D', hiL: 'WORLD', chips: [['3D', 'explore the map'], ['Day / night', 'toggle'], ['14 66 94', 'spawn']] };
        }
        if (GROUPS[key]) {
            const list = groupGames(key);
            if (!list.length) return null;
            const hours = list.reduce((s, x) => s + x.hours, 0);
            const ach = groupAch(list);
            const last = list.filter(x => x.last_played_ts).sort((a, b) => b.last_played_ts - a.last_played_ts)[0];
            return { hi: n(hours), hiL: 'HOURS', chips: [[n(hours), 'hours'], [list.length, list.length === 1 ? 'game' : 'games'], ach.total ? [`${ach.unlocked}/${ach.total}`, 'achievements'] : null, last ? [last.last_played, 'last played'] : null].filter(Boolean) };
        }
        return null;
    }

    const groupGames = key => (DATA.games?.games || []).filter(GROUPS[key]).sort((a, b) => b.hours - a.hours);
    const achOf = appid => DATA.ach?.byApp?.[appid] || null;
    function groupAch(list) {
        return list.reduce((t, g) => { const a = achOf(g.appid); if (a) { t.unlocked += a.unlocked; t.total += a.total; } return t; }, { unlocked: 0, total: 0 });
    }

    // Background art for the attract-mode screens and the big screen.
    function artCss(key) {
        if (byKey[key]?.hero) return `url('${steamArt(byKey[key].hero)}') ${byKey[key].pos || '50% 30%'} / cover no-repeat`;
        if (key === 'steam') {
            const tops = (DATA.top || []).slice(0, 4);
            return tops.length ? tops.map((t, i) => `url('${steamArt(t.appid, 'header.jpg')}') ${['0 0', '100% 0', '0 100%', '100% 100%'][i]} / 50.5% 50.5% no-repeat`).join(', ') : '#0b1830';
        }
        if (key === 'hypixel') return `repeating-conic-gradient(#3f8f3a 0 25%, #4fa847 0 50%) 0 0 / 22px 22px`;
        if (key === 'rivals') return `url('${steamArt(2767030)}') 60% 30% / cover no-repeat`;
        if (key === 'overwatch') return `url('${steamArt(2357570)}') 50% 30% / cover no-repeat`;
        return `url('${local('./assets/images/realm-tile.jpg')}') center / cover no-repeat`;
    }

    // ------------------------------------------------------------
    // Player card + token machine
    // ------------------------------------------------------------
    function renderCard() {
        const g = DATA.games, r = DATA.rivals, h = DATA.hypixel, o = DATA.overwatch;
        const cell = (v, l) => `<div><dd>${esc(v)}</dd><dt>${esc(l)}</dt></div>`;
        $('#pcStats').innerHTML = [
            g && cell(n(g.total_hours), 'hours'),
            g && cell(g.game_count || g.games.length, 'games'),
            r && cell(r.summary.matches, 'rivals'),
            h && cell(h.general.network_level, 'hypixel lv'),
            o && cell(n(o.stats.general.time_played / 3600), 'ow hours')
        ].filter(Boolean).join('');
        if (g) rollTokens(Math.round(g.total_hours));
    }

    // The counter rolls up from 0 like a token machine.
    function rollTokens(target) {
        const el = $('#tkCount');
        const fmt = v => String(v).padStart(4, '0');
        if (reducedMotion()) { el.textContent = fmt(target); return; }
        const start = performance.now(), dur = 1400;
        (function step(t) {
            const k = Math.min(1, (t - start) / dur);
            el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - k, 3))));
            if (k < 1) requestAnimationFrame(step);
        })(start);
    }

    // ------------------------------------------------------------
    // The floor: nine cabinets
    // ------------------------------------------------------------
    function renderCabinets() {
        $('#cabinets').innerHTML = CABS.map(c => {
            const f = facts(c.key);
            return `<a class="cab" href="#${c.key}" style="--c:${c.c};--c2:${c.c2}" aria-label="Play ${esc(c.name)}">
                ${c.game ? '<span class="cab-sticker">YOU CAN<br>PLAY THIS<br>ONE!</span>' : ''}
                <span class="cab-marquee"><span>${esc(c.marquee)}</span></span>
                <span class="cab-body">
                    <span class="cab-screen">
                        ${c.game ? '<canvas class="cab-demo"></canvas>' : `<span class="cab-art" style="background:${esc(artCss(c.key))}"></span>`}
                        ${c.key === 'hypixel' ? `<span class="mc-face" style="background-image:url('${local('./assets/images/skin.png')}')"></span>` : ''}
                        <span class="cab-scan"></span>
                        ${c.game ? '' : `<span class="cab-hi">HI ${esc(f?.hi ?? '—')} <small>${esc(f?.hiL || '')}</small></span>`}
                        <span class="cab-insert">INSERT COIN</span>
                    </span>
                    <span class="cab-panel">
                        <span class="stick"><i></i></span>
                        <span class="btns"><i></i><i></i><i></i></span>
                        <span class="coins"><i></i><i></i></span>
                    </span>
                    <span class="cab-door">
                        <span class="coin-slot"><b>25¢</b></span>
                        <span class="coin-slot"><b>25¢</b></span>
                    </span>
                    <span class="cab-name">${esc(c.name)}</span>
                </span>
            </a>`;
        }).join('');
        document.querySelectorAll('.cab-demo').forEach(cv => window.Zoomies.attract(cv));
    }

    // ------------------------------------------------------------
    // The big screen
    // ------------------------------------------------------------
    function open(key) {
        const c = byKey[key];
        if (!c) { close(); return; }
        const f = facts(key);
        const play = $('#play');
        play.hidden = false;
        play.style.setProperty('--c', c.c);
        play.style.setProperty('--c2', c.c2);
        $('#playMarquee').textContent = c.marquee;
        const src = key === 'steam' || c.group ? DATA.games : DATA[key];
        const status = key === 'realm' ? '' : LIVE[key] ? '<span class="ph-live on">● LIVE</span>' : (src?.last_updated ? `<span class="ph-live">SAVED ${esc(src.last_updated)}</span>` : '');
        $('#playHero').classList.toggle('slim', !!c.game);
        $('#playHero').innerHTML = c.game ? nextDoor(c) : `
            <div class="ph-art" style="background:${esc(artCss(key))}"></div>
            ${nextDoor(c)}
            ${key === 'hypixel' ? `<span class="mc-face big" style="background-image:url('${local('./assets/images/skin.png')}')"></span>` : ''}
            <div class="ph-in">
                <div class="ph-row"><h2>${esc(c.name)}</h2>${status}</div>
                <dl class="ph-chips">${(f?.chips || []).map(([v, l]) => `<div><dd>${esc(v)}</dd><dt>${esc(l)}</dt></div>`).join('')}</dl>
            </div>`;
        document.querySelectorAll('#play .channel-screen').forEach(s => { s.hidden = s.id !== `ch-${key}`; });
        const el = $(`#ch-${key}`);
        if (!rendered[key]) {
            rendered[key] = true;
            el.innerHTML = '<p class="ch-loading">LOADING…</p>';
            (c.game ? Promise.resolve().then(() => window.Zoomies.mount(el)) : c.group ? Promise.resolve().then(() => renderGroup(el, key)) : window.GamesChannels[key](el)).catch(err => {
                console.error(err);
                el.innerHTML = '<p class="ch-loading">THIS MACHINE IS OUT OF ORDER. TRY ANOTHER ONE.</p>';
            });
        }
        document.querySelectorAll('.cab').forEach(a => a.classList.toggle('playing', a.getAttribute('href') === `#${key}`));
        play.classList.remove('boot');
        void play.offsetWidth;
        play.classList.add('boot');
        play.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }

    function close() {
        $('#play').hidden = true;
        document.querySelectorAll('.cab').forEach(a => a.classList.remove('playing'));
    }

    $('#backBtn').addEventListener('click', () => {
        history.pushState(null, '', location.pathname + location.search);
        close();
        $('.floor-wrap').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
    addEventListener('hashchange', () => open(location.hash.slice(1)));

    // ------------------------------------------------------------
    // WWE / GTA / Horror: one screen built from Steam playtime + achievements
    // ------------------------------------------------------------
    const day = ts => ts ? new Date(ts * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
    const achRow = (a, showGame) => `<li class="ach">
            <img src="${esc(a.icon)}" alt="" loading="lazy">
            <span class="ach-tx"><b>${esc(a.name)}</b><span>${esc(a.desc || 'Hidden achievement')}</span>${showGame ? `<em>${esc(a.game)}</em>` : ''}</span>
            ${a.global >= 0 ? `<span class="ach-pct${a.global < 10 ? ' rare' : ''}"><b>${a.global}%</b><small>of players</small></span>` : ''}
        </li>`;

    function renderGroup(el, key) {
        const list = groupGames(key);
        const max = list[0]?.hours || 1;
        const rare = list.flatMap(g => (achOf(g.appid)?.rarest || []).map(a => ({ ...a, game: g.name })))
            .sort((a, b) => a.global - b.global)
            .filter((a, i, all) => all.findIndex(b => b.name === a.name) === i)   // GTA V Legacy + Enhanced share a list
            .slice(0, 6);
        el.innerHTML = `<div class="gx-wrap">
            <h3 class="gx-h">Select a version <span>${list.length}</span></h3>
            <div class="gx-list">${list.map(g => {
                const a = achOf(g.appid);
                return `<article class="gx">
                    <img class="gx-cap" src="${esc(g.header_image || steamArt(g.appid, 'header.jpg'))}" alt="" loading="lazy">
                    <div class="gx-main">
                        <h4>${esc(g.name)}</h4>
                        <div class="gx-hours"><span class="meter"><i style="width:${(g.hours / max * 100).toFixed(1)}%"></i></span><b>${g.hours ? `${g.hours < 10 ? g.hours : n(g.hours)} hrs` : 'unplayed'}</b></div>
                        <div class="gx-meta">
                            ${g.last_played ? `<span>last played ${esc(g.last_played)}</span>` : ''}
                            ${a ? `<span>${a.unlocked}/${a.total} achievements</span>` : ''}
                        </div>
                        ${a ? `<div class="gx-hours ach-m"><span class="meter"><i style="width:${a.pct}%"></i></span><b>${a.pct}%</b></div>` : ''}
                    </div>
                </article>`;
            }).join('')}</div>
            ${rare.length ? `<h3 class="gx-h">Rarest unlocks</h3><ul class="ach-list">${rare.map(a => achRow(a, list.length > 1)).join('')}</ul>` : ''}
        </div>`;
    }

    // ------------------------------------------------------------
    // Achievement wall (data/achievements.json snapshot)
    // ------------------------------------------------------------
    function renderAchievements() {
        const A = DATA.ach;
        if (!A || !A.total_unlocked) return;
        $('.ach-wrap').hidden = false;
        const pct = Math.round(A.total_unlocked / A.total_possible * 100);
        const top = A.games.filter(g => g.unlocked).sort((a, b) => b.pct - a.pct || b.unlocked - a.unlocked).slice(0, 8);
        $('#achWall').innerHTML = `
            <div class="aw-sum">
                <div><b>${A.total_unlocked.toLocaleString()}</b><span>unlocked</span></div>
                <div><b>${pct}%</b><span>of ${A.total_possible.toLocaleString()}</span></div>
                <div><b>${A.games.filter(g => g.unlocked).length}</b><span>games</span></div>
                <div><b>${A.perfect.length}</b><span>at 100%</span></div>
            </div>
            <div class="aw-cols">
                <div class="aw-col">
                    <h3 class="aw-h">Rarest unlocks</h3>
                    <ul class="ach-list">${A.rarest.slice(0, 8).map(a => achRow(a, true)).join('')}</ul>
                </div>
                <div class="aw-col">
                    <h3 class="aw-h">Most complete</h3>
                    <ul class="aw-games">${top.map(g => `<li><img src="${esc(g.header || steamArt(g.appid, 'header.jpg'))}" alt="" loading="lazy"><span class="aw-g"><b>${esc(g.name)}</b><span class="meter"><i style="width:${g.pct}%"></i></span><small>${g.unlocked}/${g.total} · ${g.pct}%</small></span></li>`).join('')}</ul>
                    <h3 class="aw-h">Latest unlocks</h3>
                    <ul class="aw-recent">${A.recent.slice(0, 6).map(a => `<li><img src="${esc(a.icon)}" alt="" loading="lazy"><span><b>${esc(a.name)}</b><small>${esc(a.game)} · ${day(a.ts)}</small></span></li>`).join('')}</ul>
                </div>
            </div>
            <p class="fine center">from my Steam profile · saved ${esc(A.last_updated)}</p>`;
    }

    // ------------------------------------------------------------
    // Ticket machine: unlocks per year, and a receipt for whichever year you press
    // ------------------------------------------------------------
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const plural = (v, w) => `${v.toLocaleString()} ${w}${v === 1 ? '' : 's'}`;
    const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    function renderTickets() {
        const years = DATA.ach?.years;
        if (!years?.length) return;
        $('.tix-wrap').hidden = false;
        const max = Math.max(...years.map(y => y.count)) || 1;
        $('#tixBars').innerHTML = years.map(y => `
            <button type="button" data-year="${y.year}" aria-label="${y.year}: ${plural(y.count, 'achievement')}. Print receipt">
                <b>${y.count}</b><span class="tb"><i style="height:${(y.count / max * 100).toFixed(1)}%"></i></span><small><span>20</span>${String(y.year).slice(2)}</small>
            </button>`).join('');
        const synced = years.reduce((t, y) => t + y.synced.reduce((a, g) => a + g.count, 0), 0);
        $('#tixNote').textContent = synced ? `not counted: ${synced} unlocks that landed on Steam in big piles when old progress synced over. they're on each year's receipt.` : '';
        const art = Object.fromEntries(DATA.ach.games.map(g => [g.name, g.header]));
        $('#tixTop').innerHTML = years.filter(y => y.games[0]?.count >= 5).reverse().map(y => `
            <li><img src="${esc(art[y.games[0].name] || '')}" alt="" loading="lazy"><span><em>${y.year}</em><b>${esc(y.games[0].name)}</b><small>${y.games[0].count} of ${plural(y.count, 'unlock')}</small></span></li>`).join('');
        $('#tixBars').addEventListener('click', e => { const b = e.target.closest('button'); if (b) printReceipt(+b.dataset.year, true); });
        printReceipt(years[years.length - 1].year, false);
    }

    function printReceipt(year, pressed) {
        const A = DATA.ach, y = A.years.find(v => v.year === year);
        const saved = new Date(A.last_updated), current = year === saved.getFullYear();
        document.querySelectorAll('#tixBars button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.year === year));
        const row = (l, v) => `<div class="rc-row"><span>${esc(l)}</span><i></i><b>${esc(v)}</b></div>`;
        const head = t => `<div class="rc-h">${esc(t)}</div>`;
        const inYear = ts => ts && new Date(ts * 1000).getFullYear() === year;
        // Steam only remembers the last time each game was opened, so past years come from Steam Replay (2022 on).
        const rep = DATA.replay?.years.find(v => v.year === year);
        const played = rep?.games || (current ? (DATA.games?.games || []).filter(g => inYear(g.last_played_ts)).length : 0);
        const lords = (DATA.rivals?.heroes || []).filter(h => new Date(h.dateObtained).getFullYear() === year);
        const peak = Math.max(...y.months), busiest = y.months.indexOf(peak);
        const best = y.best_day && new Date(`${y.best_day.date}T12:00:00`);
        $('#receipt').innerHTML = `
            <div class="rc-top"><b>LANDON'S ARCADE</b><span>year in review</span><strong>${year}</strong><span>${current ? `so far, as of ${esc(A.last_updated)}` : 'full year'}</span></div>
            ${y.count ? `
                ${row('achievements', y.count)}
                ${row(y.count === 1 ? 'game it came from' : 'games they came from', y.games.length)}
                ${played ? row('steam games played', played) : ''}
                ${rep ? row('longest daily streak', `${rep.streak} days`) : ''}
                ${row('busiest month', `${MONTHS[busiest]} (${peak})`)}
                ${best && y.best_day.count > 1 ? row('best single day', `${short(best)} (${y.best_day.count})`) : ''}
                <div class="rc-months" role="img" aria-label="${esc(y.months.map((c, i) => `${MONTHS[i]} ${c}`).join(', '))}">${y.months.map((c, i) => `<span title="${MONTHS[i]}: ${c}"><i style="height:${c / peak * 100}%"></i><small>${MONTHS[i][0]}</small></span>`).join('')}</div>
                ${head('most unlocks from')}
                ${y.games.slice(0, 5).map(g => row(g.name, g.count)).join('')}
                ${y.rarest.length ? head('rarest pulls') + y.rarest.map(a => `<div class="rc-ach"><img src="${esc(a.icon)}" alt="" loading="lazy"><span><b>${esc(a.name)}</b>${esc(a.game)}</span><em>${a.global}%</em></div>`).join('') : ''}
                ${lords.length ? head('new lords in rivals') + `<p class="rc-p">${lords.map(l => esc(l.name)).join(', ')}</p>` : ''}
                ${y.synced.length ? head('synced in one go*') + y.synced.map(g => row(g.name, g.count)).join('') + '<p class="rc-fine">*old progress, not part of the total</p>' : ''}
                ${head('first and last')}
                ${row(y.first.name, short(new Date(y.first.ts * 1000)))}
                ${y.last.ts !== y.first.ts ? row(y.last.name, short(new Date(y.last.ts * 1000))) : ''}
                <div class="rc-total"><span>TOTAL</span><b>${plural(y.count, 'TICKET').replace('TICKETs', 'TICKETS')}</b></div>` : '<p class="rc-p center">nothing unlocked this year.<br>machine must have been unplugged.</p>'}
            <div class="rc-code" aria-hidden="true"></div>
            <p class="rc-p center">thank you, come again<br>no refunds, no exchanges</p>`;
        const paper = $('#receipt');
        paper.classList.remove('print');
        if (pressed && !reducedMotion()) { void paper.offsetWidth; paper.classList.add('print'); }
        if (pressed && innerWidth < 900) paper.parentElement.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }

    // ------------------------------------------------------------
    // High scores
    // ------------------------------------------------------------
    function renderScores() {
        const top = (DATA.top || []).slice(0, 10);
        $('#hsList').innerHTML = top.map((t, i) => `
            <li style="--i:${i}"><span class="hs-rk">${['1ST', '2ND', '3RD'][i] || `${i + 1}TH`}</span><span class="hs-in">LDN</span><span class="hs-game">${esc(t.name.toUpperCase())}</span><span class="hs-sc">${String(Math.round(t.hours)).padStart(5, '0')}</span></li>`).join('');
    }

    // ------------------------------------------------------------
    // Prize counter
    // ------------------------------------------------------------
    const TROPHY = (c) => `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 8h24v14a12 12 0 0 1-24 0z" fill="${c}"/><path d="M20 12h-8v4a10 10 0 0 0 10 10M44 12h8v4a10 10 0 0 1-10 10" fill="none" stroke="${c}" stroke-width="4"/><path d="M28 34h8v10h-8z" fill="${c}"/><path d="M20 44h24v6H20zM16 50h32v6H16z" fill="#3a2a10"/><path d="M24 12h4v12h-4z" fill="rgba(255,255,255,0.45)"/></svg>`;
    const tag = (t, small = 'TICKETS') => `<span class="tag">${esc(t)}<small>${esc(small)}</small></span>`;

    function renderPrizes() {
        const r = DATA.rivals, h = DATA.hypixel, o = DATA.overwatch, g = DATA.games;
        if (r) {
            $('#shelfLords').innerHTML = r.heroes.map(l => `
                <figure class="prize lord" style="--pc:${esc(l.color || '#e0a100')}">
                    <span class="fig"><img src="${esc(l.image)}" alt="" loading="lazy"></span>
                    <figcaption>${esc(l.name)}<small>${esc(l.dateObtained || '')}</small></figcaption>
                    ${tag(r.proficiency?.[l.name] ? `LV ${r.proficiency[l.name]}` : 'LORD', 'LORD')}
                </figure>`).join('');
        }
        const trophies = [
            r && ['#ffcf3f', r.summary.highest, 'Rivals career best', r.summary.wins],
            r && ['#ff5f8f', `${r.summary.bestStreak} KOs`, 'Best KO streak', r.summary.kos],
            r && ['#c27bff', `${(r.summary.awards || []).find(a => a[0] === 'MVP')?.[1] ?? '—'} MVPs`, 'Marvel Rivals', r.summary.matches],
            h && ['#5be06a', `[${h.general.rank}]`, `Hypixel level ${h.general.network_level}`, h.general.karma],
            h && ['#7fd3ff', 'Guild Master', h.general.guild?.name || 'Hypixel guild', h.general.quests_completed],
            o && ['#ff9a3c', `${o.stats.general.games_won.toLocaleString()} wins`, 'Overwatch', o.stats.general.games_played.toLocaleString()],
            g && ['#e6e6e6', `${g.game_count || g.games.length} games`, 'Steam library', n(g.total_hours)]
        ].filter(Boolean);
        $('#shelfTrophies').innerHTML = trophies.map(([c, big, small, price]) => `
            <figure class="prize trophy">
                <span class="fig">${TROPHY(c)}</span>
                <figcaption>${esc(big)}<small>${esc(small)}</small></figcaption>
                ${tag(price)}
            </figure>`).join('');
        if (o) {
            const mains = Object.entries(o.stats.heroes).sort((a, b) => b[1].time_played - a[1].time_played).slice(0, 5);
            $('#shelfMains').innerHTML = mains.map(([k, s]) => {
                const hero = o.heroes[k];
                if (!hero) return '';
                return `<figure class="prize main">
                    <span class="fig"><img src="${esc(hero.portrait)}" alt="" loading="lazy"></span>
                    <figcaption>${esc(hero.name)}<small>${n(s.time_played / 3600)} hours</small></figcaption>
                    ${tag(s.games_won != null ? `${s.games_won} W` : n(s.time_played / 3600))}
                </figure>`;
            }).join('');
        }
    }

    // ------------------------------------------------------------
    // Start up
    // ------------------------------------------------------------
    renderCabinets();
    const G = window.GamesData;
    const achP = fetch('./data/achievements.json').then(r => r.ok ? r.json() : null);
    const replayP = fetch('./data/steam_replay.json').then(r => r.ok ? r.json() : null);
    Promise.all([G.steam, G.rivals, G.hypixel, G.overwatch, achP, replayP].map(p => p.catch(() => null))).then(([games, rivals, hypixel, overwatch, ach, replay]) => {
        const data = x => x?.data || null;
        DATA = { games: data(games), rivals: data(rivals), hypixel: data(hypixel), overwatch: data(overwatch) };
        LIVE = { steam: games?.isLive, rivals: rivals?.isLive, hypixel: hypixel?.isLive, overwatch: overwatch?.isLive };
        DATA.top = (DATA.games?.games || []).slice().sort((a, b) => b.hours - a.hours);
        if (ach) DATA.ach = { ...ach, byApp: Object.fromEntries(ach.games.map(g => [g.appid, g])) };
        DATA.replay = replay;
        renderCard();
        if (replay) TitleHistory.mount($('#titles'), replay);
        renderAchievements();
        renderTickets();
        renderCabinets();
        renderScores();
        renderPrizes();
        if (location.hash.length > 1) open(location.hash.slice(1));
    });
})();

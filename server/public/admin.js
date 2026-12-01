// Teacher dashboard. All data is written with textContent, never innerHTML, so nothing a
// student typed can run as markup.
(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'sat-ascend:teacher-key';
  let key = sessionStorage.getItem(KEY) || '';
  let students = [];
  let selected = null;

  const el = (tag, props = {}, children = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
    for (const c of children) n.append(c);
    return n;
  };

  async function api(path, opts = {}) {
    const res = await fetch(path, { ...opts, headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(body.error || `Request failed (${res.status})`); e.status = res.status; throw e; }
    return body;
  }

  const daysSince = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / 86400000 : Infinity);
  function status(s) {
    if (!s.questions_answered) return ['new', 'Not started'];
    const d = daysSince(s.last_active);
    if (d <= 3) return ['active', 'Active'];
    if (d <= 7) return ['slowing', 'Slowing down'];
    return ['inactive', 'Inactive'];
  }
  const when = (iso) => {
    if (!iso) return '—';
    const d = Math.floor(daysSince(iso));
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 30 ? `${d} days ago` : new Date(iso).toLocaleDateString();
  };
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  // Same mapping the app uses: rating 800 is 0% mastery, 1500 is 100%.
  const mastery = (rating) => Math.max(0, Math.min(1, (rating - 800) / 700));

  function renderTiles() {
    const active = students.filter((s) => daysSince(s.last_active) <= 7).length;
    const scored = students.filter((s) => s.est_total && s.questions_answered >= 10);
    const avg = scored.length ? Math.round(scored.reduce((a, s) => a + s.est_total, 0) / scored.length / 10) * 10 : null;
    const answered = students.reduce((a, s) => a + s.questions_answered, 0);
    const tiles = [[students.length, 'Students sharing progress'], [active, 'Active in the last 7 days'], [avg ?? '—', 'Average estimated score'], [answered, 'Questions answered']];
    $('tiles').replaceChildren(...tiles.map(([n, label]) => el('div', { class: 'tile' }, [el('b', { text: String(n) }), el('span', { text: label })])));
  }

  function renderTable() {
    const term = $('search').value.trim().toLowerCase();
    const rows = students.filter((s) => s.nickname.toLowerCase().includes(term) || (s.username || '').includes(term));
    $('empty').hidden = students.length > 0;
    $('students').hidden = students.length === 0;
    $('students').tBodies[0].replaceChildren(...rows.map((s) => {
      const [cls, label] = status(s);
      const cells = [
        el('td', {}, s.username ? [el('b', { text: s.nickname }), el('div', { class: 'muted small', text: `signs in as ${s.username}` })] : [el('b', { text: s.nickname })]),
        el('td', {}, [el('span', { class: `pill ${cls}`, text: label })]),
        el('td', { text: String(s.grade) }),
        el('td', { text: `Stage ${s.unlocked_stage}` }),
        el('td', { text: s.questions_answered >= 10 && s.est_total ? String(s.est_total) : '—' }),
        el('td', { text: String(s.target_score) }),
        el('td', { text: String(s.questions_answered) }),
        el('td', { text: pct(s.questions_correct, s.questions_answered) }),
        el('td', { text: String(Math.round(s.minutes_total)) }),
        el('td', { text: s.streak_days ? `${s.streak_days} day${s.streak_days === 1 ? '' : 's'}` : '—' }),
        el('td', { text: String(s.skills_mastered) }),
        el('td', { text: when(s.last_active) }),
      ];
      const tr = el('tr', { tabindex: '0', class: s.id === selected ? 'sel' : '' }, cells);
      const open = () => showDetail(s.id);
      tr.addEventListener('click', open);
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      return tr;
    }));
  }

  function table(head, rows) {
    return el('div', { class: 'scroll' }, [el('table', {}, [
      el('thead', {}, [el('tr', {}, head.map((h) => el('th', { text: h })))]),
      el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => (c instanceof Node ? el('td', {}, [c]) : el('td', { text: String(c) })))))),
    ])]);
  }

  async function showDetail(id) {
    selected = id;
    renderTable();
    const box = $('detail');
    box.hidden = false;
    box.replaceChildren(el('p', { class: 'muted', text: 'Loading…' }));
    try {
      const { student: s, skills, tests, days } = await api(`/api/admin/students/${id}`);
      const kinds = { diagnostic: 'Placement check', checkpoint: 'Checkpoint', 'mock-rw': 'Reading & Writing mini-test', 'mock-math': 'Math mini-test' };
      const del = el('button', { class: 'danger', text: 'Delete this student' });
      del.addEventListener('click', async () => {
        if (!confirm(`Delete everything stored for ${s.nickname}? This cannot be undone.`)) return;
        await api(`/api/admin/students/${id}`, { method: 'DELETE' });
        selected = null; box.hidden = true; await load();
      });
      // A student with an account who is locked out can be given a temporary password. It is shown here once.
      const note = el('p', { class: 'notice', role: 'status', hidden: '' });
      const reset = el('button', { class: 'ghost', text: 'Give a temporary password' });
      reset.addEventListener('click', async () => {
        if (!confirm(`Give ${s.nickname} a temporary password? Their current password stops working and they are signed out on every device.`)) return;
        try {
          const r = await api(`/api/admin/students/${id}/password`, { method: 'POST' });
          note.replaceChildren('Temporary password for ', el('b', { text: r.username }), ': ', el('code', { text: r.temporaryPassword }), '. Give it to the student and ask them to choose a new one in Settings. It is not shown again.');
        } catch (e) { note.textContent = e.message; }
        note.hidden = false;
      });
      const meter = (v) => el('span', {}, [el('span', { class: 'meter' }, [el('i', { style: `width:${Math.round(v * 100)}%` })]), `${Math.round(v * 100)}%`]);
      box.replaceChildren(
        el('div', { class: 'row' }, [el('h1', { text: `${s.nickname} · Grade ${s.grade} · Stage ${s.unlocked_stage}` }), el('div', { class: 'row' }, s.username ? [reset, del] : [del])]),
        note,
        el('p', { class: 'muted', text: `Goal ${s.target_score}${s.test_date ? ` · Test date ${s.test_date}` : ''} · ${s.reviews_due} reviews due · ${s.badges_earned} badges · Sharing since ${new Date(s.created_at).toLocaleDateString()}` }),
        el('div', { class: 'cols' }, [
          el('div', {}, [el('h2', { text: 'Skills practised' }), skills.length
            ? table(['Skill', 'Mastery', 'Correct', 'Last practised'], skills.sort((a, b) => a.rating - b.rating).map((k) => [k.skill_name || k.skill_id, meter(mastery(k.rating)), `${k.correct}/${k.attempts}`, when(k.last_practiced)]))
            : el('p', { class: 'muted', text: 'No skills practised yet.' })]),
          el('div', {}, [
            el('h2', { text: 'Tests' }), tests.length
              ? table(['Date', 'Test', 'Score', 'Result'], tests.map((t) => [new Date(t.taken_at).toLocaleDateString(), `${kinds[t.kind] || t.kind}${t.stage ? ` ${t.stage}` : ''}`, `${t.correct}/${t.total}`, t.scaled ? `≈ ${t.scaled}` : t.passed === null ? '' : t.passed ? 'Passed' : 'Not yet']))
              : el('p', { class: 'muted', text: 'No tests taken yet.' }),
            el('h2', { text: 'Study time, most recent days' }), days.length
              ? table(['Day', 'Minutes'], days.slice(0, 14).map((d) => [d.day, Math.round(d.minutes)]))
              : el('p', { class: 'muted', text: 'No study time recorded yet.' }),
          ]),
        ]),
      );
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      box.replaceChildren(el('p', { class: 'error', text: e.message }));
    }
  }

  async function load() {
    const data = await api('/api/admin/students');
    students = data.students;
    renderTiles();
    renderTable();
  }

  function signedIn(yes) {
    $('login').hidden = yes; $('board').hidden = !yes; $('signout').hidden = !yes;
    if (!yes) { $('detail').hidden = true; selected = null; }
  }

  async function start() {
    if (!key) return signedIn(false);
    try { await load(); signedIn(true); }
    catch (e) {
      sessionStorage.removeItem(KEY); key = ''; signedIn(false);
      const err = $('login-error'); err.textContent = e.status === 401 ? 'That key is not correct.' : e.message; err.hidden = false;
    }
  }

  $('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    $('login-error').hidden = true;
    key = $('key').value.trim();
    sessionStorage.setItem(KEY, key);
    $('key').value = '';
    start();
  });
  $('signout').addEventListener('click', () => { sessionStorage.removeItem(KEY); key = ''; students = []; signedIn(false); });
  $('refresh').addEventListener('click', () => load().catch((e) => alert(e.message)));
  $('search').addEventListener('input', renderTable);
  start();
})();

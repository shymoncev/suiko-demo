/* SUIKO 시연판 — 서버 대신 가짜 응답을 돌려주는 층.
   실제 SUIKO 화면(index.html)은 그대로 두고, /api/* 요청만 여기서 가로채 가상 자료(fixtures.js)로 답한다.
   바꾼 내용은 이 브라우저 탭 안에서만 유지되고, 새로고침하면 처음 상태로 돌아간다. */
(() => {
  'use strict';
  const FX = JSON.parse(JSON.stringify(window.DEMO_FX || {}));
  const S = FX;                                  // 시연 중 바뀌는 상태
  const realFetch = window.fetch.bind(window);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const now = () => new Date();
  const pad = n => String(n).padStart(2, '0');
  const iso = (d = now()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const ymd = (d = now()) => iso(d).slice(0, 10);
  const rid = () => Math.random().toString(16).slice(2, 10);
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  const toast = t => { try { window.capToast ? window.capToast(t) : console.log(t); } catch { console.log(t); } };

  // ── 날짜를 '오늘' 기준으로 옮기기: 자료를 뽑은 날과 보는 날이 달라도 달력·D-day 가 자연스럽게 ──
  const BASE_DAY = (S.work && S.work.today) || ymd();
  const shift = Math.round((new Date(ymd() + 'T00:00') - new Date(BASE_DAY + 'T00:00')) / 864e5);
  const mv = s => { if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s) || !shift) return s; const d = new Date(s.slice(0, 10) + 'T00:00'); d.setDate(d.getDate() + shift); return ymd(d) + s.slice(10); };
  if (S.work && shift) {
    S.work.today = ymd();
    for (const e of S.work.events || []) { e.start = mv(e.start); e.end = mv(e.end); }
    for (const t of S.work.tasks || []) { t.due = mv(t.due); t.doneAt = mv(t.doneAt); t.created = mv(t.created); }
  }

  // 시연판: 가상 업무가 '기한 지남'으로 보이지 않게, 지난 마감은 이번 주 이후로
  if (S.work) { let n = 2; for (const t of S.work.tasks || []) if (!t.done && t.due && t.due.slice(0, 10) < ymd()) { const d = new Date(); d.setDate(d.getDate() + n); n += 3; t.due = ymd(d); } }
  // 시연판: 과제 결과 정리 목록은 접어 둔 채 시작 (사용자가 펼치면 그 선택을 기억)
  try { if (localStorage.getItem('suiko.rptFold') === null) localStorage.setItem('suiko.rptFold', '1'); } catch {}

  // ── 대화(채팅) 시나리오 ──
  const SCN = [
    { m: /실습비|멘토비|지출|현황 엑셀|10차|서류 검토/, title: '10차 실습비 서류 검토하고 현황 엑셀에 기입해 줘',
      steps: ['지침 파일(캡스톤디자인.md) 읽는 중', '05. 실습비 › 접수(미지출) 폴더의 PDF 12개 읽는 중', '영수증·카드전표·회의록 대조 중', '현황 엑셀 실습비 시트에 기입 중', '지출결의 묶음 PDF 만드는 중'],
      a: `대표님, 10차 실습비 서류 검토와 현황 엑셀 기입을 마쳤습니다.

**결과**
| 학과 | 교과목 | 팀 | 금액 |
|---|---|---|---|
| 외식조리학과 | 외식조리 캡스톤디자인 Ⅰ | 4팀 | 213,480원 |
| 아동보육학과 | 아동보육 캡스톤디자인 Ⅲ | 8팀 | 318,270원 |
| **합계** | | | **531,750원** |

**확인이 필요한 2건**
1. 외식조리 4팀 11/24 식재료 36,770원 — 거래명세표만 있고 **카드전표가 없습니다.** 학과에 카드전표를 요청해야 합니다.
2. 아동보육 '새싹팀' 11/16 회의록 참석자 1명이 지급청구서 명단과 다릅니다.

**만든 파일**
- \`26-2 실습비 지출 현황.xlsx\` 실습비 시트 75~82행 기입 (원본은 _백업 폴더에 보관)
- \`2026-2학기 캡스톤디자인 10차 실습비 지출.pdf\` (지출결의 묶음, 34쪽)

대표님이 하실 일: 위 2건만 학과에 요청하시면 결재 올릴 수 있습니다.` },
    { m: /휴학|복학|군|입대|학칙|세칙|제적|자퇴/, title: '휴학 중 군입대하면 학칙상 어떻게 처리돼?',
      steps: ['학칙·학칙 시행세칙 전문에서 관련 조항 찾는 중', '조항 대조 중'],
      a: `결론부터 말씀드리면 **휴학 중 입대하면 '입대휴학'으로 바꿔 처리**하고, 일반휴학 기간은 통산 휴학 한도에서 빠집니다.

**근거 (시연판 예시 조문)**
- 학칙 제31조(입대휴학) ②·③ — 입대휴학 기간은 복무 기간 전부로 하며 통산 휴학 기간에 넣지 않는다. 일반휴학 중 입영하면 입영일부터 입대휴학으로 바꾼다.
- 시행세칙 제10조 ①·② — 입영통지서 사본을 내면 입영일부터 입대휴학으로 바꾼다.

**처리 순서**
1. 학생이 입영통지서 사본 제출
2. 학사시스템에서 휴학 종류를 '입대휴학'으로 변경 (변경일 = 입대일)
3. 전역 뒤 1년 안에 복학 신청 안내

※ 시연판의 학칙은 가상의 조문입니다. 실제 SUIKO는 학교 규정 전문을 근거로 조항 번호를 짚어 답합니다.` },
    { m: /일정|할 일|마감|다음 주|이번 주|오늘/, title: '다음 주 일정이랑 마감되는 할 일 정리해 줘',
      steps: ['업무보드 달력·체크리스트 읽는 중'],
      a: `대표님, 앞으로 7일 안에 챙길 것입니다.

**학사일정**
- 기말고사 기간 진행 중 (이번 주 금요일까지)
- 동계 계절학기 수강신청 (다음 주 월~수)

**마감되는 할 일**
- [ ] 재입학 신청 안내 공지·서식 점검 — D-5
- [ ] 캡스톤 과제결과보고서 제출 현황 학과 회신 — D-3
- [ ] 10차 실습비 지출결의 결재 상신 — D-2

가장 급한 건 **10차 실습비 결재 상신**입니다. 서류 보완 2건이 남아 있어 오늘 학과에 요청하시는 것을 추천합니다.` },
  ];
  const DEFAULT_A = q => `시연판이라 정해진 예시에만 답합니다.

아래처럼 물어보시면 실제 SUIKO가 일하는 모습을 볼 수 있습니다.
- **"10차 실습비 서류 검토하고 현황 엑셀에 기입해 줘"** — 서류 읽기·대조·엑셀 기입·PDF 묶음
- **"휴학 중 군입대하면 학칙상 어떻게 처리돼?"** — 규정 근거 인용 답변
- **"다음 주 일정이랑 마감되는 할 일 정리해 줘"** — 달력·체크리스트 요약

실제 SUIKO는 Claude Code 로 이 PC의 파일·엑셀·메일·브라우저를 직접 다루며 일을 끝까지 처리합니다.${q ? `\n\n(보내신 말: "${q.slice(0, 60)}")` : ''}`;

  const CONVS = {};
  const t0 = new Date(Date.now() - 3 * 3600e3);
  (S.conversations || []).forEach((c, i) => {
    const sc = SCN[i] || SCN[0], ts = iso(new Date(t0.getTime() + i * 1800e3));
    c.updated = ts; c.running = false;
    CONVS[c.id] = { id: c.id, title: c.title, created: ts, updated: ts, running: false,
      messages: [{ role: 'user', text: sc.title, ts, files: [], device: '컴퓨터' }, { role: 'ai', text: sc.a, ts, files: [] }] };
  });
  let chatAbort = null;
  function chatStream(body) {
    const text = (body.text || '').trim();
    let id = body.conversation_id;
    if (!id || !CONVS[id]) {
      id = 'demo-' + rid();
      CONVS[id] = { id, title: text.slice(0, 40) || '새 대화', created: iso(), updated: iso(), running: true, messages: [] };
      S.conversations.unshift({ id, title: CONVS[id].title, updated: iso(), count: 0, running: true });
    }
    const conv = CONVS[id];
    conv.messages.push({ role: 'user', text, ts: iso(), files: body.files || [], device: '컴퓨터' });
    const sc = SCN.find(s => s.m.test(text));
    const answer = sc ? sc.a : DEFAULT_A(text), steps = sc ? sc.steps : ['요청 읽는 중'];
    const enc = new TextEncoder();
    let stopped = false; chatAbort = () => { stopped = true; };
    const stream = new ReadableStream({
      async start(ctl) {
        const put = o => ctl.enqueue(enc.encode(JSON.stringify(o) + '\n'));
        put({ t: 'meta', conversation_id: id, title: conv.title });
        for (const s of steps) { if (stopped) break; put({ t: 'status', text: s }); await sleep(700 + Math.random() * 500); }
        let out = '';
        for (let i = 0; i < answer.length && !stopped;) {
          const n = 3 + Math.floor(Math.random() * 6), piece = answer.slice(i, i + n); i += n; out += piece;
          put({ t: 'delta', text: piece }); await sleep(18 + Math.random() * 25);
        }
        if (stopped) out += '\n\n(중지됨)';
        put({ t: 'done', text: out });
        conv.messages.push({ role: 'ai', text: out, ts: iso(), files: [] });
        conv.updated = iso(); conv.running = false;
        const li = S.conversations.find(c => c.id === id); if (li) { li.updated = conv.updated; li.running = false; li.count = conv.messages.length; }
        ctl.close();
      },
    });
    return new Response(stream, { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } });
  }

  // ── 서류 자동 정리(지출 서류·결과보고서) 흉내 ──
  const courseList = () => (S['capstone/courses'] || []).flatMap(g => g.courses.map(c => ({ ...c, dept: g.dept })));
  function guessCourse(name) {
    const n = name.replace(/\s/g, '');
    const cs = courseList();
    let best = null, sc = 0;
    for (const c of cs) {
      let s = 0;
      if (n.includes(c.prof)) s += 4;
      if (n.includes(c.dept.replace('학과', '').replace('학부', ''))) s += 2;
      const core = c.name.replace(/\(.*?\)|캡스톤\s*디자인|[\sⅠⅡIV]+/g, '');
      if (core.length >= 2 && n.includes(core.slice(0, 4))) s += 4;
      if (s > sc) { sc = s; best = c; }
    }
    return sc >= 2 ? best : null;
  }
  function simulateSort(key, file, report) {
    const box = S[key];
    const it = { id: rid(), name: file, state: 'reading', at: iso() };
    box.items.unshift(it); box.busy = true;
    (async () => {
      await sleep(1600);
      const c = guessCourse(file);
      if (!c) { it.state = 'ai'; await sleep(2200); }
      const pick = c || courseList()[Math.floor(Math.random() * courseList().length)];
      const ok = c || Math.random() < 0.6;
      if (ok) {
        Object.assign(it, { state: 'done', dept: pick.dept, course: pick.name, prof: pick.prof, cid: pick.id,
          how: c ? (report ? '본문 확인' : '규칙 일치') : 'AI 판독', why: c ? '교수·교과목·학과' : '쪽 그림의 교과목명·팀명',
          folder: `${pick.dept}\\${pick.name}_${pick.prof}` + (report ? '' : '\\접수(미지출)') });
        if (!report) Object.assign(it, { kind: /멘토|전문가/.test(file) ? '멘토비' : '실습비', team: (file.match(/\d+\s*[팀조]/) || ['1팀'])[0] });
        if (report) { const f = (S['capstone/report/folders'] || []).flatMap(g => g.courses).find(x => x.id === pick.id); if (f) f.n = (f.n || 0) + 1; }
      } else Object.assign(it, { state: 'check', why: '학과·수업을 알아내지 못했습니다' });
      box.busy = box.items.some(x => ['reading', 'ai', 'waiting'].includes(x.state));
    })();
    return it;
  }
  function assign(key, id, cid, report) {
    const it = S[key].items.find(x => x.id === id), c = courseList().find(x => x.id === cid);
    if (!it || !c) throw new Error('항목을 찾지 못했습니다');
    Object.assign(it, { state: 'done', dept: c.dept, course: c.name, prof: c.prof, cid, how: '직접 지정', why: '', folder: `${c.dept}\\${c.name}_${c.prof}` + (report ? '' : '\\접수(미지출)') });
    return it;
  }

  // ── 캡스톤 업무 진행(현황 엑셀 기입) 흉내 ──
  let jobTimer = null;
  function startJob(body) {
    const base = S['capstone/job'] && S['capstone/job'].result ? S['capstone/job'] : null;
    const stages = (S.capstone && S.capstone.stages) || ['지침·현황 확인', '서류 읽기', '금액 대조', '현황 엑셀 기입', '지출결의 PDF', '검토 메모', '마무리 정리'];
    const job = { id: rid(), state: 'running', stage: 1, stage_text: stages[0], detail: '', started: iso(), ts: Date.now() / 1000,
      round: (body && body.round) || (base && base.round) || '시연', depts: (base && base.depts) || [], label: (base && base.label) || '시연 실행',
      items: (base && base.items) || [], files: (base && base.files) || [], result: null, error: null };
    S['capstone/job'] = job;
    clearInterval(jobTimer);
    jobTimer = setInterval(() => {
      if (job.stage < stages.length) { job.stage++; job.stage_text = stages[job.stage - 1]; job.detail = '시연판 — 가상 서류로 진행 중'; }
      else { job.state = 'done'; job.stage_text = '모든 업무를 마쳤습니다'; job.ended = iso(); job.result = base ? base.result : { summary: '시연 완료' }; clearInterval(jobTimer); }
    }, 1700);
    return job;
  }

  // ── 업무보드 체크리스트 ──
  function taskAction(b) {
    const T = S.work.tasks;
    const t = T.find(x => x.id === b.id);
    if (b.action === 'add') T.unshift({ id: rid(), area: b.area || 'hak', title: b.title, due: b.due || '', sug: 0, note: '', repeat: b.repeat || '', done: false, doneAt: '', created: ymd() });
    else if (b.action === 'toggle' && t) { t.done = !t.done; t.doneAt = t.done ? ymd() : ''; }
    else if (b.action === 'update' && t) Object.assign(t, { title: b.title, due: b.due, area: b.area, note: b.note });
    else if (b.action === 'delete' && t) T.splice(T.indexOf(t), 1);
    else if (b.action === 'ack' && t) t.ack = ymd();
    return { ok: true, tasks: T };
  }

  // ── 학칙 검색 (미리 받아 둔 결과에서) ──
  const SYN = { '군휴학': ['입대휴학', '군휴학'], '군입대': ['입대휴학', '입영'], '개인정보변경': ['기재사항', '개인정보'], '개인정보': ['기재사항', '개인정보'],
    '학사학위취득유예': ['학사학위취득 유예', '유예'], '졸업유예': ['학사학위취득 유예', '유예'], '등록금반환': ['등록금 반환', '반환'] };
  function rules(q, law) {
    const key = q.replace(/\s/g, ''), terms = SYN[key] || [q];
    const no = (q.match(/제\s*(\d+)\s*조/) || [])[1];
    const res = (S.rulebook || []).filter(x => (!law || x.law === law) &&
      (no ? x.no === `제${no}조` : terms.some(t => (x.title + x.text).replace(/\s/g, '').includes(t.replace(/\s/g, '')))));
    return { total: res.length, results: res };
  }

  // ── 길잡이 ──
  async function route(method, u, body) {
    const p = u.pathname, q = k => u.searchParams.get(k) || '';
    if (method === 'GET') {
      if (p === '/api/conversations') return json(S.conversations);
      if (p.startsWith('/api/conversations/')) { const c = CONVS[p.split('/').pop()]; return c ? json(c) : json({ error: 'not found' }, 404); }
      if (p === '/api/dashboard') { const d = S.dashboard; for (const k of ['market', 'news', 'weather', 'mail']) if (d[k]) d[k].updated = iso(); return json(d); }
      if (p === '/api/usage') { const t = Date.now() / 1000; return json({ ...S.usage, now: t, limits_at: t, limits: {   // 시연판: 가상 사용량
  five_hour: { used: 27, resets_at: t + 2 * 3600 + 13 * 60 }, seven_day: { used: 41, resets_at: t + 3 * 86400 } } }); }
      if (p === '/api/capstone/pdfs') return json(S.pdfs[q('dept')] || []);
      if (p === '/api/capstone/approval') return json(S.approval[q('round')] || { error: '시연판에는 이 회차 문구가 없습니다' });
      if (p === '/api/capstone/report/export') return json(S['capstone/report/export']);
      if (p === '/api/work/rules') return json(rules(q('q'), q('law')));
      if (p === '/api/work/ask') {
        const a = S.ask[q('q')];
        return json(a || { q: q('q'), answer: '시연판에서는 아래 예시 질문(졸업유예·휴학 신청·기말고사·다음 주)만 답합니다. 실제 SUIKO는 달력·체크리스트에서 찾고, 없으면 AI가 학사일정만 보고 짧게 답합니다.', items: [], how: '시연판' });
      }
      const key = p.replace(/^\/api\//, '');
      if (key in S) return json(S[key]);
      return json({ error: '시연판에서 지원하지 않는 기능입니다' }, 404);
    }
    if (method === 'DELETE' && p.startsWith('/api/conversations/')) {
      const id = p.split('/').pop(); delete CONVS[id]; S.conversations = S.conversations.filter(c => c.id !== id); return json({ ok: true });
    }
    // POST
    if (p === '/api/chat') return chatStream(body || {});
    if (p === '/api/stop') { chatAbort && chatAbort(); return json({ ok: true }); }
    if (p === '/api/login') return json({ ok: true });
    if (p === '/api/upload') { const name = q('name') || 'file'; return json({ name, path: 'demo/' + name, url: '' }); }
    if (p === '/api/capstone/sort/upload') return json({ ok: true, item: simulateSort('capstone/sort', q('name'), false) });
    if (p === '/api/capstone/report/upload') return json({ ok: true, item: simulateSort('capstone/report', q('name'), true) });
    if (p === '/api/capstone/upload') return json({ ok: true, name: q('name'), saved: q('name') });
    if (p === '/api/capstone/sort/assign') return json({ ok: true, item: assign('capstone/sort', String(body.id), String(body.cid), false) });
    if (p === '/api/capstone/report/assign') return json({ ok: true, item: assign('capstone/report', String(body.id), String(body.cid), true) });
    if (p === '/api/capstone/sort/dismiss' || p === '/api/capstone/report/dismiss') {
      const k = p.includes('sort') ? 'capstone/sort' : 'capstone/report'; S[k].items = S[k].items.filter(x => x.id !== String(body.id)); return json({ ok: true });
    }
    if (p === '/api/capstone/sort/reveal' || p === '/api/capstone/pending/reveal') { toast('시연판에서는 실제 폴더를 열지 않습니다'); return json({ ok: true, found: true, path: '' }); }
    if (p === '/api/capstone/report/export') return xlsxDemo();
    if (p === '/api/capstone/job' || p === '/api/capstone/sync') return json(startJob(body));
    if (p === '/api/capstone/stop') { clearInterval(jobTimer); if (S['capstone/job']) { S['capstone/job'].state = 'error'; S['capstone/job'].error = '중지됨'; } return json({ ok: true }); }
    if (p === '/api/capstone/status') { const e = (S.capstone.ledger || []).find(x => x.id === body.id); if (e) { e.status = body.status; e.status_at = iso().slice(0, 16); } return json({ ok: true }); }
    if (p === '/api/capstone/resolve') { const r = S.capstone.review || [], i = r.findIndex(x => x.id === body.id); if (i >= 0) { const [x] = r.splice(i, 1); (S.capstone.done = S.capstone.done || []).unshift({ ...x, done_at: iso().slice(0, 16) }); } return json({ ok: true }); }
    if (p === '/api/capstone/delete') { const L = S.capstone.ledger || [], i = L.findIndex(x => x.id === body.id); if (i >= 0) { const [x] = L.splice(i, 1); (S.capstone.trash = S.capstone.trash || []).unshift({ ...x, deleted_at: iso().slice(0, 16) }); } return json({ ok: true }); }
    if (p === '/api/capstone/restore') { const T = S.capstone.trash || [], i = T.findIndex(x => x.id === body.id); if (i >= 0) { const [x] = T.splice(i, 1); S.capstone.ledger.push(x); } return json({ ok: true }); }
    if (p === '/api/capstone/entry') { const L = S.capstone.ledger || []; let e = L.find(x => x.id === body.id); if (!e) { e = { id: rid(), created: iso().slice(0, 16), history: [] }; L.push(e); } Object.assign(e, body, { updated: iso().slice(0, 16) }); return json({ ok: true, entry: e }); }
    if (p.startsWith('/api/capstone/')) return json({ ok: true });
    if (p === '/api/work/task') return json(taskAction(body || {}));
    if (p === '/api/work/notices/check') { const n = S.work.notices; n.checked = iso().slice(0, 16); n.busy = false; return json({ ok: true, notices: n }); }
    if (p === '/api/work/rules/refresh') return json({ ok: true, rules: S.work.rules });
    if (p === '/api/skillrank') return json({ ok: true, ...S.skillrank });
    if (p === '/api/backup') { toast('시연판 — 백업은 실제로 하지 않습니다'); return json({ ok: true }); }
    if (p === '/api/chrome-debug') { S['chrome-debug'].on = !!(body && body.on); return json({ ...S['chrome-debug'], msg: '시연판 — 실제 크롬은 건드리지 않습니다' }); }
    if (p === '/api/offwork') return json({ ok: true, after: 10 });
    if (p === '/api/home-update') return json({ ok: false, msg: '시연판에서는 쓰지 않습니다' });
    return json({ ok: true });
  }

  // 제출 현황 엑셀: 실제는 학교 양식(비밀번호 잠금)을 채우지만, 시연판은 같은 내용을 CSV(엑셀로 열림)로 내려준다
  function xlsxDemo() {
    const G = S['capstone/report/folders'] || [], X = S['capstone/report/export'] || { changes: [] };
    const ch = new Map((X.changes || []).map(c => [c.course + '|' + c.prof, c]));
    const rows = [['번호', '제출 여부', '학과', '교과목명', '담당교수', '수업시간', '제출 파일 수', '비고']];
    let i = 0;
    for (const g of G) for (const c of g.courses) {
      const x = ch.get(c.name + '|' + c.prof);
      rows.push([++i, c.n ? '제출' : '미제출', g.dept, c.name, c.prof, c.time, c.n, x ? `${x.kind} (직전 추출 이후)` : '']);
    }
    const csv = '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const name = `캡스톤 과제결과보고서 제출 현황 ${pad(now().getMonth() + 1)}${pad(now().getDate())} (시연).csv`;
    return new Response(new Blob([csv], { type: 'text/csv' }), { status: 200, headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; demo=csv',
      'Content-Disposition': `attachment; filename="demo.csv"; filename*=UTF-8''${encodeURIComponent(name)}` } });
  }

  window.fetch = async (input, opts = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const u = new URL(url, location.href);
    if (u.origin !== location.origin || !u.pathname.startsWith('/api/')) return realFetch(input, opts);
    const method = (opts.method || 'GET').toUpperCase();
    let body = null;
    if (method !== 'GET' && opts.body && typeof opts.body === 'string') { try { body = JSON.parse(opts.body); } catch { body = null; } }
    await sleep(120 + Math.random() * 180);       // 서버 왕복 느낌
    try { return await route(method, u, body); }
    catch (e) { return json({ error: e.message }, 400); }
  };

  // 실시간 알림 통로(EventSource)는 시연판에서 조용히 둔다
  window.EventSource = class { constructor() { this.readyState = 1; } close() {} addEventListener() {} };

  // 실제 PDF·파일 링크는 열지 않는다
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="/api/"]');
    if (a) { e.preventDefault(); e.stopPropagation(); toast('시연판에서는 실제 PDF·파일을 열지 않습니다 (가상 자료)'); }
  }, true);

  // 처음 열면 무조건 업무보드부터 (이전에 본 탭 기억은 무시)
  try { localStorage.setItem('suiko.dashTab', 'work'); } catch {}
  window.addEventListener('load', () => {
    const d = document.getElementById('dash'); if (d) d.classList.add('open');
    if (typeof window.setTab === 'function') window.setTab('work');
  });

  // ── 시연판 소개(처음 한 번): 채용 담당자가 한눈에 보도록 기능 4개를 실제 화면 사진으로 + 기능별 안내 말풍선 ──
  const isPhone = () => innerWidth < 1024;
  const $id = id => document.getElementById(id);
  const fill = (id, v) => { const e = $id(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };
  const chat = () => { if (isPhone()) $id('dash')?.classList.remove('open'); };
  const cap = t => {   // 캡스톤 화면이 이미 열려 있으면 카드 첫 화면을 거치지 않고 바로 그 업무로
    if (!document.body.classList.contains('cap-mode')) openTab('cap'); else $id('dash')?.classList.add('open');
    window.setCapTab?.(t);
  };
  // 소개 카드 그림 (직접 그린 SVG): 그림만 보고 어떤 일인지 떠올릴 수 있게
  const svg = (id, c1, c2, body) => `<svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><filter id="${id}s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="9" stdDeviation="9" flood-color="#0b2b5c" flood-opacity=".2"/></filter></defs><rect width="320" height="240" fill="url(#${id})"/>${body.replace(/SH/g, `filter="url(#${id}s)"`)}</svg>`;
  const star = (x, y, r, c) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" fill="${c}"/>`;
  const line = (x, y, w, c = '#d9e1ec', h = 9) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
  const tick = (x, y, r, bg) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${bg}"/><path d="M${x - r * .45} ${y}l${r * .32} ${r * .34} ${r * .6}-${r * .66}" fill="none" stroke="#fff" stroke-width="${r * .24}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ART = {
    // 말풍선으로 시키면 → 답과 완료 표시
    chat: svg('diA', '#e3efff', '#bcd6ff', `
      <g class="fl"><path SH d="M76 44h150a22 22 0 0 1 22 22v30a22 22 0 0 1-22 22h-6l4 24-30-24H76a22 22 0 0 1-22-22V66a22 22 0 0 1 22-22Z" fill="#3182f6"/>${line(80, 66, 130, '#fff', 11)}${line(80, 88, 88, '#a9ccff', 11)}</g>
      <g class="fl2"><rect SH x="96" y="146" width="170" height="64" rx="22" fill="#fff"/>${tick(128, 178, 17, '#00b493')}${line(156, 164, 88, '#333d4b', 11)}${line(156, 184, 62)}</g>
      ${star(274, 62, 18, '#ffc531')}${star(294, 100, 9, '#fff')}${star(44, 180, 12, '#fff')}`),
    // 영수증·서류 → 돋보기 검토 → 결재 도장
    cap: svg('diB', '#e2f8f1', '#b5ead9', `
      <g transform="rotate(-10 100 126)"><path SH d="M62 52h76v146l-9.5-8-9.5 8-9.5-8-9.5 8-9.5-8-9.5 8-9.5-8-9.5 8Z" fill="#fff"/>${line(76, 70, 46, '#8b95a1')}${line(76, 92, 48)}${line(76, 110, 36)}${line(76, 128, 48)}${line(76, 154, 30, '#3182f6', 12)}</g>
      <g><rect SH x="132" y="40" width="124" height="162" rx="14" fill="#fff"/>${line(150, 60, 60, '#333d4b', 11)}${tick(158, 92, 9, '#00b493')}${line(176, 88, 62)}${tick(158, 118, 9, '#00b493')}${line(176, 114, 50)}${tick(158, 144, 9, '#00b493')}${line(176, 140, 62)}</g>
      <g class="fl"><circle SH cx="244" cy="170" r="34" fill="none" stroke="#f04452" stroke-width="7"/><circle cx="244" cy="170" r="26" fill="#fff" fill-opacity=".9"/><text x="244" y="178" text-anchor="middle" font-size="22" font-weight="800" fill="#f04452">결재</text></g>
      <g class="fl2"><circle SH cx="66" cy="178" r="24" fill="#d9f0ff" fill-opacity=".75" stroke="#191f28" stroke-width="8"/><path d="M84 196l20 20" stroke="#191f28" stroke-width="11" stroke-linecap="round"/></g>`),
    // 달력에서 날짜를 찾고, 마감 알림
    work: svg('diC', '#fff1df', '#ffdbac', `
      <g><rect SH x="66" y="46" width="180" height="164" rx="20" fill="#fff"/><path d="M66 66a20 20 0 0 1 20-20h140a20 20 0 0 1 20 20v22H66Z" fill="#f04452"/>
        <rect x="100" y="30" width="12" height="32" rx="6" fill="#4e5968"/><rect x="200" y="30" width="12" height="32" rx="6" fill="#4e5968"/>
        ${[0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${84 + c * 30}" y="${102 + r * 32}" width="22" height="22" rx="7" fill="${r === 1 && c === 2 ? '#3182f6' : '#edf0f4'}"/>`).join('')).join('')}
        <path d="M149 145l4 4 8-8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="fl"><circle SH cx="252" cy="178" r="34" fill="#fff"/><circle cx="252" cy="178" r="26" fill="none" stroke="#ff9f43" stroke-width="6"/><path d="M252 163v16l11 7" fill="none" stroke="#333d4b" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="fl2"><circle SH cx="64" cy="76" r="27" fill="#ffc531"/><path d="M52 86c4-4 2-14 6-19a8 8 0 0 1 12 0c4 5 2 15 6 19Zm8 5h8" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></g>`),
    // 사무실 화면의 픽셀 캐릭터(대표님·수이코·직원)와 대표실 배경 그대로
    office: (() => {
      const man = ['....hhhh....', '...hhhhhh...', '..hhhhhhhh..', '..hssssssh..', '..sesssses..', '..ssssssss..', '...ssssss...', '..cccccccc..', '.cccccccccc.', '.sccccccccs.', '.sccccccccs.', '..cccccccc..', '..pppppppp..', '..ppp..ppp..', '..ppp..ppp..', '..kkk..kkk..'];
      const girl = ['...hhhhhr...', '..hhhhhhrr..', '.hhhhhhhhhh.', '.hhsssssshh.', '.hsessssesh.', '.hsrssssrsh.', '.hhsssssshh.', '.hhcccccchh.', '.hcccccccch.', '.sccccccccs.', '.sccccccccs.', '..cccccccc..', '..dddddddd..', '.dddddddddd.', '...ss..ss...', '..kkk..kkk..'];
      const who = (rows, hair, shirt, x, y, k) => { const col = { h: hair, s: '#f0c8a0', e: '#1b1b22', c: shirt, p: '#343a4d', k: '#16181f', d: '#e2609a', r: '#ff6fa8' };
        return `<g transform="translate(${x} ${y}) scale(${k})" shape-rendering="crispEdges">${rows.map((r, j) => [...r].map((c, i) => c === '.' ? '' : `<rect x="${i}" y="${j}" width="1.04" height="1.04" fill="${col[c]}"/>`).join('')).join('')}</g>`; };
      const box = (x, y, w, h, c, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"/>`;
      const desk = (x, y, w, c, c2) => box(x, y + 3, w, 26, 'rgba(0,0,0,.3)', 4) + box(x, y, w, 26, c, 4) + box(x, y + 20, w, 6, c2, 3);
      const screen = (x, y) => box(x, y, 30, 22, '#3a4150', 3) + box(x + 3, y + 3, 24, 16, '#7fd3ff', 1);
      const tag = (x, y, t, c) => box(x - 27, y, 54, 20, c, 6) + `<text x="${x}" y="${y + 14}" text-anchor="middle" font-size="12" font-weight="800" fill="#10141d">${t}</text>`;
      const grid = Array.from({ length: 20 }, (_, i) => `M${i * 18} 0v240`).join('') + Array.from({ length: 14 }, (_, i) => `M0 ${i * 18}h320`).join('');
      const plant = (x, y) => box(x, y + 18, 18, 17, '#7a5236') + box(x - 5, y, 28, 23, '#3f9a55', 9);
      return `<svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="320" height="240" fill="#46392a"/><path d="${grid}" stroke="#fff" stroke-opacity=".05"/>
        <rect x="3" y="3" width="314" height="234" rx="4" fill="none" stroke="#0f131c" stroke-width="6"/>
        ${box(64, 16, 56, 20, '#e9b04a', 4)}<text x="92" y="30" text-anchor="middle" font-size="11.5" font-weight="800" fill="#10141d">대표실</text>
        ${plant(283, 34)}${plant(19, 188)}
        <g class="fl2">${who(man, '#2a2420', '#2f3d63', 127, 36, 5.5)}</g>${desk(106, 101, 108, '#6e4c2f', '#533822')}${screen(172, 84)}${box(118, 108, 22, 7, '#e9e4d8', 1)}
        <g class="fl">${who(girl, '#4a2c2a', '#f48fb8', 52, 99, 5)}</g>${desk(40, 162, 84, '#8a6a48', '#6b5034')}${box(52, 169, 20, 7, '#e9e4d8', 1)}
        <g class="fl">${who(man, '#5a3a22', '#a184ff', 208, 99, 5)}</g>${desk(196, 162, 84, '#8a6a48', '#6b5034')}${box(208, 169, 20, 7, '#e9e4d8', 1)}
        ${tag(160, 132, '대표님', '#e9b04a')}${tag(82, 194, '수이코', '#f48fb8')}${tag(238, 194, '직원', '#a184ff')}</svg>`;
    })(),
  };
  const FEATURES = [
    { k: 'chat', t: 'SUIKO에게 직접 업무 지시하기', d: '채팅에 할 일을 적으면 AI가 서류를 읽고 엑셀을 채운 뒤, 결과와 확인할 점만 짧게 보고합니다.', steps: [
      { h: '할 일을 말로 적기', p: '평소 말하듯 적으면 됩니다. 입력창에 예시 지시를 넣어 두었습니다.', go: () => { chat(); fill('input', '다음 주 일정이랑 마감되는 할 일 정리해 줘'); return $id('form'); } },
      { h: '필요하면 파일 첨부', p: '왼쪽 첨부 버튼으로 서류나 사진을 함께 보낼 수 있습니다. 창에 끌어다 놓아도 됩니다.', go: () => { chat(); return $id('attachBtn'); } },
      { h: '[보내기] 누르기', p: '강조된 [보내기]를 눌러 보세요. 수이코가 진행 상황을 보여 주며 답합니다.', go: () => { chat(); return $id('sendBtn'); } },
      { h: '결과와 확인할 점 보기', p: '답변은 결과, 사람이 확인할 점, 만든 파일 순서로 정리됩니다. 담당자는 확인할 점만 처리합니다.', go: () => { chat(); return $id('scroll'); } },
    ] },
    { k: 'cap', t: '자동 서류 검토 및 결의서 만들기', d: '업무 카드를 골라 들어가면, 학과가 보낸 지출 서류를 AI가 검토해 현황 엑셀 기입과 결재 서류 묶음까지 진행합니다.', steps: [
      { h: '업무 고르기', p: '캡스톤을 열면 업무 카드 4개가 먼저 나옵니다. 지출결의, 서류 정리, 결과보고서, 통계 중에서 고릅니다.', go: () => { openTab('cap'); return $id('capTabs'); } },
      { h: '받은 서류 넣기', get p() { return (isPhone() ? '고른 뒤에는 위쪽 메뉴로 업무를 바꿉니다. ' : '고른 뒤에는 카드가 왼쪽 메뉴로 옮겨가 바로 다른 업무로 바꿀 수 있습니다. ') + '학과가 보낸 PDF·한글 파일을 끌어다 놓으면 내용을 읽어 수업별 폴더로 옮깁니다.'; }, go: () => { cap('sort'); return $id('capSort'); } },
      { h: '지출결의 진행하기', p: '[지출결의 진행하기]를 누르고 회차·학과·서류를 고르면 서류 대조, 엑셀 기입, PDF 묶음까지 이어서 진행합니다.', go: () => { cap('pay'); return $id('capWork'); } },
      { h: '잔액 확인하기', p: '기입이 끝나면 실습비·멘토비 잔액이 자동으로 계산됩니다.', go: () => { cap('pay'); const k = $id('capKpis'); if (k) setTimeout(() => countUp(k), 450); return k; } },
      { h: '결재 상태 관리하기', p: '건별로 결재 전·결재 중·완료 상태를 관리하고 내역을 확인합니다.', go: () => { cap('pay'); return $id('capLedger'); } },
      { h: '통계 보기', get p() { return '예산 집행, 학과별 지출 비중, 수강인원 추이를 그래프로 봅니다. ' + (isPhone() ? '' : '왼쪽 위 [업무 전체 보기]를 누르면 카드 화면으로 돌아갑니다.'); }, go: () => { cap('stat'); return $id('stBudget'); } },
    ] },
    { k: 'work', t: '업무일정 조회하기', d: '학사일정 달력과 매월 반복 업무를 한눈에 보고, 달력에 말로 물어 일정을 찾습니다. 학칙 조항 검색도 함께 됩니다.', steps: [
      { h: '달력에서 일정 보기', p: '학사일정과 내 업무 일정이 한 달력에 모입니다. 날짜를 누르면 그날 일정을 볼 수 있습니다.', go: () => { openTab('work'); return $id('wkCalCard'); } },
      { h: '말로 물어보기', p: '입력칸에 "기말고사 언제야?"를 넣어 두었습니다. [묻기]를 눌러 보세요.', go: () => { openTab('work'); fill('caQ', '기말고사 언제야?'); return $id('calAskBox'); } },
      { h: '학칙 조항 찾기', p: '"군휴학"처럼 현장에서 쓰는 말로 검색해도 해당 규정 조항을 찾아 줍니다.', go: () => { openTab('work'); fill('rsQ', '군휴학'); return $id('wkRules'); } },
      { h: '할 일 체크하기', p: '마감일이 있는 할 일을 추가하고, 끝나면 체크합니다. 매월 반복 업무도 여기서 챙깁니다.', go: () => { openTab('work'); return $id('wkCheck'); } },
    ] },
    { k: 'office', t: '종합 현황 사무실', d: '공지 확인·서류 분류·백업처럼 저절로 돌아가는 작업들을 픽셀 사무실의 직원으로 보여 줍니다.', steps: [
      { h: '전체 현황 보기', p: '위쪽 숫자에서 지금 일하는 작업과 확인할 것의 수를 먼저 봅니다.', go: () => { openTab('office'); return $id('ofStats'); } },
      { h: '직원 누르기', p: '자동 작업 하나하나가 직원입니다. 사무실에서 직원을 눌러 보세요.', go: () => { openTab('office'); return $id('ofMap'); } },
      { h: '맡은 일과 기록 확인', p: '고른 직원이 무슨 일을 맡고 최근에 무엇을 했는지 여기에 나옵니다.', go: () => { openTab('office'); return $id('ofCard'); } },
      { h: '게시판 보기', p: '휴게실 게시판을 누르면 매주 갱신하는 깃허브 스킬 순위를 볼 수 있습니다.', go: () => { openTab('office'); return $id('ofRank'); } },
    ] },
  ];
  function openTab(t) { const d = document.getElementById('dash'); if (d) d.classList.add('open'); if (typeof window.setTab === 'function') window.setTab(t); }

  const CSS = `
#demoBadge{position:fixed;left:16px;bottom:calc(52px + env(safe-area-inset-bottom,0px));z-index:9000;display:flex;align-items:center;gap:8px;height:34px;padding:0 6px 0 12px;border-radius:999px;background:var(--bg,#fff);color:var(--text-2,#4e5968);font-size:12.5px;box-shadow:0 2px 10px rgba(0,27,55,.10);border:1px solid var(--line-strong,#e5e8eb)}
/* 보는 사람에게 뜻이 없는 운영 표시(Claude 사용량·연결 상태)는 시연판에서 숨김 */
.side-foot,#usage{display:none!important}
#demoBadge b{color:var(--text,#191f28);font-weight:700}
#demoBadge button{height:24px;padding:0 10px;border:0;border-radius:999px;background:var(--blue-soft,rgba(49,130,246,.1));color:var(--blue,#3182f6);font-weight:600;font-size:12px;cursor:pointer}
#demoBadge button:hover{background:var(--blue,#3182f6);color:#fff}
@media (max-width:1023px){#demoBadge{left:12px;bottom:calc(154px + env(safe-area-inset-bottom,0px))}body.m-dash #demoBadge{bottom:calc(80px + env(safe-area-inset-bottom,0px))}}
#demoIntro{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(15,23,35,.5);animation:diFade .22s cubic-bezier(.16,1,.3,1)}
#demoIntro .sheet{word-break:keep-all;width:min(1080px,100%);max-height:calc(100dvh - 40px);overflow:auto;background:var(--bg,#fff);color:var(--text,#191f28);border-radius:26px;padding:30px 32px 24px;box-shadow:0 24px 64px rgba(0,27,55,.25);animation:diRise .34s cubic-bezier(.16,1,.3,1)}
#demoIntro .xw{position:sticky;top:0;height:0;z-index:3}
#demoIntro .close{position:absolute;top:-18px;right:-20px;width:40px;height:40px;display:grid;place-items:center;border:0;border-radius:999px;background:var(--bg,#fff);color:var(--text-2,#4e5968);cursor:pointer}
#demoIntro .close:hover{background:var(--canvas,#f2f4f6);color:var(--text,#191f28)}
#demoIntro header{padding-right:36px;display:grid;grid-template-columns:auto 1fr;gap:4px 16px;align-items:center;margin-bottom:22px}
#demoIntro header img{grid-row:1/span 2;width:56px;height:56px;border-radius:15px}
#demoIntro h1{margin:0;font-size:25px;line-height:1.3;letter-spacing:-.6px}
#demoIntro h1 em{font-style:normal;color:var(--blue,#3182f6)}
#demoIntro .lead{margin:0;color:var(--text-2,#4e5968);font-size:14.5px;line-height:1.6}
#demoIntro .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
#demoIntro .f{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid var(--line-strong,#e5e8eb);border-radius:18px;background:var(--bg,#fff);color:inherit;cursor:pointer;overflow:hidden;font:inherit;transition:border-color .15s,box-shadow .3s,transform .3s cubic-bezier(.16,1,.3,1)}
@media (hover:hover){#demoIntro .f:hover,#demoIntro .f:focus-visible{position:relative;z-index:1;border-color:var(--blue,#3182f6);box-shadow:0 18px 44px rgba(49,130,246,.28);transform:translateY(-6px) scale(1.07)}}
#demoIntro .f .pic{position:relative;aspect-ratio:4/3;background:var(--canvas,#f2f4f6);border-bottom:1px solid var(--line-strong,#e5e8eb);overflow:hidden}
#demoIntro .f .pic svg{position:absolute;inset:0;width:100%;height:100%}
#demoIntro .f .pic .fl{animation:diFloat 3.6s ease-in-out infinite}
#demoIntro .f .pic .fl2{animation:diFloat 3.6s ease-in-out -1.8s infinite}
#demoIntro .f .pic>svg{transition:transform .35s cubic-bezier(.16,1,.3,1)}
#demoIntro .f:hover .pic>svg{transform:scale(1.06)}
@keyframes diFloat{50%{transform:translateY(-6px)}}
#demoIntro .f .n{position:absolute;left:10px;top:10px;min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:var(--text,#191f28);color:#fff;font-size:12.5px;font-weight:700;display:grid;place-items:center}
#demoIntro .f .tx{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
#demoIntro .f .h{font-weight:700;margin:0;font-size:16px;letter-spacing:-.3px;line-height:1.35}
#demoIntro .f .p{color:var(--text-2,#4e5968);font-size:13.5px;line-height:1.55;flex:1}
#demoIntro .f .go{margin-top:6px;color:var(--blue,#3182f6);font-weight:700;font-size:13.5px}
#demoIntro .foot{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:20px}
#demoIntro .foot small{color:var(--sub,#6b7684);font-size:12.5px;line-height:1.55}
#demoIntro .acts{display:flex;gap:8px;flex:none}
#demoIntro .acts button{height:44px;padding:0 20px;border-radius:999px;font-weight:700;font-size:14.5px;cursor:pointer;font-family:inherit}
#demoIntro .tour{border:0;background:var(--blue,#3182f6);color:#fff}
#demoIntro .tour:hover{background:var(--blue-hover,#1b64da)}
#demoIntro .start{border:1px solid var(--line-strong,#e5e8eb);background:var(--bg,#fff);color:var(--text,#191f28)}
#demoIntro .start:hover{border-color:var(--text-2,#4e5968)}
#demoIntro button:focus-visible,#demoBadge button:focus-visible,#demoTip button:focus-visible{outline:2px solid var(--blue,#3182f6);outline-offset:2px}
@media (max-width:1023px){#demoIntro .grid{grid-template-columns:repeat(2,1fr)}#demoIntro .f .pic{aspect-ratio:16/9}}
@media (max-width:560px){#demoIntro{padding:0;place-items:end stretch}#demoIntro .sheet{border-radius:22px 22px 0 0;padding:22px 16px calc(16px + env(safe-area-inset-bottom,0px));max-height:94dvh}
 #demoIntro .close{top:-12px;right:-8px}
 #demoIntro header{grid-template-columns:1fr}#demoIntro header img{grid-row:auto;width:44px;height:44px;border-radius:12px;margin-bottom:6px}#demoIntro h1{font-size:21px}
 #demoIntro .grid{grid-template-columns:1fr 1fr;gap:10px}#demoIntro .f .pic{aspect-ratio:4/3}#demoIntro .f .tx{padding:10px 12px 12px}#demoIntro .f .h{font-size:14.5px}#demoIntro .f .p{display:none}
 #demoIntro .foot{flex-direction:column;align-items:stretch;position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom,0px));margin:16px -16px 0;padding:12px 16px calc(16px + env(safe-area-inset-bottom,0px));background:var(--bg,#fff);border-top:1px solid var(--line-strong,#e5e8eb)}#demoIntro .foot small{order:2}#demoIntro .acts{flex-direction:column-reverse}#demoIntro .acts button{width:100%}}
/* 안내 1단계: 안내 창이 카드를 가리지 않게 카드 묶음을 왼쪽으로 */
@media (min-width:1024px){body.cap-mode.cap-home:has(#demoTip) #capNav{margin:auto 372px auto auto!important;max-width:min(1080px,calc(100% - 372px))!important}}
#demoRing{position:fixed;z-index:9500;pointer-events:none;border-radius:20px;box-shadow:0 0 0 3px var(--blue,#3182f6),0 0 0 9999px rgba(15,23,35,.38);transition:all .35s cubic-bezier(.16,1,.3,1)}
#demoTip{position:fixed;z-index:9600;width:min(340px,calc(100vw - 24px));box-sizing:border-box;word-break:keep-all;background:var(--bg,#fff);color:var(--text,#191f28);border-radius:24px;padding:20px 20px 16px;box-shadow:0 12px 40px rgba(2,32,71,.18),0 2px 8px rgba(2,32,71,.06);animation:diRise .3s cubic-bezier(.16,1,.3,1)}
:root[data-theme="dark"] #demoTip{background:#25252c;box-shadow:0 12px 40px rgba(0,0,0,.5)}
#demoTip .tbar{display:flex;gap:4px;margin:0 36px 14px 0}
#demoTip .tbar i{flex:1;height:4px;border-radius:2px;background:var(--panel-2,#e5e8eb)}
#demoTip .tbar i.on{background:var(--blue,#3182f6)}
#demoTip .st{font-size:13px;font-weight:600;color:var(--blue,#3182f6);margin-bottom:6px}
#demoTip h3{margin:0 0 8px;font-size:19px;font-weight:800;letter-spacing:-.5px;line-height:1.35}
#demoTip p{margin:0;font-size:14.5px;line-height:1.6;color:var(--text-2,#4e5968)}
#demoTip .row{display:flex;gap:8px;margin-top:18px}
#demoTip .row button{height:48px;border:0;border-radius:14px;font-weight:700;font-size:15px;cursor:pointer;font-family:inherit}
#demoTip .pv{flex:1;background:var(--panel,#f2f4f6);color:var(--text-2,#4e5968)}
#demoTip .nx{flex:2;background:var(--blue,#3182f6);color:#fff}
#demoTip .x{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:50%;background:none;color:var(--sub,#8b95a1);font-size:22px;line-height:1;cursor:pointer;font-family:inherit}
#demoTip .x:hover{background:var(--panel,#f2f4f6)}
@keyframes diFade{from{opacity:0}}@keyframes diRise{from{opacity:0;transform:translateY(12px)}}
/* 등장 움직임: 2초 안에 끝 */
#demoIntro h1 em .ch{display:inline-block;transform-origin:50% 100%;animation:diFlip .55s cubic-bezier(.2,1.4,.4,1) calc(.12s + var(--d)) both}
#demoIntro h1 .hl{background:linear-gradient(transparent 62%,rgba(49,130,246,.22) 62%,rgba(49,130,246,.22) 92%,transparent 92%) no-repeat 0 0/0% 100%;animation:diSweep .7s cubic-bezier(.65,0,.35,1) .75s forwards}
#demoIntro h1 .rest{animation:diRise .5s cubic-bezier(.16,1,.3,1) .3s both}
#demoIntro .lead{animation:diRise .5s cubic-bezier(.16,1,.3,1) .45s both}
#demoIntro .f{animation:diSoft 1.5s cubic-bezier(.25,.8,.3,1) calc(.6s + var(--d)) backwards}
#demoIntro .f .n{animation:diFade .6s ease calc(1.4s + var(--d)) both}
#demoIntro .foot{animation:diFade .7s ease 2.6s both}
#demoIntro .tour{animation:diPulse 1.8s ease-in-out 3.4s 3}
#demoRing::after{content:"";position:absolute;inset:-3px;border-radius:inherit;border:3px solid var(--blue,#3182f6);animation:diRing 1.4s ease-out .3s 2}
@keyframes diFlip{from{opacity:0;transform:perspective(400px) rotateX(-90deg)}}
@keyframes diSweep{to{background-size:100% 100%}}
@keyframes diSoft{from{opacity:0;transform:translateY(6px)}}
@keyframes diPop{from{opacity:0;transform:scale(.4)}}
@keyframes diPulse{0%,100%{box-shadow:0 0 0 0 rgba(49,130,246,.45)}60%{box-shadow:0 0 0 10px rgba(49,130,246,0)}}
@keyframes diRing{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(1.03)}}
@media (prefers-reduced-motion:reduce){#demoIntro,#demoIntro *,#demoTip,#demoRing::after{animation:none!important}#demoIntro h1 .hl{background-size:100% 100%}#demoRing{transition:none}}`;

  // 2단계: 잔액 숫자는 0부터 세고 막대는 0부터 차오름 (끝나면 원래 글자 그대로)
  function countUp(box) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    box.querySelectorAll('.v').forEach(v => {
      const fin = v.textContent, m = fin.match(/[\d,]+/); if (!m || !fin.includes('원')) return;
      const n = +m[0].replace(/,/g, ''); if (!n) return;
      const t0 = performance.now(), D = 1100;
      const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
        v.textContent = k < 1 ? fin.replace(m[0], Math.round(n * e).toLocaleString('ko-KR')) : fin; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    box.querySelectorAll('.meter i').forEach(i => { const w = i.style.width; i.style.transition = 'none'; i.style.width = '0';
      i.getBoundingClientRect(); i.style.transition = 'width 1.1s cubic-bezier(.16,1,.3,1)'; i.style.width = w;
      setTimeout(() => { i.style.transition = ''; }, 1200); });
  }
  // 사용 체험 안내: 기능마다 4~6단계. 해당 화면으로 옮겨 그 부분을 테두리로 강조하고, 화면은 그대로 눌러 볼 수 있다
  let tipOn = false, tipTimer = 0;
  function endTip() { $id('demoRing')?.remove(); $id('demoTip')?.remove(); tipOn = false; clearInterval(tipTimer); removeEventListener('resize', place); }
  function place() {
    const ring = $id('demoRing'), tip = $id('demoTip'); if (!ring || !tip) return;
    let el = ring._el; if (!el.isConnected && el.id) el = ring._el = $id(el.id) || el;   // 화면이 다시 그려진 경우
    const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, pad = 6;
    const top = Math.max(8, r.top - pad), left = Math.max(8, r.left - pad);
    const bottom = Math.min(vh - 8, r.bottom + pad), right = Math.min(vw - 8, r.right + pad);
    Object.assign(ring.style, { top: top + 'px', left: left + 'px', width: Math.max(0, right - left) + 'px', height: Math.max(0, bottom - top) + 'px' });
    const tw = tip.offsetWidth, th = tip.offsetHeight, fitY = y => Math.max(12, Math.min(y, vh - th - 12)), fitX = x => Math.max(12, Math.min(x, vw - tw - 12));
    let x, y;
    if (isPhone()) { x = (vw - tw) / 2; y = (top + bottom) / 2 > vh / 2 ? 12 : vh - th - 96; }   // 휴대폰: 강조한 곳 반대쪽
    else if (vw - right >= tw + 24) { x = right + 14; y = fitY(top); }
    else if (left >= tw + 24) { x = left - tw - 14; y = fitY(top); }
    else if (vh - bottom >= th + 24) { x = fitX(right - tw); y = bottom + 14; }
    else if (top >= th + 24) { x = fitX(right - tw); y = top - th - 14; }
    else { x = fitX(right - tw - 16); y = fitY(bottom - th - 16); }
    Object.assign(tip.style, { left: x + 'px', top: y + 'px' });
  }
  function showTip(i, n = 0, tour = false) {
    endTip(); tipOn = true;
    const f = FEATURES[i], st = f.steps[n], el = st.go(); if (!el) return endTip();
    tipTimer = setTimeout(() => {
      el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? 'start' : 'center', inline: 'nearest' });
      const ring = document.createElement('div'); ring.id = 'demoRing'; ring._el = el;
      const tip = document.createElement('div'); tip.id = 'demoTip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-label', f.t);
      const lastStep = n === f.steps.length - 1, more = tour && i < FEATURES.length - 1;
      tip.innerHTML = `<button type="button" class="x" aria-label="안내 닫기">×</button><div class="tbar" aria-hidden="true">${f.steps.map((_, k) => `<i${k <= n ? ' class="on"' : ''}></i>`).join('')}</div>
        <div class="st">${f.t} · ${n + 1} / ${f.steps.length}</div><h3>${st.h}</h3><p>${st.p}</p>
        <div class="row">${n ? '<button type="button" class="pv">이전</button>' : ''}<button type="button" class="nx">${!lastStep ? '다음' : more ? '다음 기능 보기' : '다른 기능 보기'}</button></div>`;
      tip.querySelector('.x').onclick = endTip;
      const pv = tip.querySelector('.pv'); if (pv) pv.onclick = () => showTip(i, n - 1, tour);
      tip.querySelector('.nx').onclick = () => { if (!lastStep) showTip(i, n + 1, tour); else if (more) showTip(i + 1, 0, true); else { endTip(); intro(); } };
      document.body.append(ring, tip); place(); addEventListener('resize', place);
      tipTimer = setInterval(place, 250);              // 누르면서 화면이 바뀌어도 따라감
      tip.querySelector('.nx').focus({ preventScroll: true });
    }, 450);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tipOn) endTip(); });

  const SEEN = 'suikoDemo.introSeen';
  function intro() {
    if (document.getElementById('demoIntro')) return;
    endTip();
    const w = document.createElement('div');
    w.id = 'demoIntro'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'diTitle');
    w.innerHTML = `<div class="sheet">
      <div class="xw"><button type="button" class="close" aria-label="안내 닫기" title="닫기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <header><img src="icons/icon-192.png" alt="SUIKO">
        <h1 id="diTitle" aria-label="SUIKO — 반복되는 업무를 대신 처리하는 AI 업무 비서"><em aria-hidden="true">${[...'SUIKO'].map((c, j) => `<span class="ch" style="--d:${j * .06}s">${c}</span>`).join('')}</em><span class="rest" aria-hidden="true"> — <span class="hl">반복되는 업무를</span> 대신 처리하는 AI&nbsp;업무&nbsp;비서</span></h1>
        <p class="lead">대학 행정 담당자가 직접 기획해 실제 업무에 쓰고 있는 도구입니다. 담당자는 결과와 확인할 점만 보고 승인합니다.</p></header>
      <div class="grid">${FEATURES.map((f, i) => `<button type="button" class="f" data-i="${i}" style="--d:${i * .4}s">
        <span class="pic">${ART[f.k]}<span class="n">${i + 1}</span></span>
        <span class="tx"><span class="h">${f.t}</span><span class="p">${f.d}</span><span class="go">사용 체험해보기 →</span></span></button>`).join('')}</div>
      <div class="foot"><small>학과·교수·학생·금액·파일은 모두 가상 자료이며, 눌러 본 내용은 새로고침하면 처음으로 돌아갑니다.</small>
        <div class="acts"><button type="button" class="start">바로 써 보기</button><button type="button" class="tour">4가지 사용법 이어서 보기</button></div></div></div>`;
    const close = () => { w.remove(); try { localStorage.setItem(SEEN, '1'); } catch {} document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('.start, .close')) return close();
      if (e.target.closest('.tour')) { close(); return showTip(0, 0, true); }
      const b = e.target.closest('button[data-i]'); if (b) { close(); showTip(+b.dataset.i); }
    });
    document.addEventListener('keydown', esc);
    document.body.appendChild(w);
    w.querySelector('.tour').focus({ preventScroll: true });
  }
  function badge() {
    if (document.getElementById('demoBadge')) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    let shot = false; try { shot = !!localStorage.getItem('suikoDemo.shot'); } catch {}
    if (shot) return;                                // 소개 사진 찍을 때는 배지·소개 없이
    const b = document.createElement('div');
    b.id = 'demoBadge';
    b.innerHTML = '<span><b>시연판</b> · 가상 자료</span><button type="button">기능 소개</button>';
    b.querySelector('button').onclick = intro;
    document.body.appendChild(b);
    setTimeout(intro, 300);                         // 열 때마다 항상 기능 소개부터 (대표님 지시 12-11)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', badge); else badge();
})();

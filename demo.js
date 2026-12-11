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
  const FEATURES = [
    { k: 'chat', t: 'SUIKO에게 직접 업무 지시하기', d: '채팅에 할 일을 적으면 AI가 서류를 읽고 엑셀을 채운 뒤, 결과와 확인할 점만 짧게 보고합니다.',
      tip: '수이코가 실습비 서류 검토와 엑셀 기입을 마치고 보고한 대화입니다. 결과 표, 사람이 확인할 2건, 만든 파일 순서로 정리합니다. 입력창에 예시 지시를 넣어 두었으니 [보내기]를 눌러 보세요.',
      go: () => {
        if (isPhone()) document.getElementById('dash')?.classList.remove('open');
        const ta = document.querySelector('textarea'); if (ta) { ta.value = '다음 주 일정이랑 마감되는 할 일 정리해 줘'; ta.dispatchEvent(new Event('input', { bubbles: true })); }
        return document.getElementById('thread')?.parentElement; } },
    { k: 'cap', t: '자동 서류 검토 및 결의서 만들기', d: '학과가 보낸 지출 서류를 AI가 검토해 현황 엑셀 기입과 결재 서류 묶음까지 7단계로 진행합니다.',
      tip: '캡스톤디자인 교과목 예산(실습비·멘토비) 화면입니다. 잔액이 자동으로 계산되고, 서류끼리 금액이 맞지 않는 곳은 "확인 필요"로 따로 모아 줍니다. 위쪽 [지출결의 진행하기]에 아무 PDF나 끌어다 놓아 보세요.',
      go: () => { openTab('cap'); const k = document.getElementById('capKpis'); k?.scrollIntoView({ block: 'nearest' }); if (k) setTimeout(() => countUp(k), 450); return k; } },
    { k: 'work', t: '업무일정 조회하기', d: '학사일정 달력과 매월 반복 업무를 한눈에 보고, 달력에 말로 물어 일정을 찾습니다. 학칙 조항 검색도 함께 됩니다.',
      tip: '학사일정 달력과 내 업무 일정이 한 화면에 있습니다. 위 입력칸에 "기말고사 언제야?"를 넣어 두었으니 [묻기]를 눌러 보세요. 위쪽 학칙 검색은 "군휴학"처럼 현장 말로 찾아도 규정 조항까지 찾아 줍니다.',
      go: () => { openTab('work'); const q = document.getElementById('caQ'); if (q) q.value = '기말고사 언제야?';
        const c = document.getElementById('wkCalCard'); c?.scrollIntoView({ block: 'start' }); return c; } },
    { k: 'office', t: '업무 현황 조회 사무실', d: '공지 확인·서류 분류·백업처럼 저절로 돌아가는 작업들을 픽셀 사무실의 직원으로 보여 줍니다.',
      tip: '자동으로 돌아가는 작업 하나하나를 직원으로 그렸습니다. 누가 일하는 중이고 어디에 확인할 것이 있는지 한눈에 보입니다. 직원을 누르면 맡은 일과 최근 기록이 나옵니다.',
      go: () => { openTab('office'); return document.getElementById('ofMap'); } },
  ];
  function openTab(t) { const d = document.getElementById('dash'); if (d) d.classList.add('open'); if (typeof window.setTab === 'function') window.setTab(t); }

  const CSS = `
#demoBadge{position:fixed;left:16px;bottom:calc(52px + env(safe-area-inset-bottom,0px));z-index:9000;display:flex;align-items:center;gap:8px;height:34px;padding:0 6px 0 12px;border-radius:999px;background:var(--bg,#fff);color:var(--text-2,#4e5968);font-size:12.5px;box-shadow:0 2px 10px rgba(0,27,55,.10);border:1px solid var(--line-strong,#e5e8eb)}
#demoBadge b{color:var(--text,#191f28);font-weight:700}
#demoBadge button{height:24px;padding:0 10px;border:0;border-radius:999px;background:var(--blue-soft,rgba(49,130,246,.1));color:var(--blue,#3182f6);font-weight:600;font-size:12px;cursor:pointer}
#demoBadge button:hover{background:var(--blue,#3182f6);color:#fff}
@media (max-width:1023px){#demoBadge{left:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
#demoIntro{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(15,23,35,.5);animation:diFade .22s cubic-bezier(.16,1,.3,1)}
#demoIntro .sheet{word-break:keep-all;width:min(1080px,100%);max-height:calc(100dvh - 40px);overflow:auto;background:var(--bg,#fff);color:var(--text,#191f28);border-radius:26px;padding:30px 32px 24px;box-shadow:0 24px 64px rgba(0,27,55,.25);animation:diRise .34s cubic-bezier(.16,1,.3,1)}
#demoIntro header{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;align-items:center;margin-bottom:22px}
#demoIntro header img{grid-row:1/span 2;width:56px;height:56px;border-radius:15px}
#demoIntro h1{margin:0;font-size:25px;line-height:1.3;letter-spacing:-.6px}
#demoIntro h1 em{font-style:normal;color:var(--blue,#3182f6)}
#demoIntro .lead{margin:0;color:var(--text-2,#4e5968);font-size:14.5px;line-height:1.6}
#demoIntro .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
#demoIntro .f{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid var(--line-strong,#e5e8eb);border-radius:18px;background:var(--bg,#fff);color:inherit;cursor:pointer;overflow:hidden;font:inherit;transition:border-color .15s,box-shadow .2s,transform .2s cubic-bezier(.16,1,.3,1)}
#demoIntro .f:hover{border-color:var(--blue,#3182f6);box-shadow:0 10px 28px rgba(49,130,246,.16);transform:translateY(-2px)}
#demoIntro .f .pic{position:relative;aspect-ratio:4/3;background:var(--canvas,#f2f4f6);border-bottom:1px solid var(--line-strong,#e5e8eb);overflow:hidden}
#demoIntro .f .pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top left}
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
 #demoIntro header{grid-template-columns:1fr}#demoIntro header img{grid-row:auto;width:44px;height:44px;border-radius:12px;margin-bottom:6px}#demoIntro h1{font-size:21px}
 #demoIntro .grid{grid-template-columns:1fr 1fr;gap:10px}#demoIntro .f .pic{aspect-ratio:4/3}#demoIntro .f .tx{padding:10px 12px 12px}#demoIntro .f .h{font-size:14.5px}#demoIntro .f .p{display:none}
 #demoIntro .foot{flex-direction:column;align-items:stretch;position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom,0px));margin:16px -16px 0;padding:12px 16px calc(16px + env(safe-area-inset-bottom,0px));background:var(--bg,#fff);border-top:1px solid var(--line-strong,#e5e8eb)}#demoIntro .foot small{order:2}#demoIntro .acts{flex-direction:column-reverse}#demoIntro .acts button{width:100%}}
#demoRing{position:fixed;z-index:9500;pointer-events:none;border-radius:20px;box-shadow:0 0 0 3px var(--blue,#3182f6),0 0 0 9999px rgba(15,23,35,.38);transition:all .35s cubic-bezier(.16,1,.3,1)}
#demoTip{position:fixed;z-index:9600;width:min(360px,calc(100vw - 24px));word-break:keep-all;background:var(--text,#191f28);color:#fff;border-radius:18px;padding:16px 18px 14px;box-shadow:0 18px 48px rgba(0,0,0,.3);animation:diRise .3s cubic-bezier(.16,1,.3,1)}
:root[data-theme="dark"] #demoTip{background:#fff;color:#191f28}
#demoTip .st{font-size:12px;font-weight:700;opacity:.65;margin-bottom:4px}
#demoTip h3{margin:0 0 6px;font-size:16px;letter-spacing:-.3px}
#demoTip p{margin:0;font-size:13.5px;line-height:1.6;opacity:.9}
#demoTip .row{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px}
#demoTip button{height:34px;padding:0 14px;border-radius:999px;border:0;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit}
#demoTip .x{background:transparent;color:inherit;opacity:.7}
#demoTip .nx{background:var(--blue,#3182f6);color:#fff}
@keyframes diFade{from{opacity:0}}@keyframes diRise{from{opacity:0;transform:translateY(12px)}}
/* 등장 움직임: 2초 안에 끝 */
#demoIntro h1 em .ch{display:inline-block;transform-origin:50% 100%;animation:diFlip .55s cubic-bezier(.2,1.4,.4,1) calc(.12s + var(--d)) both}
#demoIntro h1 .hl{background:linear-gradient(transparent 62%,rgba(49,130,246,.22) 62%,rgba(49,130,246,.22) 92%,transparent 92%) no-repeat 0 0/0% 100%;animation:diSweep .7s cubic-bezier(.65,0,.35,1) .75s forwards}
#demoIntro h1 .rest{animation:diRise .5s cubic-bezier(.16,1,.3,1) .3s both}
#demoIntro .lead{animation:diRise .5s cubic-bezier(.16,1,.3,1) .45s both}
#demoIntro .f{animation:diSoft 1.5s cubic-bezier(.25,.8,.3,1) calc(.6s + var(--d)) backwards}
#demoIntro .f .pic img{animation:diKb 12s ease-out calc(.6s + var(--d)) both}
#demoIntro .f .n{animation:diFade .6s ease calc(1.4s + var(--d)) both}
#demoIntro .foot{animation:diFade .7s ease 2.6s both}
#demoIntro .tour{animation:diPulse 1.8s ease-in-out 3.4s 3}
#demoRing::after{content:"";position:absolute;inset:-3px;border-radius:inherit;border:3px solid var(--blue,#3182f6);animation:diRing 1.4s ease-out .3s 2}
@keyframes diFlip{from{opacity:0;transform:perspective(400px) rotateX(-90deg)}}
@keyframes diSweep{to{background-size:100% 100%}}
@keyframes diKb{from{transform:scale(1.03)}}@keyframes diSoft{from{opacity:0;transform:translateY(6px)}}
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
  // 기능 안내 말풍선: 해당 화면으로 옮긴 뒤 그 부분을 테두리로 강조하고 설명 + [다음 기능]
  let tipAt = -1;
  function endTip() { document.getElementById('demoRing')?.remove(); document.getElementById('demoTip')?.remove(); tipAt = -1; removeEventListener('resize', place); }
  function place() {
    const ring = document.getElementById('demoRing'), tip = document.getElementById('demoTip'); if (!ring || !tip || !ring._el) return;
    const r = ring._el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, pad = 6;
    const top = Math.max(8, r.top - pad), left = Math.max(8, r.left - pad);
    const bottom = Math.min(vh - 8, r.bottom + pad), right = Math.min(vw - 8, r.right + pad);
    Object.assign(ring.style, { top: top + 'px', left: left + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x, y;
    if (vw - right >= tw + 24) { x = right + 14; y = Math.min(Math.max(top, 12), vh - th - 12); }          // 오른쪽 빈자리
    else if (left >= tw + 24) { x = left - tw - 14; y = Math.min(Math.max(top, 12), vh - th - 12); }       // 왼쪽 빈자리
    else if (vh - bottom >= th + 24) { x = Math.min(Math.max(12, right - tw), vw - tw - 12); y = bottom + 14; }   // 아래 빈자리(오른쪽 끝 맞춤)
    else if (top >= th + 24) { x = Math.min(Math.max(12, right - tw), vw - tw - 12); y = top - th - 14; }        // 위 빈자리
    else { x = Math.min(Math.max(12, right - tw - 16), vw - tw - 12); y = Math.min(bottom - th - 16, vh - th - 16); }   // 영역 안쪽 아래 오른쪽
    if (isPhone()) { x = (vw - tw) / 2; y = vh - th - 96; }
    Object.assign(tip.style, { left: x + 'px', top: y + 'px' });
  }
  function showTip(i) {
    endTip(); tipAt = i;
    const f = FEATURES[i], el = f.go(); if (!el) return;
    setTimeout(() => {
      const ring = document.createElement('div'); ring.id = 'demoRing'; ring._el = el;
      const tip = document.createElement('div'); tip.id = 'demoTip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-label', f.t);
      const last = i === FEATURES.length - 1;
      tip.innerHTML = `<div class="st">기능 ${i + 1} / ${FEATURES.length}</div><h3>${f.t}</h3><p>${f.tip}</p>
        <div class="row"><button type="button" class="x">직접 써 보기</button><button type="button" class="nx">${last ? '소개로 돌아가기' : '다음 기능 →'}</button></div>`;
      tip.querySelector('.x').onclick = endTip;
      tip.querySelector('.nx').onclick = () => { if (last) { endTip(); intro(); } else showTip(i + 1); };
      document.body.append(ring, tip); place(); addEventListener('resize', place);
      tip.querySelector('.nx').focus({ preventScroll: true });
    }, 450);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tipAt >= 0) endTip(); });
  document.addEventListener('pointerdown', e => { if (tipAt >= 0 && !e.target.closest('#demoTip')) endTip(); }, true);   // 화면을 만지면 안내는 비켜 줌

  const SEEN = 'suikoDemo.introSeen';
  function intro() {
    if (document.getElementById('demoIntro')) return;
    endTip();
    const w = document.createElement('div');
    w.id = 'demoIntro'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'diTitle');
    w.innerHTML = `<div class="sheet">
      <header><img src="icons/icon-192.png" alt="SUIKO">
        <h1 id="diTitle" aria-label="SUIKO — 반복되는 업무를 대신 처리하는 AI 업무 비서"><em aria-hidden="true">${[...'SUIKO'].map((c, j) => `<span class="ch" style="--d:${j * .06}s">${c}</span>`).join('')}</em><span class="rest" aria-hidden="true"> — <span class="hl">반복되는 업무를</span> 대신 처리하는 AI&nbsp;업무&nbsp;비서</span></h1>
        <p class="lead">대학 행정 담당자가 직접 기획해 실제 업무에 쓰고 있는 도구입니다. 담당자는 결과와 확인할 점만 보고 승인합니다.</p></header>
      <div class="grid">${FEATURES.map((f, i) => `<button type="button" class="f" data-i="${i}" style="--d:${i * .4}s">
        <span class="pic"><img src="shots/${f.k}.jpg" alt="${f.t} 화면" loading="eager"><span class="n">${i + 1}</span></span>
        <span class="tx"><span class="h">${f.t}</span><span class="p">${f.d}</span><span class="go">화면에서 보기 →</span></span></button>`).join('')}</div>
      <div class="foot"><small>학과·교수·학생·금액·파일은 모두 가상 자료이며, 눌러 본 내용은 새로고침하면 처음으로 돌아갑니다.</small>
        <div class="acts"><button type="button" class="start">바로 써 보기</button><button type="button" class="tour">기능 4개 차례로 보기</button></div></div></div>`;
    const close = () => { w.remove(); try { localStorage.setItem(SEEN, '1'); } catch {} document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('.start')) return close();
      if (e.target.closest('.tour')) { close(); return showTip(0); }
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

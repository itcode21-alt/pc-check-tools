/* 미니덤프 분석기 보조 모듈: 업로드 전 검사·수집 폴더 검증·결과 설명 카드 렌더링.
 *
 * DOM을 직접 만지지 않고 HTML 문자열만 돌려준다(모든 사용자·서버 값은 esc()로 escape).
 * 서버의 규칙 기반 분석(crash_insights.py) 결과를 화면에 옮기는 역할이며, AI 결과와는 무관하다.
 * 브라우저에서는 window.ITSVC_Insights, Node 테스트에서는 module.exports로 쓴다.
 */
(function (root) {
  'use strict';

  const LIMITS = { dump: 64 * 1024 * 1024, evtx: 80 * 1024 * 1024, json: 2 * 1024 * 1024 };
  const MIN_BYTES = { dump: 256, evtx: 4096 };
  const MAX_DUMPS = 8;
  const ERR_COPY = '파일을 바탕화면에 복사한 뒤 다시 올려 주세요.';

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function fmtTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('ko-KR', { hour12: false });
  }

  const KERNEL_DUMP_TYPES = {
    1: '전체 메모리 덤프', 2: '커널 메모리 덤프', 4: '작은 메모리 덤프(트리아지)',
    5: '전체 메모리 덤프(자동/비트맵)', 6: '커널 메모리 덤프(자동/비트맵)',
  };

  // ── 업로드 전 파일 검사 ────────────────────────────────────────────────
  function extOf(name) {
    const m = /\.([A-Za-z0-9]+)$/.exec(name || '');
    return m ? m[1].toLowerCase() : '';
  }

  function ascii(bytes, from, len) {
    let s = '';
    for (let i = from; i < from + len && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }

  /** 파일 하나를 올리기 전에 크기·형식·읽기 가능 여부를 확인한다. 파일 내용을 서버로 보내지 않는다. */
  async function inspectFile(file) {
    const name = file.name || '';
    const ext = extOf(name);
    const item = {
      name, size: file.size, sizeText: fmtSize(file.size || 0), modified: file.lastModified || null,
      path: file.webkitRelativePath || file._path || '', ext, kind: null, typeLabel: '', status: 'ok',
      problems: [], notes: [], readable: null, file,
    };
    const kind = ext === 'dmp' ? 'dump' : ext === 'evtx' ? 'evtx' : ext === 'json' ? 'json' : null;
    item.kind = kind;
    if (!kind) {
      item.status = 'skip';
      item.typeLabel = '지원하지 않는 형식';
      item.notes.push('.dmp, .evtx, hardware.json만 분석할 수 있어 건너뜁니다.');
      return item;
    }
    if (!file.size) {
      item.status = 'block';
      item.readable = false;
      item.problems.push('0바이트 파일입니다. 빈 파일이거나 Windows 폴더 권한 때문에 내용을 읽지 못한 것일 수 있습니다. ' + ERR_COPY);
      return item;
    }
    if (file.size > LIMITS[kind]) {
      item.status = 'block';
      item.problems.push(`파일이 너무 큽니다(${fmtSize(file.size)}, 한도 ${fmtSize(LIMITS[kind])}).`
        + (kind === 'dump' ? ' 전체·커널 메모리 덤프는 올릴 수 없습니다. 작은 메모리 덤프(Minidump 폴더의 파일)를 사용하세요.' : kind === 'evtx' ? ' 이벤트 뷰어에서 증상이 있었던 기간만 남겨 저장하세요.' : ''));
    }
    if (MIN_BYTES[kind] && file.size < MIN_BYTES[kind]) {
      item.status = 'block';
      item.problems.push(`파일이 너무 작아(${file.size}바이트) 정상적인 ${kind === 'dump' ? '덤프' : '이벤트 로그'}로 볼 수 없습니다. 저장 도중 끊겼을 수 있습니다.`);
    }
    let head = null;
    try {
      const buf = await file.slice(0, 4096).arrayBuffer();
      head = new Uint8Array(buf);
      item.readable = true;
    } catch (e) {
      item.readable = false;
      item.status = 'block';
      item.problems.push('파일을 읽지 못했습니다. Windows 폴더 권한 때문일 수 있습니다. ' + ERR_COPY);
      return item;
    }
    if (kind === 'dump') {
      const sig8 = ascii(head, 0, 8);
      if (ascii(head, 0, 4) === 'MDMP') {
        item.typeLabel = '미니덤프(MDMP)';
      } else if (sig8 === 'PAGEDU64') {
        let t = null;
        if (head.length >= 0xF9C) t = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(0xF98, true);
        item.typeLabel = (KERNEL_DUMP_TYPES[t] || '커널 덤프(PAGEDU64)') + ' 형식';
        item.notes.push('STOP 코드·매개변수, 드라이버 목록, 호출 스택을 읽습니다. 서버가 모듈 이미지를 받을 수 있으면 호출 스택을 복원하고, 못 받으면 스택에 남은 값을 훑어 외부 드라이버를 후보로만 찾습니다.');
        if (t === 1 || t === 5) item.notes.push('전체 메모리 덤프는 보통 수 GB라 서버 한도(64 MB)를 넘을 수 있습니다.');
      } else if (sig8 === 'PAGEDUMP') {
        item.typeLabel = '32비트 커널 덤프(PAGEDUMP)';
        item.status = 'block';
        item.problems.push('이 형식은 지원하지 않습니다. 64비트 Windows의 미니덤프를 올려 주세요.');
      } else {
        item.typeLabel = '형식 확인 실패';
        item.status = 'block';
        item.problems.push('덤프 파일 머리 부분이 올바르지 않습니다. 파일이 손상됐거나 저장 도중 끊겼을 수 있습니다.');
      }
    } else if (kind === 'evtx') {
      if (ascii(head, 0, 7) === 'ElfFile') {
        item.typeLabel = '이벤트 로그(EVTX)';
        if (/^system\.evtx$/i.test(name)) item.notes.push('시스템 로그입니다.');
      } else {
        item.typeLabel = '형식 확인 실패';
        item.status = 'block';
        item.problems.push('이벤트 로그(.evtx) 파일이 아니거나 손상됐습니다.');
      }
    } else if (kind === 'json') {
      item.typeLabel = 'JSON';
      if (item.status !== 'block') {
        try {
          const text = typeof file.text === 'function' ? await file.text() : '';
          const parsed = JSON.parse(text);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            item.status = 'block';
            item.problems.push('hardware.json 형식이 아닙니다(객체가 아닌 JSON).');
          } else {
            item.typeLabel = '하드웨어 정보(JSON)';
          }
        } catch (e) {
          item.status = 'block';
          item.problems.push('JSON 형식이 올바르지 않습니다. 수집 스크립트가 만든 hardware.json을 그대로 올려 주세요.');
        }
      }
    }
    return item;
  }

  /** 검사한 파일 목록에서 분석에 쓸 파일과 안내를 정리한다. */
  function summarizeChecks(items) {
    const ok = (k) => items.filter((i) => i.kind === k && i.status !== 'block');
    const dumps = ok('dump');
    const evtx = ok('evtx');
    const json = ok('json');
    const blocked = items.filter((i) => i.status === 'block');
    const notes = [];
    const checks = [];
    const add = (id, label, state, text) => checks.push({ id, label, state, text });

    const sys = evtx.filter((i) => /^system\.evtx$/i.test(i.name));
    if (!evtx.length) add('evtx', '이벤트 로그(System.evtx)', 'warn', '없습니다. 덤프 전후에 어떤 기록이 있었는지 연결하려면 System.evtx를 함께 올려 주세요.');
    else if (!sys.length) add('evtx', '이벤트 로그(System.evtx)', 'warn', `이름이 System.evtx가 아닌 파일(${esc(evtx[0].name)})입니다. 시스템 로그가 맞는지 확인하세요.`);
    else add('evtx', '이벤트 로그(System.evtx)', 'ok', '있습니다.');
    if (evtx.length > 2) notes.push('이벤트 로그는 최대 2개(System/Application)만 분석합니다.');

    if (!dumps.length) add('dump', '덤프(.dmp)', 'warn', '없습니다. Minidump 폴더가 비어 있으면 이벤트 로그만으로도 분석할 수 있습니다.');
    else add('dump', '덤프(.dmp)', 'ok', `${dumps.length}개${dumps.length > MAX_DUMPS ? ` (최대 ${MAX_DUMPS}개만 분석)` : ''}`);
    if (dumps.length > MAX_DUMPS) notes.push(`덤프는 최대 ${MAX_DUMPS}개만 분석합니다.`);

    if (!json.length) add('json', '하드웨어 정보(hardware.json)', 'warn', '없습니다. 있으면 그래픽카드 링크·디스크 상태까지 함께 판단합니다.');
    else add('json', '하드웨어 정보(hardware.json)', 'ok', 'JSON 형식이 올바릅니다.');

    const zero = items.filter((i) => i.kind && i.size === 0);
    add('zero', '0바이트 파일', zero.length ? 'bad' : 'ok', zero.length ? `${zero.map((i) => esc(i.name)).join(', ')} — 분석에서 제외합니다.` : '없습니다.');
    const unreadable = items.filter((i) => i.readable === false && i.size !== 0);
    if (unreadable.length) add('read', '읽기 가능 여부', 'bad', `${unreadable.map((i) => esc(i.name)).join(', ')}을(를) 읽지 못했습니다.`);

    return {
      accepted: [...dumps.slice(0, MAX_DUMPS), ...evtx.slice(0, 2), ...json.slice(0, 1)].map((i) => i.file),
      dumpCount: dumps.length, evtxCount: evtx.length, jsonCount: json.length, blockedCount: blocked.length,
      canAnalyze: dumps.length + evtx.length + json.length > 0, checks, notes,
      missing: checks.filter((c) => c.state === 'warn').map((c) => c.label),
    };
  }

  const STATE_ICON = { ok: '✓', warn: '△', bad: '✕' };

  function renderPrecheck(items, summary) {
    if (!items.length) return '';
    const rows = items.map((i) => {
      const cls = i.status === 'block' ? 'bad' : i.status === 'skip' ? 'skip' : 'ok';
      const msg = [...i.problems, ...i.notes].map((t) => `<span class="pc-msg">${esc(t)}</span>`).join('');
      return `<tr class="pc-${cls}"><td>${esc(i.name)}${i.path ? `<br><small class="muted">${esc(i.path)}</small>` : ''}</td>`
        + `<td>${esc(i.sizeText)}</td><td>${esc(i.ext ? '.' + i.ext : '—')}</td><td>${esc(i.typeLabel || '—')}</td>`
        + `<td>${i.modified ? esc(fmtTime(i.modified)) : '—'}</td>`
        + `<td>${i.readable === true ? '가능' : i.readable === false ? '불가' : '—'}</td>`
        + `<td>${cls === 'bad' ? '<b>제외</b>' : cls === 'skip' ? '건너뜀' : '분석'}${msg}</td></tr>`;
    }).join('');
    const checks = summary.checks.map((c) => `<li class="pc-chk ${c.state}"><b>${STATE_ICON[c.state] || ''} ${esc(c.label)}</b> — ${c.text}</li>`).join('');
    const notes = summary.notes.map((t) => `<li>${esc(t)}</li>`).join('');
    return `<div class="pc-wrap" aria-live="polite">
      <p class="vd-eyebrow">업로드 전 검사</p>
      <ul class="pc-checks">${checks}</ul>
      ${notes ? `<ul class="pc-notes">${notes}</ul>` : ''}
      <div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>파일</th><th>크기</th><th>확장자</th><th>형식</th><th>수정일</th><th>읽기</th><th>처리</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="vd-note">브라우저는 파일 생성일을 알려 주지 않아 수정일을 표시합니다. 덤프 발생 기간과 이벤트 로그 기간의 겹침은 분석 후 결과 화면에서 확인합니다.</p>
    </div>`;
  }

  // ── 분석 후: 덤프 발생 기간 vs 이벤트 로그 기간 ─────────────────────────
  function coverageCheck(dumpTimes, evtxRange) {
    const times = (dumpTimes || []).map((t) => new Date(t)).filter((d) => !Number.isNaN(d.getTime()));
    const start = evtxRange && evtxRange.start ? new Date(evtxRange.start) : null;
    const end = evtxRange && evtxRange.end ? new Date(evtxRange.end) : null;
    if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return { state: 'unknown', text: '이벤트 로그 기간을 확인하지 못했습니다.' };
    if (!times.length) return { state: 'unknown', text: '발생 시각이 확인되는 덤프가 없어 기간 겹침을 확인하지 못했습니다.' };
    const slack = 5 * 60 * 1000;
    const inside = times.filter((t) => t.getTime() >= start.getTime() - slack && t.getTime() <= end.getTime() + slack).length;
    const range = `${fmtTime(start.toISOString())} ~ ${fmtTime(end.toISOString())}`;
    if (inside === times.length) return { state: 'ok', text: `덤프 ${times.length}개가 모두 이벤트 로그 기간(${range}) 안에 있습니다.` };
    if (inside === 0) return { state: 'bad', text: `덤프 ${times.length}개가 모두 이벤트 로그 기간(${range}) 밖입니다. 덤프 전후 기록을 연결하지 못합니다. 증상이 있었던 날의 로그를 다시 내보내세요.` };
    return { state: 'warn', text: `덤프 ${times.length}개 중 ${inside}개만 이벤트 로그 기간(${range}) 안에 있습니다.` };
  }

  function renderCoverage(c, fileChecks) {
    const parts = (fileChecks || []).map((x) => `<li class="pc-chk ${x.state}"><b>${STATE_ICON[x.state] || ''} ${esc(x.label)}</b> — ${x.text}</li>`).join('');
    return `<section class="in-card"><h3>자료 점검</h3><ul class="pc-checks">${parts}<li class="pc-chk ${c.state === 'unknown' ? 'warn' : c.state}"><b>${STATE_ICON[c.state === 'unknown' ? 'warn' : c.state] || ''} 덤프 발생 기간 ↔ 이벤트 로그 기간</b> — ${esc(c.text)}</li></ul></section>`;
  }

  // ── 결과 렌더링 ────────────────────────────────────────────────────────
  const RISK_CLASS = { '낮음': 'low', '주의': 'warn', '전문가 권장': 'high' };

  function renderSummaryCard(v) {
    if (!v || !v.summaryCard) return '';
    const s = v.summaryCard;
    const risk = s.risk || {};
    const warnings = (s.warnings || []).map((w) => `<li>${esc(w)}</li>`).join('');
    return `<section class="in-summary risk-${RISK_CLASS[risk.label] || 'low'}" aria-label="한눈에 보는 결과">
      <p class="vd-eyebrow">한눈에 보기</p>
      <p class="in-conclusion">${esc(s.conclusion)}</p>
      <div class="in-chips">
        <span class="in-chip risk">위험도: ${esc(risk.label)}</span>
        <span class="in-chip">원격 점검: ${esc((s.remote || {}).label)}</span>
        ${s.confidence ? `<span class="in-chip">근거 일치도: ${esc(s.confidence)}</span>` : ''}
      </div>
      <ol class="in-todo">
        <li><b>지금 할 일 1단계</b><span>${esc(s.step1)}</span></li>
        ${s.step2 ? `<li><b>지금 할 일 2단계</b><span>${esc(s.step2)}</span></li>` : ''}
      </ol>
      <p class="in-repeat"><b>계속 발생하면</b> ${esc(s.ifRepeats)}</p>
      <p class="in-risk-text">${esc(risk.text)} ${esc((s.remote || {}).text)}</p>
      ${warnings ? `<ul class="in-warn">${warnings}</ul>` : ''}
      <p class="vd-note">아래 내용은 올린 파일에서 규칙으로 계산한 결과입니다(AI와 무관). 덤프와 로그만으로 부품 고장을 확정할 수 없습니다.</p>
    </section>`;
  }

  const LIKE_CLASS = { '높음': 'hi', '중간': 'mid', '낮음': '' };

  // 근거 등급(서버 crash_verdict·crash_insights가 근거 자료 종류·시각 일치로 정함). 점수 비중(%) 대신 보여 준다.
  // 서버가 등급을 안 보내면(배포 전·직접 확인으로 다시 계산한 순위) 가능성 표시에서 한 단계 보수적으로 대신 정하고, '강한 근거'는 주지 않는다.
  const GRADES = {
    strong: { label: '강한 근거', dots: '●●●', cls: 'g-strong' },
    likely: { label: '유력 후보', dots: '●●○', cls: 'g-likely' },
    clue: { label: '추정 단서', dots: '●○○', cls: 'g-clue' },
    ref: { label: '참고 신호', dots: '○○○', cls: 'g-ref' },
  };
  const gradeKey = (x) => (x && GRADES[x.grade] ? x.grade : ({ '높음': 'likely', '중간': 'clue' })[x && (x.likelihood || x.level)] || 'ref');
  const gradeLabel = (x) => GRADES[gradeKey(x)].label;
  const gradeBadge = (x) => { const g = GRADES[gradeKey(x)]; return `<span class="vd-grade ${g.cls}"><i aria-hidden="true">${g.dots}</i>${g.label}</span>`; };


  function renderCandidates(v) {
    const list = v.candidates || [];
    if (!list.length) return '';
    const ul = (arr) => (arr && arr.length ? `<ul class="vd-list">${arr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="vd-note">해당 없음</p>');
    const cards = list.map((c, idx) => `
      <details class="cand-card" ${idx === 0 ? 'open' : ''}>
        <summary>${gradeBadge(c)}
          <b>${esc(c.title)}</b></summary>
        <div class="cand-body">
          ${c.gradeBasis ? `<p class="vd-grade-basis">${esc(c.gradeBasis)}</p>` : ''}
          <h5>판단 근거</h5>${ul(c.reasons)}
          <h5>반대 근거·불확실성</h5>${ul(c.counterEvidence)}
          <h5>다음 확인 방법</h5>${ul(c.nextChecks)}
          <div class="cand-grid">
            <div><b>원격 점검: ${esc((c.remote || {}).label)}</b><p>${esc((c.remote || {}).text)}</p></div>
            <div><b>방문 점검: ${esc((c.visit || {}).label)}</b><p>${esc((c.visit || {}).text)}</p></div>
          </div>
          <p class="in-cross">${esc(c.crossTestWarning)}</p>
        </div>
      </details>`).join('');
    return `<section class="in-card"><h3>원인 후보 (5가지 범주)</h3>
      <p class="vd-note" style="margin-top:0">후보는 점검 순서이고, 배지는 근거 등급(근거 자료 종류·발생 시각 일치로 정함, 고장 확률 아님)입니다. '원인 드라이버'로 보이는 모듈도 오류가 감지된 위치일 뿐 확정이 아닙니다.</p>${cards}</section>`;
  }

  /** 같은 확인 항목을 쓰는 가설(예: 그래픽카드 결함·슬롯 접촉)은 한 묶음으로 만들어 같은 표가 반복되지 않게 한다. 화면·텍스트·인쇄가 같이 쓴다. */
  function mergedChecklists(v) {
    const merged = [];
    ((v && v.hardwareHypotheses) || []).filter((h) => (h.evidenceChecklist || []).length).forEach((h) => {
      const key = JSON.stringify(h.evidenceChecklist);
      const same = merged.find((m) => m.key === key);
      if (same) { same.titles.push(h.title); return; }
      merged.push({ key, titles: [h.title], h });
    });
    return merged.slice(0, 3).map((m) => Object.assign({}, m.h, { title: m.titles.join(' · ') }));
  }

  const CK_CLASS = { '확인됨': 'ok', '기록 없음': 'none', '자료 없음(미확인)': 'nodata', '직접 확인 필요': 'human', '확인함': 'ok' };
  const TODO = 'todo';

  // ── 직접 확인한 내용(답변): 이 브라우저 안에서만 쓰고 서버로 보내지 않는다 ──────────────
  let ckVerdict = null;
  let ckAnswers = {};
  function setCheckAnswer(id, value) { if (value) ckAnswers[id] = value; else delete ckAnswers[id]; }
  function getCheckAnswers() { return Object.assign({}, ckAnswers); }
  function resetChecks() { ckAnswers = {}; }
  // 문진에서 이미 고른 증상이 있으면 해당 항목에 안내만 붙인다. 서버가 문진 가중치를 이미 반영하므로 답을 미리 채우지 않는다(이중 반영 방지).
  let ckHints = {};
  function setCheckHints(h) { ckHints = h || {}; }
  function hintsFromSymptoms(sym) {
    const t = (sym && sym.types) || [];
    return t.includes('load') ? { gpu_load: '문진에서 "게임·고부하 작업 중에만 발생"을 고르셨습니다. 실제로 그런지 한 번 더 확인해 답을 골라 주세요(이미 판단에는 반영돼 있어 답을 고르면 더 좁혀집니다).' } : {};
  }

  /** 체크리스트에 실제로 나온 '직접 확인' 항목을 id별로 모은다. */
  function humanItems(v) {
    const map = {};
    ((v && v.hardwareHypotheses) || []).forEach((h) => (h.evidenceChecklist || []).forEach((c) => { if (c.id && !map[c.id]) map[c.id] = c; }));
    return map;
  }
  function outcomeOf(item, value) { return item && item.outcomes ? item.outcomes[value] : null; }
  function optionLabel(item, value) { const o = ((item && item.options) || []).find((x) => x.value === value); return o ? o.label : value; }

  const likeOf = (share, seeded) => { const l = share >= 0.35 ? '높음' : share >= 0.15 ? '중간' : '낮음'; return seeded && l === '높음' ? '중간' : l; };

  /**
   * 사용자가 직접 확인한 답을 서버가 준 기준 점수(refineBase)에 더해 후보 순위를 다시 계산한다.
   * 가감 크기는 규칙 기반 추정이며, 답을 하나도 안 했으면 null.
   */
  function refine(v, answers) {
    const base = (v && v.refineBase) || [];
    const items = humanItems(v);
    const answered = Object.keys(answers || {}).filter((id) => items[id] && answers[id] && answers[id] !== TODO);
    if (!base.length || !answered.length) return null;
    const score = {};
    base.forEach((b) => { score[b.key] = b.score; });
    answered.forEach((id) => {
      const o = outcomeOf(items[id], answers[id]);
      Object.keys((o && o.shifts) || {}).forEach((k) => { score[k] = Math.max(0, (score[k] || 0) + o.shifts[k]); });
    });
    const titles = Object.assign({}, (v && v.hypothesisTitles) || {});
    base.forEach((b) => { titles[b.key] = b.title; });
    const seeded = !!(v && v.seeded);
    const total = Object.keys(score).reduce((a, k) => a + score[k], 0) || 1;
    const before = base.map((b) => b.key);
    const beforeTotal = base.reduce((a, b) => a + b.score, 0) || 1;
    const rows = Object.keys(score).map((k) => ({ key: k, title: titles[k], before: base.find((b) => b.key === k) ? base.find((b) => b.key === k).score / beforeTotal : 0, share: score[k] / total, score: score[k] }))
      .filter((r) => r.score > 0).sort((x, y) => y.score - x.score);
    rows.forEach((r, i) => { r.rank = i + 1; r.prevRank = before.indexOf(r.key) + 1; r.likelihood = likeOf(r.share, seeded); r.prevLikelihood = likeOf(r.before, seeded); });
    const keyEq = (f) => Object.keys(f.when).every((id) => answers[id] === f.when[id]);
    const matched = ((v && v.refineFindings) || []).filter(keyEq).sort((x, y) => Object.keys(y.when).length - Object.keys(x.when).length);
    const shown = [];
    matched.forEach((f) => {
      const covered = shown.some((g) => Object.keys(f.when).every((id) => g.when[id] === f.when[id]));
      if (!covered) shown.push(f);
    });
    const open = Object.keys(items).filter((id) => !answers[id] || answers[id] === TODO);
    return { seeded, rows: rows.slice(0, 5), findings: shown, answered, unanswered: open.map((id) => items[id].item) };
  }

  function renderOutcome(item, value) {
    const o = outcomeOf(item, value);
    if (!o) return '';
    const next = (o.next || []).map((t) => `<li>${esc(t)}</li>`).join('');
    return `<div class="ck-outcome"><p><b>${value === TODO ? '아직 판단할 수 없습니다' : '이 답이 뜻하는 것'}</b> ${esc(o.meaning)}</p>`
      + (o.effect ? `<p class="ck-effect">${esc(o.effect)}</p>` : '')
      + (next ? `<p><b>${value === TODO ? '이렇게 확인해 보세요' : '다음에 할 일'}</b></p><ul>${next}</ul>` : '') + '</div>';
  }

  function renderHumanRow(c) {
    const cur = ckAnswers[c.id];
    const opts = (c.options || []).map((o) => `<label class="ck-opt${cur === o.value ? ' on' : ''}"><input type="radio" name="ck-${esc(c.id)}" data-ck-id="${esc(c.id)}" value="${esc(o.value)}"${cur === o.value ? ' checked' : ''}><span>${esc(o.label)}</span></label>`).join('');
    const status = cur && cur !== TODO ? '확인함' : c.status;
    const hint = !cur && ckHints[c.id] ? `<p class="vd-note">${esc(ckHints[c.id])}</p>` : '';
    return `<li class="ck-row ck-human"><div class="ck-line"><span class="ck-badge ${CK_CLASS[status] || ''}">${esc(status)}</span><span>${esc(c.item)}</span></div>${hint}`
      + `<div class="ck-opts" role="radiogroup" aria-label="${esc(c.item)}">${opts}</div>${cur ? renderOutcome(c, cur) : ''}</li>`;
  }

  function renderRefined(r) {
    if (!r) return '';
    const findings = r.findings.map((f) => `<div class="ck-finding"><b>${esc(f.title)}</b><p>${esc(f.detail)}</p>`
      + `<ul>${(f.next || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('');
    const mv = (x) => (x.prevRank === 0 ? '새로 등장' : x.prevRank > x.rank ? `▲ ${x.prevRank}위→${x.rank}위` : x.prevRank < x.rank ? `▼ ${x.prevRank}위→${x.rank}위` : '변동 없음');
    const prevOf = (x) => ({ likelihood: x.prevLikelihood });
    const rows = r.rows.map((x) => `<tr><td>${esc(x.rank)}</td><td>${esc(x.title)}</td><td>${gradeBadge(r.seeded ? {} : x)}`
      + `${!r.seeded && gradeKey(prevOf(x)) !== gradeKey(x) ? ` <small class="muted">(${esc(gradeLabel(prevOf(x)))}→${esc(gradeLabel(x))})</small>` : ''}</td><td>${esc(mv(x))}</td></tr>`).join('');
    const rest = r.unanswered.length ? `<p class="vd-note">아직 확인하지 않은 항목 ${esc(r.unanswered.length)}개: ${esc(r.unanswered.join(' · '))}</p>` : '';
    return `<div class="ck-refined"><h4>내가 확인한 내용으로 좁힌 결과 <small>(직접 확인 ${esc(r.answered.length)}개 반영)</small></h4>`
      + (r.seeded ? '<p class="vd-note"><b>참고용</b> 덤프·로그·하드웨어 근거 없이 증상 선택과 직접 확인만으로 만든 순위라, 가능성이 높아 보여도 확정 근거가 아닙니다.</p>' : '')
      + (findings ? `<p class="ck-sub">가능성이 높은 세부 원인</p>${findings}` : '<p class="vd-note">지금까지의 답으로는 세부 원인을 하나로 좁히지 못했습니다. 남은 항목을 확인하면 더 좁혀집니다.</p>')
      + `<p class="ck-sub">후보 순위 변화</p><div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>순위</th><th>후보</th><th>근거 등급</th><th>변화</th></tr></thead><tbody>${rows}</tbody></table></div>${rest}</div>`;
  }

  /** 부품 가설별 "등급을 올리려면 확인할 증거" 카드. 직접 확인 항목은 답을 고르면 해석·다음 단계·순위 재계산이 나온다. */
  function renderEvidenceChecklist(v) {
    ckVerdict = v;
    const list = mergedChecklists(v);
    const risks = (v && v.componentRisk) || [];
    const riskRows = risks.slice(0, 5).map((r) => `<tr><td><b>${esc(r.title)}</b></td><td>${gradeBadge(r)}</td><td>${esc(r.gradeBasis || '')}</td></tr>`).join('');
    const riskSummary = riskRows ? `<div class="ev-table-wrap"><table class="ev-table"><thead><tr><th>부품·경로</th><th>근거 등급</th><th>등급 이유</th></tr></thead><tbody>${riskRows}</tbody></table></div><p class="vd-note">근거 등급은 근거가 몇 종류의 자료에서 나왔고 발생 시각이 겹치는지로 정하며, 실제 고장 확률이 아닙니다.</p>` : '';
    const hold = v && v.verdictOnHold && v.holdReason ? `<p class="ck-hold"><b>판정 보류</b> ${esc(v.holdReason)}</p>` : '';
    if (!list.length) return hold ? `<section class="in-card" data-ck-section><h3>부품별 확인 항목</h3>${hold}</section>` : '';
    const cards = list.map((h, idx) => {
      const items = h.evidenceChecklist;
      const done = items.filter((c) => c.status === '확인됨' || (c.id && ckAnswers[c.id] && ckAnswers[c.id] !== TODO)).length;
      const rows = items.map((c) => (c.id ? renderHumanRow(c)
        : `<li class="ck-row"><div class="ck-line"><span class="ck-badge ${CK_CLASS[c.status] || ''}">${esc(c.status)}</span><span>${esc(c.item)}</span></div></li>`)).join('');
      return `<details class="cand-card" ${idx === 0 || Object.keys(ckAnswers).length ? 'open' : ''}>
        <summary>${gradeBadge(h)}
          <b>${esc(h.title)}</b><span class="cand-share">확인됨 ${esc(done)}/${esc(items.length)}</span></summary>
        <div class="cand-body"><ul class="ck-list">${rows}</ul></div>
      </details>`;
    }).join('');
    return `<section class="in-card" data-ck-section><h3>부품별 확인 항목</h3>
      <p class="vd-note" style="margin-top:0">직접 확인해 본 항목은 해당하는 답을 고르세요. 답에 따라 이 결과가 무엇을 뜻하는지, 다음에 할 일, 좁혀진 후보 순위가 아래에 나옵니다.</p>${hold}${renderRefined(refine(v, ckAnswers))}${cards}
      ${riskSummary}
      <p class="vd-note">${esc(v.refineNote || '')}</p>
      <p class="in-cross">${esc(v.crossTestWarning || '부품을 교체하기 전에 교차 테스트로 먼저 확인하세요.')}</p></section>`;
  }

  /** 결과 영역에 한 번만 달아 두면 답을 고를 때마다 확인 항목 카드를 다시 그린다. */
  function bindChecklist(root) {
    if (!root || root.__ckBound) return;
    root.__ckBound = true;
    root.addEventListener('change', (e) => {
      const el = e.target;
      if (!el || !el.matches || !el.matches('input[data-ck-id]')) return;
      setCheckAnswer(el.getAttribute('data-ck-id'), el.value);
      const sec = root.querySelector('[data-ck-section]');
      if (sec && ckVerdict) {
        const tpl = document.createElement('template');
        tpl.innerHTML = renderEvidenceChecklist(ckVerdict);
        const fresh = tpl.content.firstElementChild;
        if (fresh) sec.replaceWith(fresh);
      }
    });
  }

  // ── 가지고 있는 자료 고르기(업로드 첫 단계) ─────────────────────────────────────────
  const SLOT_DEFS = [
    { key: 'dump', kind: 'dump', title: '블루스크린 덤프(.dmp)', accept: '.dmp', multiple: true,
      have: 'C:\\Windows\\Minidump 폴더의 .dmp 파일(최대 8개)',
      none: '블루스크린이 없었거나 덤프가 생성되지 않으면 없을 수 있습니다. 없어도 계속할 수 있습니다.', helpHref: '#md-setting', helpText: '덤프 생성 설정 확인' },
    { key: 'evtx', kind: 'evtx', title: '이벤트 로그(.evtx)', accept: '.evtx', multiple: false,
      have: '이벤트 뷰어에서 내보낸 System.evtx 또는 수집 스크립트 결과',
      none: '수집 스크립트나 이벤트 뷰어로 내보낼 수 있습니다. 나중에 결과 화면에서 추가해도 됩니다.', helpHref: '#collector', helpText: '수집 스크립트 보기' },
    { key: 'hardware', kind: 'json', title: '하드웨어 정보(hardware.json)', accept: '.json', multiple: false,
      have: '수집 스크립트가 만든 hardware.json',
      none: '수집 스크립트를 실행하면 만들어집니다. 나중에 결과 화면에서 추가해도 됩니다.', helpHref: '#collector', helpText: '수집 스크립트 보기' },
  ];

  /** 고른 파일(items)과 사용자의 '있어요/없어요' 선택으로 자료 칸 상태를 만든다. 파일이 있으면 '있어요'가 우선한다. */
  function slotStates(items, choices) {
    const list = Array.isArray(items) ? items : [];
    const pick = choices || {};
    return SLOT_DEFS.map((d) => {
      const mine = list.filter((i) => i.kind === d.kind);
      const ok = mine.filter((i) => i.status !== 'block');
      const bad = mine.filter((i) => i.status === 'block');
      const choice = mine.length ? 'have' : (pick[d.key] || null);
      let text = '선택 안 함';
      if (ok.length) text = `${ok.length}개 선택됨: ${ok.slice(0, 2).map((i) => i.name).join(', ')}${ok.length > 2 ? ' 외' : ''}`;
      else if (bad.length) text = '고른 파일에 문제가 있어 분석에서 제외됩니다';
      else if (choice === 'none') text = '없음 — 건너뜁니다';
      else if (choice === 'have') text = '파일을 선택해 주세요';
      return Object.assign({}, d, { choice, count: ok.length, problems: bad.length, text });
    });
  }

  function renderSlots(states) {
    const cards = states.map((st) => {
      const radios = [['have', '있어요'], ['none', '없어요']].map(([v, l]) => `<label class="src-opt${st.choice === v ? ' on' : ''}"><input type="radio" name="src-${esc(st.key)}" data-src-choice="${esc(st.key)}" value="${v}"${st.choice === v ? ' checked' : ''}><span>${l}</span></label>`).join('');
      const body = st.choice === 'have'
        ? `<p class="src-hint">${esc(st.have)}</p><button type="button" class="btn secondary" data-src-pick="${esc(st.key)}">파일 선택</button>`
        : st.choice === 'none'
          ? `<p class="src-hint">${esc(st.none)}</p><a href="${esc(st.helpHref)}" class="src-help">${esc(st.helpText)}</a>`
          : '<p class="src-hint">가지고 있는지 먼저 골라 주세요.</p>';
      return `<div class="src-slot src-${esc(st.choice || 'unset')}${st.count ? ' src-filled' : ''}"><b>${esc(st.title)}</b><div class="src-choice" role="radiogroup" aria-label="${esc(st.title)} 보유 여부">${radios}</div>${body}<p class="src-status">${esc(st.text)}</p></div>`;
    }).join('');
    const none = states.every((st) => st.choice === 'none');
    const cta = none ? '<div class="src-none"><p>자료가 하나도 없어도 증상을 골라 직접 확인할 항목을 안내받을 수 있습니다(참고용 결과).</p><button type="button" class="btn secondary" data-src-symptoms="1">증상 고르러 가기</button></div>' : '';
    return `<section class="src-panel" aria-label="가지고 있는 자료 고르기"><h3>먼저 가지고 있는 자료를 골라 주세요</h3>
      <p class="vd-note" style="margin-top:0">세 가지 중 가진 것만 올리면 되고, 없는 자료는 '없어요'를 고르면 건너뜁니다. 결과가 나온 뒤에 자료를 더해 다시 좁힐 수 있습니다.</p>
      <div class="src-grid">${cards}</div>${cta}</section>`;
  }

  // ── 분석 단계: 자료를 더 올려 다시 분석할 때 이전 단계와 비교한다 ─────────────────────
  let stageHistory = [];
  function setStageHistory(arr) { stageHistory = Array.isArray(arr) ? arr.slice(-6) : []; }
  function getStageHistory() { return stageHistory.slice(); }

  /** 단계 비교에 쓸 결과 요약(파일 이름·시각 같은 식별 정보는 넣지 않는다). */
  function snapshot(v) {
    if (!v) return null;
    const top = (v.candidates || [])[0] || null;
    const st = v.analysisStages || {};
    return { top: top ? top.title : null, topKey: top ? top.key : null, likelihood: top ? top.likelihood : null, grade: top ? gradeKey(top) : null,
      confidence: v.confidence || null, filesDone: st.filesDone || 0, inputs: (st.inputs || []).filter((i) => i.state === 'done').map((i) => i.key) };
  }

  function compareSnapshots(prev, cur) {
    if (!prev || !cur) return [];
    const out = [];
    const added = (cur.inputs || []).filter((k) => !(prev.inputs || []).includes(k));
    const NAME = { dump: '덤프', evtx: '이벤트 로그', hardware: '하드웨어 정보' };
    if (added.length) out.push(`이번에 추가된 자료: ${added.map((k) => NAME[k] || k).join(', ')}`);
    if (prev.top && cur.top && prev.topKey !== cur.topKey) out.push(`1순위 후보가 '${prev.top}'에서 '${cur.top}'(으)로 바뀌었습니다.`);
    else if (cur.top) out.push(`1순위 후보는 그대로 '${cur.top}'입니다${prev.grade && cur.grade && prev.grade !== cur.grade ? `(근거 등급 ${GRADES[prev.grade].label}→${GRADES[cur.grade].label})` : ''}.`);
    if (prev.confidence && cur.confidence && prev.confidence !== cur.confidence) out.push(`근거 일치도가 ${prev.confidence}에서 ${cur.confidence}(으)로 달라졌습니다.`);
    else if (cur.confidence) out.push(`근거 일치도는 ${cur.confidence}입니다.`);
    return out;
  }

  const STATE_TEXT = { done: '완료', missing: '추가 가능', optional: '없어도 진행 가능', client: '아래에서 선택' };

  /** 단계 카드: 지금 가진 자료, 추가하면 좋아지는 점, 이전 단계와의 비교. */
  function renderStages(v) {
    const st = v && v.analysisStages;
    if (!st) return '';
    const steps = (st.inputs || []).map((i, idx) => {
      const answered = i.key === 'checks' ? Object.keys(ckAnswers).filter((k) => ckAnswers[k] && ckAnswers[k] !== TODO).length : 0;
      const state = i.key === 'checks' && answered ? 'done' : i.state;
      const detail = i.key === 'checks' ? (answered ? `${answered}개 확인 반영` : i.detail) : i.detail;
      return `<li class="stg-step stg-${esc(state)}"><span class="stg-no">${idx + 1}</span><span class="stg-body"><b>${esc(i.title)}</b><small>${esc(STATE_TEXT[state] || '')} · ${esc(detail)}</small></span></li>`;
    }).join('');
    const nxt = (st.next || []).map((n) => `<li><b>${esc(n.title)}</b><p>${esc(n.why)}</p><p class="stg-how">${esc(n.how)}</p>`
      + `<button type="button" class="btn secondary stg-add" data-stage-add="${esc(n.key)}">${n.optional ? '덤프가 생기면 올리기' : '추가 자료 올리기'}</button></li>`).join('');
    const hist = stageHistory.length >= 2 ? compareSnapshots(stageHistory[stageHistory.length - 2], stageHistory[stageHistory.length - 1]) : [];
    return `<section class="in-card stg-card" aria-label="분석 단계"><h3>분석 단계 <small>(자료 ${esc(st.filesDone)}/${esc(st.filesTotal)}종 반영)</small></h3>
      <p class="vd-note" style="margin-top:0">${st.seeded ? '<b>참고용</b> ' : ''}${esc(st.message)}</p><ol class="stg-list">${steps}</ol>
      ${hist.length ? `<div class="stg-diff"><b>이전 단계와 달라진 점</b><ul>${hist.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
      ${nxt ? `<div class="stg-next"><b>다음 단계: 이 자료를 더하면</b><ul class="stg-next-list">${nxt}</ul></div>` : ''}</section>`;
  }

  const CTA_LINK = {
    remote: ['#remote-card', '아래 원격 점검 신청으로 이동'],
    crosscheck: ['#remote-card', '교차 점검 상담을 원격 점검 신청으로 접수'],
    visit: ['remote-support.html', '방문 점검 안내 보기'],
    backup: ['backup-storage-calculator.html', '백업 저장공간 계산기 보기'],
  };

  function renderCta(v) {
    const cta = v.cta;
    if (!cta || !cta.primary) return '';
    const one = (it, primary) => {
      const link = CTA_LINK[it.type];
      return `<div class="cta-item ${primary ? 'primary' : ''}" data-cta="${esc(it.type)}"><b>${esc(it.title)}</b><p>${esc(it.text)}</p>`
        + (link ? `<a class="btn ${primary ? 'primary' : 'secondary'}" href="${esc(link[0])}">${esc(link[1])}</a>` : '') + '</div>';
    };
    return `<section class="in-card cta-box"><h3>이 결과에 맞는 다음 단계</h3>${one(cta.primary, true)}${(cta.also || []).map((x) => one(x, false)).join('')}</section>`;
  }

  function renderMismatch(v) {
    const m = v.symptomMismatch || [];
    if (!m.length) return '';
    return `<section class="in-notice" role="note"><b>문진과 로그가 다릅니다</b><ul>${m.map((x) => `<li>${esc(x.message)}</li>`).join('')}</ul></section>`;
  }

  const GROUP_LABEL = { dump: '덤프', whea: 'WHEA', power: '전원', storage: '디스크', display: '디스플레이', volume: '볼륨', service: '서비스', wer: '오류 보고', log: '로그' };

  function renderCorrelation(v) {
    const c = v.eventCorrelation;
    if (!c) return '';
    const items = (c.items || []).map((i) => `<li class="${i.linked ? 'linked' : ''}"><span class="muted">${esc(fmtTime(i.time))}${i.fileName ? ' · ' + esc(i.fileName) : ''}</span><br>${esc(i.text)}</li>`).join('');
    return `<section class="in-card"><h3>덤프 전후 이벤트 연결</h3><p class="vd-note" style="margin-top:0">${esc(c.summary)}</p>${items ? `<ul class="corr-list">${items}</ul>` : ''}</section>`;
  }

  function renderTimeline(v) {
    const t = v.timelineFull || [];
    if (!t.length) return '';
    const rows = t.map((e) => `<li class="tl-${esc(e.kind)}"><span class="tl-time">${esc(fmtTime(e.time))}</span><span class="tl-tag">${esc(GROUP_LABEL[e.group] || e.group || '')}</span><span class="tl-label">${esc(e.label)}</span></li>`).join('');
    return `<section class="in-card"><h3>시간순 타임라인</h3><ol class="tl-list">${rows}</ol></section>`;
  }

  function renderModuleReliability(v) {
    const r = v.moduleReliability;
    if (!r || !r.total) return '';
    if (!r.items.length) {
      return `<section class="in-card"><h3>반복 모듈</h3><p class="vd-note" style="margin-top:0">덤프 ${esc(r.total)}개에서 확인된 외부 드라이버 모듈이 없습니다. 커널(ntoskrnl)은 오류를 보고한 위치일 뿐 원인으로 보지 않습니다.</p></section>`;
    }
    const rows = r.items.map((m) => `<tr><td><code>${esc(m.module)}</code>${m.candidate ? ' <small class="muted">(후보)</small>' : ''}</td>`
      + `<td>${esc(m.total)}</td><td>${esc(m.count)} (${esc(m.sharePercent)}%)</td><td>${esc(fmtTime(m.firstSeen))}</td><td>${esc(fmtTime(m.lastSeen))}</td>`
      + `<td><span class="vd-likelihood ${LIKE_CLASS[m.confidence] || ''}">${esc(m.confidence)}</span></td></tr>`).join('');
    return `<section class="in-card"><h3>반복 모듈 신뢰도</h3>
      <div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>모듈</th><th>전체 덤프</th><th>반복</th><th>최초 발생</th><th>마지막 발생</th><th>신뢰도</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="in-cross">${esc(r.caution)}</p></section>`;
  }

  /** 규칙 기반 분석 영역(요약 카드 아래) 전체. 서버가 새 필드를 주지 않으면 빈 문자열이다. */
  /** 정지 코드별 Microsoft Learn 공식 문서 요약. 순위·점수와 무관한 참고 정보라 접어 둔다. */
  function renderOfficialRefs(v) {
    const refs = (v && v.officialRefs) || [];
    if (!refs.length) return '';
    const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join('');
    const body = refs.map((r) => `<div class="ck-finding"><b>${esc(r.code)} ${esc(r.name)}</b><p>${esc(r.summary)}</p>`
      + `<p class="ck-sub">공식 문서가 말하는 원인</p><ul>${li(r.causes)}</ul>`
      + `<p class="ck-sub">공식 문서가 권하는 점검</p><ul>${li(r.steps)}</ul>`
      + `<p class="vd-note"><a href="${esc(r.url)}" target="_blank" rel="noopener">Microsoft Learn 원문 보기</a></p></div>`).join('');
    return `<details class="dmp-details"><summary>공식 문서 요약 (정지 코드 ${esc(refs.map((r) => r.code).join(', '))})</summary>${body}`
      + '<p class="vd-note">Microsoft Learn 문서를 한국어로 줄여 옮긴 참고 정보입니다. 후보 순위·점수에는 쓰이지 않습니다.</p></details>';
  }

  /** 공개 글에서 원인이 한 가지로 가려진 사례 요약. 개인 글이라 일반화할 수 없어 접어 두고 순위와 분리한다. */
  function renderPublicCases(v) {
    const cases = (v && v.publicCases) || [];
    if (!cases.length) return '';
    const body = cases.map((c) => `<div class="ck-finding"><b>${esc(c.code)} · 원인으로 가려진 부분: ${esc(c.partLabel)}</b>`
      + `<p>증상: ${esc(c.symptom)}</p><p>한 일: ${esc(c.did)}</p><p>원인을 가린 방법: ${esc(c.isolation)}</p>${c.limit ? `<p>한계: ${esc(c.limit)}</p>` : ''}`
      + `<p class="vd-note">출처: ${esc(c.site)} · <a href="${esc(c.url)}" target="_blank" rel="noopener nofollow">원문 보기</a> (${esc(c.checkedOn)} 확인)</p></div>`).join('');
    return `<details class="dmp-details"><summary>비슷한 공개 사례 ${esc(cases.length)}건 (참고용)</summary>${body}`
      + '<p class="vd-note">인터넷 글 가운데 한 가지 변경으로 원인이 가려졌다고 글쓴이가 밝힌 것만 줄여 옮겼습니다. 개인이 올린 글이라 사실 여부와 일반화는 보장되지 않으며, 후보 순위·점수와 수리 기록 적중률에는 쓰이지 않습니다.</p></details>';
  }

  function renderRuleAnalysis(v) {
    if (!v) return '';
    return [renderMismatch(v), renderStages(v), renderCandidates(v), renderEvidenceChecklist(v), renderOfficialRefs(v), renderPublicCases(v), renderCta(v), renderCorrelation(v), renderTimeline(v), renderModuleReliability(v)].join('');
  }

  // ── 결과 저장(PDF·텍스트)·카카오톡 상담용 요약 ───────────────────────────
  const REMOTE_POLICY = '기본 원격 점검은 30분 1만원입니다. 시간이 더 필요하면 30분당 1만원이 추가되며, 추가 시간과 작업은 사전 동의 후 진행합니다.';
  const KAKAO_URL = 'https://pf.kakao.com/_xgExbWX/chat';
  const REMOTE_CHOICES = { want: '희망', later: '상담 후 결정', unsure: '아직 모름' };

  function fmtKst(iso) {
    const d = new Date(iso);
    if (!iso || Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' KST';
  }

  const cut = (t, n) => { const x = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
  const isBsod = (d) => d && d.dumpKind !== 'application';

  function dumpFacts(ctx) {
    const dumps = (ctx.results || []).map((r) => r.data).filter(Boolean);
    const bs = dumps.filter(isBsod);
    const codes = new Map();
    bs.forEach((d) => {
      if (!d.stopCode) return;
      const k = String(d.stopCode).toUpperCase().replace(/^0X/, '0x');
      const cur = codes.get(k) || { count: 0, name: d.stopCodeName || '' };
      cur.count += 1;
      codes.set(k, cur);
    });
    const times = bs.map((d) => d.crashTime).filter(Boolean).map((t) => new Date(t)).filter((d) => !Number.isNaN(d.getTime())).sort((a, b) => a - b);
    return { all: dumps, bsod: bs, codes, latest: times.length ? times[times.length - 1].toISOString() : null };
  }

  function codeLines(f) {
    return [...f.codes.entries()].map(([k, v]) => `${k}${v.name ? ' ' + v.name : ''} ×${v.count}`);
  }

  function repeatedModules(ctx) {
    const r = ctx.verdict && ctx.verdict.moduleReliability;
    return r && r.items ? r.items.filter((m) => m.repeated) : [];
  }

  function eventEvidence(ctx, max) {
    const out = [];
    const c = ctx.verdict && ctx.verdict.eventCorrelation;
    const seen = new Set();
    ((c && c.items) || []).filter((i) => i.linked).forEach((i) => {
      const t = cut(i.text, 200);
      if (!seen.has(t) && seen.size < 2) { seen.add(t); out.push(t); }   // 같은 연결이 덤프마다 반복돼도 한 번만 적는다
    });
    const ev = ctx.evtx;
    if (ev && ev.wheaById) {
      Object.entries(ev.wheaById).slice(0, 3).forEach(([id, n]) => out.push(`WHEA-Logger ${id} ${Number(n).toLocaleString('ko-KR')}건`));
    }
    return out.slice(0, max || 4);
  }

  function symptomText(ctx) {
    const sym = ctx.symptoms;
    if (!sym || !(sym.types || []).length) return '';
    const labels = (sym.types || []).map((t) => (ctx.symptomLabels || {})[t]).filter(Boolean);
    return labels.join(', ') + (sym.perDay ? ` (하루 약 ${sym.perDay}회)` : '');
  }

  /** 카카오톡에 붙여 넣는 상담용 요약. 이름·연락처 같은 개인정보는 넣지 않는다. */
  function buildKakaoSummary(ctx) {
    const f = dumpFacts(ctx);
    const ss = (ctx.evtx && ctx.evtx.shutdownSummary) || {};
    const counts = [];
    if (f.bsod.length) counts.push(`블루스크린 덤프 ${f.bsod.length}개`);
    if (ss.count) counts.push(`이벤트 로그의 예기치 않은 종료 ${ss.count}회`);
    const mods = repeatedModules(ctx).map((m) => `${m.module} (덤프 ${m.total}개 중 ${m.count}개 · 신뢰도 ${m.confidence} · 원인 확정 아님)`);
    const ev = eventEvidence(ctx, 4);
    const lines = [
      '[PC 블루스크린 분석 요청]',
      '',
      `발생 증상: ${symptomText(ctx) || '(문진 미입력)'}`,
      `발생 횟수: ${counts.length ? counts.join(', ') : '확인된 덤프·종료 기록 없음'}`,
      `최근 발생 시각: ${f.latest ? fmtKst(f.latest) : '확인 안 됨'}`,
      `STOP 코드: ${codeLines(f).join(', ') || '확인 안 됨'}`,
      `반복 의심 모듈: ${mods.join(', ') || '반복된 모듈 없음'}`,
      `WHEA/이벤트 근거: ${ev.length ? ev.join(' / ') : '이벤트 로그 근거 없음'}`,
      `사용자가 해본 조치: ${cut(ctx.userActions, 300) || '(입력 없음)'}`,
      `원격 점검 희망 여부: ${REMOTE_CHOICES[ctx.remoteChoice] || REMOTE_CHOICES.later}`,
      `분석 ID: ${ctx.analysisId || '(발급 안 됨)'}`,
    ];
    return lines.join('\n');
  }

  function fileListLines(ctx) {
    return (ctx.files || []).map((x) => `  - ${x.name} (${x.sizeText || ''}${x.typeLabel ? ', ' + x.typeLabel : ''})`);
  }

  function candidateTextLines(v) {
    const out = [];
    (v.candidates || []).forEach((c) => {
      out.push(`- [${gradeLabel(c)}] ${c.title}${c.gradeBasis ? ` — ${c.gradeBasis}` : ''}`);
      (c.reasons || []).forEach((t) => out.push(`  · 판단 근거: ${t}`));
      (c.counterEvidence || []).forEach((t) => out.push(`  · 반대 근거·불확실성: ${t}`));
      (c.nextChecks || []).forEach((t) => out.push(`  · 다음 확인: ${t}`));
      out.push(`  · 원격 점검: ${(c.remote || {}).label} / 방문 점검: ${(c.visit || {}).label}`);
    });
    return out;
  }

  function checklistTextLines(v) {
    const out = [];
    mergedChecklists(v).forEach((h) => {
      const items = h.evidenceChecklist;
      out.push(`- [${gradeLabel(h)}] ${h.title} · 확인됨 ${items.filter((c) => c.status === '확인됨').length}/${items.length}`);
      items.forEach((c) => out.push(`  · [${c.status}] ${c.item}`));
    });
    if (v && v.verdictOnHold && v.holdReason) out.push(`- 판정 보류: ${v.holdReason}`);
    return out;
  }

  /** 사용자가 직접 확인해 고른 답과, 그 답으로 좁힌 세부 원인·순위(저장·인쇄에 넣는다). */
  function answeredBlock(v) {
    const items = humanItems(v);
    const answers = getCheckAnswers();
    const done = Object.keys(answers).filter((id) => items[id] && answers[id]);
    if (!done.length) return null;
    const lines = done.map((id) => {
      const o = outcomeOf(items[id], answers[id]);
      return { item: items[id].item, label: optionLabel(items[id], answers[id]), meaning: o ? o.meaning : '', next: o ? (o.next || []) : [] };
    });
    return { lines, refined: refine(v, answers) };
  }

  function answeredTextLines(v) {
    const b = answeredBlock(v);
    if (!b) return [];
    const out = [];
    b.lines.forEach((l) => { out.push(`- ${l.item}: ${l.label}`); if (l.meaning) out.push(`  · 뜻: ${l.meaning}`); l.next.forEach((t) => out.push(`  · 다음: ${t}`)); });
    if (b.refined) {
      b.refined.findings.forEach((f) => { out.push(`- 가능성이 높은 세부 원인: ${f.title}`); out.push(`  · ${f.detail}`); (f.next || []).forEach((t) => out.push(`  · 다음: ${t}`)); });
      out.push('- 후보 순위(직접 확인 반영): ' + b.refined.rows.map((r) => `${r.rank}. ${r.title}[${gradeLabel(b.refined.seeded ? {} : r)}]`).join(' / '));
    }
    return out;
  }

  function stageTextLines(v) {
    const st = v && v.analysisStages;
    if (!st) return [];
    const out = [`- 자료 ${st.filesDone}/${st.filesTotal}종 반영: ` + (st.inputs || []).filter((i) => i.key !== 'checks').map((i) => `${i.title} ${i.state === 'done' ? '○' : '×'}`).join(', ')];
    (st.next || []).forEach((n) => out.push(`  · 더하면 좋은 자료: ${n.title} — ${n.why}`));
    const hist = stageHistory.length >= 2 ? compareSnapshots(stageHistory[stageHistory.length - 2], stageHistory[stageHistory.length - 1]) : [];
    hist.forEach((t) => out.push(`  · 이전 단계 대비: ${t}`));
    return out;
  }

  function moduleTextLines(v) {
    const r = v.moduleReliability;
    if (!r || !r.items || !r.items.length) return ['- 외부 드라이버 모듈이 확인되지 않았거나 반복되지 않았습니다.'];
    const out = r.items.map((m) => `- ${m.module}: 전체 덤프 ${m.total}개 중 ${m.count}개 · 최초 ${fmtKst(m.firstSeen) || '—'} · 마지막 ${fmtKst(m.lastSeen) || '—'} · 신뢰도 ${m.confidence}`);
    out.push(`  ※ ${r.caution}`);
    return out;
  }

  /** 텍스트 저장에 들어갈 새 구역. head: 맨 위, top: 종합 판단 앞, bottom: 맨 끝 안내 앞. */
  function exportTextSections(ctx) {
    const v = ctx.verdict || {};
    const head = [
      '[덤프·이벤트 로그 분석] 진단 결과',
      `분석 ID: ${ctx.analysisId || '(발급 안 됨)'}`,
      ...(v.rankingCode ? [`분석 코드: ${v.rankingCode}`] : []),
      `생성 시각: ${ctx.now ? ctx.now.toLocaleString('ko-KR') : ''}`,
      `분석한 덤프: ${(ctx.results || []).length}개${ctx.evtx ? ` · 이벤트 로그 ${ctx.evtx.evtxCount || 1}개` : ''}`,
      `업로드 파일 (${(ctx.files || []).length}개):`, ...(fileListLines(ctx).length ? fileListLines(ctx) : ['  (목록 없음)']), '',
    ];
    const top = [];
    if (v.summaryCard) {
      const s = v.summaryCard;
      top.push('◆ 한눈에 보기 (규칙 기반 분석)', `- 결론: ${s.conclusion}`, `- 위험도: ${(s.risk || {}).label} / 원격 점검: ${(s.remote || {}).label}`,
        `- 지금 할 일 1단계: ${s.step1}`, ...(s.step2 ? [`- 지금 할 일 2단계: ${s.step2}`] : []), `- 계속 발생하면: ${s.ifRepeats}`, '');
    }
    if ((v.candidates || []).length) top.push('◆ 원인 후보 (5가지 범주, 규칙 기반)', ...candidateTextLines(v), `  ※ ${v.crossTestWarning || ''}`, '');
    if (stageTextLines(v).length) top.push('◆ 분석 단계', ...stageTextLines(v), '');
    if (checklistTextLines(v).length) top.push('◆ 부품별 확인 항목 (등급을 올리거나 내리려면 확인할 증거)', ...checklistTextLines(v), `  ※ ${v.crossTestWarning || ''}`, '');
    if (answeredTextLines(v).length) top.push('◆ 내가 직접 확인한 내용과 좁혀진 결과', ...answeredTextLines(v), `  ※ ${v.refineNote || ''}`, '');
    if (v.moduleReliability && v.moduleReliability.total) top.push('◆ 반복 의심 모듈 (원인 확정 아님)', ...moduleTextLines(v), '');
    const ev = eventEvidence(ctx, 6);
    const corr = (v.eventCorrelation && v.eventCorrelation.items) || [];
    if (ev.length || corr.length) {
      top.push('◆ 주요 이벤트 근거');
      corr.forEach((i) => top.push(`- ${fmtKst(i.time)}: ${i.text}`));
      if (!corr.length) ev.forEach((t) => top.push(`- ${t}`));
      top.push('');
    }
    const bottom = [];
    if (ctx.ai && ctx.ai.summary) {
      const a = ctx.ai.summary;
      bottom.push(`◆ AI 쉬운 설명 (참고용 · 위 규칙 기반 분석과 별개${ctx.ai.fallback ? ' · 자동 요약 미완료' : ''})`, `- 원인: ${a.cause}`,
        ...(a.selfCheck || []).map((t, i) => `- 안전한 조치 ${i + 1}: ${t}`), `- ${a.remoteInspection}`, `  ${a.disclaimer}`, '');
    } else {
      bottom.push('◆ AI 쉬운 설명', '- 요청하지 않았습니다(결과 화면의 ‘AI 쉬운 요약 보기’ 버튼으로 요청할 수 있습니다).', '');
    }
    bottom.push('◆ 원격 점검 신청 안내', `- ${REMOTE_POLICY}`, '- 결과 화면 하단의 신청 폼 또는 카카오톡 채널로 상담할 수 있습니다.', `  ${KAKAO_URL}`, '');
    return { head, top, bottom };
  }

  /** 인쇄·PDF 보고서에 들어갈 새 구역(HTML). */
  function exportHtmlSections(ctx) {
    const v = ctx.verdict || {};
    const li = (arr) => arr.map((t) => `<li>${esc(t)}</li>`).join('');
    const files = (ctx.files || []).map((x) => `<li>${esc(x.name)} <span class="rp-meta">(${esc(x.sizeText || '')}${x.typeLabel ? ', ' + esc(x.typeLabel) : ''})</span></li>`).join('');
    const head = `<p class="rp-meta">분석 ID: <strong>${esc(ctx.analysisId || '(발급 안 됨)')}</strong>${v.rankingCode ? ` · 분석 코드 <code>${esc(v.rankingCode)}</code>` : ''} · 생성 시각 ${esc(ctx.now ? ctx.now.toLocaleString('ko-KR') : '')}</p>`
      + `<h2>업로드 파일</h2>${files ? `<ul>${files}</ul>` : '<p>(목록 없음)</p>'}`;
    let top = '';
    if (v.summaryCard) {
      const s = v.summaryCard;
      top += `<h2>한눈에 보기 <span class="rp-meta">(규칙 기반 분석)</span></h2><p class="rp-headline">${esc(s.conclusion)}</p>`
        + `<p>위험도: <strong>${esc((s.risk || {}).label)}</strong> · 원격 점검: ${esc((s.remote || {}).label)}</p>`
        + `<ol><li>${esc(s.step1)}</li>${s.step2 ? `<li>${esc(s.step2)}</li>` : ''}</ol><p><strong>계속 발생하면</strong> ${esc(s.ifRepeats)}</p>`;
    }
    if ((v.candidates || []).length) {
      top += '<h2>원인 후보 (5가지 범주)</h2>' + v.candidates.map((c) => `<h3>[${esc(gradeLabel(c))}] ${esc(c.title)}</h3>${c.gradeBasis ? `<p>${esc(c.gradeBasis)}</p>` : ''}`
        + `<p><strong>판단 근거</strong></p><ul>${li(c.reasons || [])}</ul><p><strong>반대 근거·불확실성</strong></p><ul>${li(c.counterEvidence || [])}</ul>`
        + `<p><strong>다음 확인 방법</strong></p><ul>${li(c.nextChecks || [])}</ul>`
        + `<p>원격 점검: ${esc((c.remote || {}).label)} · 방문 점검: ${esc((c.visit || {}).label)}</p>`).join('')
        + `<p class="rp-foot">${esc(v.crossTestWarning || '')}</p>`;
    }
    const stg = v.analysisStages;
    if (stg) {
      top += `<h2>분석 단계 <span class="rp-meta">(자료 ${esc(stg.filesDone)}/${esc(stg.filesTotal)}종 반영)</span></h2><ul>`
        + (stg.inputs || []).filter((i) => i.key !== 'checks').map((i) => `<li>${esc(i.title)}: ${i.state === 'done' ? '반영함' : '올리지 않음'}</li>`).join('')
        + `</ul>` + ((stg.next || []).length ? `<p><strong>더하면 좋은 자료</strong></p><ul>${stg.next.map((n) => `<li>${esc(n.title)} — ${esc(n.why)}</li>`).join('')}</ul>` : '');
    }
    const ckList = mergedChecklists(v);
    if (ckList.length || (v.verdictOnHold && v.holdReason)) {
      top += '<h2>부품별 확인 항목 <span class="rp-meta">(등급을 올리거나 내리려면 확인할 증거)</span></h2>'
        + (v.verdictOnHold && v.holdReason ? `<p><strong>판정 보류</strong> ${esc(v.holdReason)}</p>` : '')
        + ckList.map((h) => `<h3>[${esc(gradeLabel(h))}] ${esc(h.title)}</h3>`
          + `<ul>${h.evidenceChecklist.map((c) => `<li>[${esc(c.status)}] ${esc(c.item)}</li>`).join('')}</ul>`).join('')
        + `<p class="rp-foot">${esc(v.crossTestWarning || '')}</p>`;
    }
    const ab = answeredBlock(v);
    if (ab) {
      top += '<h2>내가 직접 확인한 내용과 좁혀진 결과</h2><ul>' + ab.lines.map((l) => `<li><strong>${esc(l.item)}</strong>: ${esc(l.label)}${l.meaning ? `<br>${esc(l.meaning)}` : ''}${l.next.length ? `<ul>${li(l.next)}</ul>` : ''}</li>`).join('') + '</ul>';
      if (ab.refined) {
        top += (ab.refined.findings.length ? '<p><strong>가능성이 높은 세부 원인</strong></p>' + ab.refined.findings.map((f) => `<h3>${esc(f.title)}</h3><p>${esc(f.detail)}</p><ul>${li(f.next || [])}</ul>`).join('') : '')
          + `<p><strong>후보 순위(직접 확인 반영)</strong></p><ol>${ab.refined.rows.map((r) => `<li>${esc(r.title)} [${esc(gradeLabel(ab.refined.seeded ? {} : r))}]</li>`).join('')}</ol>`;
      }
      top += `<p class="rp-foot">${esc(v.refineNote || '')}</p>`;
    }
    if (v.moduleReliability && v.moduleReliability.items && v.moduleReliability.items.length) {
      const rows = v.moduleReliability.items.map((m) => `<tr><td>${esc(m.module)}</td><td>${esc(m.total)}</td><td>${esc(m.count)}</td><td>${esc(fmtKst(m.firstSeen) || '—')}</td><td>${esc(fmtKst(m.lastSeen) || '—')}</td><td>${esc(m.confidence)}</td></tr>`).join('');
      top += `<h2>반복 의심 모듈 <span class="rp-meta">(원인 확정 아님)</span></h2><table class="rp-table"><thead><tr><th>모듈</th><th>전체 덤프</th><th>반복</th><th>최초</th><th>마지막</th><th>신뢰도</th></tr></thead><tbody>${rows}</tbody></table><p class="rp-foot">${esc(v.moduleReliability.caution)}</p>`;
    }
    const corr = (v.eventCorrelation && v.eventCorrelation.items) || [];
    const ev = eventEvidence(ctx, 6);
    if (corr.length || ev.length) top += `<h2>주요 이벤트 근거</h2><ul>${corr.length ? corr.map((i) => `<li>${esc(fmtKst(i.time))}: ${esc(i.text)}</li>`).join('') : li(ev)}</ul>`;
    let bottom = '';
    if (ctx.ai && ctx.ai.summary) {
      const a = ctx.ai.summary;
      bottom += `<h2>AI 쉬운 설명 <span class="rp-meta">(참고용 · 규칙 기반 분석과 별개${ctx.ai.fallback ? ' · 자동 요약 미완료' : ''})</span></h2><p>${esc(a.cause)}</p><ol>${li(a.selfCheck || [])}</ol><p>${esc(a.remoteInspection)}</p><p class="rp-foot">${esc(a.disclaimer)}</p>`;
    } else {
      bottom += '<h2>AI 쉬운 설명</h2><p>요청하지 않았습니다.</p>';
    }
    bottom += `<h2>원격 점검 신청 안내</h2><p>${esc(REMOTE_POLICY)}</p><p>결과 화면 하단의 신청 폼 또는 카카오톡 채널(${esc(KAKAO_URL)})로 상담할 수 있습니다.</p>`;
    return { head, top, bottom };
  }

  const api = {
    LIMITS, esc, fmtSize, inspectFile, summarizeChecks, renderPrecheck, coverageCheck, renderCoverage,
    REMOTE_POLICY, KAKAO_URL, REMOTE_CHOICES, fmtKst, buildKakaoSummary, exportTextSections, exportHtmlSections,
    renderSummaryCard, renderRuleAnalysis, renderCandidates, renderEvidenceChecklist, renderOfficialRefs, renderPublicCases, bindChecklist, refine, renderStages, slotStates, renderSlots, SLOT_DEFS, snapshot, compareSnapshots, setStageHistory, getStageHistory, setCheckAnswer, getCheckAnswers, resetChecks, setCheckHints, hintsFromSymptoms, renderCta, renderMismatch, renderCorrelation, renderTimeline, renderModuleReliability,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ITSVC_Insights = api;
}(typeof window !== 'undefined' ? window : globalThis));

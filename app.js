const $ = id => document.getElementById(id);
const isDemo = location.hostname.endsWith('.github.io');
if (isDemo) $('demoNotice').hidden = false;
let dayState = null;
let editMode = false;
let listRequest = 0;

const now = new Date();
const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
$('date').value = localDate;
$('year').value = String(now.getFullYear());
for (let m = 1; m <= 12; m++) $('month').add(new Option(`${m}월`, String(m).padStart(2, '0')));
for (const year of [2025, 2026]) $('listYear').add(new Option(`${year}년`, String(year)));
for (let m = 1; m <= 12; m++) $('listMonth').add(new Option(`${m}월`, String(m).padStart(2, '0')));
$('listYear').value = localDate.slice(0, 4);
$('listMonth').value = localDate.slice(5, 7);

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function field(label, name, value, type = 'text') {
  const input = el(type === 'textarea' ? 'textarea' : 'input', { 'data-field': name });
  if (type !== 'textarea') input.type = type;
  if (type === 'number') { input.step = 'any'; input.min = '0'; }
  input.value = value ?? '';
  return el('label', { text: label }, [input]);
}

function renderHouses(houses) {
  $('houses').replaceChildren();
  for (const house of houses) {
    const row = el('div', { class: 'house', 'data-house': String(house.house) });
    row.append(el('div', { class: 'houseTitle', text: `${house.house}동` }));
    const grid = el('div', { class: 'grid houseGrid' });
    grid.append(field('회전', 'cycle', house.cycle), field('생육단계', 'stage', house.stage), field('작업내용', 'work', house.work), field('온도설정', 'setting', house.setting), field('수확량(kg)', 'harvest', house.harvest, 'number'));
    grid.append(field('자재명', 'material', house.material), field('사용량', 'materialAmount', house.materialAmount, 'number'), field('단위', 'materialUnit', house.materialUnit), field('비고', 'memo', house.memo));
    row.append(grid);
    $('houses').append(row);
  }
}

function addShipment(value = {}) {
  const row = el('div', { class: 'shipment' });
  const type = el('select', { 'data-field': 'type' });
  for (const option of ['', '일반출고', '인증출고', '판매', '반품']) type.add(new Option(option || '선택', option));
  type.value = value.type || '';
  row.append(el('label', { text: '구분' }, [type]));
  const house = el('select', { 'data-field': 'house' });
  for (const option of ['', '1', '2', '3', '4', '5']) house.add(new Option(option || '선택', option));
  house.value = value.house ?? '';
  row.append(el('label', { text: '동' }, [house]));
  for (const [label, name, type] of [['거래처','partner','text'], ['품목/원문','item','text'], ['수량','quantity','number'], ['단위','unit','text'], ['단가(원)','unitPrice','number'], ['금액(원)','amount','number'], ['회전','cycle','text']]) row.append(field(label, name, value[name], type));
  const remove = el('button', { type: 'button', text: '삭제', 'aria-label': '내역 삭제' });
  remove.onclick = () => { row.remove(); renderDayTotals(); };
  row.append(remove);
  const memo = field('비고', 'memo', value.memo);
  memo.style.gridColumn = '1 / -1';
  row.append(memo);
  $('shipments').append(row);
}

function readFields(parent) {
  return Object.fromEntries([...parent.querySelectorAll('[data-field]')].map(input => [input.dataset.field, input.value]));
}

async function api(path, options) {
  if (isDemo) return demoApi(path, options);
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '요청에 실패했습니다.');
  return data;
}

function demoRecords() {
  try { return JSON.parse(localStorage.getItem('baekhwago-preview') || '{}'); }
  catch { return {}; }
}

function sampleDay() {
  return {
    date: localDate, exists: true, revision: 'sample', weather: '맑음 (예시)', currentTemperature: 4,
    minTemperature: -2, maxTemperature: 9, humidity: '55%', outsideTemperature: '',
    houses: Array.from({ length: 5 }, (_, i) => ({ house: i + 1, cycle: i < 2 ? '1회전' : '', stage: i === 0 ? '수확기' : '', work: i === 0 ? '수확 및 선별 (예시)' : '', harvest: i === 0 ? 12 : '' })),
    shipments: [{ type: '판매', house: 1, partner: '예시 거래처', item: '버섯 (예시)', quantity: 6, unit: 'kg', unitPrice: 8000, amount: 48000, cycle: '1회전' }],
    notes: '이 내용은 화면 확인용 예시입니다. 실제 농장 기록이 아닙니다.',
  };
}

async function demoApi(path, options) {
  const url = new URL(path, location.origin);
  const records = demoRecords();
  const existing = { [localDate]: sampleDay(), ...records };
  if (url.pathname === '/api/days') {
    const year = url.searchParams.get('year');
    const month = url.searchParams.get('month');
    const count = new Date(Number(year), Number(month), 0).getDate();
    return { year, month, days: Array.from({ length: count }, (_, i) => {
      const date = `${year}-${month}-${String(i + 1).padStart(2, '0')}`;
      return { date, exists: !!existing[date] };
    }) };
  }
  if (url.pathname === '/api/day' && options?.method === 'POST') {
    const input = JSON.parse(options.body);
    const saved = { ...input, exists: true, revision: String(Date.now()) };
    records[input.date] = saved;
    localStorage.setItem('baekhwago-preview', JSON.stringify(records));
    return saved;
  }
  if (url.pathname === '/api/day/ensure' && options?.method === 'POST') {
    const { date } = JSON.parse(options.body);
    const saved = records[date] || { date, exists: true, revision: String(Date.now()), houses: Array.from({ length: 5 }, (_, i) => ({ house: i + 1 })), shipments: [] };
    records[date] = saved;
    localStorage.setItem('baekhwago-preview', JSON.stringify(records));
    return saved;
  }
  if (url.pathname === '/api/day') {
    const date = url.searchParams.get('date');
    return existing[date] || { date, exists: false, revision: null, houses: Array.from({ length: 5 }, (_, i) => ({ house: i + 1 })), shipments: [] };
  }
  if (url.pathname === '/api/weather') return { weather: '맑음 (예시)', currentTemperature: 4, minTemperature: -2, maxTemperature: 9, humidity: '55%', forecastTime: `${localDate} 12:00 KST`, source: '화면 미리보기' };
  if (url.pathname === '/api/summary') {
    const year = url.searchParams.get('year');
    const month = url.searchParams.get('month');
    const rows = Object.values(existing).filter(day => day.date.startsWith(`${year}-${month || ''}`)).flatMap(day => day.houses.map(house => ({ date: day.date, house: house.house, cycle: house.cycle || '', stage: house.stage || '', harvest: Number(house.harvest) || 0, shipped: 0, sales: 0, work: house.work || '' })));
    return { rows, totals: { harvest: rows.reduce((sum, row) => sum + row.harvest, 0), shipped: 0, sales: 0 } };
  }
  throw new Error('미리보기에서 지원하지 않는 요청입니다.');
}

function message(id, text, error = false) {
  $(id).textContent = text;
  $(id).className = error ? 'error' : '';
}

function setEditMode(enabled) {
  editMode = enabled;
  for (const input of document.querySelectorAll('#dayView .card input, #dayView .card select, #dayView .card textarea')) input.disabled = !enabled;
  for (const button of document.querySelectorAll('.shipment button')) button.hidden = !enabled;
  $('addShipment').hidden = !enabled;
  $('saveDay').hidden = !enabled;
  $('cancelEdit').hidden = !enabled;
  $('editDay').hidden = enabled;
  $('editDay').disabled = !dayState;
  $('editDay').textContent = dayState?.exists ? '수정' : '새 기록 작성';
  $('dayView').classList.toggle('isEditing', enabled);
}

function renderDayTotals() {
  const harvest = [...document.querySelectorAll('[data-house] [data-field="harvest"]')].reduce((sum, input) => sum + (Number(input.value) || 0), 0);
  const shipments = [...document.querySelectorAll('.shipment')].map(readFields);
  const shipped = shipments.reduce((sum, item) => sum + (item.type !== '반품' && item.unit === 'kg' ? Number(item.quantity) || 0 : 0), 0);
  const sales = shipments.reduce((sum, item) => sum + (item.type === '판매' ? Number(item.amount) || 0 : 0), 0);
  $('heroHarvest').textContent = `${fmt(harvest)} kg`;
  $('heroShipped').textContent = `${fmt(shipped)} kg`;
  $('heroSales').textContent = `${fmt(sales)} 원`;
}

function renderDayList(days) {
  $('dayList').replaceChildren();
  for (const day of days) {
    const weekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${day.date}T00:00:00Z`));
    const button = el('button', { class: `dayItem${day.date === $('date').value ? ' selected' : ''}`, type: 'button', 'data-date': day.date, 'aria-current': day.date === $('date').value ? 'date' : 'false' });
    button.append(el('span', { class: 'dayNumber', text: `${Number(day.date.slice(-2))}일 ${weekday}` }), el('span', { class: `dayBadge ${day.exists ? 'hasRecord' : ''}`, text: day.exists ? '기록 있음' : '작성 전' }));
    button.onclick = () => selectDay(day.date);
    $('dayList').append(button);
  }
}

async function loadDays(preferredDate = '') {
  const request = ++listRequest;
  const year = $('listYear').value;
  const month = $('listMonth').value;
  try {
    message('daysStatus', '날짜 목록을 불러오는 중...');
    const data = await api(`/api/days?year=${year}&month=${month}`);
    if (request !== listRequest) return;
    const chosen = data.days.find(day => day.date === preferredDate)?.date || data.days.filter(day => day.exists).at(-1)?.date || data.days[0]?.date;
    renderDayList(data.days);
    message('daysStatus', `${data.days.filter(day => day.exists).length}일 기록됨 · ${data.days.length}일 중`);
    if (chosen) selectDay(chosen);
  } catch (error) { if (request === listRequest) message('daysStatus', error.message, true); }
}

function selectDay(date) {
  dayState = null;
  setEditMode(false);
  $('date').value = date;
  for (const button of document.querySelectorAll('.dayItem')) {
    const selected = button.dataset.date === date;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-current', selected ? 'date' : 'false');
  }
  loadDay();
}

function changeMonth(delta) {
  const year = Number($('listYear').value);
  const month = Number($('listMonth').value);
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  if (next.getUTCFullYear() < 2025 || next.getUTCFullYear() > 2026) return;
  $('listYear').value = String(next.getUTCFullYear());
  $('listMonth').value = String(next.getUTCMonth() + 1).padStart(2, '0');
  loadDays();
}

async function loadDay() {
  try {
    dayState = null;
    setEditMode(false);
    message('status', '불러오는 중...');
    const requestedDate = $('date').value;
    let data = await api(`/api/day?date=${encodeURIComponent(requestedDate)}`);
    if (requestedDate !== $('date').value) return;
    const wasMissing = !data.exists;
    if (wasMissing) {
      data = await api('/api/day/ensure', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ date: requestedDate }) });
      if (requestedDate !== $('date').value) return;
      const badge = document.querySelector(`.dayItem[data-date="${requestedDate}"] .dayBadge`);
      if (badge) { badge.textContent = '일지 생성됨'; badge.classList.add('hasRecord'); }
    }
    dayState = data;
    for (const name of ['weather','outsideTemperature','humidity','currentTemperature','minTemperature','maxTemperature','notes']) $(name).value = data[name] ?? '';
    renderHouses(data.houses);
    $('shipments').replaceChildren();
    for (const shipment of data.shipments) addShipment(shipment);
    $('sheetLink').hidden = !data.sheetUrl;
    if (data.sheetUrl) $('sheetLink').href = data.sheetUrl;
    const parsed = new Date(`${data.date}T00:00:00Z`);
    $('dayTitle').textContent = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full', timeZone: 'UTC' }).format(parsed);
    $('heroDate').textContent = `${data.date.slice(0, 4)}.${data.date.slice(5, 7)}.${data.date.slice(8, 10)}`;
    $('daySubtitle').textContent = isDemo ? '화면 확인용 예시 일지입니다.' : 'Google Sheets의 최신 일지 내용입니다.';
    renderDayTotals();
    setEditMode(false);
    message('status', wasMissing ? (isDemo ? '미리보기 날짜 일지를 만들었습니다.' : '날짜별 Google Sheets 탭을 자동 생성했습니다.') : (isDemo ? '이 브라우저에 저장된 예시 기록을 불러왔습니다.' : '최신 기록을 불러왔습니다.'));
    if (wasMissing && data.date === localDate) {
      try {
        const forecast = await api(`/api/weather?date=${encodeURIComponent(data.date)}`);
        if (dayState !== data) return;
        for (const name of ['weather','currentTemperature','minTemperature','maxTemperature','humidity']) {
          if (!$(name).value) $(name).value = forecast[name] ?? '';
        }
        message('status', `${forecast.source}(${forecast.forecastTime})를 입력했습니다. 확인 후 저장하세요.`);
      } catch (error) {
        if (dayState === data) message('status', `날씨 자동 조회 실패: ${error.message} 날씨를 직접 입력한 뒤 저장할 수 있습니다.`);
      }
    }
  } catch (error) { message('status', error.message, true); }
}

async function saveDay() {
  if (!editMode) return;
  if (!dayState || dayState.date !== $('date').value) { message('status', '날짜를 다시 불러오세요.', true); return; }
  const houses = [...document.querySelectorAll('[data-house]')].map(row => ({ house: Number(row.dataset.house), ...readFields(row) }));
  const shipments = [...document.querySelectorAll('.shipment')].map(readFields);
  const payload = { date: $('date').value, revision: dayState.revision, houses, shipments };
  for (const name of ['weather','outsideTemperature','humidity','currentTemperature','minTemperature','maxTemperature','notes']) payload[name] = $(name).value;
  try {
    $('saveDay').disabled = true;
    message('status', '저장하는 중...');
    dayState = await api('/api/day', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    $('sheetLink').hidden = !dayState.sheetUrl;
    if (dayState.sheetUrl) $('sheetLink').href = dayState.sheetUrl;
    const selected = document.querySelector(`.dayItem[data-date="${dayState.date}"]`);
    if (selected) { selected.querySelector('.dayBadge').textContent = '기록 있음'; selected.querySelector('.dayBadge').classList.add('hasRecord'); }
    renderDayTotals();
    setEditMode(false);
    message('status', isDemo ? '이 브라우저에 미리보기 내용을 저장했습니다.' : 'Google Sheets에 저장했습니다.');
  } catch (error) { message('status', error.message, true); }
  finally { $('saveDay').disabled = false; }
}

function fmt(value) { return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 }).format(value || 0); }

async function loadSummary() {
  try {
    message('summaryStatus', '집계를 불러오는 중...');
    const params = new URLSearchParams({ year: $('year').value });
    if ($('month').value) params.set('month', $('month').value);
    const data = await api(`/api/summary?${params}`);
    $('totals').replaceChildren();
    for (const [label, value, unit] of [['수확량',data.totals.harvest,'kg'],['출고량',data.totals.shipped,'kg'],['판매금액',data.totals.sales,'원']]) $('totals').append(el('div', { class: 'total' }, [el('span',{text:label}),el('strong',{text:`${fmt(value)} ${unit}`})]));
    const totals = Array.from({length:5},(_,i)=>data.rows.filter(r=>r.house===i+1).reduce((sum,r)=>sum+r.harvest,0));
    const max = Math.max(1,...totals);
    $('houseChart').replaceChildren();
    for (let i=0;i<5;i++) { const bar = el('div',{class:'bar'}); bar.style.width = `${totals[i]/max*100}%`; $('houseChart').append(el('div',{class:'barRow'},[el('span',{text:`${i+1}동`}),el('div',{class:'barTrack'},[bar]),el('strong',{text:`${fmt(totals[i])} kg`})])); }
    $('summaryRows').replaceChildren();
    for (const row of data.rows) {
      const tr = el('tr');
      for (const [i, value] of [row.date,`${row.house}동`,row.cycle,row.stage,fmt(row.harvest),fmt(row.shipped),fmt(row.sales),row.work].entries()) tr.append(el('td',{text:String(value),class:i>=4&&i<=6?'num':''}));
      $('summaryRows').append(tr);
    }
    message('summaryStatus', `${data.rows.length}개 동별 기록을 조회했습니다.`);
  } catch (error) { message('summaryStatus', error.message, true); }
}

function switchTab(summary) {
  $('daySidebar').hidden = summary;
  $('dayView').hidden = summary;
  $('summaryView').hidden = !summary;
  $('tabDay').classList.toggle('active', !summary);
  $('tabSummary').classList.toggle('active', summary);
  if (summary && !$('totals').children.length) loadSummary();
}

$('tabDay').onclick = () => switchTab(false);
$('tabSummary').onclick = () => switchTab(true);
$('loadDay').onclick = loadDay;
$('editDay').onclick = () => { if (dayState) { setEditMode(true); message('status', '수정 후 저장하면 Google Sheets에 반영됩니다.'); } };
$('cancelEdit').onclick = loadDay;
$('saveDay').onclick = saveDay;
$('addShipment').onclick = () => {
  if ($('shipments').children.length >= 20) { message('status', '하루 최대 20건까지 기록할 수 있습니다.', true); return; }
  addShipment();
};
$('loadSummary').onclick = loadSummary;
$('listYear').onchange = () => loadDays();
$('listMonth').onchange = () => loadDays();
$('prevMonth').onclick = () => changeMonth(-1);
$('nextMonth').onclick = () => changeMonth(1);
$('dayView').addEventListener('input', event => { if (editMode && event.target.closest('.card')) renderDayTotals(); });
setEditMode(false);
loadDays(localDate);

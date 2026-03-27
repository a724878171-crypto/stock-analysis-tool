const STORAGE_KEYS = {
  history: 'stock_grid_backtest_history_v1',
};

const AUTO_COMPARE_POOL = {
  upMin: 0.5,
  upMax: 8,
  upStep: 0.5,
  downMin: 0.5,
  downMax: 8,
  downStep: 0.5,
};

const TARGET_TYPES = [
  { id: 'stock', label: 'A 股股票' },
  { id: 'fund', label: '场内基金' },
  { id: 'bond', label: '债券/可转债' },
];

const PERIOD_OPTIONS = [7, 30, 90, 180, 365];
const MULTIPLIER_OPTIONS = [5, 10, 20, 40];

const PRESET_SECURITIES = [
  { code: '600519', type: 'stock', label: '贵州茅台 600519' },
  { code: '000001', type: 'stock', label: '平安银行 000001' },
  { code: '159915', type: 'fund', label: '创业板ETF 159915' },
  { code: '113563', type: 'bond', label: '柳药转债 113563' },
];

const state = {
  activePage: 'config',
  selectedType: 'stock',
  selectedPeriod: 90,
  selectedMultiplier: 10,
  security: null,
  securitySnapshot: null,
  candles: [],
  history: [],
  lastResult: null,
};

const el = {
  tabs: [...document.querySelectorAll('.page-tab')],
  pages: {
    config: document.querySelector('#page-config'),
    result: document.querySelector('#page-result'),
    history: document.querySelector('#page-history'),
  },
  historyQuickButton: document.querySelector('#historyQuickButton'),
  targetTypeButtons: document.querySelector('#targetTypeButtons'),
  periodButtons: document.querySelector('#periodButtons'),
  multiplierButtons: document.querySelector('#multiplierButtons'),
  presetChips: document.querySelector('#presetChips'),
  securityCodeInput: document.querySelector('#securityCodeInput'),
  loadSecurityButton: document.querySelector('#loadSecurityButton'),
  securityCard: document.querySelector('#securityCard'),
  basePriceInput: document.querySelector('#basePriceInput'),
  useLatestPriceButton: document.querySelector('#useLatestPriceButton'),
  orderQtyInput: document.querySelector('#orderQtyInput'),
  upPctInput: document.querySelector('#upPctInput'),
  downPctInput: document.querySelector('#downPctInput'),
  commissionRateInput: document.querySelector('#commissionRateInput'),
  minCommissionInput: document.querySelector('#minCommissionInput'),
  stampDutyRateInput: document.querySelector('#stampDutyRateInput'),
  slippageRateInput: document.querySelector('#slippageRateInput'),
  compareMetricSelect: document.querySelector('#compareMetricSelect'),
  runCompareButton: document.querySelector('#runCompareButton'),
  compareResult: document.querySelector('#compareResult'),
  startDateInput: document.querySelector('#startDateInput'),
  endDateInput: document.querySelector('#endDateInput'),
  dateRangeText: document.querySelector('#dateRangeText'),
  runBacktestButton: document.querySelector('#runBacktestButton'),
  rerunButton: document.querySelector('#rerunButton'),
  feedbackMessage: document.querySelector('#feedbackMessage'),
  resultEmptyState: document.querySelector('#resultEmptyState'),
  resultContent: document.querySelector('#resultContent'),
  resultEyebrow: document.querySelector('#resultEyebrow'),
  resultTitle: document.querySelector('#resultTitle'),
  resultSubtitle: document.querySelector('#resultSubtitle'),
  metricGrid: document.querySelector('#metricGrid'),
  equityChart: document.querySelector('#equityChart'),
  priceChart: document.querySelector('#priceChart'),
  insightList: document.querySelector('#insightList'),
  assumptionList: document.querySelector('#assumptionList'),
  tradeList: document.querySelector('#tradeList'),
  historyList: document.querySelector('#historyList'),
  clearHistoryButton: document.querySelector('#clearHistoryButton'),
};

init();

function init() {
  renderSegmentedButtons();
  renderPresetChips();
  hydrateHistory();
  bindEvents();
  el.upPctInput.value = '3';
  el.downPctInput.value = '3';
  el.orderQtyInput.value = '100';
  el.commissionRateInput.value = '0.03';
  el.minCommissionInput.value = '5';
  el.stampDutyRateInput.value = '0.05';
  el.slippageRateInput.value = '0';
  el.compareMetricSelect.value = 'totalReturn';
  applyPeriod(90);
  updateDateRangeText();
  renderSecurityCard();
  renderHistoryList();
  setFeedback('已准备就绪：先输入证券代码并查询行情，然后点击"开始回测"。');
}

function bindEvents() {
  el.tabs.forEach((button) => {
    button.addEventListener('click', () => setActivePage(button.dataset.page));
  });
  el.historyQuickButton.addEventListener('click', () => setActivePage('history'));
  el.loadSecurityButton.addEventListener('click', () => handleLoadSecurity());
  el.useLatestPriceButton.addEventListener('click', () => {
    if (!state.securitySnapshot?.latestClose) {
      setFeedback('请先查询标的行情，再使用最新收盘价。', 'warn');
      return;
    }
    el.basePriceInput.value = Number(state.securitySnapshot.latestClose).toFixed(2);
    setFeedback('已用最新收盘价填充初始基准价。', 'success');
  });
  document.querySelectorAll('.stepper-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.step || '0');
      const wrapper = button.closest('.stepper');
      const input = wrapper?.querySelector('input');
      if (!input) return;
      const next = Math.max(0.1, round((Number(input.value || 0) + step), 1));
      input.value = String(next);
    });
  });
  el.startDateInput.addEventListener('change', () => { state.selectedPeriod = null; renderPeriodButtons(); updateDateRangeText(); });
  el.endDateInput.addEventListener('change', () => { state.selectedPeriod = null; renderPeriodButtons(); updateDateRangeText(); });
  el.runBacktestButton.addEventListener('click', () => handleRunBacktest());
  el.runCompareButton.addEventListener('click', () => handleRunCompare());
  el.compareResult.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const trigger = target.closest('[data-action="apply-best"]');
    if (!(trigger instanceof HTMLElement)) return;
    applyBestCompareParams(trigger.dataset.up, trigger.dataset.down);
  });
  el.rerunButton.addEventListener('click', () => setActivePage('config'));
  el.historyList.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    if (!action || !id) return;
    if (action === 'open') openHistoryResult(id);
    if (action === 'load') loadHistoryConfig(id);
    if (action === 'delete') deleteHistoryEntry(id);
  });
  el.clearHistoryButton.addEventListener('click', () => {
    if (!state.history.length) { setFeedback('当前没有历史记录可清空。'); return; }
    if (!window.confirm('确定清空所有回测历史吗？')) return;
    state.history = [];
    persistHistory();
    renderHistoryList();
    setFeedback('历史记录已清空。', 'success');
  });
  window.addEventListener('resize', debounce(() => { if (state.lastResult) renderCharts(state.lastResult); }, 160));
}

function renderSegmentedButtons() { renderTypeButtons(); renderPeriodButtons(); renderMultiplierButtons(); }

function renderTypeButtons() {
  el.targetTypeButtons.innerHTML = TARGET_TYPES.map((item) => `<button class="${item.id === state.selectedType ? 'active' : ''}" data-type="${item.id}">${item.label}</button>`).join('');
  el.targetTypeButtons.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => { state.selectedType = button.dataset.type; renderTypeButtons(); setFeedback(`已切换为 ${button.textContent}。`); });
  });
}

function renderPeriodButtons() {
  el.periodButtons.innerHTML = PERIOD_OPTIONS.map((days) => `<button class="${days === state.selectedPeriod ? 'active' : ''}" data-days="${days}">${days} 天</button>`).join('');
  el.periodButtons.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => applyPeriod(Number(button.dataset.days)));
  });
}

function renderMultiplierButtons() {
  el.multiplierButtons.innerHTML = MULTIPLIER_OPTIONS.map((multi) => `<button class="${multi === state.selectedMultiplier ? 'active' : ''}" data-multi="${multi}">${multi} 倍</button>`).join('');
  el.multiplierButtons.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => { state.selectedMultiplier = Number(button.dataset.multi); renderMultiplierButtons(); });
  });
}

function renderPresetChips() {
  el.presetChips.innerHTML = PRESET_SECURITIES.map((item) => `<button class="preset-chip" data-code="${item.code}" data-type="${item.type}">${item.label}</button>`).join('');
  el.presetChips.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => { el.securityCodeInput.value = button.dataset.code; state.selectedType = button.dataset.type; renderTypeButtons(); handleLoadSecurity(); });
  });
}

function setActivePage(page) {
  state.activePage = page;
  el.tabs.forEach((button) => button.classList.toggle('active', button.dataset.page === page));
  Object.entries(el.pages).forEach(([key, section]) => { section.classList.toggle('active', key === page); });
}

function applyPeriod(days) {
  state.selectedPeriod = days;
  renderPeriodButtons();
  el.endDateInput.value = todayISO();
  el.startDateInput.value = shiftDateISO(todayISO(), -days);
  updateDateRangeText();
}

function updateDateRangeText() {
  const start = el.startDateInput.value;
  const end = el.endDateInput.value;
  if (!start || !end) { el.dateRangeText.textContent = '--'; return; }
  el.dateRangeText.textContent = `${start} 至 ${end}`;
}

async function handleLoadSecurity() {
  const code = normalizeCode(el.securityCodeInput.value);
  if (!code) { setFeedback('请输入 6 位证券代码。', 'error'); return; }
  setFeedback('正在读取标的历史行情，请稍候...');
  el.loadSecurityButton.disabled = true;
  try {
    const data = await fetchKline(code, state.selectedType, shiftDateISO(todayISO(), -120), todayISO());
    state.security = data.security;
    state.securitySnapshot = { latestClose: data.latestClose, firstClose: data.firstClose, candlesCount: data.candles.length };
    state.candles = data.candles;
    if (!Number(el.basePriceInput.value)) el.basePriceInput.value = formatNumber(data.latestClose, 2);
    renderSecurityCard();
    setFeedback(`已加载 ${data.security.name}（${data.security.code}）行情，最新收盘价 ${formatNumber(data.latestClose, 2)}。`, 'success');
  } catch (error) {
    state.security = null; state.securitySnapshot = null; state.candles = [];
    renderSecurityCard();
    setFeedback(error.message || '查询行情失败，请稍后重试。', 'error');
  } finally { el.loadSecurityButton.disabled = false; }
}

function renderSecurityCard() {
  if (!state.security || !state.securitySnapshot) {
    el.securityCard.classList.add('empty');
    el.securityCard.innerHTML = `<div><p class="security-card__title">尚未读取标的行情</p><p class="security-card__subtitle">输入代码后点击"查询行情"，会自动识别沪深市场并填充基准价。</p></div><div class="price-pill">等待查询</div>`;
    return;
  }
  el.securityCard.classList.remove('empty');
  el.securityCard.innerHTML = `<div><p class="security-card__title">${state.security.name}（${state.security.code}）</p><p class="security-card__subtitle">已加载 ${state.securitySnapshot.candlesCount} 条日线，近 120 天首收 ${formatNumber(state.securitySnapshot.firstClose, 2)}，最新收盘 ${formatNumber(state.securitySnapshot.latestClose, 2)}。</p></div><div class="price-pill">最新收盘 ${formatNumber(state.securitySnapshot.latestClose, 2)}</div>`;
}

async function handleRunBacktest() {
  const code = normalizeCode(el.securityCodeInput.value);
  const basePrice = Number(el.basePriceInput.value);
  const upPct = Number(el.upPctInput.value);
  const downPct = Number(el.downPctInput.value);
  const orderQty = Math.floor(Number(el.orderQtyInput.value));
  const startDate = el.startDateInput.value;
  const endDate = el.endDateInput.value;
  let costModel;
  try { costModel = readCostModelFromInputs(); } catch (error) { setFeedback(error.message, 'error'); return; }
  if (!code || !basePrice || !upPct || !downPct || !orderQty || !startDate || !endDate) { setFeedback('请先完整填写参数（标的、基准价、涨跌幅、数量、日期）。', 'error'); return; }
  if (startDate >= endDate) { setFeedback('回测结束日期必须大于开始日期。', 'error'); return; }
  if (!state.security || state.security.code !== code) { setFeedback('正在同步标的信息，请稍候...'); try { await handleLoadSecurity(); } catch { return; } }
  el.runBacktestButton.disabled = true;
  setFeedback('正在拉取区间行情并执行网格回测...');
  try {
    const payload = await fetchKline(code, state.selectedType, startDate, endDate);
    const candles = payload.candles;
    const result = runGridBacktest({ candles, config: { code, type: state.selectedType, securityName: payload.security.name, securityCode: payload.security.code, basePrice, upPct, downPct, orderQty, multiplier: state.selectedMultiplier, startDate, endDate, ...costModel } });
    state.lastResult = result;
    saveResultToHistory(result);
    renderResult(result);
    renderHistoryList();
    setActivePage('result');
    setFeedback(`回测完成：策略总收益 ${formatPercent(result.metrics.totalReturn)}，共触发 ${result.metrics.tradeCount} 笔交易。`, 'success');
  } catch (error) { setFeedback(error.message || '回测失败，请稍后重试。', 'error'); } finally { el.runBacktestButton.disabled = false; }
}

async function handleRunCompare() {
  const code = normalizeCode(el.securityCodeInput.value);
  const basePrice = Number(el.basePriceInput.value);
  const orderQty = Math.floor(Number(el.orderQtyInput.value));
  const startDate = el.startDateInput.value;
  const endDate = el.endDateInput.value;
  let costModel;
  try { costModel = readCostModelFromInputs(); } catch (error) { setFeedback(error.message, 'error'); return; }
  if (!code || !basePrice || !orderQty || !startDate || !endDate) { setFeedback('运行区间优化前，请先完整填写标的、基准价、数量与回测日期。', 'error'); return; }
  if (startDate >= endDate) { setFeedback('回测结束日期必须大于开始日期。', 'error'); return; }
  const upValues = buildRangeValues({ min: AUTO_COMPARE_POOL.upMin, max: AUTO_COMPARE_POOL.upMax, step: AUTO_COMPARE_POOL.upStep, label: '上涨参数池' });
  const downValues = buildRangeValues({ min: AUTO_COMPARE_POOL.downMin, max: AUTO_COMPARE_POOL.downMax, step: AUTO_COMPARE_POOL.downStep, label: '下跌参数池' });
  const comboCount = upValues.length * downValues.length;
  if (!state.security || state.security.code !== code) { setFeedback('正在同步标的信息，请稍候...'); try { await handleLoadSecurity(); } catch { return; } }
  el.runCompareButton.disabled = true;
  setFeedback(`正在按当前时间自动搜索最佳参数（共 ${comboCount} 组）...`);
  try {
    const payload = await fetchKline(code, state.selectedType, startDate, endDate);
    const candles = payload.candles;
    const metric = el.compareMetricSelect.value;
    const rows = [];
    upValues.forEach((upPct) => { downValues.forEach((downPct) => {
      const result = runGridBacktest({ candles, config: { code, type: state.selectedType, securityName: payload.security.name, securityCode: payload.security.code, basePrice, upPct, downPct, orderQty, multiplier: state.selectedMultiplier, startDate, endDate, ...costModel } });
      rows.push({ upPct, downPct, metrics: result.metrics });
    }); });
    const sorted = rows.sort((a, b) => {
      const av = compareMetricValue(a.metrics, metric);
      const bv = compareMetricValue(b.metrics, metric);
      if (metric === 'maxDrawdown') return av - bv || b.metrics.totalReturn - a.metrics.totalReturn;
      return bv - av || b.metrics.excessReturn - a.metrics.excessReturn;
    });
    renderCompareResult({ sorted, metric, comboCount, security: payload.security, dateText: `${startDate} 至 ${endDate}` });
    const best = sorted[0];
    setFeedback(`区间优化完成：最佳参数点 上涨 ${formatNumber(best.upPct, 1)}% / 下跌 ${formatNumber(best.downPct, 1)}%，${compareMetricLabel(metric)} ${formatCompareMetric(best.metrics, metric)}。`, 'success');
  } catch (error) { setFeedback(error.message || '区间优化失败，请稍后重试。', 'error'); } finally { el.runCompareButton.disabled = false; }
}

function buildRangeValues({ min, max, step, label }) {
  if (![min, max, step].every((item) => Number.isFinite(item) && item > 0)) throw new Error(`${label}请输入有效数字，且都要大于 0。`);
  const start = Math.min(min, max); const end = Math.max(min, max); const values = []; let current = start; let guard = 0;
  while (current <= end + 1e-9 && guard < 2000) { values.push(round(current, 4)); current += step; guard += 1; }
  if (!values.length) throw new Error(`${label}没有生成有效参数，请检查区间与步长。`);
  return values;
}

function readCostModelFromInputs() {
  const parseValue = (value, label) => { const normalized = String(value ?? '').trim(); const num = normalized === '' ? 0 : Number(normalized); if (!Number.isFinite(num) || num < 0) throw new Error(`${label}必须是大于等于 0 的数字。`); return num; };
  return { commissionRate: parseValue(el.commissionRateInput.value, '佣金费率'), minCommission: parseValue(el.minCommissionInput.value, '最低佣金'), stampDutyRate: parseValue(el.stampDutyRateInput.value, '印花税率'), slippageRate: parseValue(el.slippageRateInput.value, '滑点') };
}

function compareMetricValue(metrics, metric) { if (metric === 'excessReturn') return metrics.excessReturn; if (metric === 'maxDrawdown') return metrics.maxDrawdown; return metrics.totalReturn; }
function compareMetricLabel(metric) { if (metric === 'excessReturn') return '超额收益'; if (metric === 'maxDrawdown') return '最大回撤'; return '策略总收益'; }
function formatCompareMetric(metrics, metric) { if (metric === 'maxDrawdown') return formatPercent(metrics.maxDrawdown); return formatPercent(compareMetricValue(metrics, metric)); }

function renderCompareResult({ sorted, metric, comboCount, security, dateText }) {
  if (!sorted.length) { el.compareResult.classList.add('empty'); el.compareResult.textContent = '没有产出有效对比结果。'; return; }
  const best = sorted[0]; const topRows = sorted.slice(0, 10);
  el.compareResult.classList.remove('empty');
  el.compareResult.innerHTML = `<article class="compare-best-card"><h3>最佳参数点：上涨 ${formatNumber(best.upPct, 1)}% / 下跌 ${formatNumber(best.downPct, 1)}%</h3><p>${security.name}（${security.code}） · ${dateText} · 共评估 ${comboCount} 组</p><div class="compare-best-card__chips"><span class="stat-chip">${compareMetricLabel(metric)}：${formatCompareMetric(best.metrics, metric)}</span><span class="stat-chip">超额收益：${formatPercent(best.metrics.excessReturn)}</span><span class="stat-chip">交易笔数：${best.metrics.tradeCount} 笔</span></div><div class="compare-best-card__actions"><button type="button" class="secondary-button compare-apply-button" data-action="apply-best" data-up="${best.upPct}" data-down="${best.downPct}">一键回填到主参数</button></div></article><div class="compare-table-wrap"><table class="compare-table"><thead><tr><th>排名</th><th>上涨%</th><th>下跌%</th><th>策略总收益</th><th>超额收益</th><th>最大回撤</th><th>交易笔数</th></tr></thead><tbody>${topRows.map((item, index) => `<tr class="${index === 0 ? 'is-best' : ''}"><td>${index + 1}</td><td>${formatNumber(item.upPct, 1)}%</td><td>${formatNumber(item.downPct, 1)}%</td><td>${formatPercent(item.metrics.totalReturn)}</td><td>${formatPercent(item.metrics.excessReturn)}</td><td>${formatPercent(item.metrics.maxDrawdown)}</td><td>${item.metrics.tradeCount}</td></tr>`).join('')}</tbody></table></div>`;
}

function applyBestCompareParams(upRaw, downRaw) {
  const upPct = Number(upRaw); const downPct = Number(downRaw);
  if (!Number.isFinite(upPct) || !Number.isFinite(downPct)) { setFeedback('未识别到可回填的参数，请先重新运行区间优化。', 'warn'); return; }
  el.upPctInput.value = String(round(upPct, 1)); el.downPctInput.value = String(round(downPct, 1));
  setFeedback(`已回填最佳参数：上涨 ${formatNumber(upPct, 1)}% / 下跌 ${formatNumber(downPct, 1)}%。现在可以直接点击"开始回测"。`, 'success');
}

function runGridBacktest({ candles, config }) {
  if (!candles?.length) throw new Error('无可用行情数据。');
  const upStep = config.upPct / 100; const downStep = config.downPct / 100; const qty = config.orderQty;
  const commissionRate = Number(config.commissionRate || 0) / 100; const minCommission = Number(config.minCommission || 0);
  const stampDutyRate = Number(config.stampDutyRate || 0) / 100; const slippageRate = Number(config.slippageRate || 0) / 100;
  let anchorPrice = config.basePrice; let shares = config.orderQty * config.multiplier; let cash = shares * config.basePrice;
  const initialCapital = cash + shares * config.basePrice; const benchmarkShares = initialCapital / config.basePrice;
  let buyCount = 0, sellCount = 0, totalCommission = 0, totalStampDuty = 0, totalSlippageCost = 0;
  const buildSettlement = (side, triggerPrice) => {
    const direction = side === 'buy' ? 1 : -1;
    const executedPrice = round(triggerPrice * (1 + direction * slippageRate), 4);
    const amount = qty * executedPrice;
    const commission = commissionRate > 0 ? Math.max(minCommission, amount * commissionRate) : 0;
    const stampDuty = side === 'sell' ? amount * stampDutyRate : 0;
    return { executedPrice, amount, commission, stampDuty, fee: commission + stampDuty, slippageCost: Math.abs(executedPrice - triggerPrice) * qty };
  };
  const trades = []; const equityCurve = []; const priceCurve = [];
  for (const candle of candles) {
    const dayTrades = [];
    const upLevel = round(anchorPrice * (1 + upStep), 3); const downLevel = round(anchorPrice * (1 - downStep), 3);
    const touchedUp = candle.high >= upLevel; const touchedDown = candle.low <= downLevel;
    const processUp = () => { let loop = 0; while (candle.high >= round(anchorPrice * (1 + upStep), 3) && loop < 180) { const triggerPrice = round(anchorPrice * (1 + upStep), 3); if (shares < qty) break; const settlement = buildSettlement('sell', triggerPrice); shares -= qty; cash += settlement.amount - settlement.fee; anchorPrice = triggerPrice; loop += 1; sellCount += 1; totalCommission += settlement.commission; totalStampDuty += settlement.stampDuty; totalSlippageCost += settlement.slippageCost; const trade = { id: `${candle.date}-sell-${loop}-${Math.random().toString(36).slice(2, 7)}`, date: candle.date, type: 'sell', price: triggerPrice, executedPrice: settlement.executedPrice, qty, amount: settlement.amount, commission: settlement.commission, stampDuty: settlement.stampDuty, fee: settlement.fee, slippageCost: settlement.slippageCost, cashAfter: cash, sharesAfter: shares }; dayTrades.push(trade); trades.push(trade); } };
    const processDown = () => { let loop = 0; while (candle.low <= round(anchorPrice * (1 - downStep), 3) && loop < 180) { const triggerPrice = round(anchorPrice * (1 - downStep), 3); const settlement = buildSettlement('buy', triggerPrice); const totalCost = settlement.amount + settlement.fee; if (cash < totalCost) break; shares += qty; cash -= totalCost; anchorPrice = triggerPrice; loop += 1; buyCount += 1; totalCommission += settlement.commission; totalStampDuty += settlement.stampDuty; totalSlippageCost += settlement.slippageCost; const trade = { id: `${candle.date}-buy-${loop}-${Math.random().toString(36).slice(2, 7)}`, date: candle.date, type: 'buy', price: triggerPrice, executedPrice: settlement.executedPrice, qty, amount: settlement.amount, commission: settlement.commission, stampDuty: settlement.stampDuty, fee: settlement.fee, slippageCost: settlement.slippageCost, cashAfter: cash, sharesAfter: shares }; dayTrades.push(trade); trades.push(trade); } };
    if (touchedUp && touchedDown) { const distUp = Math.abs(candle.open - upLevel); const distDown = Math.abs(candle.open - downLevel); if (distUp <= distDown) { processUp(); processDown(); } else { processDown(); processUp(); } } else if (touchedUp) { processUp(); } else if (touchedDown) { processDown(); }
    const equity = cash + shares * candle.close; const benchmark = benchmarkShares * candle.close;
    equityCurve.push({ date: candle.date, equity, benchmark, cash, shares, close: candle.close, anchorPrice });
    priceCurve.push({ date: candle.date, close: candle.close, trades: dayTrades });
  }
  const finalEquity = equityCurve[equityCurve.length - 1].equity; const finalBenchmark = equityCurve[equityCurve.length - 1].benchmark;
  const totalReturn = finalEquity / initialCapital - 1; const benchmarkReturn = finalBenchmark / initialCapital - 1;
  const excessReturn = totalReturn - benchmarkReturn; const annualizedReturn = Math.pow(1 + totalReturn, 365 / Math.max(1, candles.length)) - 1;
  const drawdown = computeMaxDrawdown(equityCurve.map((item) => item.equity)); const dailyVolatility = computeVolatility(equityCurve.map((item) => item.equity));
  const metrics = { totalReturn, benchmarkReturn, excessReturn, annualizedReturn, maxDrawdown: drawdown, volatility: dailyVolatility, totalCommission, totalStampDuty, totalSlippageCost, totalCost: totalCommission + totalStampDuty + totalSlippageCost, tradeCount: trades.length, buyCount, sellCount, finalEquity, finalBenchmark, initialCapital, finalCash: cash, finalShares: shares, days: candles.length };
  const insights = buildInsights(metrics, config);
  const assumptions = ['采用前复权日线数据（klt=101, fqt=1），不包含分时成交细节。', '当单日同时触发上涨与下跌网格时，按"离开盘价更近的一侧先触发"近似处理。', `已计入交易成本：每笔交易收佣金（${formatNumber(config.commissionRate, 3)}%，最低 ${formatCurrency(config.minCommission)}），卖出收印花税（${formatNumber(config.stampDutyRate, 3)}%），滑点 ${formatNumber(config.slippageRate, 3)}%。`, '当持仓不足以卖出或现金不足以买入（含手续费）时，该方向网格停止触发。'];
  return { id: `run_${Date.now()}`, createdAt: new Date().toISOString(), security: { code: config.securityCode, name: config.securityName, type: config.type }, config, metrics, insights, assumptions, candles, trades, equityCurve, priceCurve };
}

function buildInsights(metrics, config) {
  return [
    { title: '收益与基准对比', content: `策略区间收益 ${formatPercent(metrics.totalReturn)}，持仓基准 ${formatPercent(metrics.benchmarkReturn)}，超额 ${formatPercent(metrics.excessReturn)}。` },
    { title: '网格触发活跃度', content: `区间共触发 ${metrics.tradeCount} 笔交易，其中买入 ${metrics.buyCount} 笔、卖出 ${metrics.sellCount} 笔，平均每个交易日 ${formatNumber(metrics.tradeCount / Math.max(1, metrics.days), 2)} 笔。` },
    { title: '风险波动特征', content: `最大回撤 ${formatPercent(metrics.maxDrawdown)}，日度波动估计 ${formatPercent(metrics.volatility)}。网格参数为上涨 ${config.upPct}% / 下跌 ${config.downPct}%。` },
    { title: '交易成本汇总', content: `累计成本 ${formatCurrency(metrics.totalCost)}（佣金 ${formatCurrency(metrics.totalCommission)}，印花税 ${formatCurrency(metrics.totalStampDuty)}，滑点影响 ${formatCurrency(metrics.totalSlippageCost)}）。` },
    { title: '期末资金状态', content: `期末总资产 ${formatCurrency(metrics.finalEquity)}，现金 ${formatCurrency(metrics.finalCash)}，持仓 ${formatNumber(metrics.finalShares, 0)} 股。` },
  ];
}

function renderResult(result) {
  el.resultEmptyState.classList.add('hidden'); el.resultContent.classList.remove('hidden');
  el.resultEyebrow.textContent = '回测完成';
  el.resultTitle.textContent = `${result.security.name}（${result.security.code}）`;
  el.resultSubtitle.textContent = `${result.config.startDate} 至 ${result.config.endDate} · ${result.metrics.days} 个交易日 · 网格 ${result.config.upPct}%/${result.config.downPct}%`;
  const metricItems = [
    { label: '策略总收益', value: formatPercent(result.metrics.totalReturn), cls: signClass(result.metrics.totalReturn), sub: `期初 ${formatCurrency(result.metrics.initialCapital)} → 期末 ${formatCurrency(result.metrics.finalEquity)}` },
    { label: '持仓基准收益', value: formatPercent(result.metrics.benchmarkReturn), cls: signClass(result.metrics.benchmarkReturn), sub: `基准期末 ${formatCurrency(result.metrics.finalBenchmark)}` },
    { label: '超额收益', value: formatPercent(result.metrics.excessReturn), cls: signClass(result.metrics.excessReturn), sub: '策略收益 - 持仓基准收益' },
    { label: '年化收益(近似)', value: formatPercent(result.metrics.annualizedReturn), cls: signClass(result.metrics.annualizedReturn), sub: `${result.metrics.days} 个交易日折算` },
    { label: '最大回撤', value: formatPercent(result.metrics.maxDrawdown), cls: 'negative', sub: '基于每日资产曲线计算' },
    { label: '日度波动', value: formatPercent(result.metrics.volatility), cls: 'neutral', sub: '收益率标准差估计' },
    { label: '累计交易成本', value: formatCurrency(result.metrics.totalCost), cls: 'negative', sub: `佣金 ${formatCurrency(result.metrics.totalCommission)} · 印花税 ${formatCurrency(result.metrics.totalStampDuty)}` },
    { label: '交易笔数', value: `${result.metrics.tradeCount} 笔`, cls: 'neutral', sub: `买 ${result.metrics.buyCount} / 卖 ${result.metrics.sellCount}` },
    { label: '期末持仓', value: `${formatNumber(result.metrics.finalShares, 0)} 股`, cls: 'neutral', sub: `现金 ${formatCurrency(result.metrics.finalCash)}` },
  ];
  el.metricGrid.innerHTML = metricItems.map((item) => `<article class="metric-card ${item.cls}"><p class="metric-card__label">${item.label}</p><p class="metric-card__value">${item.value}</p><p class="metric-card__sub">${item.sub}</p></article>`).join('');
  el.insightList.innerHTML = result.insights.map((item) => `<article class="insight-item"><h3>${item.title}</h3><p>${item.content}</p></article>`).join('');
  el.assumptionList.innerHTML = result.assumptions.map((item) => `<li>${item}</li>`).join('');
  if (!result.trades.length) { el.tradeList.innerHTML = `<article class="trade-item"><h3>本次区间未触发任何网格交易</h3><p class="trade-item__sub">你可以尝试缩小网格百分比或延长回测周期，提高触发概率。</p></article>`; } else {
    el.tradeList.innerHTML = result.trades.slice().reverse().map((trade) => `<article class="trade-item"><div class="trade-item__head"><h3>${trade.date} · ${trade.type === 'buy' ? '买入' : '卖出'}</h3><span class="trade-badge ${trade.type}">${trade.type === 'buy' ? 'BUY' : 'SELL'}</span></div><p class="trade-item__sub">触发价 ${formatNumber(trade.price, 3)}，成交价 ${formatNumber(trade.executedPrice ?? trade.price, 3)}，数量 ${formatNumber(trade.qty, 0)}，成交额 ${formatCurrency(trade.amount)}</p><div class="trade-item__stats"><span class="stat-chip">本笔佣金：${formatCurrency(Number(trade.commission || 0))}</span><span class="stat-chip">本笔印花税：${formatCurrency(Number(trade.stampDuty || 0))}</span><span class="stat-chip">本笔总费用：${formatCurrency(Number(trade.fee || 0))}</span><span class="stat-chip">成交后现金：${formatCurrency(trade.cashAfter)}</span><span class="stat-chip">成交后持仓：${formatNumber(trade.sharesAfter, 0)} 股</span></div></article>`).join('');
  }
  renderCharts(result);
}

function renderCharts(result) {
  renderLineChart({ container: el.equityChart, labels: result.equityCurve.map((item) => item.date), series: [{ name: '策略资产', color: '#1677ff', data: result.equityCurve.map((item) => item.equity) }, { name: '持仓基准', color: '#13c2c2', data: result.equityCurve.map((item) => item.benchmark) }] });
  const buyPoints = []; const sellPoints = [];
  result.priceCurve.forEach((day, index) => { day.trades.forEach((trade) => { const point = { index, value: trade.price }; if (trade.type === 'buy') buyPoints.push(point); if (trade.type === 'sell') sellPoints.push(point); }); });
  renderLineChart({ container: el.priceChart, labels: result.priceCurve.map((item) => item.date), series: [{ name: '收盘价', color: '#475569', data: result.priceCurve.map((item) => item.close) }], markers: [{ type: 'buy', color: '#12b76a', points: buyPoints }, { type: 'sell', color: '#ff4d4f', points: sellPoints }] });
}

function renderLineChart({ container, labels, series, markers = [] }) {
  const width = Math.max(660, container.clientWidth || 660); const height = 320;
  const padding = { top: 18, right: 18, bottom: 42, left: 64 };
  const innerWidth = width - padding.left - padding.right; const innerHeight = height - padding.top - padding.bottom;
  const values = series.flatMap((item) => item.data); const minValue = Math.min(...values); const maxValue = Math.max(...values);
  const span = Math.max(maxValue - minValue, maxValue * 0.04 || 1);
  const yMin = minValue - span * 0.08; const yMax = maxValue + span * 0.08;
  const xScale = (index) => padding.left + (innerWidth * index) / Math.max(1, labels.length - 1);
  const yScale = (value) => padding.top + (1 - (value - yMin) / (yMax - yMin)) * innerHeight;
  const yTicks = 4; const xTicks = 4; const lines = [];
  for (let i = 0; i <= yTicks; i += 1) { const y = padding.top + (innerHeight * i) / yTicks; const v = yMax - ((yMax - yMin) * i) / yTicks; lines.push(`<line class="chart-grid-line" x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}"></line>`); lines.push(`<text class="chart-label" x="${padding.left - 10}" y="${y + 4}" text-anchor="end">${compactNumber(v)}</text>`); }
  for (let i = 0; i <= xTicks; i += 1) { const index = Math.round(((labels.length - 1) * i) / xTicks); const x = xScale(index); lines.push(`<text class="chart-label" x="${x}" y="${height - 14}" text-anchor="middle">${labels[index] || ''}</text>`); }
  const paths = series.map((item) => { const path = item.data.map((value, index) => `${index === 0 ? 'M' : 'L'} ${xScale(index)} ${yScale(value)}`).join(' '); return `<path d="${path}" fill="none" stroke="${item.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"></path>`; }).join('');
  const markerDots = markers.map((marker) => marker.points.map((point) => `<circle cx="${xScale(point.index)}" cy="${yScale(point.value)}" r="4.5" fill="${marker.color}"></circle>`).join('')).join('');
  const legends = series.map((item, index) => `<g transform="translate(${padding.left + index * 150}, 10)"><rect x="0" y="0" width="18" height="4" rx="2" fill="${item.color}"></rect><text class="chart-label" x="24" y="4">${item.name}</text></g>`).join('');
  const markerLegends = markers.map((item, index) => { const x = width - padding.right - 180 + index * 84; const title = item.type === 'buy' ? '买点' : '卖点'; return `<g transform="translate(${x}, 10)"><circle cx="4" cy="2" r="4" fill="${item.color}"></circle><text class="chart-label" x="14" y="4">${title}</text></g>`; }).join('');
  container.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="回测图表"><line class="chart-axis" x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom + 8}"></line><line class="chart-axis" x1="${padding.left}" y1="${height - padding.bottom}" x2="${width - padding.right}" y2="${height - padding.bottom}"></line>${lines.join('')}${paths}${markerDots}${legends}${markerLegends}</svg>`;
}

function saveResultToHistory(result) {
  const summary = { id: result.id, createdAt: result.createdAt, security: result.security, config: result.config, metrics: result.metrics, result };
  state.history = [summary, ...state.history.filter((item) => item.id !== summary.id)].slice(0, 20);
  persistHistory();
}

function hydrateHistory() { try { const raw = localStorage.getItem(STORAGE_KEYS.history); state.history = raw ? JSON.parse(raw) : []; if (!Array.isArray(state.history)) state.history = []; } catch { state.history = []; } }
function persistHistory() { localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history)); }

function renderHistoryList() {
  if (!state.history.length) { el.historyList.innerHTML = `<div class="empty-state"><h2>暂无历史记录</h2><p>完成一次回测后，结果会自动保存在这里。</p></div>`; return; }
  el.historyList.innerHTML = state.history.map((item) => { const ret = item.metrics?.totalReturn ?? 0; return `<article class="history-item"><div class="history-item__head"><h3>${item.security.name}（${item.security.code}）</h3><span class="status-badge ${ret >= 0 ? 'positive' : 'negative'}">收益 ${formatPercent(ret)}</span></div><p class="history-item__sub">${item.config.startDate} 至 ${item.config.endDate} · 网格 ${item.config.upPct}%/${item.config.downPct}% · 单笔 ${item.config.orderQty}</p><div class="history-item__stats"><span class="stat-chip">交易 ${item.metrics.tradeCount} 笔</span><span class="stat-chip">超额 ${formatPercent(item.metrics.excessReturn)}</span><span class="stat-chip">最大回撤 ${formatPercent(item.metrics.maxDrawdown)}</span></div><div class="history-item__meta"><span>保存时间：${formatDateTime(item.createdAt)}</span></div><div class="history-item__actions"><button class="history-action primary" data-action="open" data-id="${item.id}">查看结果</button><button class="history-action" data-action="load" data-id="${item.id}">加载参数</button><button class="history-action" data-action="delete" data-id="${item.id}">删除</button></div></article>`; }).join('');
}

function openHistoryResult(id) { const item = state.history.find((entry) => entry.id === id); if (!item?.result) { setFeedback('该历史记录内容不完整，无法打开。', 'error'); return; } state.lastResult = item.result; renderResult(item.result); setActivePage('result'); }

function loadHistoryConfig(id) {
  const item = state.history.find((entry) => entry.id === id); if (!item) return;
  state.selectedType = item.config.type; state.selectedMultiplier = item.config.multiplier; renderTypeButtons(); renderMultiplierButtons();
  el.securityCodeInput.value = item.config.code; el.basePriceInput.value = formatNumber(item.config.basePrice, 2); el.upPctInput.value = formatNumber(item.config.upPct, 1); el.downPctInput.value = formatNumber(item.config.downPct, 1); el.orderQtyInput.value = String(item.config.orderQty); el.startDateInput.value = item.config.startDate; el.endDateInput.value = item.config.endDate;
  state.selectedPeriod = null; renderPeriodButtons(); updateDateRangeText(); setActivePage('config');
  setFeedback('已加载历史参数，你可以直接再次回测或微调后执行。', 'success');
}

function deleteHistoryEntry(id) { const before = state.history.length; state.history = state.history.filter((item) => item.id !== id); if (state.history.length === before) return; persistHistory(); renderHistoryList(); setFeedback('该历史记录已删除。', 'success'); }

function setFeedback(message, level = 'info') {
  el.feedbackMessage.textContent = message;
  if (level === 'success') el.feedbackMessage.style.color = '#0f9f5c';
  else if (level === 'error') el.feedbackMessage.style.color = '#d83435';
  else if (level === 'warn') el.feedbackMessage.style.color = '#cf7a00';
  else el.feedbackMessage.style.color = '#6f7a8b';
}

async function fetchKline(code, type, startDate, endDate) {
  const beg = compactDate(startDate); const end = compactDate(endDate);
  const url = `/api/eastmoney/kline?code=${encodeURIComponent(code)}&type=${encodeURIComponent(type)}&beg=${beg}&end=${end}`;
  const response = await fetch(url); const payload = await response.json();
  if (!response.ok || !payload.ok) throw new Error(payload.message || '获取行情失败。');
  return payload;
}

function computeMaxDrawdown(values) { let peak = -Infinity; let maxDd = 0; values.forEach((value) => { if (value > peak) peak = value; const dd = peak > 0 ? (value - peak) / peak : 0; if (dd < maxDd) maxDd = dd; }); return Math.abs(maxDd); }
function computeVolatility(equityValues) { if (equityValues.length < 3) return 0; const returns = []; for (let i = 1; i < equityValues.length; i += 1) returns.push(equityValues[i] / equityValues[i - 1] - 1); const avg = returns.reduce((sum, item) => sum + item, 0) / returns.length; const variance = returns.reduce((sum, item) => sum + (item - avg) ** 2, 0) / Math.max(1, returns.length - 1); return Math.sqrt(variance); }
function signClass(value) { if (value > 0) return 'positive'; if (value < 0) return 'negative'; return 'neutral'; }
function normalizeCode(value) { const digits = String(value || '').replace(/\D/g, ''); return digits.length === 6 ? digits : ''; }
function formatNumber(value, digits = 2) { if (!Number.isFinite(Number(value))) return '--'; return Number(value).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits }); }
function compactNumber(value) { if (!Number.isFinite(value)) return '--'; const abs = Math.abs(value); if (abs >= 1e8) return `${formatNumber(value / 1e8, 2)}亿`; if (abs >= 1e4) return `${formatNumber(value / 1e4, 2)}万`; return formatNumber(value, 2); }
function formatPercent(value) { if (!Number.isFinite(value)) return '--'; const pct = value * 100; const prefix = pct > 0 ? '+' : ''; return `${prefix}${pct.toFixed(2)}%`; }
function formatCurrency(value) { if (!Number.isFinite(value)) return '--'; return `¥${formatNumber(value, 2)}`; }
function formatDateTime(iso) { const date = new Date(iso); if (Number.isNaN(date.getTime())) return '--'; return date.toLocaleString('zh-CN', { hour12: false }); }
function compactDate(isoDate) { return String(isoDate).replace(/-/g, ''); }
function todayISO() { const date = new Date(); const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0'); return `${y}-${m}-${d}`; }
function shiftDateISO(isoDate, offsetDays) { const date = new Date(`${isoDate}T00:00:00`); date.setDate(date.getDate() + offsetDays); const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0'); return `${y}-${m}-${d}`; }
function debounce(fn, wait = 120) { let timer = 0; return (...args) => { window.clearTimeout(timer); timer = window.setTimeout(() => fn(...args), wait); }; }
function round(value, digits = 2) { const n = 10 ** digits; return Math.round(Number(value) * n) / n; }

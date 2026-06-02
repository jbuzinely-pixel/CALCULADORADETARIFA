const state = {
  services: []
};

const STORAGE_SERVICES_KEY = 'calculadora_tarifa_services_v1';
const STORAGE_PACKAGE_KEY = 'calculadora_tarifa_package_v1';
const STORAGE_AUTH_KEY = 'calculadora_tarifa_auth_v1';

const accessConfig = {
  username: 'admin',
  password: '123456',
  sessionHours: 12
};

const defaultPackageConfig = {
  cabeloPct: 10,
  unhasValor: 15,
  maquiagemValor: 20
};

const defaultServices = [
  { nome: 'Alinhamento Capilar', categoria: 'Cabelo', valorAtual: 450, liquido: 450 },
  { nome: 'Aplicação de Coloração', categoria: 'Cabelo', valorAtual: 100, liquido: 100 },
  { nome: 'Baby Liss / Ondas / Cachos', categoria: 'Cabelo', valorAtual: 100, liquido: 100 },
  { nome: 'Coloração / Tonalização', categoria: 'Cabelo', valorAtual: 220, liquido: 220 },
  { nome: 'Coloração SEM AMÔNIA', categoria: 'Cabelo', valorAtual: 260, liquido: 260 },
  { nome: 'Corte Feminino', categoria: 'Cabelo', valorAtual: 240, liquido: 240 },
  { nome: 'Corte Infantil', categoria: 'Cabelo', valorAtual: 180, liquido: 180 },
  { nome: 'Decapagem / Descoloração', categoria: 'Cabelo', valorAtual: 280, liquido: 280 },
  { nome: 'Desmetalização Premium', categoria: 'Cabelo', valorAtual: 350, liquido: 350 }
];

const el = {
  pix: document.getElementById('pix'),
  debito: document.getElementById('debito'),
  cred4: document.getElementById('cred4'),
  highValueThreshold: document.getElementById('highValueThreshold'),
  lowValueCreditMode: document.getElementById('lowValueCreditMode'),
  highValueCreditMode: document.getElementById('highValueCreditMode'),
  rounding: document.getElementById('rounding'),
  refMode: document.getElementById('refMode'),
  margemMeta: document.getElementById('margemMeta'),
  bandeira: document.getElementById('bandeira'),
  cards: document.getElementById('cards'),
  csvFile: document.getElementById('csvFile'),
  reajuste: document.getElementById('reajuste'),
  applyReajuste: document.getElementById('applyReajuste'),
  ajusteTipo: document.getElementById('ajusteTipo'),
  ajusteValor: document.getElementById('ajusteValor'),
  applyAjusteValor: document.getElementById('applyAjusteValor'),
  applyPacoteSugerido: document.getElementById('applyPacoteSugerido'),
  togglePacoteConfig: document.getElementById('togglePacoteConfig'),
  pacoteConfig: document.getElementById('pacoteConfig'),
  pacoteCabeloPct: document.getElementById('pacoteCabeloPct'),
  pacoteUnhasValor: document.getElementById('pacoteUnhasValor'),
  pacoteMaquiagemValor: document.getElementById('pacoteMaquiagemValor'),
  savePacoteConfig: document.getElementById('savePacoteConfig'),
  resetAjustes: document.getElementById('resetAjustes'),
  exportCsv: document.getElementById('exportCsv'),
  uploadMsg: document.getElementById('uploadMsg'),
  servicesTableBody: document.querySelector('#servicesTable tbody'),
  priceAnuncio: document.getElementById('priceAnuncio'),
  priceBalcao: document.getElementById('priceBalcao'),
  loginForm: document.getElementById('loginForm'),
  loginUser: document.getElementById('loginUser'),
  loginPass: document.getElementById('loginPass'),
  loginError: document.getElementById('loginError')
};

let appBooted = false;

function setAuthLocked(locked) {
  document.body.classList.toggle('auth-locked', locked);
}

function readAuthSession() {
  try {
    const raw = localStorage.getItem(STORAGE_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function hasValidAuthSession() {
  const session = readAuthSession();
  return Boolean(session && session.expiresAt > Date.now());
}

function saveAuthSession() {
  const expiresAt = Date.now() + (accessConfig.sessionHours * 60 * 60 * 1000);
  localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify({ expiresAt }));
}

function clearAuthSession() {
  localStorage.removeItem(STORAGE_AUTH_KEY);
}

function bootApp() {
  if (appBooted) return;
  loadPersistedServices();
  loadPackageConfig();
  update();
  appBooted = true;
}

function initAccessGate() {
  if (!el.loginForm) {
    bootApp();
    return;
  }

  if (hasValidAuthSession()) {
    setAuthLocked(false);
    bootApp();
  } else {
    setAuthLocked(true);
  }

  el.loginForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const user = String(el.loginUser ? el.loginUser.value : '').trim();
    const pass = String(el.loginPass ? el.loginPass.value : '');

    if (user === accessConfig.username && pass === accessConfig.password) {
      saveAuthSession();
      setAuthLocked(false);
      if (el.loginError) el.loginError.textContent = '';
      if (el.loginPass) el.loginPass.value = '';
      bootApp();
      return;
    }

    clearAuthSession();
    if (el.loginError) el.loginError.textContent = 'Usuário ou senha inválidos.';
  });
}

function toNum(v) {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function moneyToNum(v) {
  const txt = String(v ?? '')
    .replace(/R\$/gi, '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const n = Number(txt);
  return Number.isFinite(n) ? n : 0;
}

function brl(v) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(v || 0);
}

function pct(v) {
  return `${(v || 0).toFixed(2)}%`;
}

function setUploadMsg(message, tone = 'default') {
  el.uploadMsg.textContent = message;
  el.uploadMsg.className = 'hint';
  if (tone === 'profit') el.uploadMsg.classList.add('hint-profit');
  if (tone === 'warning') el.uploadMsg.classList.add('hint-warning');
  if (tone === 'loss') el.uploadMsg.classList.add('hint-loss');
}

function classifyDelta(delta) {
  if (delta < -0.5) return 'loss';
  if (Math.abs(delta) <= 0.5) return 'warning';
  return 'profit';
}

function resultLabelByTone(tone) {
  if (tone === 'profit') return 'LUCRO';
  if (tone === 'warning') return 'ATENÇÃO';
  return 'PREJUÍZO';
}

function roundByMode(value, mode) {
  if (mode === 'int') return Math.ceil(value);
  if (mode === '5') return Math.ceil(value / 5) * 5;
  if (mode === '10') return Math.ceil(value / 10) * 10;

  const target = mode === '90' ? 0.9 : 0.99;
  const integer = Math.floor(value);
  const candidate = integer + target;
  if (candidate >= value) return Number(candidate.toFixed(2));
  return Number((integer + 1 + target).toFixed(2));
}

function autoRoundCommercial(value) {
  const modes = ['90', '99', 'int', '5', '10'];
  const candidates = modes
    .map((mode) => ({ mode, rounded: roundByMode(value, mode) }))
    .filter((x) => x.rounded >= value);

  if (!candidates.length) return value;

  candidates.sort((a, b) => {
    if (a.rounded !== b.rounded) return a.rounded - b.rounded;
    return modes.indexOf(a.mode) - modes.indexOf(b.mode);
  });

  return Number(candidates[0].rounded.toFixed(2));
}

function roundCommercial(value) {
  const mode = el.rounding.value;
  if (mode === 'none') return Number(value.toFixed(2));
  if (mode === 'auto') return autoRoundCommercial(value);
  return roundByMode(value, mode);
}

function calcMode(liquidTarget, feePercent, marginPercent) {
  const fee = Math.max(0, feePercent) / 100;
  const margin = Math.max(0, marginPercent) / 100;
  const denominator = 1 - fee - margin;

  if (denominator <= 0) {
    return {
      gross: 0,
      feeValue: 0,
      net: 0,
      profit: 0,
      valid: false
    };
  }

  const raw = liquidTarget / denominator;
  const gross = roundCommercial(raw);
  const feeValue = gross * fee;
  const net = gross - feeValue;
  const profit = net - liquidTarget;

  return {
    gross,
    feeValue,
    net,
    profit,
    valid: true
  };
}

function modeByName(data, mode) {
  if (mode === 'Pix') return data.pix;
  if (mode === 'Débito') return data.debito;
  return data.c4;
}

function getCreditFeeByMode(feeC4, mode) {
  if (mode === '1x') return feeC4 * 0.45;
  if (mode === '2x') return feeC4 * 0.65;
  if (mode === '3x') return feeC4 * 0.82;
  return feeC4;
}

function compute(liquidoBase) {
  const liquidTarget = Math.max(0, liquidoBase);
  const margem = Math.max(0, toNum(el.margemMeta.value));
  const feeAdj = toNum(el.bandeira.value);
  const highValueThreshold = Math.max(0, toNum(el.highValueThreshold ? el.highValueThreshold.value : 100));
  const lowValueCreditMode = el.lowValueCreditMode ? el.lowValueCreditMode.value : '4x';
  const highValueCreditMode = el.highValueCreditMode ? el.highValueCreditMode.value : '4x';

  const feePix = toNum(el.pix.value) + feeAdj;
  const feeDeb = toNum(el.debito.value) + feeAdj;
  const feeC4 = toNum(el.cred4.value) + feeAdj;
  const isAboveThreshold = liquidTarget > highValueThreshold;
  const appliedCreditMode = isAboveThreshold ? highValueCreditMode : lowValueCreditMode;
  const feeCreditApplied = getCreditFeeByMode(feeC4, appliedCreditMode);

  const modes = {
    pix: calcMode(liquidTarget, feePix, margem),
    debito: calcMode(liquidTarget, feeDeb, margem),
    c4: calcMode(liquidTarget, feeCreditApplied, margem)
  };

  const refMode = el.refMode.value;
  const ref = modeByName(modes, refMode);

  const refFeePct = refMode === 'Pix'
    ? feePix
    : refMode === 'Débito'
      ? feeDeb
      : feeCreditApplied;

  const deltaRef = ref.net - liquidTarget;
  const statusRef = !ref.valid ? 'INVIÁVEL' : deltaRef < -0.01 ? 'PREJUÍZO' : deltaRef > 0.01 ? 'LUCRO' : 'EMPATE';
  const feePct = ref.gross > 0 ? (ref.feeValue / ref.gross) * 100 : 0;
  const liquidPct = ref.gross > 0 ? (ref.net / ref.gross) * 100 : 0;

  return {
    liquidTarget,
    margem,
    pix: modes.pix.gross,
    debito: modes.debito.gross,
    c4: modes.c4.gross,
    p4: modes.c4.gross / 4,
    refMode,
    refTotal: ref.gross,
    feeValue: ref.feeValue,
    liquidoEstimadoRef: ref.net,
    profitRef: ref.profit,
    feePct,
    liquidPct,
    deltaRef,
    statusRef,
    refFeePct,
    appliedCreditMode,
    feeCreditApplied,
    highValueThreshold,
    valueBand: isAboveThreshold ? 'ACIMA DO LIMITE' : 'ABAIXO/IGUAL AO LIMITE',
    valid: ref.valid,
    priceAnuncio: roundByMode(ref.gross * 1.02, '99'),
    priceBalcao: roundCommercial(ref.gross)
  };
}

function card(label, value, legend) {
  return `<article class="metric"><div class="k">${label}</div><div class="v">${value}</div><div class="legend">${legend || ''}</div></article>`;
}

function renderCards(result) {
  el.cards.innerHTML = [
    card('Cobrar no Pix', brl(result.pix), 'Preço final para pagamento via Pix'),
    card('Cobrar no Débito', brl(result.debito), 'Preço final para pagamento no débito'),
    card('Cobrar no Crédito', brl(result.c4), `Faixa: ${result.valueBand} | Taxa aplicada: ${result.appliedCreditMode} (${pct(result.feeCreditApplied)}) | Parcela sugerida (4x): ${brl(result.p4)}`),
    card('Líquido referência', brl(result.liquidTarget), 'Média dos valores de projeto da planilha'),
    card('Taxa da maquininha (ref.)', `${brl(result.feeValue)} (${pct(result.feePct)})`, `Taxa usada na referência: ${pct(result.refFeePct)}`),
    card('Lucro estimado (ref.)', brl(result.profitRef), 'Valor acima do líquido desejado'),
    card('Margem estimada', pct(result.margem), 'Meta de margem aplicada no cálculo'),
    card('Resultado estimado', `${result.statusRef} (${brl(result.deltaRef)})`, `Sobrou líquido na referência: ${brl(result.liquidoEstimadoRef)}`)
  ].join('');

  el.priceAnuncio.textContent = brl(result.priceAnuncio);
  el.priceBalcao.textContent = brl(result.priceBalcao);
}

function normalizeHeader(h) {
  return String(h || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function mapColumns(headers) {
  const normalized = headers.map(normalizeHeader);
  const find = (aliases, fallback) => {
    const i = normalized.findIndex((h) => aliases.includes(h));
    return i >= 0 ? i : fallback;
  };

  return {
    name: find(['nome', 'servico', 'servico nome'], 0),
    value: find(['preco padrao', 'preco', 'valor', 'liquido', 'preco promocional'], 1),
    category: find(['categoria', 'categoria padrao', 'grupo'], -1)
  };
}

function toServices(headers, rows) {
  const cols = mapColumns(headers);
  return rows
    .filter((row) => Array.isArray(row) && row.some((x) => String(x || '').trim() !== ''))
    .map((row) => {
      const nome = String(row[cols.name] || '').trim();
      const valorAtual = moneyToNum(row[cols.value]);
      const categoria = cols.category >= 0 ? String(row[cols.category] || '').trim() : '';
      return {
        nome: nome || 'Serviço',
        categoria,
        valorAtual,
        liquido: valorAtual
      };
    })
    .filter((x) => x.nome && x.liquido > 0);
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return [];
  const sep = lines[0].includes(';') ? ';' : ',';

  const parseLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());

    return out.map((c) => c.replace(/^"|"$/g, '').trim());
  };

  const rows = lines.map(parseLine);
  const headers = rows[0] || [];
  return toServices(headers, rows.slice(1));
}

function parseXlsx(file) {
  if (!window.XLSX) return Promise.resolve([]);
  return file.arrayBuffer().then((buffer) => {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
    if (!matrix.length) return [];
    return toServices(matrix[0], matrix.slice(1));
  });
}

function persistServices() {
  try {
    localStorage.setItem(STORAGE_SERVICES_KEY, JSON.stringify(state.services));
  } catch {
    // Ignore storage errors (private mode/quota)
  }
}

function loadPersistedServices() {
  try {
    const raw = localStorage.getItem(STORAGE_SERVICES_KEY);
    if (!raw) {
      state.services = defaultServices.map((s) => ({ ...s }));
      persistServices();
      return;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) {
      state.services = defaultServices.map((s) => ({ ...s }));
      persistServices();
      return;
    }

    state.services = parsed
      .map((s) => ({
        nome: String(s.nome || '').trim(),
        categoria: String(s.categoria || '').trim(),
        valorAtual: Math.max(0, toNum(s.valorAtual)),
        liquido: Math.max(0, toNum(s.liquido))
      }))
      .filter((s) => s.nome && s.liquido > 0);
  } catch {
    state.services = [];
  }
}

function getPackageConfig() {
  return {
    cabeloPct: Math.max(0, toNum(el.pacoteCabeloPct ? el.pacoteCabeloPct.value : defaultPackageConfig.cabeloPct)),
    unhasValor: Math.max(0, toNum(el.pacoteUnhasValor ? el.pacoteUnhasValor.value : defaultPackageConfig.unhasValor)),
    maquiagemValor: Math.max(0, toNum(el.pacoteMaquiagemValor ? el.pacoteMaquiagemValor.value : defaultPackageConfig.maquiagemValor))
  };
}

function persistPackageConfig() {
  try {
    localStorage.setItem(STORAGE_PACKAGE_KEY, JSON.stringify(getPackageConfig()));
  } catch {
    // Ignore storage errors
  }
}

function loadPackageConfig() {
  const applyConfig = (cfg) => {
    if (el.pacoteCabeloPct) el.pacoteCabeloPct.value = String(cfg.cabeloPct);
    if (el.pacoteUnhasValor) el.pacoteUnhasValor.value = String(cfg.unhasValor);
    if (el.pacoteMaquiagemValor) el.pacoteMaquiagemValor.value = String(cfg.maquiagemValor);
  };

  try {
    const raw = localStorage.getItem(STORAGE_PACKAGE_KEY);
    if (!raw) {
      applyConfig(defaultPackageConfig);
      return;
    }

    const parsed = JSON.parse(raw);
    applyConfig({
      cabeloPct: Math.max(0, toNum(parsed.cabeloPct)),
      unhasValor: Math.max(0, toNum(parsed.unhasValor)),
      maquiagemValor: Math.max(0, toNum(parsed.maquiagemValor))
    });
  } catch {
    applyConfig(defaultPackageConfig);
  }
}

function renderTable() {
  const rows = state.services
    .map((s, index) => ({ ...s, index, calc: compute(s.liquido) }))
    .map((s) => `
      <tr>
        <td>${s.nome}</td>
        <td>${brl(s.valorAtual)}</td>
        <td>
          <input
            class="row-value-input"
            type="number"
            step="0.01"
            min="0"
            data-service-index="${s.index}"
            value="${s.liquido.toFixed(2)}"
          >
        </td>
        <td class="adjusted-col ${Math.abs(s.liquido - s.valorAtual) > 0.009 ? 'adjusted-changed' : ''}">${brl(s.calc.refTotal)}</td>
        <td>${brl(s.calc.feeValue)}</td>
        <td>${brl(s.calc.liquidoEstimadoRef)}</td>
        <td>${brl(s.calc.liquidTarget)}</td>
        <td>${brl(s.calc.pix)}</td>
        <td>${brl(s.calc.debito)}</td>
        <td>${brl(s.calc.c4)}</td>
        <td>${brl(s.calc.p4)}</td>
        <td>${pct(s.calc.liquidPct)}</td>
        <td>${pct(s.calc.feePct)}</td>
        <td>${brl(s.calc.feeValue)}</td>
        <td>
          <span class="result-badge result-${classifyDelta(s.calc.deltaRef)}">
            ${resultLabelByTone(classifyDelta(s.calc.deltaRef))} (${brl(s.calc.deltaRef)})
          </span>
        </td>
      </tr>`)
    .join('');

  el.servicesTableBody.innerHTML = rows || '<tr><td colspan="15">Importe um CSV/XLSX para ver a tabela automática.</td></tr>';
}

function exportCsv() {
  if (!state.services.length) return;
  const header = 'Servico;Valor atual;Valor projeto;Valor ajustado projeto;Taxa cobrada (ref);Sobrou liquido (ref);Liquido protegido;Pix;Debito;Credito 4x;Parcela 4x;Liquido ref (%);Taxa ref (%);Valor maquininha (R$);Resultado ref';
  const body = state.services
    .map((s) => ({ ...s, calc: compute(s.liquido) }))
    .map((s) => [
      s.nome,
      s.valorAtual.toFixed(2),
      s.liquido.toFixed(2),
      s.calc.refTotal.toFixed(2),
      s.calc.feeValue.toFixed(2),
      s.calc.liquidoEstimadoRef.toFixed(2),
      s.calc.liquidTarget.toFixed(2),
      s.calc.pix.toFixed(2),
      s.calc.debito.toFixed(2),
      s.calc.c4.toFixed(2),
      s.calc.p4.toFixed(2),
      s.calc.liquidPct.toFixed(2),
      s.calc.feePct.toFixed(2),
      s.calc.feeValue.toFixed(2),
      `${s.calc.statusRef} (${s.calc.deltaRef.toFixed(2)})`
    ].join(';')).join('\n');

  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tabela-tarifas-pratica-2026.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function applyReajuste() {
  const r = Math.max(0, toNum(el.reajuste.value));
  const factor = 1 + r / 100;
  state.services = state.services.map((s) => ({
    ...s,
    liquido: Number((s.liquido * factor).toFixed(2))
  }));
  persistServices();
  setUploadMsg(`Reajuste de ${r.toFixed(2)}% aplicado em ${state.services.length} serviços.`, 'warning');
  update();
}

function applyAjusteValor() {
  const type = el.ajusteTipo.value;
  const value = toNum(el.ajusteValor.value);

  if (!state.services.length) {
    el.uploadMsg.textContent = 'Importe os serviços antes de aplicar ajuste.';
    return;
  }

  state.services = state.services.map((s) => {
    const novo = type === 'percent'
      ? s.liquido * (1 + value / 100)
      : s.liquido + value;
    return {
      ...s,
      liquido: Number(Math.max(0, novo).toFixed(2))
    };
  });

  const summary = state.services.reduce((acc, s) => {
    const delta = compute(s.liquido).deltaRef;
    const tone = classifyDelta(delta);
    if (tone === 'profit') acc.profit += 1;
    else if (tone === 'loss') acc.loss += 1;
    else acc.warning += 1;
    return acc;
  }, { profit: 0, warning: 0, loss: 0 });

  const tone = summary.loss > 0 ? 'loss' : summary.warning > 0 ? 'warning' : 'profit';

  const actionText = type === 'percent'
    ? `Ajuste de ${value.toFixed(2)}%`
    : `Acréscimo de ${brl(value)}`;

  setUploadMsg(
    `${actionText} aplicado em ${state.services.length} serviços. Resultado: ${summary.profit} lucro, ${summary.warning} no limite, ${summary.loss} prejuízo.`,
    tone
  );
  persistServices();
  update();
}

function classifyService(service) {
  const cat = normalizeHeader(service.categoria || '');
  const name = normalizeHeader(service.nome || '');

  if (cat.includes('cabelo')) return 'cabelo';
  if (cat.includes('mao') || cat.includes('pe') || cat.includes('unha')) return 'unhas';
  if (cat.includes('maquiagem') || cat.includes('sobrancelha')) return 'maquiagem';

  if (name.includes('corte') || name.includes('escova') || name.includes('mecha') || name.includes('progressiva') || name.includes('hidrata')) return 'cabelo';
  if (name.includes('manicure') || name.includes('pedicure') || name.includes('esmalt') || name.includes('alongamento') || name.includes('gel')) return 'unhas';
  if (name.includes('maquiagem') || name.includes('sobrancelha') || name.includes('depilacao') || name.includes('buco')) return 'maquiagem';

  return 'outros';
}

function applyPacoteSugerido() {
  if (!state.services.length) {
    el.uploadMsg.textContent = 'Importe os serviços antes de aplicar o pacote sugerido.';
    return;
  }

  const cfg = getPackageConfig();

  let qtdCabelo = 0;
  let qtdUnhas = 0;
  let qtdMaquiagem = 0;

  state.services = state.services.map((s) => {
    const grupo = classifyService(s);
    const base = s.valorAtual > 0 ? s.valorAtual : s.liquido;
    let novo = base;

    if (grupo === 'cabelo') {
      novo = base * (1 + cfg.cabeloPct / 100);
      qtdCabelo += 1;
    } else if (grupo === 'unhas') {
      novo = base + cfg.unhasValor;
      qtdUnhas += 1;
    } else if (grupo === 'maquiagem') {
      novo = base + cfg.maquiagemValor;
      qtdMaquiagem += 1;
    }

    return {
      ...s,
      liquido: Number(Math.max(0, novo).toFixed(2))
    };
  });

  persistPackageConfig();
  persistServices();
  setUploadMsg(`Pacote sugerido aplicado: Cabelo +${cfg.cabeloPct.toFixed(2)}% (${qtdCabelo}), Unhas +${brl(cfg.unhasValor)} (${qtdUnhas}), Maquiagem/Sobrancelha +${brl(cfg.maquiagemValor)} (${qtdMaquiagem}).`, 'warning');
  update();
}

function resetAjustes() {
  state.services = state.services.map((s) => ({
    ...s,
    liquido: Number(s.valorAtual.toFixed(2))
  }));
  persistServices();
  setUploadMsg('Valores voltaram ao preço atual importado.', 'warning');
  update();
}

function resetAfterImport() {
  el.refMode.value = 'Crédito 4x';
}

function getReferenceLiquidFromServices() {
  if (!state.services.length) return 0;
  const total = state.services.reduce((sum, s) => sum + Math.max(0, toNum(s.liquido)), 0);
  return total / state.services.length;
}

async function importFile(file) {
  const name = String(file.name || '').toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    return parseXlsx(file);
  }

  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const looksBroken = utf8.includes('\uFFFD') || utf8.includes('Ã') || utf8.includes('�');
  const text = looksBroken
    ? new TextDecoder('iso-8859-1', { fatal: false }).decode(buffer)
    : utf8;

  return parseCsv(text);
}

function update() {
  const result = compute(getReferenceLiquidFromServices());
  renderCards(result);
  renderTable();
}

[
  el.pix,
  el.debito,
  el.cred4,
  el.highValueThreshold,
  el.lowValueCreditMode,
  el.highValueCreditMode,
  el.rounding,
  el.refMode,
  el.margemMeta,
  el.bandeira
].forEach((x) => x.addEventListener('input', update));

el.csvFile.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  state.services = await importFile(file);
  resetAfterImport();
  persistServices();
  setUploadMsg(`${state.services.length} serviços importados com sucesso.`, 'profit');
  update();
});

el.servicesTableBody.addEventListener('input', (e) => {
  const target = e.target;
  if (!target || !target.matches('[data-service-index]')) return;

  const idx = Number(target.getAttribute('data-service-index'));
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.services.length) return;

  state.services[idx].liquido = Math.max(0, toNum(target.value));
  persistServices();

  // Atualiza apenas os cards/resumo para não perder o foco do input durante a digitação.
  const result = compute(getReferenceLiquidFromServices());
  renderCards(result);
});

el.servicesTableBody.addEventListener('change', (e) => {
  const target = e.target;
  if (!target || !target.matches('[data-service-index]')) return;

  const idx = Number(target.getAttribute('data-service-index'));
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.services.length) return;

  state.services[idx].liquido = Number(Math.max(0, toNum(target.value)).toFixed(2));
  persistServices();
  update();
});

el.applyReajuste.addEventListener('click', applyReajuste);
el.applyAjusteValor.addEventListener('click', applyAjusteValor);
if (el.applyPacoteSugerido) {
  el.applyPacoteSugerido.addEventListener('click', applyPacoteSugerido);
}
if (el.togglePacoteConfig && el.pacoteConfig) {
  el.togglePacoteConfig.addEventListener('click', () => {
    el.pacoteConfig.classList.toggle('hidden');
  });
}
if (el.savePacoteConfig) {
  el.savePacoteConfig.addEventListener('click', () => {
    persistPackageConfig();
    setUploadMsg('Configuração do pacote sugerido salva.', 'profit');
  });
}
el.resetAjustes.addEventListener('click', resetAjustes);
el.exportCsv.addEventListener('click', exportCsv);

initAccessGate();

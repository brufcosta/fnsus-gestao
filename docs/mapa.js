// =====================================================================
// Mapa do Brasil (SVG) — estados coloridos por situação e marcadores
// Usa MAPA_BR (mapa-dados.js). Cada estado/marcador tem data-tip.
// =====================================================================
const Mapa = (() => {
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = MAPA_BR;
  // Situação dos eventos (mesma classificação e cores do Panorama Situacional)
  const STATUS = [
    ['em_missao', 'Em missão', '#0b1f52', '#fff'],
    ['em_preparacao', 'Em preparação', '#1d4596', '#fff'],
    ['potencial_missao', 'Potencial missão', '#3b6fd1', '#fff'],
    ['acompanhamento', 'Acompanhamento', '#91b8ee', '#0b1f52'],
    ['sinal', 'Sinal', '#d8cdf2', '#3b2a6b'],
    ['normalidade', 'Normalidade', '#dceafb', '#0b1f52'],
    ['sem_informacao', 'Sem informação', '#e3e7ed', '#33415c'],
  ];
  const ST = Object.fromEntries(STATUS.map(([k, n, cor, tx], i) => [k, { nome: n, cor, tx, ordem: i }]));
  const proj = (lat, lon) => [(lon - M.lon0) * M.c * M.k, (M.lat0 - lat) * M.k];

  // estados: { UF: { cor, texto?, dica?, href? } }; marcadores: [{ lat, lon, rotulo, cor, dica, href, destaque }]
  function svg({ estados = {}, marcadores = [], rotulos = true, classe = '' } = {}) {
    const ufs = Object.entries(M.estados);
    const corpo = ufs.map(([uf, s]) => {
      const x = estados[uf] || {};
      const fill = x.cor || ST.sem_informacao.cor;
      const p = `<path d="${s.d}" fill="${fill}" data-uf="${uf}" data-tip="${e(x.dica || s.n)}"></path>`;
      return x.href ? `<a href="${e(x.href)}" class="m-uf">${p}</a>` : `<g class="m-uf">${p}</g>`;
    }).join('');
    const rot = rotulos ? ufs.map(([uf, s]) => {
      const x = estados[uf] || {};
      return `<text x="${s.x}" y="${s.y}" class="m-rot" fill="${x.texto || '#33415c'}">${uf}</text>`;
    }).join('') : '';
    const mk = marcadores.map((m) => {
      const [x, y] = proj(m.lat, m.lon);
      const alvo = `<g class="m-mk ${m.destaque ? 'ativo' : ''}" data-tip="${e(m.dica || m.rotulo)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
        <circle r="13" class="m-halo"></circle><circle r="7.5" fill="${m.cor || '#0f7e86'}" stroke="#fff" stroke-width="2.5"></circle>
        ${m.rotulo ? `<text x="${x > M.w - 70 ? -11 : 11}" y="-9" class="m-mk-rot" text-anchor="${x > M.w - 70 ? 'end' : 'start'}">${e(m.rotulo)}</text>` : ''}</g>`;
      return m.href ? `<a href="${e(m.href)}">${alvo}</a>` : alvo;
    }).join('');
    return `<svg class="mapa-br ${classe}" viewBox="-6 -6 ${M.w + 12} ${M.h + 12}" role="img" aria-label="Mapa do Brasil por estado">
      <g class="m-estados">${corpo}</g><g class="m-rotulos">${rot}</g><g class="m-marcadores">${mk}</g></svg>`;
  }

  // Situação mais grave por UF a partir de uma lista de eventos ativos
  function situacaoPorUF(eventos) {
    const r = {};
    eventos.forEach((ev) => {
      const s = ST[ev.status]; if (!s) return;
      const atual = r[ev.uf];
      if (!atual || s.ordem < ST[atual.status].ordem) r[ev.uf] = { status: ev.status, eventos: [] };
    });
    eventos.forEach((ev) => r[ev.uf] && r[ev.uf].eventos.push(ev));
    return r;
  }
  function estadosPorSituacao(eventos, href) {
    const por = situacaoPorUF(eventos), o = {};
    Object.entries(por).forEach(([uf, x]) => {
      const s = ST[x.status];
      o[uf] = { cor: s.cor, texto: s.tx, href: href ? href(uf) : null,
        dica: `${M.estados[uf]?.n || uf} — ${s.nome}: ` + x.eventos.map((ev) => `${ev.local} (${ev.tipo_evento || 'evento'}, ${ST[ev.status].nome.toLowerCase()})`).join('; ') };
    });
    return o;
  }
  const legenda = () => `<div class="g-legenda m-leg">${STATUS.map(([, n, cor]) => `<span><i style="background:${cor}"></i>${n}</span>`).join('')}</div>`;
  // Tom de cada etapa para a etiqueta suave (o mapa continua com as cores cheias)
  const TOM = { em_missao: '#0b1f52', em_preparacao: '#c27a1a', potencial_missao: '#1a56b8', acompanhamento: '#4f8fe0', sinal: '#7a5cc9', normalidade: '#3e9e66', sem_informacao: '#8a96a8' };
  const etiqueta = (st) => { const s = ST[st] || ST.sem_informacao; return `<span class="m-etq" style="--c:${TOM[st] || '#8a96a8'};background:${s.cor};color:${s.tx}">${e(s.nome)}</span>`; };
  const nomeUF = (uf) => M.estados[uf]?.n || uf;
  return { svg, STATUS, ST, proj, situacaoPorUF, estadosPorSituacao, legenda, etiqueta, nomeUF, UFS: Object.keys(M.estados).sort() };
})();

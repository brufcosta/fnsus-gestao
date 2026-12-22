// =====================================================================
// Eventos — ciclo único: Sinal → Acompanhamento → (Resumo executivo) →
// Potencial missão → Preparação → Missão → Encerrado
// Categorias: desastre, desassistência e epidemiológico. Tipologias e
// critérios vêm do banco (editáveis em "Fontes e critérios"). O nível
// (I a V, Portaria MIDR nº 2.458/2026) é calculado aqui para mostrar na
// hora e recalculado no banco com as mesmas regras ao salvar.
// =====================================================================

const EV = (() => {
  const CATS = { desastre: 'Desastre', desassistencia: 'Desassistência', epidemiologico: 'Epidemiológico' };
  const CONF = { rumor: 'Rumor (não verificado)', nao_confirmado: 'Informação não confirmada', confirmado: 'Confirmado por fonte oficial' };
  const CONF_CURTO = { rumor: 'Rumor', nao_confirmado: 'Não confirmado', confirmado: 'Confirmado' };
  const FONTES = ['Defesa Civil estadual', 'Defesa Civil municipal', 'Secretaria Estadual de Saúde', 'Secretaria Municipal de Saúde', 'CIEVS',
    'Alertas de monitoramento (INMET, CEMADEN…)', 'Imprensa', 'Redes sociais / rumor', 'Contato local da base', 'Ministério da Saúde (outras áreas)', 'Outra'];
  const ETAPAS = [['sinal', 'Sinal'], ['acompanhamento', 'Acompanhamento'], ['potencial_missao', 'Potencial missão'], ['em_preparacao', 'Em preparação'], ['em_missao', 'Em missão']];
  const NIVEIS = [
    [1, 'I – Baixo', '#2e9e4f', '#fff', 'Monitoramento: possibilidade de evento adverso, sem indicação de risco iminente de desastre.',
      'emitido para situações de monitoramento, quando houver possibilidade de ocorrência de evento adverso, sem indicação de risco iminente de desastre ou de impactos relevantes à proteção da população, destinando-se à informação e ao acompanhamento da evolução das condições observadas ou previstas'],
    [2, 'II – Moderado', '#f2c12e', '#2b2100', 'Possível evolução para risco, com impactos localizados. Aumentar a atenção e adotar medidas preventivas.',
      'emitido quando houver possibilidade de evolução para situação de risco de desastre, com potencial de causar impactos localizados, pontuais ou restritos a áreas, grupos ou atividades mais vulneráveis, recomendando-se o aumento da atenção, a adoção de medidas preventivas e o acompanhamento das orientações dos órgãos competentes'],
    [3, 'III – Alto', '#f0832a', '#fff', 'Risco relevante (danos, interrupção de serviços essenciais). Preparação antecipada.',
      'emitido quando houver risco relevante de desastre, com possibilidade de impactos à proteção da população, danos materiais, interrupção de serviços essenciais ou agravamento das condições nas áreas expostas, recomendando-se a preparação antecipada da população e dos órgãos de proteção e defesa civil para eventual adoção de medidas de autoproteção, evacuação ou abrigamento'],
    [4, 'IV – Severo', '#d62f2f', '#fff', 'Risco com impacto à população. Preparação para evacuação, abrigamento ou autoproteção.',
      'emitido para riscos de desastres com potencial de causar impactos à proteção da população, com, no máximo, duas horas de antecedência, tendo o caráter de preparação para evacuação, abrigamento, ou contendo ações de autoproteção expressas a serem executadas'],
    [5, 'V – Extremo', '#6b1d5e', '#fff', 'Risco iminente com impacto significativo. Ações imediatas.',
      'emitido em situações de riscos de desastres iminentes, com potencial para causar impactos significativos à proteção da população, sendo restrito à necessidade de ações imediatas de evacuação de áreas de risco ou de abrigamento em local seguro'],
  ];
  const SEM = [null, 'Não classificado', '#c9d1dc', '#33415c', 'Faltam tipologia ou critérios para calcular o nível.'];
  const ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
  const info = (n) => (n == null ? SEM : NIVEIS.find((x) => x[0] === n) || SEM);
  const etq = (n, curto) => { const [, nome, cor, tx] = info(n); return `<span class="al-etq" style="background:${cor};color:${tx}">${esc(curto && n ? 'Nível ' + ROM[n] : nome)}</span>`; };
  const catEtq = (cs) => (cs || []).map((c) => `<span class="ev-cat ev-cat-${c}">${esc(CATS[c] || c)}</span>`).join(' ');
  const confEtq = (c) => (c ? `<span class="ev-conf ev-conf-${c}">${esc(CONF_CURTO[c])}</span>` : '');
  const etapaNome = (ev) => (!ev.ativo ? 'Encerrado' : Mapa.ST[ev.status]?.nome || ev.status);
  const etapaEtq = (ev) => (ev.ativo ? Mapa.etiqueta(ev.status) : '<span class="m-etq" style="background:#eef1f5;color:#5b6b82">Encerrado</span>');

  let cache = null;
  async function carregar(forcar) {
    if (!cache || forcar) { const [tips, crit] = await Promise.all([D.tipologias(), D.criterios()]); cache = { tips, crit }; }
    return cache;
  }
  const categoriasDe = (tipNomes, tips) => [...new Set(tips.filter((t) => tipNomes.includes(t.nome)).map((t) => t.categoria))];
  const aplicaveis = (tipNomes, tips, crit) => {
    const cats = categoriasDe(tipNomes, tips);
    if (!tipNomes.length) return [];
    return crit.filter((k) => k.ativo && (!k.categorias.length || k.categorias.some((c) => cats.includes(c))) && (!k.tipologias.length || k.tipologias.some((t) => tipNomes.includes(t))));
  };
  const pontosDe = (k, v) => {
    if (v == null || String(v).trim() === '') return null;
    if (k.tipo === 'numero') {
      const n = Number(String(v).replace(',', '.')); if (isNaN(n)) return null;
      const f = [...k.opcoes].sort((a, b) => b.de - a.de).find((x) => x.de <= n);
      return f ? { p: f.p, r: f.r } : null;
    }
    const o = k.opcoes.find((x) => x.r === v);
    return o ? { p: o.p, r: o.r, pend: o.pend } : null;
  };
  // Mesmas regras do banco (atualizacao-05.sql)
  function calcular(tipNomes, respostas, { tips, crit }, confiab) {
    const ks = aplicaveis(tipNomes, tips, crit);
    let pts = 0, extremo = false; const falta = [], pend = [];
    if (!tipNomes.length) pend.push('Classificar o evento: escolha a tipologia e responda aos critérios');
    ks.forEach((k) => {
      const r = pontosDe(k, respostas[k.codigo]);
      if (r?.pend) pend.push(r.pend);
      if (!r) { if (k.obrigatorio) falta.push(k.nome); else if (k.confirma_extremo) pend.push('Confirmar: ' + k.nome); }
      else { pts = Math.max(pts, r.p); if (k.confirma_extremo && r.p >= 3) extremo = true; }
    });
    if (falta.length) pend.unshift('Responder: ' + falta.join('; '));
    if (confiab === 'rumor') pend.push('Verificar o rumor com fonte oficial');
    const nivel = !tipNomes.length || falta.length ? null : pts >= 4 ? (extremo ? 5 : 4) : pts >= 3 ? 3 : pts >= 2 ? 2 : 1;
    return { nivel, pts, pend, ks, semExtremo: nivel === 4 };
  }
  const prazoTxt = (ev) => {
    if (!ev.resumo_solicitado_em) return '';
    const p = new Date(ev.resumo_prazo), atrasado = ev.resumo_pendente && p < new Date();
    return { atrasado, txt: `prazo ${p.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` };
  };
  const resumoEtq = (ev) => {
    if (ev.resumo_pendente) { const p = prazoTxt(ev); return `<span class="ev-res ${p.atrasado ? 'atrasado' : 'pendente'}">${p.atrasado ? 'Resumo atrasado' : 'Resumo pendente'}</span>`; }
    return ev.resumos > 0 ? `<span class="ev-res ok">Resumo enviado</span>` : '';
  };
  return { CATS, CONF, FONTES, ETAPAS, NIVEIS, SEM, ROM, info, etq, catEtq, confEtq, etapaNome, etapaEtq, carregar, aplicaveis, pontosDe, calcular, prazoTxt, resumoEtq, categoriasDe,
    limparCache: () => { cache = null; } };
})();

const podeEditarEvento = (ev) => podeMissoes() || S.me.unidade_id === ev.unidade_id;
function estadosNivel(lista, hrefFn) {
  const por = {};
  lista.forEach((e) => (por[e.uf] ||= []).push(e));
  const est = {};
  Object.entries(por).forEach(([uf, l]) => {
    const n = l.reduce((m, e) => Math.max(m, e.nivel || 0), 0) || null;
    const [, nome, cor, tx] = EV.info(n);
    est[uf] = { cor, texto: tx, href: hrefFn ? hrefFn(uf) : undefined,
      dica: `${Mapa.nomeUF(uf)} — ${nome}: ` + l.map((e) => `${e.local} (${(e.tipologias.length ? e.tipologias.join(', ') : e.tipo_evento) || 'evento'}, ${EV.info(e.nivel)[1]})`).join(' · ') };
  });
  return est;
}
const legendaNivel = () => `<div class="g-legenda m-leg">${EV.NIVEIS.map(([, n, cor]) => `<span><i style="background:${cor}"></i>${n}</span>`).join('')}
  <span><i style="background:${EV.SEM[2]}"></i>Não classificado</span><span><i style="background:#e3e7ed"></i>Sem evento</span></div>`;

// Tabela compacta de eventos (usada na lista, nas bases e no relatório)
function tabelaEventos(lista, { base = true, links = true } = {}) {
  if (!lista.length) return '<p class="vazio">Nenhum evento.</p>';
  return `<div class="tabela-wrap"><table class="ev-tabela"><thead><tr><th>Evento</th><th>Etapa</th><th>Nível</th><th>Informação</th>${base ? '<th>Base</th>' : ''}<th>Resumo</th><th>Atualizado</th></tr></thead><tbody>
    ${lista.map((e) => `<tr ${links ? `data-href="#/eventos/${e.id}" class="clicavel"` : ''}><td><b>${esc(e.local)} · ${esc(e.uf)}</b>
      <div class="sub" style="margin:0">${EV.catEtq(e.categorias)} ${esc((e.tipologias.length ? e.tipologias.join(', ') : e.tipo_evento) || '')}</div></td>
      <td>${EV.etapaEtq(e)}</td><td>${EV.etq(e.nivel)}${e.nivel_manual ? '<div class="sub" style="margin:0">ajuste manual</div>' : ''}</td><td>${EV.confEtq(e.confiabilidade)}</td>
      ${base ? `<td>${esc(e.unidade_sigla || '')}</td>` : ''}<td>${EV.resumoEtq(e)}</td><td class="sub">${dataBR(e.atualizado_em)}</td></tr>`).join('')}
    </tbody></table></div>`;
}
const ligarLinhas = (c) => $$('tr[data-href]', c).forEach((tr) => (tr.onclick = (e) => { if (!e.target.closest('a,button')) location.hash = tr.dataset.href; }));

// ---------------------------------------------------------------------
// Formulário único do evento (registro do sinal + classificação + etapa)
// ---------------------------------------------------------------------
async function formEvento(ev, preset = {}) {
  const dados = await EV.carregar();
  const minha = unidadeId(S.me.unidade_id);
  const global = podeMissoes();
  const v = ev ? { ...ev, respostas: { ...ev.respostas } } : { status: 'sinal', ativo: true, tipologias: [], respostas: {}, confiabilidade: 'nao_confirmado', data_sinal: hojeISO(),
    unidade_id: minha?.tipo === 'base_regional' ? minha.id : (global ? '' : S.me.unidade_id), ...preset };
  const ufsBase = minha?.tipo === 'base_regional' && minha.ufs_abrangencia ? minha.ufs_abrangencia.toUpperCase().match(/\b[A-Z]{2}\b/g) || [] : [];
  const ufs = [...ufsBase.filter((u) => Mapa.UFS.includes(u)), ...Mapa.UFS.filter((u) => !ufsBase.includes(u))];
  const sel = (nome, lista, val, vazio = 'Selecione…') => `<select name="${nome}">${vazio !== false ? `<option value="">${vazio}</option>` : ''}${lista.map((o) => {
    const [value, label] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(value)}" ${String(value) === String(val ?? '') ? 'selected' : ''}>${esc(label)}</option>`; }).join('')}</select>`;
  const unidades = global ? S.unidades.filter((u) => u.ativa).sort((a, b) => (a.tipo === 'base_regional' ? 0 : 1) - (b.tipo === 'base_regional' ? 0 : 1) || (a.ordem || 0) - (b.ordem || 0))
    .map((u) => [u.id, `${u.sigla} — ${u.nome}`]) : [];
  // tipologias agrupadas por categoria → grupo (mantém as já marcadas mesmo que desativadas)
  const tips = dados.tips.filter((t) => t.ativa || v.tipologias.includes(t.nome));
  const blocoTips = Object.entries(EV.CATS).map(([cat, nomeCat]) => {
    const ts = tips.filter((t) => t.categoria === cat); if (!ts.length) return '';
    const grupos = [...new Set(ts.map((t) => t.grupo || ''))];
    return `<fieldset class="ev-cat-box ev-cat-${cat}"><legend>${esc(nomeCat)}</legend>${grupos.map((g) => `${g ? `<div class="ev-grupo">${esc(g)}</div>` : ''}
      ${ts.filter((t) => (t.grupo || '') === g).map((t) => `<label><input type="checkbox" name="tip" value="${esc(t.nome)}" ${v.tipologias.includes(t.nome) ? 'checked' : ''}> ${esc(t.nome)}</label>`).join('')}`).join('')}</fieldset>`;
  }).join('');
  const blocoCrit = dados.crit.filter((k) => k.ativo).map((k) => {
    const val = v.respostas[k.codigo] ?? '';
    const campo = k.tipo === 'numero'
      ? `<div class="al-umid"><input name="r_${k.codigo}" type="number" step="0.1" value="${esc(val)}"> ${esc(k.unidade || '')}<span data-faixa="${k.codigo}"></span></div>`
      : `<select name="r_${k.codigo}"><option value="">${k.obrigatorio ? 'Selecione…' : 'Ainda não avaliado'}</option>${k.opcoes.map((o) => `<option ${o.r === val ? 'selected' : ''}>${esc(o.r)}</option>`).join('')}</select>`;
    return `<div class="al-fonte" data-crit="${k.codigo}"><div class="al-fonte-cab"><b>${esc(k.nome)}</b>${k.obrigatorio ? '' : '<small>opcional</small>'}
      ${k.link ? `<a href="${esc(k.link)}" target="_blank" rel="noopener">Onde consultar ↗</a>` : ''}</div>${campo}${k.ajuda ? `<small class="sub">${esc(k.ajuda)}</small>` : ''}</div>`;
  }).join('');
  const caixa = $('#modal .modal-caixa');
  caixa.innerHTML = `<h2>${ev ? `Atualizar evento — ${esc(ev.local)} · ${esc(ev.uf)}` : 'Registrar evento'}</h2>
  <p class="sub">${ev ? 'Altere o que mudou. O nível é recalculado e tudo fica registrado na linha do tempo.' : 'Registre assim que o evento chamar a atenção, mesmo que seja só um rumor. A classificação pode ser completada depois.'}</p>
  <form class="al-form"><h3>1. O que, onde e de onde veio a informação</h3><div class="campos">
    <div class="campo"><label>UF *</label>${sel('uf', ufs, v.uf)}${ufsBase.length ? `<small class="sub">Primeiro as UFs da sua base</small>` : ''}</div>
    <div class="campo"><label>Local *</label><input name="local" required value="${esc(v.local || '')}" placeholder="Município, região ou polo"></div>
    ${global ? `<div class="campo"><label>Base / unidade que acompanha *</label>${sel('unidade_id', unidades, v.unidade_id)}</div>` : ''}
    <div class="campo"><label>Data do sinal</label><input type="date" name="data_sinal" value="${esc(v.data_sinal || '')}"></div>
    <div class="campo"><label>Fonte da informação</label>${sel('fonte_captacao', EV.FONTES, v.fonte_captacao)}</div>
    <div class="campo"><label>Confiabilidade</label>${sel('confiabilidade', Object.entries(EV.CONF), v.confiabilidade, false)}</div>
    <div class="campo largo"><label>Referência da fonte</label><input name="fonte_detalhe" value="${esc(v.fonte_detalhe || '')}" placeholder="Link, nº do ofício, nome do contato, matéria…"></div>
    <div class="campo largo"><label>Municípios / localidades afetados</label><input name="municipios" value="${esc(v.municipios || '')}"></div>
    <div class="campo largo"><label>O que está acontecendo</label><textarea name="descricao" rows="3">${esc(v.descricao || '')}</textarea></div>
  </div>
  <h3>2. Tipologia <small>(pode marcar mais de uma, inclusive de categorias diferentes)</small></h3>
  <div class="ev-tips">${blocoTips}</div>
  <h3>3. Critérios de classificação <small>(aparecem só os que valem para as tipologias marcadas)</small></h3>
  <p class="sub al-sem-tip">Marque ao menos uma tipologia para ver os critérios. Pode salvar sem responder: o evento fica "Não classificado" até completar.</p>
  <div class="al-fontes">${blocoCrit}</div>
  <h3>4. Etapa</h3><div class="campos">
    <div class="campo"><label>Etapa</label>${sel('status', EV.ETAPAS, v.status, false)}</div>
    <div class="campo"><label class="check-linha" style="margin-top:22px"><input type="checkbox" name="solicitacao_diretoria" ${v.solicitacao_diretoria ? 'checked' : ''}> Acompanhamento solicitado pela Diretoria</label></div>
    ${ev ? `<div class="campo"><label>Situação</label>${sel('ativo', [['true', 'Ativo'], ['false', 'Encerrado']], String(v.ativo), false)}</div>` : ''}
  </div>
  <div class="ev-missao"><h3>Missão <small>(preencha quando houver potencial missão, preparação ou missão)</small></h3><div class="campos">
    <div class="campo"><label>Início</label><input type="date" name="data_inicio" value="${esc(v.data_inicio || '')}"></div>
    <div class="campo"><label>Término</label><input type="date" name="data_fim" value="${esc(v.data_fim || '')}"></div>
    <div class="campo"><label>Período (texto livre)</label><input name="periodo_texto" value="${esc(v.periodo_texto || '')}" placeholder="Ex.: 2ª etapa: 22/12 a 04/01"></div>
    <div class="campo"><label>Profissionais envolvidos</label><input type="number" min="0" name="profissionais" value="${esc(v.profissionais ?? '')}"></div>
    <div class="campo largo"><label>Documento de referência</label><input name="documento" value="${esc(v.documento || '')}" placeholder="Ofício, processo SEI…"></div>
  </div></div>
  <div class="al-resultado" data-resultado></div>
  <div class="erro oculto"></div>
  <div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">${ev ? 'Salvar' : 'Registrar'}</button></div></form>`;
  $('#modal').classList.remove('oculto');
  const form = $('form', caixa), el = form.elements;
  const ler = () => {
    const tipologias = $$('[name=tip]:checked', form).map((x) => x.value);
    const respostas = {};
    dados.crit.filter((k) => k.ativo).forEach((k) => { const x = el['r_' + k.codigo]; if (x && x.value !== '') respostas[k.codigo] = x.value; });
    // mantém respostas de critérios desativados ou que deixaram de valer, para não perder histórico
    Object.entries(v.respostas || {}).forEach(([k, val]) => { if (!(k in respostas) && !dados.crit.some((c) => c.codigo === k && c.ativo)) respostas[k] = val; });
    return {
      uf: el.uf.value, local: el.local.value.trim(), unidade_id: global ? el.unidade_id.value : (ev ? ev.unidade_id : S.me.unidade_id),
      data_sinal: el.data_sinal.value, fonte_captacao: el.fonte_captacao.value, confiabilidade: el.confiabilidade.value, fonte_detalhe: el.fonte_detalhe.value.trim(),
      municipios: el.municipios.value.trim(), descricao: el.descricao.value.trim(), tipologias, respostas, status: el.status.value,
      solicitacao_diretoria: el.solicitacao_diretoria.checked, ...(ev ? { ativo: el.ativo.value === 'true' } : {}),
      data_inicio: el.data_inicio.value, data_fim: el.data_fim.value, periodo_texto: el.periodo_texto.value.trim(),
      profissionais: el.profissionais.value === '' ? null : Number(el.profissionais.value), documento: el.documento.value.trim(),
      tipo_evento: tipologias.join(', ') || v.tipo_evento || null,
    };
  };
  const atualizar = () => {
    const d = ler(), r = EV.calcular(d.tipologias, d.respostas, dados, d.confiabilidade);
    const vis = new Set(r.ks.map((k) => k.codigo));
    $$('[data-crit]', form).forEach((x) => x.classList.toggle('oculto', !vis.has(x.dataset.crit)));
    $('.al-sem-tip', form).classList.toggle('oculto', d.tipologias.length > 0);
    $$('[data-faixa]', form).forEach((x) => { const k = dados.crit.find((c) => c.codigo === x.dataset.faixa); const f = EV.pontosDe(k, el['r_' + k.codigo].value); x.textContent = f ? '→ ' + f.r : ''; });
    $('.ev-missao', form).classList.toggle('oculto', !['potencial_missao', 'em_preparacao', 'em_missao'].includes(d.status) && !v.data_inicio && !v.profissionais);
    const n = ev?.nivel_manual || r.nivel;
    const [, nome, cor, tx, desc] = EV.info(n);
    const pedeResumo = (n >= 3 || d.solicitacao_diretoria) && !ev?.resumo_solicitado_em;
    $('[data-resultado]', form).innerHTML = `<div class="al-res-nivel" style="background:${cor};color:${tx}"><small>Nível de alerta${ev?.nivel_manual ? ' (ajuste manual)' : ''}</small><b>${esc(nome)}</b><span>${esc(desc)}</span></div>
      <div>${r.semExtremo ? '<p class="sub" style="margin:0 0 6px">Os critérios chegaram ao grau máximo. O nível V – Extremo só é confirmado com estabelecimento de saúde afetado.</p>' : ''}
      ${pedeResumo ? '<p class="ev-aviso-resumo">Ao salvar, o <b>resumo executivo</b> será solicitado à base (prazo de 24 horas).</p>' : ''}
      ${r.pend.length ? `<ul class="al-pend">${r.pend.map((p) => `<li>⚠ ${esc(p)}</li>`).join('')}</ul>` : '<p class="sub" style="margin:0">Sem pendências.</p>'}</div>`;
  };
  form.addEventListener('input', atualizar);
  form.addEventListener('change', atualizar);
  atualizar();
  return new Promise((resolve) => {
    const fechar = (x) => { $('#modal').classList.add('oculto'); resolve(x); };
    $('[data-cancelar]', caixa).onclick = () => fechar(null);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const d = ler(), er = $('.erro', form);
      const msg = !d.uf ? 'Escolha a UF.' : !d.local ? 'Informe o local.' : global && !d.unidade_id ? 'Escolha a base ou unidade que acompanha.' : '';
      if (msg) { er.textContent = msg; er.classList.remove('oculto'); return; }
      const btn = $('[type=submit]', form); btn.disabled = true;
      try { const r = await D.salvarEvento(ev?.id, d); fechar(r?.id || ev?.id || true); }
      catch (x) { er.textContent = x.message; er.classList.remove('oculto'); btn.disabled = false; }
    };
  });
}

// ---------------------------------------------------------------------
// Lista: Eventos e alertas
// ---------------------------------------------------------------------
async function telaEventos(c) {
  const q = qs();
  const f = { cat: q.get('cat') || '', etapa: q.get('etapa') || '', nivel: q.get('nivel') || '', uf: q.get('uf') || '', unidade_id: q.get('unidade_id') || '',
    conf: q.get('conf') || '', todos: !!q.get('encerrados'), cor: q.get('cor') || 'nivel' };
  const lista = await D.eventos({ todos: f.todos });
  const ativos = lista.filter((e) => e.ativo);
  let mostrar = lista;
  if (f.cat) mostrar = mostrar.filter((e) => e.categorias.includes(f.cat));
  if (f.etapa) mostrar = mostrar.filter((e) => e.ativo && e.status === f.etapa);
  if (f.nivel) mostrar = mostrar.filter((e) => (f.nivel === 'nc' ? e.nivel == null : e.nivel === Number(f.nivel)));
  if (f.uf) mostrar = mostrar.filter((e) => e.uf === f.uf);
  if (f.unidade_id) mostrar = mostrar.filter((e) => String(e.unidade_id) === f.unidade_id);
  if (f.conf) mostrar = mostrar.filter((e) => e.confiabilidade === f.conf);
  const pendentes = ativos.filter((e) => e.resumo_pendente).sort((a, b) => new Date(a.resumo_prazo) - new Date(b.resumo_prazo));
  const novos = ativos.filter((e) => e.status === 'sinal');
  const mapaLista = ativos.filter((e) => (!f.cat || e.categorias.includes(f.cat)));
  const link = (mud) => { const p = new URLSearchParams(location.hash.split('?')[1] || ''); Object.entries(mud).forEach(([k, val]) => (val ? p.set(k, val) : p.delete(k))); const s = p.toString(); return '#/eventos' + (s ? '?' + s : ''); };
  const bases = S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa);
  c.innerHTML = `<div class="topo"><div><h1>Eventos e alertas</h1><p class="sub">Desastres, desassistência e eventos epidemiológicos — do sinal à missão · ${dataBR(hojeISO())}</p></div>
    <div class="acoes"><button data-novo>+ Registrar evento</button><button class="sec" data-csv>Exportar CSV</button>${podeMissoes() ? '<a class="botao sec" href="#/eventos/criterios">Fontes e critérios</a>' : ''}</div></div>
  <div class="ev-fluxo">${EV.ETAPAS.map(([k, nome]) => { const n = ativos.filter((e) => e.status === k).length;
    return `<a href="${link({ etapa: f.etapa === k ? '' : k })}" class="${f.etapa === k ? 'sel' : ''}" style="--c:${Mapa.ST[k].cor};--t:${Mapa.ST[k].tx}"><b>${n}</b><span>${esc(nome)}</span></a>`; }).join('<i>›</i>')}</div>
  ${pendentes.length ? `<div class="cartao ev-pend"><h2>Resumos executivos aguardando a base (${pendentes.length})</h2><ul>${pendentes.map((e) => { const p = EV.prazoTxt(e);
    return `<li class="${p.atrasado ? 'atrasado' : ''}"><a href="#/eventos/${e.id}"><b>${esc(e.local)} · ${esc(e.uf)}</b></a> ${EV.etq(e.nivel, true)} <span class="sub">${esc(e.unidade_sigla || '')} · ${esc(e.resumo_motivo || '')} · ${p.atrasado ? '<b>atrasado</b> — ' : ''}${p.txt}</span></li>`; }).join('')}</ul></div>` : ''}
  <div class="grade mapa-grade">
    <div class="cartao"><div class="topo" style="margin:0"><h2 style="margin:0">Mapa</h2>
      <div class="seg"><a href="${link({ cor: '' })}" class="${f.cor === 'nivel' ? 'sel' : ''}">Nível de alerta</a><a href="${link({ cor: 'etapa' })}" class="${f.cor === 'etapa' ? 'sel' : ''}">Etapa</a></div></div>
      <p class="sub">${f.cor === 'etapa' ? 'Cada estado mostra a etapa mais avançada entre os eventos ativos.' : 'Cada estado mostra o nível mais alto entre os eventos ativos.'} Clique num estado para filtrar.</p>
      ${Mapa.svg({ estados: f.cor === 'etapa' ? Mapa.estadosPorSituacao(mapaLista, (uf) => link({ uf })) : estadosNivel(mapaLista, (uf) => link({ uf })),
        marcadores: bases.filter((b) => b.latitude != null).map((b) => ({ lat: b.latitude, lon: b.longitude, rotulo: b.sigla, cor: '#0b1f52', href: `#/bases/${b.id}`, dica: b.nome })), rotulos: true })}
      ${f.cor === 'etapa' ? Mapa.legenda() : legendaNivel()}</div>
    <div class="cartao"><h2>Situação agora</h2>
      <div class="ev-resumo-num">
        ${EV.NIVEIS.slice().reverse().map(([n, nome, cor, tx]) => `<a href="${link({ nivel: f.nivel === String(n) ? '' : String(n) })}" class="${f.nivel === String(n) ? 'sel' : ''}" style="--c:${cor};--t:${tx}"><b>${ativos.filter((e) => e.nivel === n).length}</b><span>${nome}</span></a>`).join('')}
        <a href="${link({ nivel: f.nivel === 'nc' ? '' : 'nc' })}" class="${f.nivel === 'nc' ? 'sel' : ''}" style="--c:${EV.SEM[2]};--t:${EV.SEM[3]}"><b>${ativos.filter((e) => e.nivel == null).length}</b><span>Não classificado</span></a></div>
      <h3 style="margin-top:16px">Sinais aguardando verificação (${novos.length})</h3>
      ${novos.length ? `<ul class="ev-sinais">${novos.slice(0, 8).map((e) => `<li><a href="#/eventos/${e.id}"><b>${esc(e.local)} · ${esc(e.uf)}</b></a> ${EV.confEtq(e.confiabilidade)}
        <span class="sub">${esc((e.tipologias.join(', ') || e.tipo_evento) || 'sem tipologia')} · ${esc(e.fonte_captacao || 'fonte não informada')} · ${dataBR(e.data_sinal)}</span></li>`).join('')}</ul>` : '<p class="vazio">Nenhum sinal novo.</p>'}
      <details style="margin-top:12px"><summary>O que significa cada nível</summary><ul class="al-legenda-txt">${EV.NIVEIS.map(([, n, cor, tx, , lei]) => `<li><span class="al-etq" style="background:${cor};color:${tx}">${n}</span> ${esc(lei)};</li>`).join('')}</ul>
        <p class="sub">Fonte: Portaria MIDR nº 2.458, de 30 de julho de 2026. Na classificação: nenhum alerta = I; grau 2 = II; grau 3 = III; grau máximo = IV; grau máximo com estabelecimento de saúde afetado = V.
        O nível é um alerta interno da FN-SUS e das bases e não substitui o alerta oficial da Defesa Civil.</p></details></div>
  </div>
  <div class="topo" style="margin-top:6px"><h2 class="secao" style="margin:0">Eventos (${mostrar.length})</h2>
    <div class="filtros">
      <div class="campo"><label>Categoria</label><select data-filtro="cat"><option value="">Todas</option>${Object.entries(EV.CATS).map(([k, n]) => `<option value="${k}" ${f.cat === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="campo"><label>Informação</label><select data-filtro="conf"><option value="">Todas</option>${Object.entries(EV.CONF).map(([k, n]) => `<option value="${k}" ${f.conf === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      ${ehGlobal() || podeMissoes() ? `<div class="campo"><label>Base</label><select data-filtro="unidade_id"><option value="">Todas</option>${S.unidades.filter((u) => u.ativa).map((b) => `<option value="${b.id}" ${String(b.id) === f.unidade_id ? 'selected' : ''}>${esc(b.sigla)}</option>`).join('')}</select></div>` : ''}
      <div class="campo"><label>UF</label><select data-filtro="uf"><option value="">Todas</option>${Mapa.UFS.map((u) => `<option ${u === f.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="check"><label><input type="checkbox" data-filtro="encerrados" ${f.todos ? 'checked' : ''}> Encerrados</label></div>
      ${f.cat || f.etapa || f.nivel || f.uf || f.unidade_id || f.conf ? '<a class="botao sec" href="#/eventos">Limpar filtros</a>' : ''}</div></div>
  <div class="cartao">${tabelaEventos(mostrar)}</div>`;
  ligarFiltros(c); G.ligarDicas(c); ligarLinhas(c);
  $('[data-novo]', c).onclick = tentar(async () => { const id = await formEvento(); if (id) { aviso('Evento registrado'); location.hash = `#/eventos/${id}`; } });
  $('[data-csv]', c).onclick = () => baixarCSV('eventos', mostrar, [[(e) => dataBR(e.data_sinal), 'Data do sinal'], ['local', 'Local'], ['uf', 'UF'], ['municipios', 'Municípios'],
    [(e) => e.categorias.map((x) => EV.CATS[x]).join(', '), 'Categoria'], [(e) => e.tipologias.join(', ') || e.tipo_evento, 'Tipologia'], ['fonte_captacao', 'Fonte'], ['fonte_detalhe', 'Referência da fonte'],
    [(e) => EV.CONF[e.confiabilidade] || '', 'Confiabilidade'], [(e) => EV.etapaNome(e), 'Etapa'], [(e) => EV.info(e.nivel)[1], 'Nível'], [(e) => (e.nivel_manual ? 'Sim: ' + e.nivel_justificativa : ''), 'Ajuste manual'],
    [(e) => (e.pendencias || []).join('; '), 'Pendências'], [(e) => (e.resumo_pendente ? 'Pendente' : e.resumos > 0 ? 'Enviado' : ''), 'Resumo executivo'], ['unidade_sigla', 'Base'],
    [(e) => periodoEvento(e), 'Período da missão'], ['profissionais', 'Profissionais'], ['documento', 'Documento'], ['descricao', 'Descrição'], [(e) => dataHoraBR(e.atualizado_em), 'Atualizado em']]);
}

// ---------------------------------------------------------------------
// Página do evento
// ---------------------------------------------------------------------
const CAMPOS_RES = [
  ['situacao', 'Situação atual', 'O que aconteceu, quando, onde e como está agora.', true],
  ['populacao', 'População afetada', 'Desalojados, desabrigados, feridos, óbitos, casos, população exposta.'],
  ['impacto_saude', 'Impacto na saúde', 'Estabelecimentos afetados, serviços interrompidos, pressão na rede.'],
  ['capacidade_resposta', 'Capacidade local de resposta', 'O que o município e o estado já estão fazendo e se dão conta.'],
  ['acoes', 'Ações da base', 'Contatos feitos, reuniões, apoio já prestado.'],
  ['necessidades', 'Necessidades e pedidos de apoio', 'O que foi solicitado ou deve ser oferecido pela FN-SUS.'],
  ['recomendacao', 'Recomendação da base', 'Manter acompanhamento, potencial missão, encerrar…'],
  ['fontes', 'Fontes consultadas', 'Boletins, ofícios, contatos, links.'],
];
async function formResumo(ev, r) {
  const res = await formulario(r ? `Editar resumo executivo nº ${r.numero}` : `Resumo executivo — ${ev.local} · ${ev.uf}`,
    CAMPOS_RES.map(([nome, rotulo, ajuda, obrig]) => ({ nome, rotulo, ajuda, tipo: 'textarea', largo: true, obrigatorio: !!obrig })), r || {},
    { intro: r ? '' : 'O resumo fica guardado no evento e encerra o pedido em aberto. Escreva de forma objetiva; um item por linha quando for lista.',
      enviar: (d) => D.salvarResumo(r?.id, { ...d, evento_id: ev.id }) });
  if (res) { aviso('Resumo executivo salvo'); navegar(); }
}
const resumoHTML = (r) => `<div class="ev-resumo"><p class="sub" style="margin:0 0 8px"><b>Resumo executivo nº ${r.numero}</b> · ${dataHoraBR(r.criado_em)} · ${esc(r.criado_por_nome || '—')}</p>
  ${CAMPOS_RES.filter(([k]) => r[k]).map(([k, rot]) => `<h4>${esc(rot)}</h4>${listaHTML(r[k])}`).join('')}</div>`;

async function telaEvento(c, id) {
  const [ev, dados] = await Promise.all([D.evento(id), EV.carregar()]);
  const [resumos, linha] = await Promise.all([D.resumos(ev.id), D.linhaEvento(ev.id)]);
  const pode = podeEditarEvento(ev);
  const ks = EV.aplicaveis(ev.tipologias, dados.tips, dados.crit);
  const extras = Object.keys(ev.respostas || {}).filter((k) => !ks.some((x) => x.codigo === k));
  const [, nomeN, corN, txN, descN] = EV.info(ev.nivel);
  const p = EV.prazoTxt(ev);
  const missao = ['potencial_missao', 'em_preparacao', 'em_missao'].includes(ev.status) || ev.data_inicio || ev.profissionais;
  const proxima = EV.ETAPAS[EV.ETAPAS.findIndex(([k]) => k === ev.status) + 1];
  const ICON_L = { registro: '●', etapa: '➜', nivel: '▲', classificacao: '✎', resumo_pedido: '✉', resumo: '✔', nota: '💬' };
  c.innerHTML = `<div class="topo"><div><p class="sobre"><a href="#/eventos">Eventos e alertas</a> ›</p><h1>${esc(ev.local)} · ${esc(ev.uf)}</h1>
    <p class="ev-tags">${EV.catEtq(ev.categorias)} ${EV.etapaEtq(ev)} ${EV.etq(ev.nivel)} ${EV.confEtq(ev.confiabilidade)} ${ev.solicitacao_diretoria ? '<span class="al-dir">Solicitado pela Diretoria</span>' : ''}</p>
    <p class="sub">${esc(ev.tipologias.join(', ') || ev.tipo_evento || 'Sem tipologia')} · acompanhado por ${esc(ev.unidade_nome)}</p></div>
    <div class="acoes">${pode ? `<button data-editar>Atualizar evento</button>${ev.ativo && proxima ? `<button class="sec" data-avancar="${proxima[0]}">Avançar para: ${esc(proxima[1])}</button>` : ''}
      <button class="sec" data-encerrar>${ev.ativo ? 'Encerrar' : 'Reabrir'}</button>${podeMissoes() || podeGerir(ev.unidade_id) ? '<button class="sec" data-excluir>Excluir</button>' : ''}` : ''}</div></div>
  <div class="grade duas ev-det">
    <div class="cartao"><h2>Classificação</h2>
      <div class="ev-nivel" style="background:${corN};color:${txN}"><small>Nível de alerta${ev.nivel_manual ? ' — ajuste manual' : ''}</small><b>${esc(nomeN)}</b><span>${esc(descN)}</span></div>
      ${ev.nivel_manual ? `<p class="sub">Calculado pelos critérios: <b>${esc(EV.info(ev.nivel_calculado)[1])}</b>. Justificativa do ajuste: ${esc(ev.nivel_justificativa)}</p>` : ''}
      ${(ev.pendencias || []).length ? `<ul class="al-pend">${ev.pendencias.map((x) => `<li>⚠ ${esc(x)}</li>`).join('')}</ul>` : ''}
      ${ks.length ? `<table class="ev-crit"><tbody>${ks.map((k) => { const v = ev.respostas[k.codigo]; const r = EV.pontosDe(k, v);
        return `<tr><td>${esc(k.nome)}</td><td>${v != null ? `<b>${esc(v)}${k.unidade ? ' ' + esc(k.unidade) : ''}</b>${k.tipo === 'numero' && r ? ` (${esc(r.r)})` : ''}` : `<span class="sub">${k.obrigatorio ? 'não respondido' : 'não avaliado'}</span>`}</td>
          <td>${r ? `<span class="ev-grau g${r.p}">grau ${r.p}</span>` : ''}</td></tr>`; }).join('')}
        ${extras.map((k) => `<tr class="sub"><td>${esc(dados.crit.find((x) => x.codigo === k)?.nome || k)} <small>(não vale mais para estas tipologias)</small></td><td>${esc(ev.respostas[k])}</td><td></td></tr>`).join('')}</tbody></table>` : ''}
      <p class="acoes" style="margin-top:12px">${pode ? '<button class="sec peq" data-editar>Atualizar critérios</button>' : ''}${podeMissoes() ? `<button class="sec peq" data-ajuste>${ev.nivel_manual ? 'Rever ajuste manual' : 'Ajustar nível manualmente'}</button>` : ''}</p></div>
    <div class="cartao"><h2>Resumo executivo</h2>
      ${ev.resumo_pendente ? `<div class="ev-pedido ${p.atrasado ? 'atrasado' : ''}"><b>${p.atrasado ? 'Atrasado' : 'Aguardando a base'}</b> — solicitado em ${dataHoraBR(ev.resumo_solicitado_em)} (${esc(ev.resumo_motivo || '')}), ${p.txt}.</div>`
        : ev.resumo_solicitado_em ? `<p class="sub">Último pedido: ${dataHoraBR(ev.resumo_solicitado_em)} (${esc(ev.resumo_motivo || '')}) — atendido.</p>`
        : '<p class="sub">Ainda não solicitado. É pedido automaticamente quando o evento chega ao nível III ou quando a Diretoria pede o acompanhamento.</p>'}
      <p class="acoes">${pode ? '<button class="peq" data-resumo>+ Enviar resumo executivo</button>' : ''}${podeMissoes() && ev.ativo && !ev.resumo_pendente ? '<button class="sec peq" data-pedir>Solicitar resumo à base</button>' : ''}</p>
      ${resumos.length ? resumoHTML(resumos[0]) + (pode && (podeMissoes() || resumos[0].criado_por === S.me.id) ? `<p class="acoes"><button class="sec peq" data-res-ed="${resumos[0].id}">Editar</button><button class="sec peq" data-res-imp>Imprimir</button></p>` : '<p class="acoes"><button class="sec peq" data-res-imp>Imprimir</button></p>') : '<p class="vazio">Nenhum resumo enviado.</p>'}
      ${resumos.length > 1 ? `<details><summary>Resumos anteriores (${resumos.length - 1})</summary>${resumos.slice(1).map(resumoHTML).join('')}</details>` : ''}</div>
  </div>
  <div class="grade duas ev-det">
    <div class="cartao"><h2>Informações</h2><dl class="dados">
      <div><dt>Data do sinal</dt><dd>${dataBR(ev.data_sinal)}</dd></div>
      <div><dt>Fonte</dt><dd>${esc(ev.fonte_captacao || '—')}</dd></div>
      <div style="grid-column:1/-1"><dt>Referência da fonte</dt><dd>${/^https?:\/\//.test(ev.fonte_detalhe || '') ? `<a href="${esc(ev.fonte_detalhe)}" target="_blank" rel="noopener">${esc(ev.fonte_detalhe)}</a>` : esc(ev.fonte_detalhe || '—')}</dd></div>
      <div style="grid-column:1/-1"><dt>Municípios / localidades</dt><dd>${esc(ev.municipios || '—')}</dd></div>
      ${missao ? `<div><dt>Período da missão</dt><dd>${esc(periodoEvento(ev))}</dd></div><div><dt>Profissionais</dt><dd>${ev.profissionais ?? '—'}</dd></div>
        <div style="grid-column:1/-1"><dt>Documento</dt><dd>${esc(ev.documento || '—')}</dd></div>` : ''}
      <div style="grid-column:1/-1"><dt>Registrado</dt><dd>${dataHoraBR(ev.criado_em)} por ${esc(ev.criado_por_nome || '—')} · atualizado ${dataHoraBR(ev.atualizado_em)}${ev.atualizado_por_nome ? ' por ' + esc(ev.atualizado_por_nome) : ''}</dd></div></dl>
      ${ev.descricao ? `<h3>O que está acontecendo</h3>${listaHTML(ev.descricao)}` : ''}</div>
    <div class="cartao"><h2>Linha do tempo</h2>
      ${pode ? `<form class="ev-nota" data-nota><textarea name="texto" rows="2" placeholder="Nova informação sobre o evento (o que mudou, contato feito, dado novo…)" required></textarea><button type="submit" class="peq">Registrar</button></form>` : ''}
      <ul class="ev-linha">${linha.map((l) => `<li class="t-${esc(l.tipo)}"><span class="ic">${ICON_L[l.tipo] || '●'}</span><div><small>${dataHoraBR(l.criado_em)}${l.usuario_nome ? ' · ' + esc(l.usuario_nome) : ''}</small>
        <p>${esc(l.texto).replace(/\n/g, '<br>')}</p>${l.tipo === 'nota' && (l.usuario_id === S.me.id || podeMissoes()) ? `<button class="link" data-nota-ex="${l.id}">excluir</button>` : ''}</div></li>`).join('') || '<li class="sub">Sem registros.</li>'}</ul></div>
  </div>`;
  const recarregar = () => navegar();
  $$('[data-editar]', c).forEach((b) => (b.onclick = tentar(async () => { if (await formEvento(ev)) { aviso('Evento atualizado'); recarregar(); } })));
  const av = $('[data-avancar]', c);
  if (av) av.onclick = tentar(async () => { await D.salvarEvento(ev.id, { status: av.dataset.avancar }); aviso('Etapa atualizada'); recarregar(); });
  const en = $('[data-encerrar]', c);
  if (en) en.onclick = tentar(async () => {
    if (ev.ativo && !confirm('Encerrar este evento? Ele sai do mapa, mas tudo fica guardado.')) return;
    await D.salvarEvento(ev.id, { ativo: !ev.ativo }); aviso(ev.ativo ? 'Evento encerrado' : 'Evento reaberto'); recarregar();
  });
  const ex = $('[data-excluir]', c);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir o evento, os resumos e a linha do tempo? Se ele só terminou, prefira "Encerrar".')) return;
    await D.excluirEvento(ev.id); aviso('Evento excluído'); location.hash = '#/eventos';
  });
  const aj = $('[data-ajuste]', c);
  if (aj) aj.onclick = tentar(async () => {
    const r = await formulario('Ajustar o nível manualmente', [
      { nome: 'nivel', rotulo: 'Nível', tipo: 'select', opcoes: [{ value: '', label: 'Sem ajuste — usar o cálculo dos critérios' }, ...EV.NIVEIS.map(([n, nome]) => ({ value: n, label: nome }))], vazio: false },
      { nome: 'justificativa', rotulo: 'Justificativa', tipo: 'textarea', largo: true, ajuda: 'Obrigatória quando houver ajuste. Fica registrada na linha do tempo.' }],
      { nivel: ev.nivel_manual || '', justificativa: ev.nivel_justificativa || '' },
      { intro: `Calculado pelos critérios: ${EV.info(ev.nivel_calculado)[1]}. Use o ajuste quando a avaliação técnica indicar outro nível.`,
        enviar: (d) => { if (d.nivel && !d.justificativa) throw new Error('Escreva a justificativa'); return D.ajustarNivel(ev.id, d.nivel ? Number(d.nivel) : null, d.justificativa).then(() => true); } });
    if (r !== null && r !== undefined) { aviso('Nível atualizado'); recarregar(); }
  });
  const rs = $('[data-resumo]', c); if (rs) rs.onclick = tentar(() => formResumo(ev));
  const re = $('[data-res-ed]', c); if (re) re.onclick = tentar(() => formResumo(ev, resumos[0]));
  const ri = $('[data-res-imp]', c); if (ri) ri.onclick = () => {
    const w = janela(`<div class="folha ev-imp"><p class="sub">Ministério da Saúde · FN-SUS</p><h2>Resumo executivo — ${esc(ev.local)} · ${esc(ev.uf)}</h2>
      <p>${EV.catEtq(ev.categorias)} ${EV.etq(ev.nivel)} · ${esc(ev.tipologias.join(', '))} · ${esc(ev.unidade_nome)}</p>${resumoHTML(resumos[0])}</div>`);
    const b = document.createElement('button'); b.textContent = 'Imprimir'; b.onclick = () => { document.body.classList.add('imprimindo-modal'); window.print(); document.body.classList.remove('imprimindo-modal'); };
    $('.rodape', w).prepend(b);
  };
  const pe = $('[data-pedir]', c);
  if (pe) pe.onclick = tentar(async () => {
    const r = await formulario('Solicitar resumo executivo', [
      { nome: 'motivo', rotulo: 'Motivo', valor: 'Solicitação da Direção', largo: true },
      { nome: 'horas', rotulo: 'Prazo (horas)', tipo: 'number', valor: 24, extra: 'min="1" max="240"' }], {},
      { enviar: (d) => D.pedirResumo(ev.id, d.motivo, Number(d.horas) || 24).then(() => true) });
    if (r !== null && r !== undefined) { aviso('Resumo solicitado'); recarregar(); }
  });
  const fn = $('[data-nota]', c);
  if (fn) fn.onsubmit = tentar(async (e) => { e.preventDefault(); const t = fn.elements.texto.value.trim(); if (!t) return; await D.notaEvento(ev.id, t); aviso('Registrado'); recarregar(); });
  $$('[data-nota-ex]', c).forEach((b) => (b.onclick = tentar(async () => { if (!confirm('Excluir este registro?')) return; await D.excluirNota(b.dataset.notaEx); recarregar(); })));
}

// ---------------------------------------------------------------------
// Fontes e critérios (Direção e NMO)
// ---------------------------------------------------------------------
const opcoesTexto = (k) => (k.tipo === 'numero'
  ? [...k.opcoes].sort((a, b) => b.de - a.de).map((o) => `${String(o.de).replace('.', ',')} = ${o.p} ${o.r || ''}`.trim()).join('\n')
  : k.opcoes.map((o) => `${o.r} = ${o.p}${o.pend ? ' | ' + o.pend : ''}`).join('\n'));
function opcoesParse(t, tipo) {
  const out = [];
  String(t || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
    if (tipo === 'numero') {
      const m = l.match(/^(?:a partir de\s*)?(-?[\d.,]+)\s*=\s*([0-4])\s*(.*)$/i);
      if (!m) throw new Error(`Linha ${i + 1}: use "valor = grau rótulo", por exemplo "30,1 = 0 Normal"`);
      out.push({ de: Number(m[1].replace(',', '.')), p: Number(m[2]), r: m[3].trim() || null });
    } else {
      const m = l.match(/^(.+?)\s*=\s*([0-4])\s*(?:\|\s*(.+))?$/);
      if (!m) throw new Error(`Linha ${i + 1}: use "opção = grau", por exemplo "Perigo = 3"`);
      out.push({ r: m[1].trim(), p: Number(m[2]), ...(m[3] ? { pend: m[3].trim() } : {}) });
    }
  });
  if (!out.length) throw new Error('Informe ao menos uma opção');
  return out;
}
async function formCriterio(k, dados) {
  const tipsPorCat = Object.entries(EV.CATS).map(([cat, nome]) => ({ cat, nome, ts: dados.tips.filter((t) => t.categoria === cat) }));
  const v = k || { tipo: 'opcoes', categorias: [], tipologias: [], opcoes: [], obrigatorio: true, ativo: true, ordem: (dados.crit.at(-1)?.ordem || 0) + 10 };
  const caixa = $('#modal .modal-caixa');
  caixa.innerHTML = `<h2>${k ? 'Editar critério' : 'Novo critério / fonte'}</h2><form class="al-form"><div class="campos">
    <div class="campo largo"><label>Nome *</label><input name="nome" required value="${esc(v.nome || '')}" placeholder="Ex.: Alerta da Secretaria Estadual de Saúde"></div>
    <div class="campo largo"><label>Explicação para quem preenche</label><textarea name="ajuda" rows="2">${esc(v.ajuda || '')}</textarea></div>
    <div class="campo largo"><label>Link "onde consultar"</label><input name="link" value="${esc(v.link || '')}" placeholder="https://…"></div>
    <div class="campo"><label>Tipo de resposta</label><select name="tipo"><option value="opcoes" ${v.tipo === 'opcoes' ? 'selected' : ''}>Lista de opções</option><option value="numero" ${v.tipo === 'numero' ? 'selected' : ''}>Número (faixas)</option></select></div>
    <div class="campo"><label>Unidade (para número)</label><input name="unidade" value="${esc(v.unidade || '')}" placeholder="%, mm, casos…"></div>
    <div class="campo"><label>Ordem</label><input name="ordem" type="number" value="${esc(v.ordem ?? 0)}"></div>
    <div class="campo largo"><label>Opções e graus *</label><textarea name="opcoes" rows="6">${esc(k ? opcoesTexto(k) : '')}</textarea>
      <small class="sub" data-aj-op></small></div>
    <div class="campo largo"><label class="check-linha"><input type="checkbox" name="obrigatorio" ${v.obrigatorio ? 'checked' : ''}> Obrigatório (sem resposta, o evento fica "Não classificado")</label>
      <label class="check-linha"><input type="checkbox" name="confirma_extremo" ${v.confirma_extremo ? 'checked' : ''}> Confirma o nível V – Extremo (como "estabelecimentos de saúde afetados")</label>
      <label class="check-linha"><input type="checkbox" name="ativo" ${v.ativo ? 'checked' : ''}> Ativo</label></div>
  </div>
  <h3>Vale para quais categorias? <small>(nenhuma marcada = todas)</small></h3>
  <div class="ev-chk">${Object.entries(EV.CATS).map(([c, n]) => `<label><input type="checkbox" name="cat" value="${c}" ${v.categorias.includes(c) ? 'checked' : ''}> ${n}</label>`).join('')}</div>
  <h3>Só para algumas tipologias? <small>(nenhuma marcada = todas as tipologias das categorias acima)</small></h3>
  <div class="ev-tips">${tipsPorCat.map((g) => `<fieldset class="ev-cat-box ev-cat-${g.cat}"><legend>${g.nome}</legend>${g.ts.map((t) => `<label><input type="checkbox" name="tip" value="${esc(t.nome)}" ${v.tipologias.includes(t.nome) ? 'checked' : ''}> ${esc(t.nome)}</label>`).join('')}</fieldset>`).join('')}</div>
  <div class="erro oculto"></div><div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">Salvar</button></div></form>`;
  $('#modal').classList.remove('oculto');
  const form = $('form', caixa), el = form.elements;
  const ajuda = () => { $('[data-aj-op]', form).innerHTML = el.tipo.value === 'numero'
    ? 'Uma faixa por linha: <b>a partir de = grau rótulo</b>. Ex.: <code>30,1 = 0 Normal</code> · <code>20,1 = 2 Atenção</code> · <code>12 = 3 Alerta</code> · <code>0 = 4 Emergência</code>. Graus: 0 sem alerta · 2 moderado · 3 alto · 4 máximo.'
    : 'Uma opção por linha: <b>opção = grau</b>. Ex.: <code>Perigo = 3</code>. Para gerar pendência: <code>Sem cobertura = 0 | Confirmar com a Defesa Civil</code>. Graus: 0 sem alerta · 2 moderado · 3 alto · 4 máximo.'; };
  el.tipo.onchange = ajuda; ajuda();
  return new Promise((resolve) => {
    const fechar = (x) => { $('#modal').classList.add('oculto'); resolve(x); };
    $('[data-cancelar]', caixa).onclick = () => fechar(null);
    form.onsubmit = async (e) => {
      e.preventDefault(); const er = $('.erro', form);
      try {
        const nome = el.nome.value.trim();
        const d = { nome, ajuda: el.ajuda.value.trim(), link: el.link.value.trim(), tipo: el.tipo.value, unidade: el.unidade.value.trim(), ordem: Number(el.ordem.value) || 0,
          opcoes: opcoesParse(el.opcoes.value, el.tipo.value), obrigatorio: el.obrigatorio.checked, confirma_extremo: el.confirma_extremo.checked, ativo: el.ativo.checked,
          categorias: $$('[name=cat]:checked', form).map((x) => x.value), tipologias: $$('[name=tip]:checked', form).map((x) => x.value) };
        if (!k) d.codigo = norm(nome).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) + '_' + Date.now().toString(36).slice(-4);
        await D.salvarCriterio(k?.id, d); fechar(true);
      } catch (x) { er.textContent = x.message; er.classList.remove('oculto'); }
    };
  });
}
async function telaCriterios(c) {
  if (!podeMissoes()) { c.innerHTML = '<h1>Fontes e critérios</h1><div class="cartao">Somente a Direção e o NMO alteram os critérios.</div>'; return; }
  const dados = await EV.carregar(true);
  c.innerHTML = `<div class="topo"><div><p class="sobre"><a href="#/eventos">Eventos e alertas</a> ›</p><h1>Fontes e critérios de classificação</h1>
    <p class="sub">O que você mudar aqui passa a valer nos formulários e no cálculo do nível. Os eventos já registrados são recalculados quando forem atualizados.</p></div>
    <div class="acoes"><button data-novo-crit>+ Novo critério</button><button class="sec" data-nova-tip>+ Nova tipologia</button></div></div>
  <div class="cartao"><h2>Como o nível é calculado</h2><p>Cada critério tem opções com um <b>grau</b> (0 a 4). O evento recebe o <b>maior grau</b> entre os critérios que valem para as tipologias marcadas:
    nenhum alerta = <b>I – Baixo</b> · grau 2 = <b>II – Moderado</b> · grau 3 = <b>III – Alto</b> · grau 4 = <b>IV – Severo</b> · grau 4 com critério que "confirma o Extremo" = <b>V – Extremo</b>.
    Critério obrigatório sem resposta deixa o evento "Não classificado".</p></div>
  <div class="cartao"><h2>Critérios e fontes (${dados.crit.length})</h2><div class="tabela-wrap"><table><thead><tr><th>Critério</th><th>Vale para</th><th>Opções (grau)</th><th></th></tr></thead><tbody>
    ${dados.crit.map((k) => `<tr class="${k.ativo ? '' : 'inativo'}"><td><b>${esc(k.nome)}</b>${k.obrigatorio ? '' : ' <small class="sub">opcional</small>'}${k.confirma_extremo ? ' <small class="al-dir">confirma V</small>' : ''}${k.ativo ? '' : ' <small class="sub">(desativado)</small>'}
      ${k.link ? `<div><a href="${esc(k.link)}" target="_blank" rel="noopener" class="sub">${esc(k.link.replace(/^https?:\/\//, '').slice(0, 50))} ↗</a></div>` : ''}</td>
      <td class="obs">${k.categorias.length ? k.categorias.map((x) => EV.CATS[x]).join(', ') : 'Todas as categorias'}${k.tipologias.length ? `<div class="sub" style="margin:0">${esc(k.tipologias.join(', '))}</div>` : ''}</td>
      <td class="obs">${k.tipo === 'numero' ? [...k.opcoes].sort((a, b) => a.de - b.de).map((o) => `≥ ${String(o.de).replace('.', ',')}${k.unidade ? ' ' + esc(k.unidade) : ''}: ${esc(o.r || '')} (${o.p})`).join('<br>') : k.opcoes.map((o) => `${esc(o.r)} (${o.p})`).join(' · ')}</td>
      <td><button class="sec peq" data-crit="${k.id}">Editar</button></td></tr>`).join('')}</tbody></table></div></div>
  <div class="cartao"><h2>Tipologias</h2><div class="grade tres">${Object.entries(EV.CATS).map(([cat, nome]) => `<div><h3>${nome}</h3><ul class="ev-tip-lista">
    ${dados.tips.filter((t) => t.categoria === cat).map((t) => `<li class="${t.ativa ? '' : 'inativo'}"><span>${esc(t.nome)}${t.grupo ? ` <small class="sub">${esc(t.grupo)}</small>` : ''}</span><button class="link" data-tip="${t.id}">editar</button></li>`).join('')}</ul></div>`).join('')}</div></div>`;
  const pronto = (ok) => { if (ok) { EV.limparCache(); aviso('Salvo'); navegar(); } };
  $('[data-novo-crit]', c).onclick = tentar(async () => pronto(await formCriterio(null, dados)));
  $$('[data-crit]', c).forEach((b) => (b.onclick = tentar(async () => pronto(await formCriterio(dados.crit.find((k) => k.id === Number(b.dataset.crit)), dados)))));
  const formTip = async (t) => pronto(await formulario(t ? 'Editar tipologia' : 'Nova tipologia', [
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true, ajuda: t ? 'Mudar o nome não altera eventos já registrados com o nome antigo.' : '' },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: Object.entries(EV.CATS).map(([value, label]) => ({ value, label })), vazio: false },
    { nome: 'grupo', rotulo: 'Grupo', tipo: 'lista', sugestoes: [...new Set(dados.tips.map((x) => x.grupo).filter(Boolean))] },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'number' },
    { nome: 'ativa', rotulo: 'Ativa (aparece no formulário)', tipo: 'checkbox' }],
    t || { categoria: 'desastre', ativa: true, ordem: (dados.tips.at(-1)?.ordem || 0) + 1 }, { enviar: (d) => D.salvarTipologia(t?.id, d).then(() => true) }));
  $('[data-nova-tip]', c).onclick = tentar(() => formTip());
  $$('[data-tip]', c).forEach((b) => (b.onclick = tentar(() => formTip(dados.tips.find((t) => t.id === Number(b.dataset.tip))))));
}

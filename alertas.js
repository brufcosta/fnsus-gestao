// =====================================================================
// Monitoramento de eventos — Matriz de Classificação de Alertas
// As bases escolhem as tipologias, respondem às fontes e o nível sai
// calculado (o banco recalcula com as mesmas regras ao salvar).
// Os níveis servem de alerta para as bases e para a FN-SUS.
// =====================================================================

const AL = (() => {
  const GRUPOS = [
    ['Geo-Hidrológico', ['Inundações', 'Enxurradas', 'Alagamentos', 'Deslizamento']],
    ['Meteorológicos', ['Chuvas intensas', 'Granizo', 'Vendaval', 'Tornados', 'Ondas de Frio', 'Ondas de Calor']],
    ['Climatológicos', ['Estiagem/Seca', 'Incêndio Florestal', 'Baixa Umidade do ar']],
    ['Tecnológicos', ['Rompimento/Colapso de Barragens', 'Outro (especificar em Observações)']],
  ];
  const GEO = GRUPOS[0][1], MET = GRUPOS[1][1];
  const FONTES = {
    inmet: { rotulo: 'Previsão INMET', sub: 'avisos meteorológicos', pts: { Nenhum: 0, 'Perigo Potencial': 2, Perigo: 3, 'Grande Perigo': 4 },
      link: 'https://alertas.inmet.gov.br/', ajuda: 'Aviso de perigo para a área: chuva, tempestade/granizo, vendaval/ciclone, onda de calor ou de frio.' },
    cemaden_geo: { rotulo: 'Risco CEMADEN', sub: 'geo-hidrológico', pts: { 'Não se aplica': 0, Baixo: 0, Moderado: 2, Alto: 3, 'Muito Alto': 4 },
      link: 'https://www.cemaden.gov.br/mapainterativo/', ajuda: 'Risco de deslizamento, enxurrada ou inundação por município. Use "Não se aplica" se o CEMADEN não emitiu nada para o município.' },
    cemaden_secas: { rotulo: 'CEMADEN Secas', sub: 'só para Estiagem/Seca', pts: { 'Sem alerta': 0, 'Observação': 2, 'Atenção': 3, Alerta: 4 },
      link: 'https://alertasecas.cemaden.gov.br/', ajuda: 'Nível de alerta de seca por município.' },
    umidade: { rotulo: 'Umidade relativa do ar (%)', sub: 'CPTEC/INPE — só para Baixa Umidade', link: 'https://www.cptec.inpe.br/',
      ajuda: 'Previsão de umidade mínima em 24h. O nível é calculado sozinho: acima de 30% Normal · 21 a 30% Atenção · 12 a 20% Alerta · abaixo de 12% Emergência.' },
    vigiar: { rotulo: 'Painel Vigiar', sub: 'só para Incêndio Florestal', pts: { Azul: 0, Verde: 0, Amarelo: 2, Laranja: 3, Marrom: 4 },
      link: 'https://www.gov.br/saude/pt-br/composicao/svsa/cnie/painel-de-poluicao-atmosferica-e-saude-humana', ajuda: 'Poluição do ar por queimadas e risco à saúde. Escala própria (termina em Marrom).' },
    defesa_civil: { rotulo: 'Alerta da Defesa Civil estadual', sub: 'todas as tipologias', pts: { 'Sem cobertura estadual': 0, 'Não': 0, Sim: 3 },
      ajuda: '"Sem cobertura estadual" = a Defesa Civil do estado não monitora esse tipo de evento ou não tem alerta público (não é o mesmo que "Não").' },
    saude: { rotulo: 'Estabelecimentos de saúde afetados?', sub: 'para a UF inteira', pts: { 'Não': 0, Sim: 3 },
      ajuda: '"Sim" = ao menos um estabelecimento com atendimento reduzido ou sem condição de atender. Se ainda não sabe, deixe "Ainda não avaliado" (não marque "Não" por padrão). Nomes e detalhes vão em Observações.' },
  };
  const NIVEIS = [
    [0, 'Normalidade', '#2f7fc8', '#fff', 'Sem riscos iminentes, sem ações emergenciais.'],
    [1, 'Atenção', '#2e9e4f', '#fff', 'Acompanhamento mais detalhado e diário.'],
    [2, 'Perigo Moderado', '#f2c12e', '#2b2100', 'Acompanhamento intensificado.'],
    [3, 'Risco Elevado', '#f0832a', '#fff', 'Medidas de prontidão.'],
    [4, 'Crítico', '#d62f2f', '#fff', 'Perigo iminente ou desastre em curso.'],
  ];
  const PREENCHER = ['Preencher critérios', '#c9d1dc', '#33415c'];
  // UFs acompanhadas por cada base (pela UF da cidade-sede), como na aba "Listas" da planilha
  const UFS_POR_SEDE = { AM: ['AM', 'RR'], RO: ['RO', 'AC'], PA: ['PA', 'AP', 'TO'], BA: ['BA', 'AL', 'SE'], PE: ['PE', 'PB', 'RN'],
    CE: ['CE', 'MA', 'PI'], MS: ['MS', 'DF', 'GO', 'MT'], RJ: ['RJ', 'ES', 'MG', 'SP'], RS: ['RS', 'PR', 'SC'] };

  const usa = (tip) => ({
    inmet: tip.some((t) => GEO.includes(t) || MET.includes(t)), cemaden_geo: tip.some((t) => GEO.includes(t)),
    cemaden_secas: tip.includes('Estiagem/Seca'), umidade: tip.includes('Baixa Umidade do ar'), vigiar: tip.includes('Incêndio Florestal'),
    defesa_civil: tip.length > 0, saude: tip.length > 0,
  });
  const umidNivel = (u) => (u == null || u === '' || isNaN(u) ? null : u > 30 ? 'Normal' : u > 20 ? 'Atenção' : u >= 12 ? 'Alerta' : 'Emergência');
  // Mesmas regras do banco (atualizacao-03.sql)
  function calcular(d) {
    const tip = d.tipologias || [], u = usa(tip);
    let pts = 0, falta = !tip.length;
    const pend = [];
    for (const k of ['inmet', 'cemaden_geo', 'cemaden_secas', 'vigiar', 'defesa_civil']) {
      if (!u[k]) continue;
      if (!d[k]) falta = true; else pts = Math.max(pts, FONTES[k].pts[d[k]] || 0);
    }
    if (u.umidade) {
      const n = umidNivel(d.umidade === '' || d.umidade == null ? null : Number(String(d.umidade).replace(',', '.')));
      if (!n) falta = true; else pts = Math.max(pts, { Normal: 0, 'Atenção': 2, Alerta: 3, 'Emergência': 4 }[n]);
    }
    if (d.saude === 'Sim') pts = Math.max(pts, 3);
    if (falta) pend.push('Preencher todos os critérios antes de calcular o nível');
    if (tip.length && !d.saude) pend.push('Confirmar se há estabelecimentos de saúde afetados');
    if (d.defesa_civil === 'Sem cobertura estadual') pend.push('Confirmar cobertura/alerta com a Defesa Civil estadual');
    const nivel = falta ? null : pts >= 4 && d.saude !== 'Sim' ? 3 : Math.min(pts, 4);
    return { nivel, pontos: falta ? null : pts, pendencias: pend, usa: u, critico_rebaixado: !falta && pts >= 4 && d.saude !== 'Sim' };
  }
  const nivelInfo = (n) => (n == null ? [null, ...PREENCHER, 'Faltam critérios para calcular o nível.'] : NIVEIS[n]);
  const etq = (n) => { const [, nome, cor, tx] = nivelInfo(n); return `<span class="al-etq" style="background:${cor};color:${tx}">${esc(nome)}</span>`; };
  const ordem = (n) => (n == null ? -1 : n);
  const pior = (lista) => lista.reduce((m, a) => (m === undefined || ordem(a.nivel) > ordem(m) ? a.nivel : m), undefined);
  const basesDaUF = (uf) => S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa && (UFS_POR_SEDE[u.uf] || [u.uf]).includes(uf));
  const ufsDaBase = (u) => (u ? UFS_POR_SEDE[u.uf] || [u.uf] : []);
  return { GRUPOS, FONTES, NIVEIS, PREENCHER, usa, umidNivel, calcular, nivelInfo, etq, pior, ordem, basesDaUF, ufsDaBase };
})();

// Estados coloridos pelo pior nível entre os monitoramentos ativos
function estadosAlerta(lista, hrefFn) {
  const por = {};
  lista.forEach((a) => (por[a.uf] ||= []).push(a));
  const est = {};
  Object.entries(por).forEach(([uf, l]) => {
    const n = AL.pior(l);
    const [, nome, cor, tx] = AL.nivelInfo(n);
    est[uf] = { cor, texto: tx, href: hrefFn ? hrefFn(uf) : undefined,
      dica: `${Mapa.nomeUF(uf)} — ${nome}: ` + l.map((a) => `${a.tipologias.join(', ')} (${AL.nivelInfo(a.nivel)[1]})`).join(' · ') };
  });
  return est;
}
const legendaAlerta = () => `<div class="g-legenda m-leg">${AL.NIVEIS.map(([, n, cor]) => `<span><i style="background:${cor}"></i>${n}</span>`).join('')}
  <span><i style="background:${AL.PREENCHER[1]}"></i>Preencher critérios</span><span><i style="background:#e3e7ed"></i>Sem monitoramento</span></div>`;
const podeAlertas = () => podeMissoes() || unidadeId(S.me.unidade_id)?.tipo === 'base_regional';
const podeEditarAlerta = (a) => podeMissoes() || S.me.unidade_id === a.unidade_id;

// ---------------------------------------------------------------------
// Formulário (o nível aparece enquanto a base responde)
// ---------------------------------------------------------------------
function formAlerta(a) {
  return new Promise((resolve) => {
    const minha = unidadeId(S.me.unidade_id);
    const global = podeMissoes();
    const v = a ? { ...a } : { data: hojeISO(), tipologias: [], unidade_id: minha?.tipo === 'base_regional' ? minha.id : '' };
    const minhasUFs = minha?.tipo === 'base_regional' ? AL.ufsDaBase(minha) : [];
    const ufs = [...minhasUFs, ...Mapa.UFS.filter((u) => !minhasUFs.includes(u))];
    const opt = (lista, val, vazio = 'Selecione…') => `<option value="">${vazio}</option>` + lista.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('');
    const fonte = (k) => {
      const f = AL.FONTES[k];
      const campo = k === 'umidade'
        ? `<div class="al-umid"><input name="umidade" type="number" min="0" max="100" step="0.1" value="${esc(v.umidade ?? '')}" placeholder="ex.: 18"><span data-umid-nivel></span></div>`
        : k === 'saude'
          ? `<select name="saude"><option value="">Ainda não avaliado</option>${['Sim', 'Não'].map((o) => `<option ${o === v.saude ? 'selected' : ''}>${o}</option>`).join('')}</select>`
          : `<select name="${k}">${opt(Object.keys(f.pts), v[k])}</select>`;
      return `<div class="al-fonte" data-fonte="${k}"><div class="al-fonte-cab"><b>${esc(f.rotulo)}</b><small>${esc(f.sub)}</small>
        ${f.link ? `<a href="${esc(f.link)}" target="_blank" rel="noopener">Onde consultar ↗</a>` : ''}</div>${campo}<small class="sub">${esc(f.ajuda)}</small></div>`;
    };
    const caixa = $('#modal .modal-caixa');
    caixa.innerHTML = `<h2>${a ? `Atualizar monitoramento — ${esc(a.uf)}` : 'Novo monitoramento de evento'}</h2>
    <form class="al-form"><div class="campos">
      <div class="campo"><label>UF *</label><select name="uf" required>${opt(ufs, v.uf)}</select>${minhasUFs.length ? `<small class="sub">Primeiro as UFs da sua base: ${minhasUFs.join(', ')}</small>` : ''}</div>
      ${global ? `<div class="campo"><label>Base regional responsável *</label><select name="unidade_id" required><option value="">Selecione…</option>${S.unidades.filter((u) => u.ativa && (u.tipo === 'base_regional' || u.id === S.me.unidade_id))
        .map((u) => `<option value="${u.id}" ${u.id === Number(v.unidade_id) ? 'selected' : ''}>${esc(u.sigla)} — ${esc(u.nome)}</option>`).join('')}</select><small class="sub">Preenchida sozinha pela UF; pode trocar.</small></div>` : ''}
      <div class="campo"><label>Data da avaliação *</label><input type="date" name="data" required value="${esc(v.data || hojeISO())}"></div>
    </div>
    <h3>1. Tipologia do evento <small>(pode marcar mais de uma)</small></h3>
    <div class="al-grupos">${AL.GRUPOS.map(([g, tipos]) => `<fieldset><legend>${esc(g)}</legend>${tipos.map((t) => `<label><input type="checkbox" name="tip" value="${esc(t)}" ${v.tipologias.includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>`).join('')}</div>
    <h3>2. Fontes de dados <small>(aparecem só as que valem para as tipologias marcadas)</small></h3>
    <p class="sub al-sem-tip">Marque ao menos uma tipologia para ver as fontes.</p>
    <div class="al-fontes">${['inmet', 'cemaden_geo', 'cemaden_secas', 'umidade', 'vigiar', 'defesa_civil', 'saude'].map(fonte).join('')}</div>
    <h3>3. Acompanhamento</h3>
    <div class="campos">
      <div class="campo largo"><label class="check-linha" style="margin-top:0"><input type="checkbox" name="solicitacao_diretoria" ${v.solicitacao_diretoria ? 'checked' : ''}> Monitoramento solicitado pela Diretoria</label>
        <small class="sub">Não muda o nível; destaca o evento para acompanhamento prioritário.</small></div>
      <div class="campo largo"><label>Municípios / localidades afetados</label><input name="municipios" value="${esc(v.municipios || '')}" placeholder="ex.: Uruguaiana, Itaqui, São Borja"></div>
      <div class="campo largo"><label>Observações e informações do acompanhamento</label><textarea name="observacoes" rows="4">${esc(v.observacoes || '')}</textarea></div>
      ${a ? `<div class="campo"><label>Situação</label><select name="ativo"><option value="true" ${a.ativo ? 'selected' : ''}>Em monitoramento</option><option value="false" ${a.ativo ? '' : 'selected'}>Encerrado</option></select></div>` : ''}
    </div>
    <div class="al-resultado" data-resultado></div>
    <div class="erro oculto"></div>
    <div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">Salvar avaliação</button></div></form>`;
    $('#modal').classList.remove('oculto');
    const form = $('form', caixa);
    const ler = () => ({
      uf: form.uf.value, data: form.data.value, unidade_id: global ? form.unidade_id.value : (a ? a.unidade_id : S.me.unidade_id),
      tipologias: $$('[name=tip]:checked', form).map((x) => x.value),
      inmet: form.inmet.value, cemaden_geo: form.cemaden_geo.value, cemaden_secas: form.cemaden_secas.value, umidade: form.umidade.value,
      vigiar: form.vigiar.value, defesa_civil: form.defesa_civil.value, saude: form.saude.value,
      solicitacao_diretoria: form.solicitacao_diretoria.checked, municipios: form.municipios.value.trim(), observacoes: form.observacoes.value.trim(),
      ...(a ? { ativo: form.ativo.value === 'true' } : {}),
    });
    const atualizar = () => {
      const d = ler(), r = AL.calcular(d);
      $$('[data-fonte]', form).forEach((el) => el.classList.toggle('oculto', !r.usa[el.dataset.fonte]));
      $('.al-sem-tip', form).classList.toggle('oculto', d.tipologias.length > 0);
      const un = AL.umidNivel(d.umidade === '' ? null : Number(d.umidade));
      $('[data-umid-nivel]', form).textContent = un ? '→ ' + un : '';
      const [, nome, cor, tx, desc] = AL.nivelInfo(r.nivel);
      $('[data-resultado]', form).innerHTML = d.tipologias.length ? `<div class="al-res-nivel" style="background:${cor};color:${tx}"><small>Nível de alerta</small><b>${esc(nome)}</b><span>${esc(desc)}</span></div>
        <div>${r.critico_rebaixado ? '<p class="sub" style="margin:0 0 6px">As fontes chegaram ao grau máximo, mas "Crítico" só é confirmado com estabelecimento de saúde afetado.</p>' : ''}
        ${r.pendencias.length ? `<ul class="al-pend">${r.pendencias.map((p) => `<li>⚠ ${esc(p)}</li>`).join('')}</ul>` : '<p class="sub" style="margin:0">Sem pendências.</p>'}</div>` : '';
    };
    form.addEventListener('input', atualizar);
    form.addEventListener('change', (e) => {
      if (e.target.name === 'uf' && global && !a) { const b = AL.basesDaUF(e.target.value)[0]; if (b) form.unidade_id.value = b.id; }
      atualizar();
    });
    atualizar();
    const fechar = (x) => { $('#modal').classList.add('oculto'); resolve(x); };
    $('[data-cancelar]', caixa).onclick = () => fechar(null);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = ler(), er = $('.erro', form);
      if (!d.tipologias.length) { er.textContent = 'Marque ao menos uma tipologia.'; er.classList.remove('oculto'); return; }
      const btn = $('[type=submit]', form); btn.disabled = true;
      try { fechar(await D.salvarAlerta(a?.id, d)); }
      catch (e) { er.textContent = e.message; er.classList.remove('oculto'); btn.disabled = false; }
    };
  });
}

// ---------------------------------------------------------------------
// Cartão de um monitoramento
// ---------------------------------------------------------------------
function cartaoAlerta(a, acoes = true) {
  const u = AL.usa(a.tipologias);
  const val = (k) => (k === 'umidade' ? `${String(a.umidade).replace('.', ',')}% (${esc(a.umidade_nivel)})` : k === 'saude' ? esc(a.saude || 'Ainda não avaliado') : esc(a[k] || '—'));
  const fontes = Object.keys(AL.FONTES).filter((k) => u[k]).map((k) => `<div><small>${esc(AL.FONTES[k].rotulo)}</small>${a[k] != null || k === 'saude' ? val(k) : '—'}</div>`).join('');
  const cor = AL.nivelInfo(a.nivel)[2];
  return `<div class="al-cartao ${a.ativo ? '' : 'encerrado'}" style="border-left-color:${cor}">
    <div class="ev-cab"><b>${esc(a.uf)} · ${esc(Mapa.nomeUF(a.uf))}</b><span>${a.solicitacao_diretoria ? '<span class="al-dir">Solicitado pela Diretoria</span> ' : ''}${AL.etq(a.nivel)}</span></div>
    <div class="al-tips">${a.tipologias.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
    <div class="ev-grade al-vals">${fontes}</div>
    ${a.pendencias?.length ? `<ul class="al-pend">${a.pendencias.map((p) => `<li>⚠ ${esc(p)}</li>`).join('')}</ul>` : ''}
    ${a.municipios ? `<p class="al-txt"><small>Municípios / localidades</small>${esc(a.municipios)}</p>` : ''}
    ${a.observacoes ? `<p class="al-txt"><small>Observações</small>${esc(a.observacoes).replace(/\n/g, '<br>')}</p>` : ''}
    <div class="ev-rod"><span class="sub">${esc(a.unidade_sigla || '')} · avaliação de ${dataBR(a.data)} · atualizado por ${esc(a.atualizado_por_nome || a.criado_por_nome || '—')} em ${dataHoraBR(a.atualizado_em)}${a.ativo ? '' : ' · <b>encerrado</b>'}</span>
    ${acoes ? `<span class="acoes"><button class="sec peq" data-al-hist="${a.id}">Histórico (${a.avaliacoes || 1})</button>${podeEditarAlerta(a) ? `<button class="peq" data-al-ed="${a.id}">Atualizar</button>
      <button class="sec peq" data-al-fim="${a.id}">${a.ativo ? 'Encerrar' : 'Reabrir'}</button>${podeMissoes() || podeGerir(a.unidade_id) ? `<button class="sec peq" data-al-ex="${a.id}">Excluir</button>` : ''}` : ''}</span>` : ''}</div></div>`;
}
function ligarAlertas(c, lista) {
  const achar = (id) => lista.find((x) => x.id === Number(id));
  $$('[data-al-ed]', c).forEach((b) => (b.onclick = tentar(async () => { if (await formAlerta(achar(b.dataset.alEd))) { aviso('Avaliação registrada'); navegar(); } })));
  $$('[data-al-fim]', c).forEach((b) => (b.onclick = tentar(async () => {
    const a = achar(b.dataset.alFim);
    if (a.ativo && !confirm('Encerrar este monitoramento? Ele sai do mapa, mas o histórico fica guardado.')) return;
    await D.salvarAlerta(a.id, { ...a, ativo: !a.ativo }); aviso(a.ativo ? 'Monitoramento encerrado' : 'Monitoramento reaberto'); navegar();
  })));
  $$('[data-al-ex]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm('Excluir este monitoramento e todo o histórico? Se o evento só terminou, prefira "Encerrar".')) return;
    await D.excluirAlerta(b.dataset.alEx); aviso('Excluído'); navegar();
  })));
  $$('[data-al-hist]', c).forEach((b) => (b.onclick = tentar(async () => {
    const a = achar(b.dataset.alHist), h = await D.historicoAlerta(a.id);
    janela(`<h2>Histórico — ${esc(a.uf)} · ${esc(a.tipologias.join(', '))}</h2><p class="sub">Cada linha é uma avaliação salva.</p>
      <div class="tabela-wrap"><table><thead><tr><th>Avaliação</th><th>Nível</th><th>Fontes</th><th>Observações</th><th>Registrado por</th></tr></thead><tbody>${h.map((x) => {
        const d = x.dados, uu = AL.usa(d.tipologias || []);
        return `<tr><td>${dataBR(x.data)}<div class="sub" style="margin:0">${dataHoraBR(x.criado_em)}</div></td><td>${AL.etq(x.nivel)}${d.ativo === false ? '<div class="sub" style="margin:0">encerrado</div>' : ''}</td>
          <td class="obs">${Object.keys(AL.FONTES).filter((k) => uu[k]).map((k) => `${esc(AL.FONTES[k].rotulo)}: <b>${esc(k === 'umidade' && d.umidade != null ? d.umidade + '%' : d[k] || (k === 'saude' ? 'não avaliado' : '—'))}</b>`).join('<br>')}</td>
          <td class="obs">${esc(d.observacoes || '')}</td><td>${esc(x.usuario_nome || '—')}</td></tr>`;
      }).join('')}</tbody></table></div>`);
  })));
}

// ---------------------------------------------------------------------
// Tela principal
// ---------------------------------------------------------------------
async function telaMonitoramento(c) {
  const q = qs();
  const f = { unidade_id: q.get('unidade_id'), uf: q.get('uf'), nivel: q.get('nivel'), todos: !!q.get('encerrados') };
  let lista;
  try { lista = await D.alertas({ todos: f.todos, unidade_id: f.unidade_id }); }
  catch (e) { if (/alertas/.test(e.message)) { c.innerHTML = '<h1>Monitoramento de eventos</h1><div class="cartao">Este módulo fica disponível depois da atualização 03 do banco.</div>'; return; } throw e; }
  const ativos = lista.filter((a) => a.ativo);
  let mostrar = lista;
  if (f.uf) mostrar = mostrar.filter((a) => a.uf === f.uf);
  if (f.nivel !== null && f.nivel !== '') mostrar = mostrar.filter((a) => (f.nivel === 'p' ? a.nivel == null : a.nivel === Number(f.nivel)));
  mostrar = [...mostrar].sort((a, b) => (b.ativo - a.ativo) || (AL.ordem(b.nivel) - AL.ordem(a.nivel)) || a.uf.localeCompare(b.uf));
  const cont = (n) => ativos.filter((a) => a.nivel === n).length;
  // UFs em alerta (pior nível de cada UF)
  const porUF = {};
  ativos.forEach((a) => (porUF[a.uf] ||= []).push(a));
  const ufsOrd = Object.entries(porUF).map(([uf, l]) => ({ uf, l, n: AL.pior(l) })).sort((a, b) => AL.ordem(b.n) - AL.ordem(a.n) || a.uf.localeCompare(b.uf));
  const bases = S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa);
  c.innerHTML = `<div class="topo"><div><h1>Monitoramento de eventos</h1><p class="sub">Matriz de classificação de alertas — preenchida pelas bases regionais · ${dataBR(hojeISO())}</p></div>
    <div class="acoes">${podeAlertas() ? '<button data-novo>+ Novo monitoramento</button>' : ''}<button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="al-kpis">${AL.NIVEIS.slice().reverse().map(([n, nome, cor, tx]) => `<a href="#/monitoramento?nivel=${n}" class="al-kpi ${f.nivel === String(n) ? 'sel' : ''}" style="--c:${cor};--t:${tx}"><b>${cont(n)}</b><span>${nome}</span></a>`).join('')}
    <a href="#/monitoramento?nivel=p" class="al-kpi ${f.nivel === 'p' ? 'sel' : ''}" style="--c:${AL.PREENCHER[1]};--t:${AL.PREENCHER[2]}"><b>${ativos.filter((a) => a.nivel == null).length}</b><span>Preencher critérios</span></a></div>
  <div class="grade mapa-grade">
    <div class="cartao"><h2>Mapa de alertas por UF</h2><p class="sub">Cada estado mostra o nível mais alto entre os eventos monitorados. Clique num estado para ver os monitoramentos dele.</p>
      ${Mapa.svg({ estados: estadosAlerta(ativos, (uf) => `#/monitoramento?uf=${uf}`), marcadores: bases.filter((b) => b.latitude != null).map((b) => ({ lat: b.latitude, lon: b.longitude, rotulo: b.sigla, cor: '#0b1f52', href: `#/bases/${b.id}`, dica: b.nome })), rotulos: true })}
      ${legendaAlerta()}</div>
    <div class="cartao"><h2>UFs em monitoramento (${ufsOrd.length})</h2>
      ${ufsOrd.length ? `<div class="al-ufs">${ufsOrd.map((x) => `<a href="#/monitoramento?uf=${x.uf}" class="${f.uf === x.uf ? 'sel' : ''}"><b>${x.uf}</b><span>${esc(Mapa.nomeUF(x.uf))}<small>${esc([...new Set(x.l.flatMap((a) => a.tipologias))].join(', '))}</small></span>${AL.etq(x.n)}</a>`).join('')}</div>`
        : `<p class="vazio">Nenhum evento em monitoramento.${podeAlertas() ? ' Clique em <b>+ Novo monitoramento</b>.' : ''}</p>`}
      <details style="margin-top:12px"><summary>O que significa cada nível</summary><ul class="al-legenda-txt">${AL.NIVEIS.map(([, n, cor, tx, d]) => `<li><span class="al-etq" style="background:${cor};color:${tx}">${n}</span> ${esc(d)}</li>`).join('')}</ul>
        <p class="sub">"Crítico" só é confirmado quando há alerta no grau máximo <b>e</b> estabelecimento de saúde afetado. Ausência de dado ("Sem cobertura", "Não se aplica") nunca é tratada como calmo.</p></details>
    </div>
  </div>
  <div class="topo" style="margin-top:6px"><h2 class="secao" style="margin:0">${f.uf ? `Monitoramentos em ${esc(Mapa.nomeUF(f.uf))}` : 'Monitoramentos'} (${mostrar.length})</h2>
    <div class="filtros">${ehGlobal() ? `<div class="campo"><label>Base</label><select data-filtro="unidade_id"><option value="">Todas</option>${bases.map((b) => `<option value="${b.id}" ${String(b.id) === f.unidade_id ? 'selected' : ''}>${esc(b.sigla)}</option>`).join('')}</select></div>` : ''}
      <div class="campo"><label>UF</label><select data-filtro="uf"><option value="">Todas</option>${Mapa.UFS.map((u) => `<option ${u === f.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="check"><label><input type="checkbox" data-filtro="encerrados" ${f.todos ? 'checked' : ''}> Mostrar encerrados</label></div>
      ${f.uf || f.nivel ? '<a class="botao sec" href="#/monitoramento">Limpar filtros</a>' : ''}</div></div>
  ${mostrar.length ? `<div class="ev-lista">${mostrar.map((a) => cartaoAlerta(a)).join('')}</div>` : '<div class="cartao"><p class="vazio">Nenhum monitoramento com esses filtros.</p></div>'}
  <details class="cartao" style="margin-top:18px"><summary><h2 style="display:inline">Painel por UF — situação das 27 UFs</h2></summary>
    <div class="tabela-wrap" style="margin-top:10px"><table><thead><tr><th>UF</th><th>Base regional</th><th>Última avaliação</th><th>Nível</th><th>Eventos</th><th>Pendências</th></tr></thead><tbody>
    ${Mapa.UFS.map((uf) => { const l = porUF[uf] || []; const ult = l.reduce((m, a) => (!m || a.data > m ? a.data : m), null);
      return `<tr><td><b>${uf}</b></td><td>${esc(AL.basesDaUF(uf).map((b) => b.sigla).join(', ') || '—')}</td><td>${ult ? dataBR(ult) : '<span class="sub">Sem avaliação</span>'}</td>
        <td>${l.length ? AL.etq(AL.pior(l)) : ''}</td><td>${esc([...new Set(l.flatMap((a) => a.tipologias))].join(', '))}</td><td class="obs">${esc([...new Set(l.flatMap((a) => a.pendencias || []))].join(' · '))}</td></tr>`; }).join('')}
    </tbody></table></div></details>
  <details class="cartao"><summary><h2 style="display:inline">Fontes — onde buscar cada dado</h2></summary><div class="tabela-wrap" style="margin-top:10px"><table><thead><tr><th>Fonte</th><th>Usada em</th><th>O que fornece</th></tr></thead><tbody>
    ${[['inmet', 'Geo-Hidrológico, Meteorológicos'], ['cemaden_geo', 'Geo-Hidrológico'], ['cemaden_secas', 'Estiagem/Seca'], ['umidade', 'Baixa Umidade do ar'], ['vigiar', 'Incêndio Florestal'], ['defesa_civil', 'Todas']]
      .map(([k, uso]) => `<tr><td>${AL.FONTES[k].link ? `<a href="${esc(AL.FONTES[k].link)}" target="_blank" rel="noopener">${esc(AL.FONTES[k].rotulo)} ↗</a>` : esc(AL.FONTES[k].rotulo)}</td><td>${uso}</td><td class="obs">${esc(AL.FONTES[k].ajuda)}</td></tr>`).join('')}
    </tbody></table></div></details>`;
  ligarFiltros(c); G.ligarDicas(c); ligarAlertas(c, lista);
  const nv = $('[data-novo]', c);
  if (nv) nv.onclick = tentar(async () => { if (await formAlerta()) { aviso('Monitoramento registrado'); navegar(); } });
  $('[data-csv]', c).onclick = () => baixarCSV('monitoramento-eventos', mostrar, [[(a) => dataBR(a.data), 'Data'], ['uf', 'UF'], ['unidade_sigla', 'Base Regional'],
    [(a) => a.tipologias.join(', '), 'Tipo de Desastre'], ['inmet', 'Previsão INMET'], ['cemaden_geo', 'Risco CEMADEN (Geo-Hidrológico)'], ['cemaden_secas', 'Nível CEMADEN Secas'],
    [(a) => (a.umidade == null ? '' : String(a.umidade).replace('.', ',')), 'Umidade do ar %'], ['umidade_nivel', 'Nível umidade'], ['vigiar', 'Painel Vigiar'], ['defesa_civil', 'Alerta DC estadual'],
    [(a) => (a.solicitacao_diretoria ? 'Sim' : 'Não'), 'Solicitação da Diretoria'], ['saude', 'Estabelecimentos de saúde afetados?'], ['pontos', 'Pontuação máx.'],
    [(a) => AL.nivelInfo(a.nivel)[1], 'Nível'], [(a) => (a.pendencias || []).join('; '), 'Pendência'], ['municipios', 'Municípios'], ['observacoes', 'Observações'],
    [(a) => (a.ativo ? 'Em monitoramento' : 'Encerrado'), 'Situação'], [(a) => dataHoraBR(a.atualizado_em), 'Atualizado em']]);
}

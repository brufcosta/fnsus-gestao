// =====================================================================
// Módulos da nova organização do sistema
// Dashboard e Relatório · Planejamento e Monitoramento · Núcleos · Bases
// (carregado antes de app.js; usa as funções de app.js na hora em que roda)
// =====================================================================

const ROTULOS2 = {
  tipoInstr: { contrato: 'Contrato', compra: 'Compra / aquisição', ted: 'TED', convenio: 'Convênio', termo_cooperacao: 'Termo de cooperação', ata_registro: 'Ata de registro de preços', outro: 'Outro' },
  sitInstr: { planejamento: 'Planejamento', em_tramitacao: 'Em tramitação', vigente: 'Vigente', em_execucao: 'Em execução', aguardando: 'Aguardando terceiros', concluido: 'Concluído', encerrado: 'Encerrado', suspenso: 'Suspenso', cancelado: 'Cancelado' },
  categoriaDoc: { relatorio: 'Relatório', documento: 'Documento', ata: 'Ata', nota_tecnica: 'Nota técnica', apresentacao: 'Apresentação', boletim: 'Boletim', outro: 'Outro' },
};
const NUCLEOS_MENU = ['NGPP', 'NMO', 'NGBR', 'NEP'];

const unidadePorSigla = (s) => S.unidades.find((u) => u.sigla === s);
const unidadeId = (id) => S.unidades.find((u) => u.id === Number(id));
const linhasTexto = (t) => String(t || '').split(/\r?\n/).map((x) => x.replace(/^\s*[-•*·]\s*/, '').trim()).filter(Boolean);
const listaHTML = (t, vazio = '') => { const l = linhasTexto(t); return l.length ? `<ul class="lista-simples">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : (vazio ? `<p class="sub">${vazio}</p>` : ''); };
const ehNMO = () => S.me.unidade_id && unidadeId(S.me.unidade_id)?.sigla === 'NMO';
const podeMissoes = () => ehGlobal() || ehNMO();
const podeEditarDaUnidade = (uid) => podeMissoes() || S.me.unidade_id === Number(uid);
const periodoEvento = (ev) => ev.periodo_texto || (ev.data_inicio ? `${dataBR(ev.data_inicio)}${ev.data_fim ? ' a ' + dataBR(ev.data_fim) : ''}` : 'A definir');
const optBases = () => S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa).map((u) => ({ value: u.id, label: `${u.sigla} — ${u.nome}` }));
const tamanhoArq = (n) => (n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// ---------------------------------------------------------------------
// Eventos e missões
// ---------------------------------------------------------------------
// Tabelas por base, como no "Monitoramento geral de eventos"
function tabelasEventosPorBase(lista) {
  const grupos = {};
  lista.forEach((ev) => (grupos[ev.unidade_id] ||= { nome: ev.unidade_tipo === 'base_regional' ? ev.unidade_nome.replace('Base Regional', 'Base') : ev.unidade_nome, ordem: ev.unidade_ordem || 0, l: [] }).l.push(ev));
  return Object.values(grupos).sort((a, b) => a.ordem - b.ordem).map((g) => `<table class="ev-tab"><thead><tr><th>${esc(g.nome)} · Local</th><th>Evento</th><th>Status</th><th>Nível</th></tr></thead>
    <tbody>${g.l.map((ev) => `<tr><td><b>${esc(ev.local)} · ${esc(ev.uf)}</b></td><td>${esc((ev.tipologias || []).join(', ') || ev.tipo_evento || '—')}</td><td>${Mapa.etiqueta(ev.status)}</td><td>${EV.etq(ev.nivel, true)}</td></tr>`).join('')}</tbody></table>`).join('');
}

// ---------------------------------------------------------------------
// Boletins das bases
// ---------------------------------------------------------------------
const monitTexto = (m) => (m || []).map((x) => `${x.uf}: ${x.texto}`).join('\n');
function monitParse(t) {
  return linhasTexto(t).map((l) => {
    const m = l.match(/^([A-Za-z]{2}(?:\s*\/\s*[A-Za-z]{2})*)\s*[:\-–—]\s*(.+)$/);
    return m ? { uf: m[1].toUpperCase().replace(/\s+/g, ''), texto: m[2].trim() } : { uf: '', texto: l };
  });
}
async function formBoletim(unidade, b) {
  const campos = [
    { nome: 'data', rotulo: 'Data do boletim', tipo: 'date', obrigatorio: true, valor: hojeISO() },
    { nome: 'nivel', rotulo: 'Nível de acionamento', tipo: 'lista', sugestoes: ['Nível I – Monitoramento', 'Nível II – Alerta', 'Nível III – Mobilização', 'Sobreaviso', 'Normalidade'] },
    { nome: 'fonte', rotulo: 'Fonte', largo: true, ajuda: 'Ex.: Resumo Executivo de Eventos nº 013/2026 (RS, SC e PR, 21/12, 12h)' },
    { nome: 'acoes', rotulo: 'Ações da base (um item por linha)', tipo: 'textarea', largo: true },
    { nome: 'proximos_passos', rotulo: 'Próximos passos e pendências (um item por linha)', tipo: 'textarea', largo: true },
    { nome: 'monitoramento', rotulo: 'Monitoramento da base — uma linha por item, começando pela UF', tipo: 'textarea', largo: true,
      ajuda: 'Ex.: RS: Rio Uruguai em Uruguaiana com 8,63 m, acima da cota de inundação…' },
  ];
  const v = b ? { ...b, monitoramento: monitTexto(b.monitoramento) } : {};
  const r = await formulario(`${b ? 'Editar' : 'Novo'} boletim — ${unidade.nome}`, campos, v, {
    enviar: (d) => D.salvarBoletim(b?.id, { ...d, unidade_id: unidade.id, monitoramento: monitParse(d.monitoramento) }) });
  if (r) { aviso('Boletim salvo'); navegar(); }
}
const boletimHTML = (b) => `<div class="boletim">
  <p class="sub" style="margin:0 0 8px"><b>Boletim de ${dataBR(b.data)}</b>${b.nivel ? ` · ${esc(b.nivel)}` : ''} · registrado por ${esc(b.criado_por_nome || '—')}</p>
  ${b.fonte ? `<p class="fonte">Fonte: ${esc(b.fonte)}</p>` : ''}
  ${b.acoes || b.proximos_passos ? `<h3>Ações da base</h3>${listaHTML(b.acoes)}${b.proximos_passos ? `<p style="margin:6px 0 2px"><b>Próximos passos</b></p>${listaHTML(b.proximos_passos)}` : ''}` : ''}
  ${(b.monitoramento || []).length ? `<h3>Monitoramento da base</h3><table class="monit"><thead><tr><th>UF</th><th>O que está sendo monitorado</th></tr></thead>
    <tbody>${b.monitoramento.map((m) => `<tr><td><b>${esc(m.uf)}</b></td><td>${esc(m.texto)}</td></tr>`).join('')}</tbody></table>` : ''}</div>`;

// ---------------------------------------------------------------------
// Documentos (núcleos e bases)
// ---------------------------------------------------------------------
async function blocoDocumentos(unidade) {
  const docs = await D.documentos(unidade.id).catch(() => null);
  const pode = ehGlobal() || S.me.unidade_id === unidade.id;
  return `<div class="cartao" data-docs="${unidade.id}"><div class="topo" style="margin:0 0 10px"><h2 style="margin:0">Documentos e relatórios</h2>
    ${pode ? '<button class="sec peq" data-doc-novo>+ Enviar arquivo</button>' : ''}</div>
    ${docs == null ? '<p class="sub">Os documentos ficam disponíveis depois da atualização 02 do banco.</p>'
      : docs.length ? `<div class="tabela-wrap"><table><thead><tr><th>Documento</th><th>Tipo</th><th>Enviado por</th><th>Data</th><th></th></tr></thead><tbody>${docs.map((d) => `<tr>
      <td><b>${esc(d.titulo)}</b><div class="sub" style="margin:0">${esc(d.nome_arquivo || '')}${d.tamanho ? ' · ' + tamanhoArq(d.tamanho) : ''}${d.descricao ? ' · ' + esc(d.descricao) : ''}</div></td>
      <td>${esc(ROTULOS2.categoriaDoc[d.categoria] || d.categoria)}</td><td>${esc(d.criado_por_nome || '—')}</td><td>${dataBR(d.criado_em)}</td>
      <td><span class="acoes"><button class="sec peq" data-doc-abrir="${d.id}">Abrir</button><button class="sec peq" data-doc-baixar="${d.id}">Baixar</button>
      ${podeGerir(unidade.id) || d.criado_por === S.me.id ? `<button class="sec peq" data-doc-ex="${d.id}">Excluir</button>` : ''}</span></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="vazio">Nenhum documento enviado ainda.</p>'}</div>`;
}
function ligarDocumentos(c, unidade, docsCache) {
  const box = $(`[data-docs="${unidade.id}"]`, c); if (!box) return;
  const lista = async () => docsCache || (docsCache = await D.documentos(unidade.id));
  const novo = $('[data-doc-novo]', box);
  if (novo) novo.onclick = tentar(async () => {
    const caixa = $('#modal .modal-caixa');
    caixa.innerHTML = `<h2>Enviar arquivo — ${esc(unidade.nome)}</h2><form><div class="campos">
      <div class="campo largo"><label>Arquivo * (PDF, Word, Excel, PowerPoint ou imagem — até 25 MB)</label><input type="file" name="arquivo" required
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.csv,.txt,.png,.jpg,.jpeg"></div>
      ${campoHTML({ nome: 'titulo', rotulo: 'Título', largo: true, ajuda: 'Se ficar em branco, usa o nome do arquivo' })}
      ${campoHTML({ nome: 'categoria', rotulo: 'Tipo', tipo: 'select', opcoes: opts(ROTULOS2.categoriaDoc), vazio: false, valor: 'relatorio' })}
      ${campoHTML({ nome: 'descricao', rotulo: 'Descrição (opcional)', largo: true })}</div><div class="erro oculto"></div>
      <div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">Enviar</button></div></form>`;
    $('#modal').classList.remove('oculto');
    const form = $('form', caixa);
    $('[data-cancelar]', caixa).onclick = () => $('#modal').classList.add('oculto');
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        await D.enviarDocumento(unidade.id, form.elements.arquivo.files[0], { titulo: form.elements.titulo.value.trim(), categoria: form.elements.categoria.value, descricao: form.elements.descricao.value.trim() });
        $('#modal').classList.add('oculto'); aviso('Arquivo enviado'); navegar();
      } catch (e) { const er = $('.erro', form); er.textContent = e.message; er.classList.remove('oculto'); btn.disabled = false; btn.textContent = 'Enviar'; }
    };
  });
  const achar = async (id) => (await lista()).find((d) => d.id === Number(id));
  $$('[data-doc-abrir]', box).forEach((b) => (b.onclick = tentar(async () => {
    const w = window.open('', '_blank'); const d = await achar(b.dataset.docAbrir);
    const url = await D.linkDocumento(d.caminho);
    if (w) w.location = url; else location.href = url;
  })));
  $$('[data-doc-baixar]', box).forEach((b) => (b.onclick = tentar(async () => {
    const d = await achar(b.dataset.docBaixar);
    const a = document.createElement('a'); a.href = await D.linkDocumento(d.caminho, d.nome_arquivo || true); document.body.appendChild(a); a.click(); a.remove();
  })));
  $$('[data-doc-ex]', box).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm('Excluir este documento definitivamente?')) return;
    await D.excluirDocumento(await achar(b.dataset.docEx)); aviso('Documento excluído'); navegar();
  })));
}

// ---------------------------------------------------------------------
// Equipe resumida (núcleos e bases)
// ---------------------------------------------------------------------
// Resumo da equipe (os nomes e dados ficam só no cadastro da equipe, sem repetir aqui)
function equipeHTML(eq, unidade) {
  const ativos = eq.filter((p) => p.situacao === 'ativo'), afast = eq.filter((p) => p.situacao === 'afastado'), vagas = eq.filter((p) => p.situacao === 'vaga');
  if (!eq.length) return '<p class="vazio">Nenhum profissional cadastrado nesta unidade.</p>';
  const porFuncao = {};
  [...ativos, ...afast].forEach((p) => { const k = p.cargo || p.categoria || 'Sem função informada'; porFuncao[k] = (porFuncao[k] || 0) + 1; });
  const funcoes = Object.entries(porFuncao).sort((a, b) => b[1] - a[1]);
  return `<div class="eq-resumo"><div><b>${ativos.length}</b><span>em atividade</span></div><div><b>${afast.length}</b><span>afastado(s)</span></div><div><b>${vagas.length}</b><span>vaga(s) em aberto</span></div></div>
    ${funcoes.length ? `<p class="sub" style="margin:10px 0 0">${funcoes.map(([f, n]) => `${n} ${esc(f)}`).join(' · ')}</p>` : ''}
    ${S.me.perfil !== 'profissional' && unidade ? `<p style="margin:10px 0 0"><a href="#/rh/cadastro?unidade_id=${unidade}">Ver a equipe no cadastro ›</a> · <a href="#/calendario">Disponibilidade ›</a></p>` : ''}`;
}

// ---------------------------------------------------------------------
// Bases Regionais
// ---------------------------------------------------------------------
const corBase = (evs) => { const piores = evs.map((e) => Mapa.ST[e.status]?.ordem ?? 9); const m = Math.min(9, ...piores); return m <= 2 ? Mapa.STATUS[m][2] : '#0f7e86'; };
async function telaBases(c) {
  const [eventos, boletins] = await Promise.all([D.eventos(), D.ultimosBoletins().catch(() => [])]);
  const bases = S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa);
  const central = unidadePorSigla('DIREÇÃO');
  const evDe = (id) => eventos.filter((e) => e.unidade_id === id);
  const bolDe = (id) => boletins.find((b) => b.unidade_id === id);
  const mk = bases.filter((b) => b.latitude != null).map((b) => {
    const evs = evDe(b.id);
    return { lat: b.latitude, lon: b.longitude, rotulo: b.sigla, cor: corBase(evs), href: `#/bases/${b.id}`,
      dica: `${b.nome} — ${b.cidade || ''}${evs.length ? ` · ${evs.length} evento(s) em acompanhamento` : ' · sem eventos em acompanhamento'}` };
  });
  if (central?.latitude != null) mk.push({ lat: central.latitude, lon: central.longitude, rotulo: 'Base Central', cor: '#0b1f52', dica: 'Base Central — Brasília/DF (Direção da FN-SUS)' });
  c.innerHTML = `<div class="topo"><div><h1>Bases Regionais</h1><p class="sub">Rede territorial de prontidão · clique numa base no mapa ou na lista para abrir a ficha</p></div>
    ${podeMissoes() ? '<div class="acoes"><a class="botao sec" href="#/eventos">Ver missões e eventos</a></div>' : ''}</div>
  <div class="grade mapa-grade">
    <div class="cartao"><h2>Mapa das bases</h2>${Mapa.svg({ estados: Mapa.estadosPorSituacao(eventos), marcadores: mk, rotulos: true, classe: 'com-bases' })}
      <div class="g-legenda m-leg"><span><i style="background:#0f7e86;border-radius:50%"></i>Base regional</span><span><i style="background:#3b6fd1;border-radius:50%"></i>Base com missão ou potencial missão</span><span><i style="background:#0b1f52;border-radius:50%"></i>Base Central</span></div>
      ${Mapa.legenda()}</div>
    <div class="bases-lista">${bases.map((b) => {
      const evs = evDe(b.id), bol = bolDe(b.id);
      return `<a class="base-item" href="#/bases/${b.id}"><span class="base-pino" style="background:${corBase(evs)}"></span>
        <span class="base-txt"><b>${esc(b.nome)}</b><small>${esc([b.cidade, b.uf].filter(Boolean).join(' · '))}${b.ufs_abrangencia ? ` · abrange ${esc(b.ufs_abrangencia)}` : ''}</small>
        <span class="base-st">${evs.length ? evs.slice(0, 3).map((e) => Mapa.etiqueta(e.status) + ` <span class="sub">${esc(e.local)}</span>`).join(' ') : '<span class="sub">Sem eventos em acompanhamento</span>'}</span></span>
        <span class="base-bol">${bol ? `Boletim<br><b>${dataBR(bol.data).slice(0, 5)}</b>` : '<span class="sub">sem boletim</span>'}</span></a>`;
    }).join('')}</div>
  </div>`;
  G.ligarDicas(c);
}

async function telaBase(c, id) {
  const b = unidadeId(id);
  if (!b) throw new Error('Base não encontrada');
  const [eventos, boletins, equipe] = await Promise.all([D.eventos({ unidade_id: b.id, todos: true }), D.boletins({ unidade_id: b.id, limite: 20 }).catch(() => []), D.equipeUnidade(b.id).catch(() => [])]);
  const ativos = eventos.filter((e) => e.ativo), encerrados = eventos.filter((e) => !e.ativo);
  const ultimo = boletins[0];
  const pode = podeEditarDaUnidade(b.id);
  const geo = b.latitude != null ? `${b.latitude},${b.longitude}` : [b.endereco, b.cep, 'Brasil'].filter(Boolean).join(', ');
  c.innerHTML = `<div class="topo"><div><p class="sobre"><a href="#/bases">Bases Regionais</a> ›</p><h1>${esc(b.nome)}</h1>
    <p class="sub">${esc([b.cidade, b.uf].filter(Boolean).join(' · '))}${b.ufs_abrangencia ? ` · abrangência: ${esc(b.ufs_abrangencia)}` : ''}</p></div>
    <div class="acoes">${pode ? '<button data-bol-novo>+ Novo boletim</button>' : ''}${podeGerir(b.id) ? '<button class="sec" data-ficha>Editar ficha</button>' : ''}</div></div>
  <div class="grade base-topo">
    <div class="cartao"><h2>Ficha da base</h2><dl class="dados">
      <div><dt>Situação</dt><dd>${esc(b.situacao_implantacao || '—')}${b.data_implantacao ? ` desde ${dataBR(b.data_implantacao)}` : ''}</dd></div>
      <div><dt>Local</dt><dd>${esc(b.local_sede || '—')}</dd></div>
      <div style="grid-column:1/-1"><dt>Endereço</dt><dd>${esc(b.endereco || '—')}${b.cep ? ` · CEP ${esc(b.cep)}` : ''}</dd></div></dl>
      ${geo ? `<p class="acoes" style="margin-top:12px"><a class="botao sec" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(geo)}">📍 Ver no mapa</a>
        <a class="botao sec" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(geo)}">Como chegar</a></p>` : ''}
      ${b.descricao ? `<p>${esc(b.descricao)}</p>` : ''}</div>
    <div class="cartao"><h2>Tipologias frequentes e cenários</h2>
      <div class="cenarios"><div><h4>⚠ Ameaças</h4><p>${esc(b.ameacas || '—')}</p></div><div><h4>✚ Repercussões sanitárias</h4><p>${esc(b.repercussoes || '—')}</p></div>
      <div><h4>➜ Preparação e resposta</h4><p>${esc(b.preparacao || '—')}</p></div></div></div>
  </div>
  <div class="cartao"><div class="topo" style="margin:0 0 10px"><h2 style="margin:0">Eventos acompanhados pela base (${ativos.length})</h2>
    <span class="acoes">${pode ? '<button class="sec peq" data-ev-novo>+ Registrar evento</button>' : ''}<a class="botao sec peq" href="#/eventos?unidade_id=${b.id}">Ver no mapa de eventos</a></span></div>
    ${ativos.length ? tabelaEventos(ativos, { base: false }) : '<p class="vazio">Nenhum evento ativo.</p>'}
    ${encerrados.length ? `<details><summary>Eventos encerrados (${encerrados.length})</summary>${tabelaEventos(encerrados, { base: false })}</details>` : ''}</div>
  <div class="grade duas">
    <div class="cartao"><div class="topo" style="margin:0 0 6px"><h2 style="margin:0">Último boletim</h2>${ultimo && pode ? `<button class="sec peq" data-bol-ed="${ultimo.id}">Editar</button>` : ''}</div>
      ${ultimo ? boletimHTML(ultimo) : `<p class="vazio">Nenhum boletim registrado.${pode ? ' Clique em <b>+ Novo boletim</b> para registrar o primeiro.' : ''}</p>`}
      ${boletins.length > 1 ? `<details><summary>Boletins anteriores (${boletins.length - 1})</summary>${boletins.slice(1).map((x) => `<div class="bol-ant">${boletimHTML(x)}
        ${pode ? `<p class="acoes"><button class="sec peq" data-bol-ed="${x.id}">Editar</button>${podeGerir(b.id) || x.criado_por === S.me.id ? `<button class="sec peq" data-bol-ex="${x.id}">Excluir</button>` : ''}</p>` : ''}</div>`).join('')}</details>` : ''}</div>
  </div>
  <div class="cartao"><h2>Equipe da base</h2>${equipeHTML(equipe, b.id)}</div>
  ${await blocoDocumentos(b)}`;
  ligarLinhas(c); ligarDocumentos(c, b);
  const bn = $('[data-bol-novo]', c); if (bn) bn.onclick = tentar(() => formBoletim(b));
  const en = $('[data-ev-novo]', c); if (en) en.onclick = tentar(async () => { const id = await formEvento(null, { unidade_id: b.id }); if (id) { aviso('Evento registrado'); location.hash = `#/eventos/${id}`; } });
  $$('[data-bol-ed]', c).forEach((x) => (x.onclick = tentar(() => formBoletim(b, boletins.find((y) => y.id === Number(x.dataset.bolEd))))));
  $$('[data-bol-ex]', c).forEach((x) => (x.onclick = tentar(async () => { if (!confirm('Excluir este boletim?')) return; await D.excluirBoletim(x.dataset.bolEx); aviso('Boletim excluído'); navegar(); })));
  const fi = $('[data-ficha]', c); if (fi) fi.onclick = tentar(() => formFicha(b, true));
}
async function formFicha(u, base) {
  const campos = base ? [
    { nome: 'situacao_implantacao', rotulo: 'Situação', tipo: 'select', opcoes: optsLista(['Em funcionamento', 'Implantação prevista', 'Em implantação', 'Desativada']) },
    { nome: 'data_implantacao', rotulo: 'Data de implantação', tipo: 'date' },
    { nome: 'local_sede', rotulo: 'Local (instituição que abriga a base)' },
    { nome: 'ufs_abrangencia', rotulo: 'UFs de abrangência', ajuda: 'Separadas por vírgula. Ex.: RS, SC, PR' },
    { nome: 'endereco', rotulo: 'Endereço', largo: true },
    { nome: 'cep', rotulo: 'CEP' },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'number', extra: 'step="any"', ajuda: 'Ex.: -30.0120 (posição no mapa)' },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'number', extra: 'step="any"', ajuda: 'Ex.: -51.1620' },
    { nome: 'descricao', rotulo: 'Apresentação da base', tipo: 'textarea', largo: true },
    { nome: 'ameacas', rotulo: 'Ameaças (tipologias frequentes)', tipo: 'textarea', largo: true },
    { nome: 'repercussoes', rotulo: 'Repercussões sanitárias', tipo: 'textarea', largo: true },
    { nome: 'preparacao', rotulo: 'Preparação e resposta', tipo: 'textarea', largo: true },
  ] : [
    { nome: 'descricao', rotulo: 'Apresentação do núcleo', tipo: 'textarea', largo: true },
    { nome: 'atribuicoes', rotulo: 'Atribuições (uma por linha)', tipo: 'textarea', largo: true },
  ];
  const r = await formulario(`Editar ficha — ${u.nome}`, campos, u, {
    enviar: async (d) => { await D.salvarFicha(u.id, d); S.unidades = await D.unidades(); return true; } });
  if (r) { aviso('Ficha atualizada'); navegar(); }
}

// ---------------------------------------------------------------------
// Núcleos
// ---------------------------------------------------------------------
async function telaNucleo(c, id) {
  const u = unidadeId(id);
  if (!u) throw new Error('Núcleo não encontrado');
  const [equipe, pautas, tarefas] = await Promise.all([D.equipeUnidade(u.id).catch(() => []), D.pautas().catch(() => []), D.tarefas({ unidade_id: u.id }).catch(() => [])]);
  const pautasU = pautas.filter((p) => p.unidade_id === u.id && !['concluido', 'cancelado'].includes(p.situacao));
  const abertas = tarefas.filter((t) => !['concluida', 'cancelada'].includes(t.status));
  const acoes = abertas.filter((t) => t.tipo !== 'rotina'), rotinas = abertas.filter((t) => t.tipo === 'rotina');
  const prior = abertas.filter((t) => t.prioritaria || ['alta', 'critica'].includes(t.prioridade));
  const atras = abertas.filter((t) => t.atrasada);
  const porUO = contar(tarefas, (t) => t.uo);
  c.innerHTML = `<div class="topo"><div><p class="sobre">Núcleos ›</p><h1>${esc(u.nome)}</h1><p class="sub">${esc(u.sigla || '')} · equipe, atribuições, pautas, ações e documentos</p></div>
    <div class="acoes">${podeGerir(u.id) ? '<button class="sec" data-ficha>Editar apresentação e atribuições</button>' : ''}<a class="botao sec" href="#/tarefas?unidade_id=${u.id}">Ver todas as ações</a></div></div>
  <div class="grade kpi">${kpi(equipe.filter((p) => p.situacao !== 'vaga').length, 'Profissionais')}${kpi(pautasU.length, `<a href="#/pautas?unidade_id=${u.id}">Pautas ativas</a>`)}
    ${kpi(acoes.length, `<a href="#/tarefas?unidade_id=${u.id}&tipo=acao">Ações/atividades em aberto</a>`)}${kpi(rotinas.length, `<a href="#/tarefas?unidade_id=${u.id}&tipo=rotina">Rotinas</a>`)}
    ${kpi(prior.length, `<a href="#/tarefas?unidade_id=${u.id}&prioritarias=1">Prioritárias</a>`)}${kpi(atras.length, `<a href="#/tarefas?unidade_id=${u.id}&atrasadas=1">Vencidas</a>`, atras.length)}</div>
  <div class="grade duas">
    <div class="cartao"><h2>Apresentação e atribuições</h2>${u.descricao ? `<p>${esc(u.descricao)}</p>` : ''}
      ${listaHTML(u.atribuicoes, `Atribuições ainda não cadastradas.${podeGerir(u.id) ? ' Clique em "Editar apresentação e atribuições".' : ''}`)}</div>
    <div class="cartao"><h2>Ações e rotinas por área (UO)</h2>${porUO.length ? G.barras(porUO.slice(0, 12).map(([k, n]) => ({ rotulo: uoCurta(k), dica: `${k}: ${n}`, valor: n, href: `#/tarefas?unidade_id=${u.id}&uo=${encodeURIComponent(k === '(não informado)' ? '' : k)}` })))
      : '<p class="vazio">Nenhuma ação cadastrada.</p>'}</div>
  </div>
  <div class="grade duas">
    <div class="cartao"><h2>Pautas da Diretoria</h2>${pautasU.length ? `<ul class="lista-simples">${pautasU.map((p) => `<li><a href="#/pautas/${p.id}">${esc(p.titulo)}</a> <span class="sub">· ${esc(p.pontos_focais || 'sem ponto focal')}</span></li>`).join('')}</ul>` : '<p class="vazio">Nenhuma pauta ativa.</p>'}</div>
    <div class="cartao"><h2>Prioritárias e vencidas</h2>${[...new Set([...atras, ...prior])].length ? `<ul class="lista-simples">${[...new Set([...atras, ...prior])].slice(0, 15).map((t) => `<li><a href="#/tarefas/${t.id}">${esc(t.titulo)}</a>
      <span class="sub">· ${esc(t.responsavel_nome || '—')}${t.prazo ? ' · ' + dataBR(t.prazo) : ''}</span> ${t.atrasada ? etq('atraso', 'Vencida') : ''}</li>`).join('')}</ul>` : '<p class="vazio">Nenhuma ação prioritária ou vencida.</p>'}</div>
  </div>
  <div class="cartao"><h2>Equipe</h2>${equipeHTML(equipe, u.id)}</div>
  ${await blocoDocumentos(u)}`;
  ligarDocumentos(c, u); G.ligarDicas(c);
  const fi = $('[data-ficha]', c); if (fi) fi.onclick = tentar(() => formFicha(u, false));
}

// ---------------------------------------------------------------------
// Ações prioritárias
// ---------------------------------------------------------------------
async function telaPrioritarias(c) {
  const q = qs();
  const un = ehGlobal() ? q.get('unidade_id') : '';
  const lista = (await D.tarefas({ unidade_id: un, prioritarias: true })).filter((t) => !['concluida', 'cancelada'].includes(t.status));
  const vencidas = (await D.tarefas({ unidade_id: un, atrasadas: true })).filter((t) => !lista.some((x) => x.id === t.id));
  const todas = [...lista, ...vencidas];
  const grupos = {};
  todas.forEach((t) => (grupos[t.unidade_sigla || t.unidade_nome] ||= []).push(t));
  const linha = (t) => `<tr class="clicavel" data-ir="#/tarefas/${t.id}"><td><b>${esc(t.titulo)}</b><div class="sub" style="margin:0">${esc(t.uo || ROTULOS.tipoTarefa[t.tipo] || '')}</div></td>
    <td>${esc(t.responsavel_nome || '—')}${t.corresponsaveis ? `<div class="sub" style="margin:0">${esc(t.corresponsaveis)}</div>` : ''}</td>
    <td>${t.prioritaria ? etq('critica', 'Prioritária') : ''} ${etq(t.prioridade, ROTULOS.prioridade[t.prioridade])}</td><td>${etq(t.status, ROTULOS.status[t.status] || t.status)}</td>
    <td>${t.prazo ? dataBR(t.prazo) : esc(t.prazo_texto || '—')} ${t.atrasada ? etq('atraso', 'Vencida') : ''}</td><td>${esc(t.terceiros || '')}</td></tr>`;
  c.innerHTML = `<div class="topo"><div><h1>Ações prioritárias</h1><p class="sub">Ações marcadas como prioritárias ou de prioridade alta/crítica, e todas as vencidas · ${dataBR(hojeISO())}</p></div>
    <div class="filtros">${filtroUnidadeHTML(un)}</div></div>
  <div class="grade kpi">${kpi(lista.filter((t) => t.prioritaria).length, 'Marcadas como prioritárias')}${kpi(lista.filter((t) => ['alta', 'critica'].includes(t.prioridade)).length, 'Prioridade alta ou crítica')}
    ${kpi(todas.filter((t) => t.atrasada).length, 'Vencidas', todas.some((t) => t.atrasada))}${kpi(todas.filter((t) => t.status === 'aguardando').length, 'Aguardando terceiros')}</div>
  ${todas.length ? Object.entries(grupos).map(([g, l]) => `<div class="cartao"><h2>${esc(g)} <span class="sub">(${l.length})</span></h2><div class="tabela-wrap"><table>
    <thead><tr><th>Ação / atividade</th><th>Responsável</th><th>Prioridade</th><th>Situação</th><th>Prazo</th><th>Terceiros</th></tr></thead><tbody>${l.map(linha).join('')}</tbody></table></div></div>`).join('')
    : '<div class="cartao"><p class="vazio">Nenhuma ação prioritária ou vencida. Para marcar uma ação como prioritária, abra a ação e use "Editar".</p></div>'}`;
  ligarFiltros(c);
  $$('[data-ir]', c).forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.ir)));
}

// ---------------------------------------------------------------------
// Contratos, compras e TED
// ---------------------------------------------------------------------
const moeda = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
function alertaInstr(i) {
  if (['concluido', 'encerrado', 'cancelado'].includes(i.situacao)) return '';
  if (i.vencido) return etq('atraso', 'Vigência vencida');
  if (i.dias_vigencia != null && i.dias_vigencia <= 30) return etq('alta', `Vence em ${i.dias_vigencia} dia(s)`);
  if (i.dias_vigencia != null && i.dias_vigencia <= 90) return etq('media', `Vence em ${i.dias_vigencia} dias`);
  return '';
}
async function formInstrumento(i) {
  const campos = [
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: opts(ROTULOS2.tipoInstr), vazio: false, valor: 'contrato' },
    { nome: 'situacao', rotulo: 'Situação', tipo: 'select', opcoes: opts(ROTULOS2.sitInstr), vazio: false, valor: 'em_tramitacao' },
    ...(ehGlobal() ? [{ nome: 'unidade_id', rotulo: 'Unidade responsável', tipo: 'select', opcoes: optUnidades(), obrigatorio: true }] : []),
    { nome: 'objeto', rotulo: 'Objeto', obrigatorio: true, largo: true },
    { nome: 'numero', rotulo: 'Número (contrato, TED, ata…)' },
    { nome: 'processo_sei', rotulo: 'Processo SEI' },
    { nome: 'parceiro', rotulo: 'Contratada / parceiro / órgão' },
    { nome: 'valor', rotulo: 'Valor (R$)', ajuda: 'Ex.: 1.250.000,00' },
    { nome: 'vigencia_inicio', rotulo: 'Início da vigência', tipo: 'date' },
    { nome: 'vigencia_fim', rotulo: 'Fim da vigência', tipo: 'date' },
    { nome: 'responsavel', rotulo: 'Responsável / gestor', tipo: 'lista', sugestoes: await nomesPessoas().catch(() => []) },
    { nome: 'fiscal', rotulo: 'Fiscal', tipo: 'lista', sugestoes: await nomesPessoas().catch(() => []) },
    { nome: 'proxima_etapa', rotulo: 'Próxima etapa', largo: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
  ];
  const v = i ? { ...i, valor: i.valor == null ? '' : Number(i.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) } : { unidade_id: qs().get('unidade_id') || S.me.unidade_id };
  const r = await formulario(i ? 'Editar instrumento' : 'Novo contrato, compra ou TED', campos, v, { enviar: (d) => D.salvarInstrumento(i?.id, d).then(() => true) });
  if (r) { aviso('Registro salvo'); navegar(); }
}
async function telaInstrumentos(c) {
  const q = qs();
  const f = { unidade_id: q.get('unidade_id'), tipo: q.get('tipo'), situacao: q.get('situacao'), busca: q.get('busca') };
  let lista = await D.instrumentos(f).catch((e) => { if (/instrumentos/.test(e.message)) return null; throw e; });
  if (lista == null) { c.innerHTML = '<h1>Contratos, compras e TED</h1><div class="cartao">Este módulo fica disponível depois da atualização 02 do banco.</div>'; return; }
  if (q.get('alerta')) lista = lista.filter((i) => alertaInstr(i));
  const ativos = lista.filter((i) => !['concluido', 'encerrado', 'cancelado'].includes(i.situacao));
  const valorAtivo = ativos.reduce((a, i) => a + (Number(i.valor) || 0), 0);
  const sel = (nome, obj, rot) => `<div class="campo"><label>${rot}</label><select data-filtro="${nome}"><option value="">Todos</option>${Object.entries(obj).map(([k, v]) => `<option value="${k}" ${q.get(nome) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
  c.innerHTML = `<div class="topo"><div><h1>Contratos, compras e TED</h1><p class="sub">Acompanhamento de contratos, aquisições, TEDs, convênios e outros instrumentos</p></div>
    <div class="acoes"><button data-novo>+ Novo registro</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="grade kpi">${kpi(ativos.length, 'Em andamento')}${kpi(ativos.filter((i) => ['vigente', 'em_execucao'].includes(i.situacao)).length, 'Vigentes / em execução')}
    ${kpi(ativos.filter((i) => i.situacao === 'em_tramitacao' || i.situacao === 'planejamento').length, 'Em tramitação ou planejamento')}
    ${kpi(ativos.filter((i) => alertaInstr(i)).length, '<a href="#/instrumentos?alerta=1">Vigência vencida ou a vencer (90 dias)</a>', ativos.some((i) => i.vencido))}
    ${kpi(moeda(valorAtivo), 'Valor total em andamento')}</div>
  <div class="filtros">${filtroUnidadeHTML(f.unidade_id)}${sel('tipo', ROTULOS2.tipoInstr, 'Tipo')}${sel('situacao', ROTULOS2.sitInstr, 'Situação')}
    <div class="campo"><label>Buscar</label><input data-filtro="busca" value="${esc(f.busca || '')}" placeholder="Objeto, número, SEI, parceiro"></div></div>
  ${lista.length ? `<div class="tabela-wrap"><table><thead><tr><th>Objeto</th><th>Tipo</th><th>Número / SEI</th><th>Parceiro</th><th>Valor</th><th>Vigência</th><th>Situação</th><th>Responsável</th></tr></thead>
  <tbody>${lista.map((i) => `<tr class="clicavel" data-id="${i.id}"><td><b>${esc(i.objeto)}</b>${i.proxima_etapa ? `<div class="sub" style="margin:0">Próxima etapa: ${esc(i.proxima_etapa)}</div>` : ''}</td>
    <td>${esc(ROTULOS2.tipoInstr[i.tipo] || i.tipo)}</td><td>${esc(i.numero || '—')}${i.processo_sei ? `<div class="sub" style="margin:0">${esc(i.processo_sei)}</div>` : ''}</td>
    <td>${esc(i.parceiro || '—')}</td><td>${moeda(i.valor)}</td><td>${i.vigencia_inicio || i.vigencia_fim ? `${dataBR(i.vigencia_inicio)} a ${dataBR(i.vigencia_fim)}` : '—'}<br>${alertaInstr(i)}</td>
    <td>${etq('i-' + i.situacao, ROTULOS2.sitInstr[i.situacao])}</td><td>${esc(i.responsavel || '—')}<div class="sub" style="margin:0">${esc(i.unidade_sigla || '')}</div></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="cartao"><p class="vazio">Nenhum registro. Clique em <b>+ Novo registro</b> para cadastrar um contrato, compra ou TED.</p></div>'}`;
  ligarFiltros(c);
  $('[data-novo]', c).onclick = tentar(() => formInstrumento());
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = tentar(async () => {
    const i = lista.find((x) => x.id === Number(tr.dataset.id));
    const cx = janela(`<h2>${esc(i.objeto)}</h2><p class="sub">${esc(ROTULOS2.tipoInstr[i.tipo])} · ${esc(i.unidade_nome)}</p><dl class="dados">
      <div><dt>Situação</dt><dd>${esc(ROTULOS2.sitInstr[i.situacao])} ${alertaInstr(i)}</dd></div><div><dt>Número</dt><dd>${esc(i.numero || '—')}</dd></div>
      <div><dt>Processo SEI</dt><dd>${esc(i.processo_sei || '—')}</dd></div><div><dt>Parceiro</dt><dd>${esc(i.parceiro || '—')}</dd></div>
      <div><dt>Valor</dt><dd>${moeda(i.valor)}</dd></div><div><dt>Vigência</dt><dd>${dataBR(i.vigencia_inicio)} a ${dataBR(i.vigencia_fim)}</dd></div>
      <div><dt>Responsável</dt><dd>${esc(i.responsavel || '—')}</dd></div><div><dt>Fiscal</dt><dd>${esc(i.fiscal || '—')}</dd></div>
      <div style="grid-column:1/-1"><dt>Próxima etapa</dt><dd>${esc(i.proxima_etapa || '—')}</dd></div>
      <div style="grid-column:1/-1"><dt>Observações</dt><dd>${esc(i.observacoes || '—')}</dd></div></dl>
      ${ehGlobal() || S.me.unidade_id === i.unidade_id ? `<p class="acoes" style="margin-top:14px"><button class="sec" data-ed>Editar</button>${podeGerir(i.unidade_id) ? '<button class="perigo" data-ex>Excluir</button>' : ''}</p>` : ''}`);
    const ed = $('[data-ed]', cx); if (ed) ed.onclick = tentar(() => formInstrumento(i));
    const ex = $('[data-ex]', cx); if (ex) ex.onclick = tentar(async () => { if (!confirm('Excluir este registro?')) return; await D.excluirInstrumento(i.id); $('#modal').classList.add('oculto'); aviso('Excluído'); navegar(); });
  })));
  $('[data-csv]', c).onclick = () => baixarCSV('contratos-compras-ted', lista, [['objeto', 'Objeto'], [(i) => ROTULOS2.tipoInstr[i.tipo], 'Tipo'], ['numero', 'Número'], ['processo_sei', 'Processo SEI'],
    ['parceiro', 'Parceiro'], [(i) => (i.valor == null ? '' : Number(i.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })), 'Valor (R$)'], [(i) => dataBR(i.vigencia_inicio), 'Início'], [(i) => dataBR(i.vigencia_fim), 'Fim'],
    [(i) => ROTULOS2.sitInstr[i.situacao], 'Situação'], ['responsavel', 'Responsável'], ['fiscal', 'Fiscal'], ['unidade_sigla', 'Unidade'], ['proxima_etapa', 'Próxima etapa'], ['observacoes', 'Observações']]);
}

// ---------------------------------------------------------------------
// Calendário (estrutura comum ao calendário da equipe e da agenda)
// ---------------------------------------------------------------------
const MESES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function gradeMes(mes, celula, feriados = {}) {
  const [a, m] = mes.split('-').map(Number);
  const ini = new Date(Date.UTC(a, m - 1, 1)), nd = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const vazio = ini.getUTCDay();
  const cels = [];
  for (let i = 0; i < vazio; i++) cels.push('<div class="cal-dia fora"></div>');
  for (let d = 1; d <= nd; d++) {
    const iso = `${mes}-${String(d).padStart(2, '0')}`, dow = (vazio + d - 1) % 7;
    cels.push(`<div class="cal-dia ${dow % 6 === 0 || feriados[iso] ? 'fds' : ''} ${iso === hojeISO() ? 'hoje' : ''}" data-dia="${iso}">
      <div class="cal-n">${d}${feriados[iso] ? `<span title="${esc(feriados[iso])}">★ ${esc(feriados[iso])}</span>` : ''}</div>${celula(iso)}</div>`);
  }
  return `<div class="cal"><div class="cal-cab">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-corpo">${cels.join('')}</div></div>`;
}
const navMes = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  const f = (d) => d.toISOString().slice(0, 7);
  return { ant: f(new Date(Date.UTC(a, m - 2, 1))), prox: f(new Date(Date.UTC(a, m, 1))), nome: `${MESES_NOME[m - 1]} de ${a}` };
};

// Disponibilidade da equipe: visão geral (unidades × dias) e grade da unidade (pessoas × dias)
const DISP = {
  ferias: ['F', 'Férias', 'd-fer'], licenca: ['L', 'Licença', 'd-lic'], afastamento: ['A', 'Afastamento', 'd-afa'],
  abono: ['B', 'Abono / folga', 'd-abo'], ausencia: ['J', 'Ausência justificada', 'd-aus'],
  R: ['R', 'Recesso', 'd-rec'], O: ['O', 'Folga (escala)', 'd-abo'], X: ['M', 'Missão', 'd-mis'], S: ['S', 'Sobreaviso', 'd-sob'],
};
const DISP_FORA = ['ferias', 'licenca', 'afastamento', 'abono', 'ausencia', 'R', 'O']; // indisponível no dia
const diasDoMes = (mes) => { const [a, m] = mes.split('-').map(Number); return Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`); };
const DOW = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

async function telaCalendario(c) {
  const q = qs();
  const mes = q.get('mes') || hojeISO().slice(0, 7);
  const un = ehGlobal() ? q.get('unidade_id') || '' : String(S.me.unidade_id || '');
  const nav = navMes(mes), dias = diasDoMes(mes), hoje = hojeISO();
  const [d, sob] = await Promise.all([D.escalas(mes, ehGlobal() ? un : ''), D.sobreaviso(Number(mes.slice(0, 4))).catch(() => ({ periodos: [], vagas: [] }))]);
  const pessoas = d.profissionais.filter((p) => p.situacao !== 'vaga');
  const feriado = Object.fromEntries(d.feriados.map((f) => [f.data, f.descricao]));
  const fds = (iso) => { const w = new Date(iso + 'T12:00:00Z').getUTCDay(); return w === 0 || w === 6 || !!feriado[iso]; };

  // Situação de cada pessoa em cada dia (uma só, pela prioridade: ausência aprovada > missão > recesso/folga > sobreaviso > pedido pendente)
  const st = {};
  const marca = (pid, iso, k, extra = {}) => {
    if (!iso.startsWith(mes)) return;
    const o = ((st[pid] ||= {})[iso] ||= []);
    o.push({ k, ...extra });
  };
  const periodo = (ini, fim, fn) => { for (let x = ini < dias[0] ? dias[0] : ini; x <= fim && x <= dias[dias.length - 1]; x = addDias(x, 1)) fn(x); };
  d.ausencias.forEach((a) => periodo(a.data_inicio, a.data_fim, (x) => marca(a.profissional_id, x, a.tipo, { pend: a.status === 'solicitada', reg: a })));
  d.escalas.forEach((e) => { const k = e.turno === 'F' ? 'O' : e.turno === 'P' ? 'S' : e.turno; if (['R', 'O', 'X', 'S'].includes(k)) marca(e.profissional_id, e.data, k, { esc: e }); });
  sob.vagas.filter((v) => v.profissional_id).forEach((v) => periodo(v.inicio, v.fim, (x) => marca(v.profissional_id, x, 'S', { sob: v })));
  const ORD = ['ferias', 'licenca', 'afastamento', 'ausencia', 'abono', 'X', 'R', 'O', 'S'];
  const principal = (pid, iso) => {
    const l = (st[pid] || {})[iso];
    if (!l) return null;
    const firmes = l.filter((x) => !x.pend).sort((a, b) => ORD.indexOf(a.k) - ORD.indexOf(b.k));
    return firmes[0] || { ...l.find((x) => x.pend) };
  };
  const foraNoDia = (pid, iso) => { const s = principal(pid, iso); return s && !s.pend && DISP_FORA.includes(s.k); };
  const legenda = `<div class="disp-leg">${Object.entries(DISP).filter(([k]) => k !== 'O').map(([, [l, n, cl]]) => `<span><i class="${cl}">${l}</i>${n}</span>`).join('')}
    <span><i class="d-fer pend">F</i>Pedido aguardando aprovação</span><span><i class="fds-i"></i>Fim de semana / feriado</span></div>`;
  const cabDias = dias.map((iso) => `<th class="${fds(iso) ? 'fds' : ''} ${iso === hoje ? 'hoje' : ''}" title="${feriado[iso] ? esc(feriado[iso]) : ''}">${DOW[new Date(iso + 'T12:00:00Z').getUTCDay()]}<b>${Number(iso.slice(8))}</b>${feriado[iso] ? '<span>★</span>' : ''}</th>`).join('');
  const nomeMes = nav.nome.charAt(0).toUpperCase() + nav.nome.slice(1);
  const topo = `${topoDisp('Quem está disponível em cada dia', ehGestor() ? '<button data-aus>+ Inserir</button>' : '')}
    <div class="cartao aa-barra-filtros ag-filtros">${ehGlobal() ? selUnidade(un) : ''}
      <div class="ag-nav"><button class="sec" data-mes="${nav.ant}" aria-label="Mês anterior">‹</button><b>${nomeMes}</b><button class="sec" data-mes="${nav.prox}" aria-label="Próximo mês">›</button>
      ${mes !== hoje.slice(0, 7) ? `<button class="sec peq" data-mes="${hoje.slice(0, 7)}">Hoje</button>` : ''}</div></div>`;

  // Resumo de hoje (ou do 1º dia do mês, se outro mês)
  const ref = hoje.startsWith(mes) ? hoje : dias[0];
  const conta = (lista, ks) => lista.filter((p) => { const s = principal(p.id, ref); return s && !s.pend && ks.includes(s.k); }).length;
  const pendentes = d.ausencias.filter((a) => a.status === 'solicitada').length;
  const kpis = (lista) => { const disp = lista.length - lista.filter((p) => foraNoDia(p.id, ref)).length, quando = ref === hoje ? 'hoje' : 'em ' + dataBR(ref).slice(0, 5);
    const C = [[null, `disponíveis ${quando} (de ${lista.length})`, '#00a383', disp],
      ['#/ferias?status=aprovada', 'de férias, licença ou afastamento', '#e3a33b', conta(lista, ['ferias', 'licenca', 'afastamento', 'abono'])],
      ['#/ferias?status=aprovada', 'com ausência justificada', '#f47230', conta(lista, ['ausencia'])],
      ['#/sobreaviso', 'em sobreaviso', '#2f80e2', conta(lista, ['S'])], [null, 'em missão', '#dc3c3d', conta(lista, ['X'])],
      [ehGestor() ? '#/ferias?status=solicitada' : null, pendentes === 1 ? 'pedido aguardando aprovação' : 'pedidos aguardando aprovação', '#7b61c9', pendentes]];
    return `<div class="pd-cards seis">${C.map(([h, t, cor, n]) => (h ? `<a class="cartao aa-at" href="${h}" style="--c:${cor}">` : `<div class="cartao aa-at estatico" style="--c:${cor}">`)
      + `<b>${n}</b><span>${t}</span>${h ? '</a>' : '</div>'}`).join('')}</div>`; };

  // Inserir: na visão geral, qualquer pessoa visível; numa unidade, só as dela
  const quem = un ? pessoas.filter((p) => String(p.unidade_id) === String(un)) : pessoas;
  const TIPOS_INS = [['ferias', 'Férias'], ['licenca', 'Licença'], ['afastamento', 'Afastamento'], ['abono', 'Abono / folga'], ['ausencia', 'Ausência justificada'],
    ['R', 'Recesso'], ['S', 'Sobreaviso'], ['X', 'Missão']];
  const registrar = async (pid, iso) => {
    const r = await formulario('Inserir no calendário', [
      { nome: 'profissional_id', rotulo: 'Profissional', tipo: 'select', obrigatorio: true, vazio: pid ? false : 'Escolha o profissional', opcoes: quem.map((p) => ({ value: p.id, label: p.nome + (un ? '' : ` (${unidadeId(p.unidade_id)?.sigla || ''})`) })) },
      { nome: 'tipo', rotulo: 'O que inserir', tipo: 'select', vazio: false, opcoes: TIPOS_INS.map(([value, label]) => ({ value, label })) },
      { nome: 'data_inicio', rotulo: 'De', tipo: 'date', obrigatorio: true }, { nome: 'data_fim', rotulo: 'Até', tipo: 'date', obrigatorio: true },
      { nome: 'local', rotulo: 'Local (para missão)' },
      { nome: 'observacao', rotulo: 'Justificativa / observação', tipo: 'textarea', largo: true, ajuda: 'Obrigatória para ausência justificada. Só a coordenação da unidade, a Direção e a própria pessoa veem a justificativa.' },
    ], { profissional_id: pid || '', tipo: 'ausencia', data_inicio: iso || hoje, data_fim: iso || hoje }, {
      intro: '<p class="sub">O que a coordenação insere aqui já entra aprovado.</p>', botao: 'Inserir',
      enviar: async (x) => {
        const prof = Number(x.profissional_id);
        if (['R', 'S', 'X'].includes(x.tipo)) {
          await D.lancarEscala({ profissional_id: prof, turno: x.tipo === 'S' ? 'P' : x.tipo, data_inicio: x.data_inicio, data_fim: x.data_fim, local: x.local, observacao: x.observacao });
          return true;
        }
        if (x.tipo === 'ausencia' && !x.observacao) throw new Error('Informe a justificativa da ausência');
        const novo = await D.solicitarFerias({ profissional_id: prof, tipo: x.tipo, data_inicio: x.data_inicio, data_fim: x.data_fim, observacao: x.observacao });
        try { await D.decidirFerias(novo.id, 'aprovada', 'Registrado pela coordenação no calendário'); }
        catch (e) { aviso('Registrado como pedido: ' + e.message, true); }
        return true;
      } });
    if (r) { aviso('Inserido no calendário'); navegar(); }
  };
  if (!un) {
    // Visão geral: uma linha por unidade, cada dia mostra quantas pessoas estão fora
    const grupos = {};
    pessoas.forEach((p) => (grupos[p.unidade_id] ||= []).push(p));
    const unidades = S.unidades.filter((u) => grupos[u.id]).sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'nucleo' ? -1 : 1));
    const linha = (u) => {
      const eq = grupos[u.id];
      return `<tr class="clicavel" data-un="${u.id}"><th class="nome"><b>${esc(u.sigla || u.nome)}</b><small>${eq.length} pessoa(s)</small></th>${dias.map((iso) => {
        const fora = eq.filter((p) => foraNoDia(p.id, iso)).length, sobre = eq.filter((p) => principal(p.id, iso)?.k === 'S').length;
        const pct = fora / eq.length, cl = !fora ? '' : pct >= 0.5 ? 'n3' : pct >= 0.25 ? 'n2' : 'n1';
        return `<td class="${fds(iso) ? 'fds' : ''} ${iso === hoje ? 'hoje' : ''} ${cl}" title="${esc(u.sigla || u.nome)} · ${dataBR(iso)}: ${fora} fora de ${eq.length}${sobre ? ` · ${sobre} em sobreaviso` : ''}">${fora || ''}${sobre ? '<i class="pt-s"></i>' : ''}</td>`;
      }).join('')}</tr>`;
    };
    const blocos = [['nucleo', 'Núcleos'], ['base_regional', 'Bases Regionais']].map(([t, n]) => {
      const us = unidades.filter((u) => u.tipo === t);
      return us.length ? `<tr class="grupo"><th colspan="${dias.length + 1}">${n}</th></tr>${us.map(linha).join('')}` : '';
    }).join('');
    c.innerHTML = `${topo}${kpis(pessoas)}
    <div class="cartao"><h2>Pessoas fora do trabalho por dia</h2>
      <p class="sub">O número é quantas pessoas da unidade estão fora (férias, licença, afastamento, ausência, recesso ou folga). A cor mais forte indica uma parte maior da equipe fora. O ponto azul indica sobreaviso. Clique numa unidade para ver as pessoas.</p>
      <div class="disp-leg"><span><i class="n1"></i>até 25% fora</span><span><i class="n2"></i>25% a 50%</span><span><i class="n3"></i>metade ou mais</span><span><i class="fds-i"></i>Fim de semana / feriado</span></div>
      <div class="disp-wrap"><table class="disp geral"><thead><tr><th class="nome">Unidade</th>${cabDias}</tr></thead><tbody>${blocos || `<tr><td colspan="${dias.length + 1}" class="vazio">Nenhum profissional cadastrado.</td></tr>`}</tbody></table></div></div>`;
    ligarFiltros(c);
    $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
    $$('tr[data-un]', c).forEach((tr) => (tr.onclick = () => setQs({ unidade_id: tr.dataset.un })));
    const b0 = $('[data-aus]', c); if (b0) b0.onclick = tentar(() => registrar());
    return;
  }

  // Grade da unidade: uma linha por pessoa
  const eq = pessoas.filter((p) => String(p.unidade_id) === String(un));
  const gere = podeGerir(Number(un));
  const titulo = (s) => {
    if (!s) return '';
    const [, n] = DISP[s.k] || ['', s.k];
    const r = s.reg;
    return `${n}${s.pend ? ' (pedido aguardando aprovação)' : ''}${r ? ` · ${dataBR(r.data_inicio)} a ${dataBR(r.data_fim)}` : ''}${r && r.justificativa ? ` · ${r.justificativa}` : ''}${s.sob ? ` · quinzena ${s.sob.codigo || ''}` : ''}${s.esc && s.esc.local ? ` · ${s.esc.local}` : ''}`;
  };
  c.innerHTML = `${topo}${kpis(eq)}
  <div class="cartao"><div class="topo" style="margin:0 0 8px"><h2 style="margin:0">${esc(unidadeId(un)?.sigla || '')} — quem está disponível</h2>
    <div class="acoes">${ehGlobal() ? '<button class="sec" data-geral>← Visão geral</button>' : ''}</div></div>
    ${legenda}
    <p class="sub">${gere ? 'Use <b>+ Inserir</b> (no alto) ou clique num dia vazio para lançar férias, licença, ausência, recesso, sobreaviso ou missão. Clique numa letra para ver os detalhes.' : 'Passe o mouse ou clique numa letra para ver os detalhes.'}</p>
    <div class="disp-wrap"><table class="disp"><thead><tr><th class="nome">Profissional</th>${cabDias}<th class="tot" title="Dias fora no mês">Fora</th></tr></thead>
    <tbody>${eq.map((p) => `<tr><th class="nome"><b>${esc(p.nome)}</b><small>${esc(p.cargo || p.categoria || '')}</small></th>${dias.map((iso) => {
      const s = principal(p.id, iso), [l, , cl] = s ? DISP[s.k] || ['?', '', ''] : ['', '', ''];
      return `<td class="${fds(iso) ? 'fds' : ''} ${iso === hoje ? 'hoje' : ''}" data-p="${p.id}" data-d="${iso}" title="${esc(titulo(s))}">${s ? `<i class="${cl} ${s.pend ? 'pend' : ''}">${l}</i>` : ''}</td>`;
    }).join('')}<td class="tot">${dias.filter((iso) => foraNoDia(p.id, iso)).length || ''}</td></tr>`).join('')
    || `<tr><td colspan="${dias.length + 2}" class="vazio">Nenhum profissional nesta unidade.</td></tr>`}</tbody></table></div>
    <p class="sub" style="margin-top:10px">Férias, licenças e ausências vêm de <a href="#/ferias">Férias e afastamentos</a>; recesso, folga, sobreaviso e missão, da <a href="#/escalas?mes=${mes}">Escala diária</a>; sobreaviso, das <a href="#/sobreaviso">quinzenas</a>.</p></div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
  const g = $('[data-geral]', c); if (g) g.onclick = () => setQs({ unidade_id: '' });

  const b = $('[data-aus]', c); if (b) b.onclick = tentar(() => registrar());
  $$('td[data-p]', c).forEach((td) => (td.onclick = tentar(async () => {
    const pid = Number(td.dataset.p), iso = td.dataset.d, l = (st[pid] || {})[iso];
    if (!l) { if (gere) await registrar(pid, iso); return; }
    const pes = eq.find((p) => p.id === pid);
    const cx = janela(`<h2>${esc(pes?.nome || '')}</h2><p class="sub">${dataBR(iso)}${feriado[iso] ? ' · ★ ' + esc(feriado[iso]) : ''}</p>
      ${l.map((s) => `<div class="disp-det"><i class="${(DISP[s.k] || [])[2] || ''} ${s.pend ? 'pend' : ''}">${(DISP[s.k] || ['?'])[0]}</i><div>${esc(titulo(s))}
        ${gere && s.reg ? `<div><button class="sec" data-cancela="${s.reg.id}">${s.pend ? 'Reprovar pedido' : 'Cancelar registro'}</button>${s.pend ? ` <button data-aprova="${s.reg.id}">Aprovar</button>` : ''}</div>` : ''}${gere && s.esc ? `<div><button class="sec" data-tira="${s.esc.id}">Retirar deste dia</button></div>` : ''}</div></div>`).join('')}`);
    $$('[data-cancela]', cx).forEach((bt) => (bt.onclick = tentar(async () => {
      const pend = l.find((s) => s.reg && String(s.reg.id) === bt.dataset.cancela)?.pend;
      if (!confirm(pend ? 'Reprovar este pedido?' : 'Cancelar este registro?')) return;
      await D.decidirFerias(bt.dataset.cancela, pend ? 'reprovada' : 'cancelada', 'Pelo calendário de disponibilidade');
      $('#modal').classList.add('oculto'); aviso('Feito'); navegar();
    })));
    $$('[data-tira]', cx).forEach((bt) => (bt.onclick = tentar(async () => {
      if (!confirm('Retirar este lançamento deste dia?')) return;
      await D.excluirEscala(bt.dataset.tira);
      $('#modal').classList.add('oculto'); aviso('Retirado'); navegar();
    })));
    $$('[data-aprova]', cx).forEach((bt) => (bt.onclick = tentar(async () => {
      await D.decidirFerias(bt.dataset.aprova, 'aprovada', 'Aprovado pelo calendário de disponibilidade');
      $('#modal').classList.add('oculto'); aviso('Pedido aprovado'); navegar();
    })));
  })));
}

// Agenda em formato de calendário
async function telaAgendaCalendario(c) {
  const q = qs();
  const mes = q.get('mes') || hojeISO().slice(0, 7);
  const nav = navMes(mes);
  const lista = (await D.agenda({ ano: mes.slice(0, 4), historico: true })).filter((a) => a.data_inicio && a.status !== 'cancelado');
  const fimMes = addDias(nav.prox + '-01', -1);
  const noDia = (iso) => lista.filter((a) => a.data_inicio <= iso && (a.data_fim || a.data_inicio) >= iso);
  const COR_T = { missao: 'cal-x', evento: 'cal-s', curso: 'cal-r' };
  const celula = (iso) => noDia(iso).slice(0, 4).map((a) => `<a class="cal-chip ${COR_T[a.tipo] || 'cal-p'}" href="#/agenda?busca=${encodeURIComponent(a.codigo || a.titulo)}" title="${esc(a.titulo)}${a.local ? ' · ' + esc(a.local) : ''}">${esc(a.titulo)}</a>`).join('')
    + (noDia(iso).length > 4 ? `<span class="sub">+${noDia(iso).length - 4}</span>` : '');
  const doMes = lista.filter((a) => a.data_inicio <= fimMes && (a.data_fim || a.data_inicio) >= mes + '-01');
  c.innerHTML = `<div class="topo"><div><h1>Agenda FN-SUS</h1><p class="sub">${nav.nome} · ${doMes.length} ação(ões) no mês</p></div>
    <div class="filtros"><div class="campo"><label>Mês</label><input type="month" data-filtro="mes" value="${mes}"></div>
    <button class="sec" data-mes="${nav.ant}">◀ Anterior</button><button class="sec" data-mes="${nav.prox}">Próximo ▶</button>
</div></div>
  <div class="g-legenda" style="margin-bottom:12px"><span><i class="cal-x"></i>Missão</span><span><i class="cal-s"></i>Evento</span><span><i class="cal-r"></i>Curso</span></div>
  <div class="cartao">${gradeMes(mes, celula)}</div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
}

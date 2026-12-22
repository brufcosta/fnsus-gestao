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
const TIPOLOGIAS = ['Chuvas intensas e alagamentos', 'Inundação', 'Enxurrada', 'Deslizamento', 'Vendaval', 'Tempestade', 'Ciclone', 'Granizo',
  'Estiagem', 'Seca', 'Queimadas e incêndios florestais', 'Poluição atmosférica', 'Onda de calor', 'Onda de frio', 'Surto / epidemia',
  'Desassistência', 'Crise humanitária', 'Evento de massa', 'Acidente com múltiplas vítimas', 'Emergência em saúde indígena'];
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
function camposEvento(ev = {}) {
  const unidades = podeMissoes() ? [...optBases(), ...S.unidades.filter((u) => u.tipo !== 'base_regional' && u.ativa).map((u) => ({ value: u.id, label: `${u.sigla} — ${u.nome}` }))]
    : [{ value: S.me.unidade_id, label: unidadeId(S.me.unidade_id)?.nome || 'Minha unidade' }];
  return [
    { nome: 'unidade_id', rotulo: 'Base / unidade que acompanha', tipo: 'select', opcoes: unidades, obrigatorio: true, vazio: false },
    { nome: 'status', rotulo: 'Situação', tipo: 'select', opcoes: Mapa.STATUS.map(([value, label]) => ({ value, label })), vazio: false, valor: 'acompanhamento' },
    { nome: 'local', rotulo: 'Local (município, região ou polo)', obrigatorio: true },
    { nome: 'uf', rotulo: 'UF', tipo: 'select', opcoes: Mapa.UFS.map((u) => ({ value: u, label: `${u} — ${Mapa.nomeUF(u)}` })), obrigatorio: true },
    { nome: 'tipo_evento', rotulo: 'Tipo de evento', tipo: 'lista', sugestoes: TIPOLOGIAS, largo: true, ajuda: 'Escolha da lista ou escreva (ex.: Chuvas intensas e alagamentos · Ofício nº 545/2026)' },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'date' },
    { nome: 'data_fim', rotulo: 'Término', tipo: 'date' },
    { nome: 'periodo_texto', rotulo: 'Período (texto livre)', ajuda: 'Opcional. Ex.: 2ª etapa: 22/12/2026 a 04/01/2027 ou A definir' },
    { nome: 'profissionais', rotulo: 'Profissionais envolvidos', tipo: 'number', extra: 'min="0"' },
    { nome: 'documento', rotulo: 'Documento de referência', ajuda: 'Ex.: Ofício nº 545/2026 ou processo SEI' },
    { nome: 'rotulo_descricao', rotulo: 'Título do detalhamento', tipo: 'lista', sugestoes: ['Missão', 'Apoio solicitado pelo município', 'Situação atual', 'Ações em curso'] },
    { nome: 'descricao', rotulo: 'Detalhamento (um item por linha)', tipo: 'textarea', largo: true },
    { nome: 'ativo', rotulo: 'Acompanhamento', tipo: 'select', opcoes: [{ value: 'true', label: 'Em acompanhamento' }, { value: 'false', label: 'Encerrado' }], vazio: false, valor: 'true' },
  ];
}
async function formEvento(ev, preset = {}) {
  const v = ev ? { ...ev, ativo: String(ev.ativo) } : { unidade_id: podeMissoes() ? (S.me.unidade_id && unidadeId(S.me.unidade_id)?.tipo === 'base_regional' ? S.me.unidade_id : '') : S.me.unidade_id, ...preset };
  const r = await formulario(ev ? 'Editar evento / missão' : 'Novo evento / missão', camposEvento(ev), v, { enviar: (d) => D.salvarEvento(ev?.id, d) });
  if (r) { aviso('Evento salvo'); navegar(); }
}
const cartaoEvento = (ev, acoes = true) => `<div class="ev-cartao">
  <div class="ev-cab"><b>${esc(ev.local)} · ${esc(ev.uf)}</b>${Mapa.etiqueta(ev.status)}</div>
  <div class="ev-grade"><div><small>Tipo de evento</small>${esc(ev.tipo_evento || '—')}${ev.documento ? ` · ${esc(ev.documento)}` : ''}</div>
    <div><small>Período</small>${esc(periodoEvento(ev))}</div>
    <div><small>Acompanhado por</small>${esc(ev.unidade_nome)}${ev.profissionais ? ` · ${ev.profissionais} profissionais` : ''}</div></div>
  ${ev.descricao ? `<div class="ev-desc"><small>${esc(ev.rotulo_descricao || 'Detalhamento')}</small>${listaHTML(ev.descricao)}</div>` : ''}
  <div class="ev-rod"><span class="sub">Atualizado em ${dataHoraBR(ev.atualizado_em)}${ev.ativo ? '' : ' · encerrado'}</span>
  ${acoes && podeEditarDaUnidade(ev.unidade_id) ? `<span class="acoes"><button class="sec peq" data-ev-ed="${ev.id}">Editar</button>${podeMissoes() || podeGerir(ev.unidade_id) ? `<button class="sec peq" data-ev-ex="${ev.id}">Excluir</button>` : ''}</span>` : ''}</div></div>`;
function ligarEventos(c, lista) {
  $$('[data-ev-ed]', c).forEach((b) => (b.onclick = tentar(() => formEvento(lista.find((x) => x.id === Number(b.dataset.evEd))))));
  $$('[data-ev-ex]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm('Excluir este evento? Se ele só terminou, prefira marcar como "Encerrado".')) return;
    await D.excluirEvento(b.dataset.evEx); aviso('Evento excluído'); navegar();
  })));
}
// Tabelas por base, como no "Monitoramento geral de eventos"
function tabelasEventosPorBase(lista) {
  const grupos = {};
  lista.forEach((ev) => (grupos[ev.unidade_id] ||= { nome: ev.unidade_tipo === 'base_regional' ? ev.unidade_nome.replace('Base Regional', 'Base') : ev.unidade_nome, ordem: ev.unidade_ordem || 0, l: [] }).l.push(ev));
  return Object.values(grupos).sort((a, b) => a.ordem - b.ordem).map((g) => `<table class="ev-tab"><thead><tr><th>${esc(g.nome)} · Local</th><th>Evento</th><th>Status</th></tr></thead>
    <tbody>${g.l.map((ev) => `<tr><td><b>${esc(ev.local)} · ${esc(ev.uf)}</b></td><td>${esc(ev.tipo_evento || '—')}</td><td>${Mapa.etiqueta(ev.status)}</td></tr>`).join('')}</tbody></table>`).join('');
}

async function telaEventos(c) {
  const q = qs();
  const todos = !!q.get('encerrados');
  const lista = await D.eventos({ todos });
  const ativos = lista.filter((e) => e.ativo);
  const cont = Object.fromEntries(Mapa.STATUS.map(([k]) => [k, ativos.filter((e) => e.status === k).length]));
  const missoes = ativos.filter((e) => ['em_missao', 'em_preparacao', 'potencial_missao'].includes(e.status));
  const outros = lista.filter((e) => !missoes.includes(e));
  c.innerHTML = `<div class="topo"><div><h1>Missões e eventos</h1><p class="sub">Monitoramento geral de eventos — classificação do Panorama Situacional · ${dataBR(hojeISO())}</p></div>
    <div class="acoes"><button data-novo>+ Novo evento / missão</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="grade kpi">${Mapa.STATUS.slice(0, 5).map(([k, n, cor]) => `<div class="cartao"><div class="valor" style="color:${k === 'normalidade' ? '#4b6584' : k === 'acompanhamento' ? '#4f7fc4' : cor}">${cont[k]}</div><div class="rotulo">${n}</div></div>`).join('')}</div>
  <div class="grade mapa-grade">
    <div class="cartao"><h2>Mapa por estado</h2><p class="sub">Cada estado mostra a situação mais grave entre os eventos acompanhados. Passe o mouse para ver os eventos.</p>
      ${Mapa.svg({ estados: Mapa.estadosPorSituacao(ativos) })}${Mapa.legenda()}</div>
    <div class="cartao"><h2>Eventos por base</h2>${ativos.length ? tabelasEventosPorBase(ativos) : '<p class="vazio">Nenhum evento em acompanhamento.</p>'}</div>
  </div>
  <h2 class="secao">Missões</h2>
  ${missoes.length ? `<div class="ev-lista">${missoes.map((e) => cartaoEvento(e)).join('')}</div>` : '<div class="cartao"><p class="vazio">Nenhuma missão em curso, em preparação ou em potencial.</p></div>'}
  <div class="topo" style="margin-top:22px"><h2 class="secao" style="margin:0">Demais eventos em acompanhamento</h2>
    <div class="check"><label><input type="checkbox" data-filtro="encerrados" ${todos ? 'checked' : ''}> Mostrar também os encerrados</label></div></div>
  ${outros.length ? `<div class="ev-lista">${outros.map((e) => cartaoEvento(e)).join('')}</div>` : '<div class="cartao"><p class="vazio">Nenhum outro evento.</p></div>'}`;
  ligarFiltros(c); G.ligarDicas(c); ligarEventos(c, lista);
  $('[data-novo]', c).onclick = tentar(() => formEvento());
  $('[data-csv]', c).onclick = () => baixarCSV('eventos', lista, [['local', 'Local'], ['uf', 'UF'], ['tipo_evento', 'Tipo de evento'], [(e) => Mapa.ST[e.status]?.nome, 'Status'],
    [(e) => periodoEvento(e), 'Período'], ['unidade_nome', 'Acompanhado por'], ['profissionais', 'Profissionais'], ['documento', 'Documento'], ['descricao', 'Detalhamento'],
    [(e) => (e.ativo ? 'Em acompanhamento' : 'Encerrado'), 'Acompanhamento'], [(e) => dataHoraBR(e.atualizado_em), 'Atualizado em']]);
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
function equipeHTML(eq) {
  const ativos = eq.filter((p) => p.situacao !== 'vaga');
  const vagas = eq.filter((p) => p.situacao === 'vaga');
  if (!eq.length) return '<p class="vazio">Nenhum profissional cadastrado nesta unidade.</p>';
  return `<p class="sub" style="margin:0 0 8px"><b>${ativos.length}</b> profissional(is)${vagas.length ? ` · <b>${vagas.length}</b> vaga(s) em aberto` : ''}</p>
    <div class="equipe">${ativos.map((p) => `<a class="pessoa" href="#/rh/${p.id}"><span class="avatar">${esc((p.nome || '?').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join(''))}</span>
      <span><b>${esc(p.nome)}</b><small>${esc(p.cargo || p.categoria || '')}${p.situacao !== 'ativo' ? ' · ' + esc(ROTULOS.situacao?.[p.situacao] || p.situacao) : ''}</small></span></a>`).join('')}
    ${vagas.map((p) => `<div class="pessoa vaga"><span class="avatar">—</span><span><b>Vaga em aberto</b><small>${esc(p.cargo || '')}</small></span></div>`).join('')}</div>`;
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
  const [eventos, boletins, equipe, alertas] = await Promise.all([D.eventos({ unidade_id: b.id, todos: true }), D.boletins({ unidade_id: b.id, limite: 20 }).catch(() => []), D.equipeUnidade(b.id).catch(() => []), D.alertas({ unidade_id: b.id }).catch(() => [])]);
  const ativos = eventos.filter((e) => e.ativo), encerrados = eventos.filter((e) => !e.ativo);
  const ultimo = boletins[0];
  const pode = podeEditarDaUnidade(b.id);
  const geo = b.latitude != null ? `${b.latitude},${b.longitude}` : [b.endereco, b.cep, 'Brasil'].filter(Boolean).join(', ');
  c.innerHTML = `<div class="topo"><div><p class="sobre"><a href="#/bases">Bases Regionais</a> ›</p><h1>${esc(b.nome)}</h1>
    <p class="sub">${esc([b.cidade, b.uf].filter(Boolean).join(' · '))}${b.ufs_abrangencia ? ` · abrangência: ${esc(b.ufs_abrangencia)}` : ''}</p></div>
    <div class="acoes">${pode ? '<button data-bol-novo>+ Novo boletim</button><button class="sec" data-ev-novo>+ Novo evento</button>' : ''}${podeGerir(b.id) ? '<button class="sec" data-ficha>Editar ficha</button>' : ''}</div></div>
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
  <div class="grade duas">
    <div class="cartao"><h2>Eventos em acompanhamento (${ativos.length})</h2>
      ${ativos.length ? `<div class="ev-lista uma">${ativos.map((e) => cartaoEvento(e)).join('')}</div>` : '<p class="vazio">Nenhum evento em acompanhamento.</p>'}
      ${encerrados.length ? `<details><summary>Eventos encerrados (${encerrados.length})</summary><div class="ev-lista uma">${encerrados.map((e) => cartaoEvento(e)).join('')}</div></details>` : ''}</div>
    <div class="cartao"><div class="topo" style="margin:0 0 6px"><h2 style="margin:0">Último boletim</h2>${ultimo && pode ? `<button class="sec peq" data-bol-ed="${ultimo.id}">Editar</button>` : ''}</div>
      ${ultimo ? boletimHTML(ultimo) : `<p class="vazio">Nenhum boletim registrado.${pode ? ' Clique em <b>+ Novo boletim</b> para registrar o primeiro.' : ''}</p>`}
      ${boletins.length > 1 ? `<details><summary>Boletins anteriores (${boletins.length - 1})</summary>${boletins.slice(1).map((x) => `<div class="bol-ant">${boletimHTML(x)}
        ${pode ? `<p class="acoes"><button class="sec peq" data-bol-ed="${x.id}">Editar</button>${podeGerir(b.id) || x.criado_por === S.me.id ? `<button class="sec peq" data-bol-ex="${x.id}">Excluir</button>` : ''}</p>` : ''}</div>`).join('')}</details>` : ''}</div>
  </div>
  <div class="cartao"><div class="topo" style="margin:0 0 10px"><h2 style="margin:0">Monitoramento de eventos — UFs ${esc(AL.ufsDaBase(b).join(', '))}</h2>
    <span class="acoes">${podeEditarDaUnidade(b.id) ? '<button class="sec peq" data-al-novo>+ Novo monitoramento</button>' : ''}<a class="botao sec peq" href="#/monitoramento?unidade_id=${b.id}">Ver no mapa de alertas</a></span></div>
    ${alertas.length ? `<div class="ev-lista">${alertas.map((a) => cartaoAlerta(a)).join('')}</div>` : '<p class="vazio">Nenhum evento em monitoramento por esta base.</p>'}</div>
  <div class="cartao"><h2>Equipe da base</h2>${equipeHTML(equipe)}</div>
  ${await blocoDocumentos(b)}`;
  ligarAlertas(c, alertas);
  const aln = $('[data-al-novo]', c); if (aln) aln.onclick = tentar(async () => { if (await formAlerta()) { aviso('Monitoramento registrado'); navegar(); } });
  ligarEventos(c, eventos); ligarDocumentos(c, b);
  const bn = $('[data-bol-novo]', c); if (bn) bn.onclick = tentar(() => formBoletim(b));
  const en = $('[data-ev-novo]', c); if (en) en.onclick = tentar(() => formEvento(null, { unidade_id: b.id }));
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
    ${kpi(prior.length, `<a href="#/prioritarias?unidade_id=${u.id}">Prioritárias</a>`)}${kpi(atras.length, `<a href="#/tarefas?unidade_id=${u.id}&atrasadas=1">Vencidas</a>`, atras.length)}</div>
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
  <div class="cartao"><h2>Equipe</h2>${equipeHTML(equipe)}</div>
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

// Calendário da equipe: recesso, férias, sobreaviso, plantões e missões
async function telaCalendario(c) {
  const q = qs();
  const mes = q.get('mes') || hojeISO().slice(0, 7);
  const un = ehGlobal() ? q.get('unidade_id') : '';
  const nav = navMes(mes);
  const [d, sob] = await Promise.all([D.escalas(mes, un), D.sobreaviso(Number(mes.slice(0, 4))).catch(() => ({ periodos: [], vagas: [] }))]);
  const nome = Object.fromEntries(d.profissionais.map((p) => [p.id, p.nome]));
  const feriado = Object.fromEntries(d.feriados.map((f) => [f.data, f.descricao]));
  const doDia = {};
  const add = (iso, tipo, n) => { const o = (doDia[iso] ||= { R: new Set(), F: new Set(), S: new Set(), P: new Set(), X: new Set() }); if (n) o[tipo].add(n); };
  d.escalas.forEach((e) => { if (['R', 'F', 'P', 'X'].includes(e.turno)) add(e.data, e.turno, e.profissional_nome || nome[e.profissional_id]); });
  d.ausencias.forEach((a) => {
    for (let x = a.data_inicio < `${mes}-01` ? `${mes}-01` : a.data_inicio; x <= a.data_fim && x.startsWith(mes); x = addDias(x, 1)) add(x, 'F', nome[a.profissional_id]);
  });
  sob.vagas.filter((v) => v.profissional_id && (!un || v.unidade_id === Number(un))).forEach((v) => {
    for (let x = v.inicio < `${mes}-01` ? `${mes}-01` : v.inicio; x <= v.fim && x.startsWith(mes); x = addDias(x, 1)) add(x, 'S', v.profissional_nome);
  });
  const TIPOS = [['F', 'Férias / afastamento', 'cal-f'], ['R', 'Recesso', 'cal-r'], ['S', 'Sobreaviso (quinzena)', 'cal-s'], ['P', 'Plantão', 'cal-p'], ['X', 'Missão', 'cal-x']];
  const celula = (iso) => { const o = doDia[iso]; if (!o) return ''; return TIPOS.filter(([k]) => o[k].size).map(([k, n, cl]) => `<span class="cal-chip ${cl}" title="${esc(n)}: ${esc([...o[k]].join(', '))}">${k === 'F' ? 'Férias' : k === 'R' ? 'Recesso' : k === 'S' ? 'Sobreav.' : k === 'P' ? 'Plantão' : 'Missão'} <b>${o[k].size}</b></span>`).join(''); };
  c.innerHTML = `<div class="topo"><div><h1>Calendário da equipe</h1><p class="sub">${nav.nome}${un ? ' · ' + esc(unidadeId(un)?.nome || '') : ' · todas as unidades'} · clique num dia para ver os nomes</p></div>
    <div class="filtros">${filtroUnidadeHTML(un)}<div class="campo"><label>Mês</label><input type="month" data-filtro="mes" value="${mes}"></div>
    <button class="sec" data-mes="${nav.ant}">◀ Anterior</button><button class="sec" data-mes="${nav.prox}">Próximo ▶</button></div></div>
  <div class="g-legenda" style="margin-bottom:12px">${TIPOS.map(([, n, cl]) => `<span><i class="${cl}"></i>${n}</span>`).join('')}<span>★ Feriado</span></div>
  <div class="cartao">${gradeMes(mes, celula, feriado)}</div>
  <p class="sub">Recesso, plantão e missão vêm da <a href="#/escalas?mes=${mes}">Escala diária</a>; férias aprovadas, de <a href="#/ferias">Férias e afastamentos</a>; sobreaviso, das <a href="#/sobreaviso">quinzenas</a>.</p>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
  $$('.cal-dia[data-dia]', c).forEach((el) => (el.onclick = () => {
    const iso = el.dataset.dia, o = doDia[iso];
    janela(`<h2>${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][new Date(iso + 'T12:00:00Z').getUTCDay()]}, ${dataBR(iso)}</h2>${feriado[iso] ? `<p class="sub">★ ${esc(feriado[iso])}</p>` : ''}
      ${o ? TIPOS.filter(([k]) => o[k].size).map(([k, n]) => `<h3>${n} (${o[k].size})</h3><p>${[...o[k]].sort().map(esc).join(', ')}</p>`).join('') : '<p class="vazio">Nada registrado neste dia.</p>'}`);
  }));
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
    <a class="botao sec" href="#/agenda">Ver em lista</a></div></div>
  <div class="g-legenda" style="margin-bottom:12px"><span><i class="cal-x"></i>Missão</span><span><i class="cal-s"></i>Evento</span><span><i class="cal-r"></i>Curso</span></div>
  <div class="cartao">${gradeMes(mes, celula)}</div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
}

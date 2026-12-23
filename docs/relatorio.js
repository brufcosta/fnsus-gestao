// =====================================================================
// Gerar relatório — reúne o conteúdo de todo o sistema em blocos
// selecionáveis, no padrão visual do Panorama Situacional FN-SUS.
// =====================================================================

const BLOCOS_REL = [
  ['contexto', 'Contextualização', 'Texto de abertura (fica salvo com a data)'],
  ['indicadores', 'Indicadores gerais', 'Equipe, pautas, ações, missões e contratos em números'],
  ['missoes', 'Missões', 'Missões em curso, em preparação e potenciais'],
  ['mapa', 'Mapa e monitoramento geral de eventos', 'Mapa do Brasil e tabelas por base'],
  ['alertas', 'Eventos — níveis de alerta', 'Mapa por nível de alerta, eventos classificados e resumos executivos pendentes'],
  ['bases', 'Bases Regionais (boletins)', 'Último boletim de cada base: fonte, ações e monitoramento'],
  ['pautas', 'Pautas da Diretoria', 'Pautas ativas, situação e pontos focais'],
  ['acoes', 'Ações e atividades', 'Resumo por UO e situação, e ações vencidas'],
  ['prioritarias', 'Ações prioritárias', 'Prioritárias e de prioridade alta/crítica'],
  ['instrumentos', 'Contratos, compras e TED', 'Instrumentos em andamento e alertas de vigência'],
  ['agenda', 'Agenda FN-SUS', 'Missões, eventos e cursos dos próximos 30 dias'],
  ['rh', 'Recursos humanos', 'Profissionais por núcleo e base'],
  ['sobreaviso', 'Escala de sobreaviso', 'Equipe da quinzena atual e da próxima'],
  ['ferias', 'Férias e afastamentos', 'Próximos 30 dias'],
  ['nucleos', 'Núcleos', 'Atribuições e documentos enviados'],
];
const PADRAO_REL = ['contexto', 'missoes', 'mapa', 'alertas', 'bases'];

async function telaRelatorio(c) {
  const hoje = hojeISO(), fim30 = addDias(hoje, 29);
  const q = qs();
  const un = ehGlobal() ? q.get('unidade_id') || '' : '';
  c.innerHTML = '<p class="sub">Reunindo as informações do sistema…</p>';
  const nada = () => [];
  const [, pano, eventos, boletins, pautas, tarefas, instr, g, sob, profs, docs] = await Promise.all([
    Promise.resolve([]), D.ultimoPanorama().catch(() => null), D.eventos().catch(nada), D.ultimosBoletins().catch(nada), D.pautas().catch(nada),
    D.tarefas({ unidade_id: un }).catch(nada), D.instrumentos({ unidade_id: un }).catch(nada), D.painelGraficos(un, hoje, fim30),
    D.sobreaviso(Number(hoje.slice(0, 4))).catch(() => ({ periodos: [], vagas: [] })),
    (ehGlobal() ? D.profissionais() : D.equipeVisivel()).catch(nada), D.documentos().catch(nada),
  ]);
  const evs = un ? eventos.filter((e) => e.unidade_id === Number(un)) : eventos;
  const pts = (un ? pautas.filter((p) => p.unidade_id === Number(un)) : pautas).filter((p) => !['concluido', 'cancelado'].includes(p.situacao));
  const dados = { pano, evs, boletins: un ? boletins.filter((b) => b.unidade_id === Number(un)) : boletins, pts, tarefas, instr, g, sob, profs, docs, un };

  let sel = new Set((q.get('blocos') || PADRAO_REL.join(',')).split(',').filter(Boolean));
  let titulo = pano?.titulo || 'Panorama Situacional FN-SUS';
  let contexto = pano?.contextualizacao || '';
  c.innerHTML = `<div class="topo nao-imprimir"><div><h1>Gerar relatório</h1><p class="sub">Escolha os blocos, confira a prévia e use <b>Imprimir / Salvar PDF</b>.</p></div>
    <div class="acoes"><button data-imprimir>🖨 Imprimir / Salvar PDF</button></div></div>
  <div class="rel-layout">
    <aside class="cartao rel-opcoes nao-imprimir">
      <div class="campo"><label>Título do relatório</label><input data-titulo value="${esc(titulo)}"></div>
      ${ehGlobal() ? `<div class="campo"><label>Recorte</label><select data-filtro="unidade_id"><option value="">FN-SUS (todas as unidades)</option>${S.unidades.filter((u) => u.ativa).map((u) => `<option value="${u.id}" ${String(u.id) === un ? 'selected' : ''}>${esc(u.sigla || '')} — ${esc(u.nome)}</option>`).join('')}</select></div>` : ''}
      <h3>Blocos do relatório</h3>
      <p class="acoes"><button class="link" data-todos>Marcar todos</button><button class="link" data-nenhum>Desmarcar todos</button></p>
      <div class="rel-blocos">${BLOCOS_REL.map(([k, n, d]) => `<label><input type="checkbox" value="${k}" ${sel.has(k) ? 'checked' : ''}><span><b>${esc(n)}</b><small>${esc(d)}</small></span></label>`).join('')}</div>
      <div class="campo rel-ctx"><label>Contextualização</label><textarea data-contexto rows="9" placeholder="Escreva o texto de abertura do relatório…">${esc(contexto)}</textarea>
        <small class="sub">${pano ? `Último texto salvo em ${dataHoraBR(pano.criado_em)}` : 'Nenhum texto salvo ainda'}</small></div>
      ${ehGestor() ? '<p><button class="sec peq" data-salvar-ctx>Salvar contextualização</button></p>' : ''}
    </aside>
    <div class="rel-previa"><div class="folha" id="relatorio"></div></div>
  </div>`;
  const desenhar = () => {
    $('#relatorio', c).innerHTML = montarRelatorio([...BLOCOS_REL.map(([k]) => k)].filter((k) => sel.has(k)), dados, { titulo, contexto });
    G.ligarDicas($('#relatorio', c));
  };
  desenhar();
  ligarFiltros(c);
  $$('.rel-blocos input', c).forEach((i) => (i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); desenhar(); }));
  $('[data-todos]', c).onclick = () => { $$('.rel-blocos input', c).forEach((i) => { i.checked = true; sel.add(i.value); }); desenhar(); };
  $('[data-nenhum]', c).onclick = () => { $$('.rel-blocos input', c).forEach((i) => { i.checked = false; }); sel = new Set(); desenhar(); };
  $('[data-titulo]', c).oninput = (e) => { titulo = e.target.value; desenhar(); };
  $('[data-contexto]', c).oninput = (e) => { contexto = e.target.value; desenhar(); };
  const sv = $('[data-salvar-ctx]', c);
  if (sv) sv.onclick = tentar(async () => { await D.salvarPanorama({ titulo, data: hoje, contextualizacao: contexto }); aviso('Contextualização salva'); });
  $('[data-imprimir]', c).onclick = () => { const t = document.title; document.title = `${titulo} - ${dataBR(hoje).replace(/\//g, '.')}`; window.print(); setTimeout(() => (document.title = t), 1000); };
}

function montarRelatorio(blocos, x, o) {
  const hoje = hojeISO();
  const recorte = x.un ? unidadeId(x.un)?.nome : '';
  const secao = (t, corpo) => `<section class="rel-sec"><h2 class="rel-h2">${esc(t)}</h2>${corpo}</section>`;
  const vazio = (t) => `<p class="rel-vazio">${esc(t)}</p>`;
  const tabela = (cab, linhas, cl = '') => `<table class="rel-tab ${cl}"><thead><tr>${cab.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table>`;
  const ativas = x.tarefas.filter((t) => !['concluida', 'cancelada'].includes(t.status));
  const missoes = x.evs.filter((e) => ['em_missao', 'em_preparacao', 'potencial_missao'].includes(e.status));
  const B = {
    contexto: () => secao('Contextualização', o.contexto.trim() ? o.contexto.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : vazio('Escreva a contextualização no painel ao lado.')),
    indicadores: () => {
      const ativos = x.profs.filter((p) => !['desligado', 'vaga'].includes(p.situacao)).length;
      const instrAtivos = x.instr.filter((i) => !['concluido', 'encerrado', 'cancelado'].includes(i.situacao));
      const n = [[ativos, 'profissionais ativos'], [missoes.length, 'missões (em curso, preparação ou potencial)'], [x.evs.length, 'eventos em acompanhamento'],
        [x.pts.length, 'pautas da Diretoria ativas'], [ativas.length, 'ações e atividades em aberto'], [ativas.filter((t) => t.atrasada).length, 'ações vencidas'],
        [instrAtivos.length, 'contratos, compras e TED em andamento'], [x.g.ferias.filter((f) => f.status === 'aprovada' && f.data_inicio <= hoje && f.data_fim >= hoje).length, 'pessoas de férias ou afastadas hoje']];
      return secao('Indicadores gerais', `<div class="rel-kpis">${n.map(([v, r]) => `<div><b>${v}</b><span>${esc(r)}</span></div>`).join('')}</div>`);
    },
    missoes: () => secao('Missões', missoes.length ? missoes.map((e) => `<div class="rel-missao">
      <div class="rel-missao-cab"><b>${esc(e.local)} · ${esc(e.uf)}</b>${Mapa.etiqueta(e.status)}</div>
      <div class="rel-missao-dados"><div><small>TIPO DE EVENTO</small>${esc(e.tipo_evento || '—')}${e.documento ? ` · ${esc(e.documento)}` : ''}</div><div><small>PERÍODO</small>${esc(periodoEvento(e))}</div>
        <div><small>ACOMPANHAMENTO</small>${esc(e.unidade_nome)}${e.profissionais ? ` · ${e.profissionais} profissionais` : ''}</div></div>
      ${e.descricao ? `<div class="rel-missao-desc"><small>${esc((e.rotulo_descricao || 'Detalhamento').toUpperCase())}</small>${listaHTML(e.descricao)}</div>` : ''}</div>`).join('')
      : vazio('Nenhuma missão em curso, em preparação ou em potencial.')),
    mapa: () => secao('Monitoramento geral de eventos', `<div class="rel-mapa">${Mapa.svg({ estados: Mapa.estadosPorSituacao(x.evs), marcadores: S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa && u.latitude != null)
        .map((u) => ({ lat: u.latitude, lon: u.longitude, rotulo: u.sigla, cor: '#0f7e86', dica: u.nome })), rotulos: true })}${Mapa.legenda()}</div>
      ${x.evs.length ? tabelasEventosPorBase(x.evs) : vazio('Nenhum evento em acompanhamento.')}`),
    alertas: () => {
      const l = [...x.evs].sort((a, b) => (b.nivel || 0) - (a.nivel || 0) || a.uf.localeCompare(b.uf));
      const pend = l.filter((e) => e.resumo_pendente);
      return secao('Eventos — níveis de alerta', `<div class="rel-mapa">${Mapa.svg({ estados: estadosNivel(l), rotulos: true })}${legendaNivel()}</div>
        ${l.length ? tabela(['UF', 'Local', 'Categoria / tipologia', 'Etapa', 'Nível', 'Base'], l.map((e) => `<tr><td><b>${esc(e.uf)}</b></td><td>${esc(e.local)}</td>
          <td>${esc(e.categorias.map((c) => EV.CATS[c]).join(', '))}<br><small>${esc(e.tipologias.join(', ') || e.tipo_evento || '')}</small></td><td>${esc(EV.etapaNome(e))}</td>
          <td>${EV.etq(e.nivel)}</td><td>${esc(e.unidade_sigla || '')}</td></tr>`)) : vazio('Nenhum evento ativo.')}
        ${pend.length ? `<p><b>Resumos executivos aguardando a base:</b> ${pend.map((e) => `${esc(e.local)}/${esc(e.uf)} (${esc(e.unidade_sigla || '')})`).join('; ')}.</p>` : ''}`);
    },
    bases: () => {
      const bases = S.unidades.filter((u) => u.tipo === 'base_regional' && u.ativa && (!x.un || u.id === Number(x.un)));
      const sem = bases.filter((b) => !x.boletins.some((y) => y.unidade_id === b.id));
      return secao('Bases Regionais', bases.filter((b) => !sem.includes(b)).map((b) => {
        const bol = x.boletins.find((y) => y.unidade_id === b.id);
        return `<div class="rel-base"><h3>${esc(b.nome)}${bol ? ` <small>· boletim de ${dataBR(bol.data)}${bol.nivel ? ' · ' + esc(bol.nivel) : ''}</small>` : ''}</h3>
          ${bol ? `${bol.fonte ? `<p class="rel-fonte">Fonte: ${esc(bol.fonte)}</p>` : ''}
            ${bol.acoes ? `<h4>AÇÕES DA BASE</h4>${listaHTML(bol.acoes)}` : ''}${bol.proximos_passos ? `<h4>PRÓXIMOS PASSOS</h4>${listaHTML(bol.proximos_passos)}` : ''}
            ${(bol.monitoramento || []).length ? `<h4>MONITORAMENTO DA BASE</h4>${tabela(['UF', 'Monitoramento'], bol.monitoramento.map((m) => `<tr><td><b>${esc(m.uf)}</b></td><td>${esc(m.texto)}</td></tr>`))}` : ''}`
          : ''}</div>`;
      }).join('') + (sem.length ? `<p class="rel-vazio">Sem boletim registrado: ${sem.map((b) => esc(b.nome)).join(', ')}.</p>` : ''));
    },
    pautas: () => secao(`Pautas da Diretoria (${x.pts.length} ativas)`, x.pts.length ? tabela(['Unidade', 'Pauta', 'Situação', 'Ponto focal', 'Prazo'], x.pts.map((p) =>
      `<tr><td>${esc(p.unidade_sigla || '')}</td><td>${esc(p.titulo)}</td><td>${esc(ROTULOS.pautaSituacao[p.situacao] || p.situacao)}</td><td>${esc(p.pontos_focais || '—')}</td><td>${dataBR(p.prazo)}${p.atrasada ? ' · atrasada' : ''}</td></tr>`)) : vazio('Nenhuma pauta ativa.')),
    acoes: () => {
      const STS = Object.keys(ROTULOS.status).filter((k) => x.tarefas.some((t) => t.status === k));
      const chUO = (t) => (t.unidade_sigla || '') + (t.uo ? ' · ' + uoCurta(t.uo) : '');
      const uos = [...new Set(x.tarefas.map(chUO))].sort();
      const venc = ativas.filter((t) => t.atrasada);
      return secao(`Ações e atividades (${x.tarefas.length})`, x.tarefas.length ? `
        ${G.composicao(STS.map((k) => ({ rotulo: ROTULOS.status[k], valor: x.tarefas.filter((t) => t.status === k).length, cor: COR[k] })))}
        ${tabela(['Núcleo · UO', ...STS.map((k) => ROTULOS.status[k]), 'Total'], [...uos.map((u) => { const l = x.tarefas.filter((t) => chUO(t) === u);
          return `<tr><td>${esc(u)}</td>${STS.map((k) => `<td class="num">${l.filter((t) => t.status === k).length || ''}</td>`).join('')}<td class="num"><b>${l.length}</b></td></tr>`; }),
          `<tr class="total"><td>Total</td>${STS.map((k) => `<td class="num">${x.tarefas.filter((t) => t.status === k).length}</td>`).join('')}<td class="num">${x.tarefas.length}</td></tr>`], 'compacta')}
        ${venc.length ? `<h3>Ações vencidas (${venc.length})</h3>${tabela(['Demanda', 'UO', 'Responsável', 'Prazo', 'Situação'], venc.map((t) => `<tr><td>${esc(t.titulo)}</td><td>${esc(uoCurta(t.uo) || t.unidade_sigla || '')}</td><td>${esc(t.responsavel_nome || '—')}</td><td>${dataBR(t.prazo)}</td><td>${esc(ROTULOS.status[t.status])}</td></tr>`))}` : ''}`
        : vazio('Nenhuma ação cadastrada.'));
    },
    prioritarias: () => {
      const l = ativas.filter((t) => t.prioritaria || ['alta', 'critica'].includes(t.prioridade));
      return secao(`Ações prioritárias (${l.length})`, l.length ? tabela(['Demanda', 'Núcleo / UO', 'Responsável', 'Situação', 'Prazo'], l.map((t) =>
        `<tr><td>${esc(t.titulo)}</td><td>${esc([t.unidade_sigla, uoCurta(t.uo)].filter(Boolean).join(' · '))}</td><td>${esc(t.responsavel_nome || '—')}</td><td>${esc(ROTULOS.status[t.status])}</td><td>${t.prazo ? dataBR(t.prazo) : esc(t.prazo_texto || '—')}${t.atrasada ? ' · vencida' : ''}</td></tr>`)) : vazio('Nenhuma ação prioritária em aberto.'));
    },
    instrumentos: () => {
      const l = x.instr.filter((i) => !['concluido', 'encerrado', 'cancelado'].includes(i.situacao));
      return secao(`Contratos, compras e TED (${l.length} em andamento)`, l.length ? tabela(['Objeto', 'Tipo', 'Número / SEI', 'Valor', 'Vigência', 'Situação', 'Próxima etapa'], l.map((i) =>
        `<tr><td>${esc(i.objeto)}</td><td>${esc(ROTULOS2.tipoInstr[i.tipo])}</td><td>${esc([i.numero, i.processo_sei].filter(Boolean).join(' · ') || '—')}</td><td class="num">${moeda(i.valor)}</td>
        <td>${i.vigencia_fim ? `até ${dataBR(i.vigencia_fim)}${i.vencido ? ' · vencida' : i.dias_vigencia != null && i.dias_vigencia <= 90 ? ` · ${i.dias_vigencia} dias` : ''}` : '—'}</td><td>${esc(ROTULOS2.sitInstr[i.situacao])}</td><td>${esc(i.proxima_etapa || '')}</td></tr>`)) : vazio('Nenhum instrumento em andamento.'));
    },
    agenda: () => secao('Agenda FN-SUS — próximos 30 dias', x.g.agenda.length ? tabela(['Data', 'Ação', 'Tipo', 'Local'], x.g.agenda.map((a) =>
      `<tr><td>${dataBR(a.data_inicio)}${a.data_fim && a.data_fim !== a.data_inicio ? ' a ' + dataBR(a.data_fim) : ''}</td><td>${esc(a.titulo)}</td><td>${esc(ROTULOS.agendaTipo[a.tipo] || a.tipo || '')}</td><td>${esc(a.local || '')}</td></tr>`)) : vazio('Nada agendado nos próximos 30 dias.')),
    rh: () => {
      const l = x.profs.filter((p) => p.situacao !== 'desligado');
      const por = {};
      l.forEach((p) => { const k = p.unidade_sigla || unidadeId(p.unidade_id)?.sigla || '—'; (por[k] ||= { ativos: 0, afast: 0, vagas: 0 }); p.situacao === 'vaga' ? por[k].vagas++ : p.situacao === 'afastado' ? por[k].afast++ : por[k].ativos++; });
      return secao('Recursos humanos', Object.keys(por).length ? tabela(['Unidade', 'Ativos', 'Afastados', 'Vagas em aberto'], Object.entries(por).sort((a, b) => b[1].ativos - a[1].ativos).map(([k, v]) =>
        `<tr><td>${esc(k)}</td><td class="num">${v.ativos}</td><td class="num">${v.afast || ''}</td><td class="num">${v.vagas || ''}</td></tr>`)) : vazio('Sem dados de equipe.'));
    },
    sobreaviso: () => {
      const per = x.sob.periodos.filter((p) => p.fim >= hoje).slice(0, 2);
      return secao('Escala de sobreaviso', per.length ? per.map((p) => {
        const v = x.sob.vagas.filter((y) => y.periodo_id === p.id && (!x.un || y.unidade_id === Number(x.un)));
        return `<h3>${esc(p.codigo)} · ${dataBR(p.inicio)} a ${dataBR(p.fim)}</h3>${tabela(['Grupo', 'Unidade', 'Função', 'Profissional'], v.map((y) =>
          `<tr><td>${esc(ROTULOS.grupoSobre[y.grupo] || y.grupo)}</td><td>${esc(y.unidade_sigla || '')}</td><td>${esc(y.funcao || '')}</td><td>${esc(y.profissional_nome || 'Vaga em aberto')}</td></tr>`))}`;
      }).join('') : vazio('Nenhuma quinzena de sobreaviso gerada para o período.'));
    },
    ferias: () => secao('Férias e afastamentos — próximos 30 dias', x.g.ferias.length ? tabela(['Profissional', 'Unidade', 'Tipo', 'Período', 'Situação'], x.g.ferias.map((f) =>
      `<tr><td>${esc(f.profissional_nome)}</td><td>${esc(f.unidade_sigla || '')}</td><td>${esc(ROTULOS.tipoFerias[f.tipo] || f.tipo || '')}</td><td>${dataBR(f.data_inicio)} a ${dataBR(f.data_fim)}</td><td>${esc(ROTULOS.ferias[f.status] || f.status)}</td></tr>`)) : vazio('Nenhuma férias ou afastamento nos próximos 30 dias.')),
    nucleos: () => secao('Núcleos', NUCLEOS_MENU.map(unidadePorSigla).filter((u) => u && (!x.un || u.id === Number(x.un))).map((u) => {
      const d = x.docs.filter((y) => y.unidade_id === u.id);
      return `<div class="rel-base"><h3>${esc(u.nome)} (${esc(u.sigla)})</h3>${u.descricao ? `<p>${esc(u.descricao)}</p>` : ''}${u.atribuicoes ? `<h4>ATRIBUIÇÕES</h4>${listaHTML(u.atribuicoes)}` : ''}
        ${d.length ? `<h4>DOCUMENTOS RECENTES</h4><ul>${d.slice(0, 5).map((y) => `<li>${esc(y.titulo)} <small>(${esc(ROTULOS2.categoriaDoc[y.categoria] || y.categoria)}, ${dataBR(y.criado_em)})</small></li>`).join('')}</ul>` : ''}
        ${!u.descricao && !u.atribuicoes && !d.length ? vazio('Sem atribuições ou documentos cadastrados.') : ''}</div>`;
    }).join('') || vazio('Nenhum núcleo no recorte.')),
  };
  return `<header class="rel-cab"><img src="img/brasao.png" alt="Brasão da República"><div><b>Ministério da Saúde</b><span>Secretaria de Atenção Especializada à Saúde</span><span>Força Nacional do SUS</span></div></header>
    <div class="rel-titulo"><h1>${esc(o.titulo || 'Relatório FN-SUS')}</h1><p>${recorte ? esc(recorte) + ' · ' : ''}${dataBR(hoje)}</p></div>
    ${blocos.length ? blocos.map((k) => B[k]()).join('') : '<p class="rel-vazio">Marque ao menos um bloco ao lado.</p>'}
    <footer class="rel-rod"><img src="img/rodape-logos.png" alt="Força Nacional do SUS · SUS · Ministério da Saúde · Governo do Brasil"></footer>`;
}

// Sistema Gerencial FN-SUS — interface (SPA sem dependências)
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataBR = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
const dataHoraBR = (s) => (s ? new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const hojeISO = () => new Date().toLocaleDateString('sv-SE');

const ROTULOS = {
  perfil: { admin: 'Administrador', diretor: 'Diretor(a)', coordenador: 'Coordenador(a)', profissional: 'Profissional' },
  status: { a_fazer: 'A fazer', em_andamento: 'Em andamento', bloqueada: 'Bloqueada', concluida: 'Concluída', cancelada: 'Cancelada' },
  prioridade: { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: 'Crítica' },
  tipoTarefa: { tarefa: 'Tarefa', acao: 'Ação', missao: 'Missão', projeto: 'Projeto' },
  tipoUnidade: { nucleo: 'Núcleo', base_regional: 'Base regional' },
  ferias: { solicitada: 'Aguardando análise', aprovada: 'Aprovada', reprovada: 'Reprovada', cancelada: 'Cancelada' },
  tipoFerias: { ferias: 'Férias', licenca: 'Licença', abono: 'Abono / folga', afastamento: 'Afastamento' },
  situacao: { ativo: 'Ativo', afastado: 'Afastado', desligado: 'Desligado' },
};
const opts = (obj) => Object.entries(obj).map(([value, label]) => ({ value, label }));
const etq = (classe, texto) => `<span class="etq ${esc(classe)}">${esc(texto)}</span>`;
const barra = (p) => `<div class="barra" title="${p}%"><div style="width:${Math.max(0, Math.min(100, p || 0))}%"></div></div><span class="barra-txt">${p || 0}%</span>`;

const S = { me: null, unidades: [], turnos: {}, usuarios: null };
const ehGlobal = () => ['admin', 'diretor'].includes(S.me.perfil);
const ehGestor = () => S.me.perfil !== 'profissional';

function aviso(msg, erro = false) {
  const a = $('#aviso');
  a.textContent = msg;
  a.className = 'aviso' + (erro ? ' erro-aviso' : '');
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => a.classList.add('oculto'), erro ? 6000 : 3500);
}
const tentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { if (e.status === 401) { S.me = null; telaLogin(); } aviso(e.message, true); } };
const filtros = () => Object.fromEntries([...qs()].filter(([, v]) => v));

// ---------- formulários em modal ----------
function campoHTML(c, v) {
  const val = v ?? c.valor ?? '';
  const req = c.obrigatorio ? 'required' : '';
  let input;
  if (c.tipo === 'select') {
    input = `<select name="${c.nome}" ${req}>${c.vazio !== false ? `<option value="">${esc(c.vazio || '—')}</option>` : ''}${
      c.opcoes.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  } else if (c.tipo === 'textarea') {
    input = `<textarea name="${c.nome}" ${req}>${esc(val)}</textarea>`;
  } else if (c.tipo === 'dias') {
    input = `<div class="check">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d, i) =>
      `<label><input type="checkbox" name="${c.nome}" value="${i}"> ${d}</label>`).join('')}</div>`;
  } else {
    input = `<input name="${c.nome}" type="${c.tipo || 'text'}" value="${esc(val)}" ${req} ${c.extra || ''}>`;
  }
  return `<div class="campo ${c.largo ? 'largo' : ''}"><label>${esc(c.rotulo)}${c.obrigatorio ? ' *' : ''}</label>${input}${c.ajuda ? `<small class="sub">${esc(c.ajuda)}</small>` : ''}</div>`;
}
function formulario(titulo, campos, valores = {}, opcoes = {}) {
  return new Promise((resolve) => {
    const caixa = $('#modal .modal-caixa');
    caixa.innerHTML = `<h2>${esc(titulo)}</h2>${opcoes.intro || ''}<form><div class="campos">${
      campos.map((c) => campoHTML(c, valores[c.nome])).join('')}</div><div class="erro oculto"></div>
      <div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">${esc(opcoes.botao || 'Salvar')}</button></div></form>`;
    $('#modal').classList.remove('oculto');
    const form = $('form', caixa);
    const fechar = (v) => { $('#modal').classList.add('oculto'); resolve(v); };
    $('[data-cancelar]', caixa).onclick = () => fechar(null);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = {};
      for (const c of campos) {
        if (c.tipo === 'dias') { d[c.nome] = $$(`[name="${c.nome}"]:checked`, form).map((x) => Number(x.value)); continue; }
        const v = form.elements[c.nome].value.trim();
        d[c.nome] = v === '' ? null : (c.tipo === 'number' ? Number(v) : v);
      }
      if (!opcoes.enviar) return fechar(d);
      const btn = $('[type=submit]', form);
      btn.disabled = true;
      try { fechar(await opcoes.enviar(d)); }
      catch (e) { const er = $('.erro', form); er.textContent = e.message; er.classList.remove('oculto'); btn.disabled = false; }
    };
    setTimeout(() => { const f = $('input, select, textarea', form); if (f) f.focus(); }, 30);
  });
}
function janela(html) {
  const caixa = $('#modal .modal-caixa');
  caixa.innerHTML = html + '<div class="rodape"><button type="button" data-fechar>Fechar</button></div>';
  $('#modal').classList.remove('oculto');
  $('[data-fechar]', caixa).onclick = () => $('#modal').classList.add('oculto');
  return caixa;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').classList.add('oculto'); });

const optUnidades = (soAtivas = true) => S.unidades.filter((u) => !soAtivas || u.ativa)
  .map((u) => ({ value: u.id, label: `${u.sigla ? u.sigla + ' — ' : ''}${u.nome}` }));
const filtroUnidadeHTML = (sel) => ehGlobal()
  ? `<div class="campo"><label>Unidade</label><select data-filtro="unidade_id"><option value="">Todas as unidades</option>${
    optUnidades().map((o) => `<option value="${o.value}" ${String(sel) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>`
  : '';

// ---------- login ----------
function telaConfiguracao() {
  $('#app').innerHTML = `<div class="login"><form><div class="marca">FN<span>-SUS</span></div>
    <p>Sistema ainda não configurado.</p><div class="destaque">Preencha o endereço e a chave do projeto Supabase no arquivo
    <b>config.js</b> (veja o README do repositório).</div></form></div>`;
}
function telaLogin(modo = 'entrar') {
  if (!D.configurado) return telaConfiguracao();
  const primeiro = modo === 'primeiro';
  $('#app').innerHTML = `<div class="login"><form>
    <div class="marca">FN<span>-SUS</span></div><p>${primeiro ? 'Primeiro acesso: crie sua senha' : 'Sistema Gerencial — acesso restrito'}</p>
    ${primeiro ? '<div class="destaque" style="margin-top:0">Use o e-mail que a coordenação cadastrou para você.</div>' : ''}
    <div class="campo"><label>E-mail</label><input name="email" type="email" autocomplete="username" required></div>
    <div class="campo"><label>${primeiro ? 'Crie uma senha' : 'Senha'}</label><input name="senha" type="password" autocomplete="${primeiro ? 'new-password' : 'current-password'}" required>
      ${primeiro ? '<small class="sub">Mínimo 8 caracteres, com letras e números</small>' : ''}</div>
    ${primeiro ? '<div class="campo"><label>Confirme a senha</label><input name="conf" type="password" autocomplete="new-password" required></div>' : ''}
    <div class="erro oculto"></div><button type="submit" style="width:100%">${primeiro ? 'Criar senha e entrar' : 'Entrar'}</button>
    <p style="margin:16px 0 0;font-size:.88rem">${primeiro
      ? '<a href="#" data-modo="entrar">← Já tenho senha</a>'
      : '<a href="#" data-modo="primeiro">Primeiro acesso? Crie sua senha</a><br><a href="#" data-esqueci>Esqueci minha senha</a>'}</p></form></div>`;
  const f = $('.login form');
  f.email.focus();
  $$('[data-modo]', f).forEach((a) => (a.onclick = (e) => { e.preventDefault(); telaLogin(a.dataset.modo); }));
  const esq = $('[data-esqueci]', f);
  if (esq) esq.onclick = (e) => { e.preventDefault(); janela('<h2>Esqueci minha senha</h2><p>Peça à coordenação da sua unidade (ou à Direção) para gerar uma <b>senha provisória</b> em "Usuários e acessos". No próximo acesso você define uma nova senha.</p>'); };
  const erro = (m) => { const x = $('.erro', f); x.textContent = m; x.classList.remove('oculto'); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('[type=submit]', f);
    btn.disabled = true;
    try {
      if (primeiro) {
        const s = f.senha.value;
        if (s !== f.conf.value) throw new Error('As senhas não conferem');
        if (s.length < 8 || !/\d/.test(s) || !/[a-zA-Z]/.test(s)) throw new Error('A senha deve ter ao menos 8 caracteres, com letras e números');
        const r = await D.primeiroAcesso(f.email.value, s);
        if (!r.sessao) { janela('<h2>Conta criada</h2><p>Abra o e-mail de confirmação que enviamos e clique no link. Depois, entre com seu e-mail e senha.</p>'); telaLogin(); return; }
      } else {
        await D.entrar(f.email.value, f.senha.value);
      }
      location.hash = '#/painel';
      iniciar();
    } catch (er) { erro(er.message); btn.disabled = false; }
  };
}
async function telaTrocaSenha(obrigatoria) {
  const r = await formulario(obrigatoria ? 'Defina uma nova senha para continuar' : 'Alterar senha', [
    { nome: 'atual', rotulo: obrigatoria ? 'Senha provisória' : 'Senha atual', tipo: 'password', obrigatorio: true, largo: true },
    { nome: 'nova', rotulo: 'Nova senha', tipo: 'password', obrigatorio: true, ajuda: 'Mínimo 8 caracteres, com letras e números' },
    { nome: 'conf', rotulo: 'Confirme a nova senha', tipo: 'password', obrigatorio: true },
  ], {}, {
    intro: obrigatoria ? '<p class="sub">Por segurança, troque a senha provisória antes de continuar.</p>' : '',
    enviar: async (d) => {
      if (d.nova !== d.conf) throw new Error('As senhas não conferem');
      return D.trocarSenha(d.atual, d.nova).then(() => true);
    },
  });
  if (r) { aviso('Senha alterada'); iniciar(); }
  else if (obrigatoria) { await D.sair(); telaLogin(); }
}

// ---------- estrutura ----------
const MENU = () => [
  ['Acompanhamento'],
  ['#/painel', 'Painel'],
  ['#/tarefas', 'Tarefas e ações'],
  ['Pessoas'],
  ['#/escalas', 'Escalas'],
  ['#/ferias', 'Férias e afastamentos'],
  ['#/rh', S.me.perfil === 'profissional' ? 'Meus dados' : 'Recursos humanos'],
  ['Operações'],
  ['#/alertas', 'Alerta de desastres'],
  ...(ehGestor() ? [['Administração'], ['#/usuarios', 'Usuários e acessos']] : []),
  ...(S.me.perfil === 'admin' ? [['#/unidades', 'Núcleos e bases']] : []),
  ...(ehGlobal() ? [['#/auditoria', 'Auditoria']] : []),
];
function moldura() {
  $('#app').innerHTML = `<div class="layout"><aside class="lateral">
    <div class="marca">FN<span>-SUS</span><small>Sistema Gerencial</small></div>
    <nav>${MENU().map((m) => (m.length === 1 ? `<div class="grupo">${m[0]}</div>` : `<a href="${m[0]}">${esc(m[1])}</a>`)).join('')}</nav>
    <div class="usuario"><b>${esc(S.me.nome)}</b>${esc(ROTULOS.perfil[S.me.perfil])}${S.me.unidade_nome ? ' · ' + esc(S.me.unidade_nome) : ''}
      <div class="acoes"><button class="link" data-senha>Alterar senha</button><button class="link" data-sair>Sair</button></div></div>
  </aside><main id="conteudo"></main></div>`;
  $('[data-sair]').onclick = tentar(async () => { await D.sair(); S.me = null; history.replaceState(null, '', location.pathname); telaLogin(); });
  $('[data-senha]').onclick = () => telaTrocaSenha(false);
}

const ROTAS = [
  [/^#\/painel$/, telaPainel],
  [/^#\/tarefas$/, telaTarefas],
  [/^#\/tarefas\/(\d+)$/, telaTarefa],
  [/^#\/escalas$/, telaEscalas],
  [/^#\/ferias$/, telaFerias],
  [/^#\/rh$/, telaRH],
  [/^#\/rh\/(\d+)$/, telaProfissional],
  [/^#\/usuarios$/, telaUsuarios],
  [/^#\/unidades$/, telaUnidades],
  [/^#\/auditoria$/, telaAuditoria],
  [/^#\/alertas$/, telaAlertas],
];
async function navegar() {
  if (!S.me) return;
  const h = location.hash.split('?')[0] || '#/painel';
  $$('.lateral nav a').forEach((a) => a.classList.toggle('ativo', h.startsWith(a.getAttribute('href'))));
  const r = ROTAS.find(([re]) => re.test(h));
  if (!r) { location.hash = '#/painel'; return; }
  const c = $('#conteudo');
  c.innerHTML = '<p class="sub">Carregando…</p>';
  try { await r[1](c, ...h.match(r[0]).slice(1)); }
  catch (e) {
    if (e.status === 401) { S.me = null; return telaLogin(); }
    c.innerHTML = `<div class="cartao erro">${esc(e.message)}</div>`;
  }
}
window.addEventListener('hashchange', navegar);
const qs = () => new URLSearchParams(location.hash.split('?')[1] || '');
function setQs(p) {
  const q = qs();
  Object.entries(p).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
  location.hash = location.hash.split('?')[0] + (q.toString() ? '?' + q : '');
}
function ligarFiltros(c) {
  $$('[data-filtro]', c).forEach((el) => {
    el.onchange = () => setQs({ [el.dataset.filtro]: el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value });
  });
}

async function iniciar() {
  if (!D.configurado) return telaConfiguracao();
  try { S.me = await D.me(); } catch (e) { S.me = null; telaLogin(); if (e.status !== 401) aviso(e.message, true); return; }
  if (S.me.trocar_senha) return telaTrocaSenha(true);
  S.unidades = await D.unidades();
  S.turnos = D.turnos;
  S.usuarios = null;
  moldura();
  if (!location.hash || location.hash === '#') location.hash = '#/painel';
  else navegar();
}
async function usuariosAtribuiveis() {
  if (S.usuarios) return S.usuarios;
  S.usuarios = (await D.usuarios()).filter((u) => u.ativo);
  return S.usuarios;
}

// ---------- painel ----------
async function telaPainel(c) {
  const un = ehGlobal() ? qs().get('unidade_id') : '';
  const d = await D.painel(un);
  const st = Object.fromEntries(d.tarefas.map((x) => [x.status, x.n]));
  const abertas = (st.a_fazer || 0) + (st.em_andamento || 0) + (st.bloqueada || 0);
  c.innerHTML = `<div class="topo"><div><h1>Painel de acompanhamento</h1><p class="sub">${esc(d.escopo)} · ${dataBR(d.data)}</p></div>
    <div class="filtros">${filtroUnidadeHTML(un)}</div></div>
  <div class="grade kpi">
    <div class="cartao"><div class="valor">${abertas}</div><div class="rotulo">Tarefas/ações em aberto</div></div>
    <div class="cartao"><div class="valor">${st.em_andamento || 0}</div><div class="rotulo">Em andamento</div></div>
    <div class="cartao ${d.tarefas_atrasadas ? 'alerta' : ''}"><div class="valor">${d.tarefas_atrasadas}</div><div class="rotulo">Atrasadas</div></div>
    <div class="cartao ${st.bloqueada ? 'alerta' : ''}"><div class="valor">${st.bloqueada || 0}</div><div class="rotulo">Bloqueadas</div></div>
    <div class="cartao"><div class="valor">${st.concluida || 0}</div><div class="rotulo">Concluídas</div></div>
    <div class="cartao"><div class="valor">${d.profissionais_ativos}</div><div class="rotulo">Profissionais ativos</div></div>
    <div class="cartao"><div class="valor">${d.escalados_hoje}</div><div class="rotulo">Escalados hoje</div></div>
    <div class="cartao"><div class="valor">${d.de_ferias_hoje}</div><div class="rotulo">Em férias/afastados hoje</div></div>
    ${ehGestor() ? `<div class="cartao ${d.ferias_pendentes ? 'alerta' : ''}"><div class="valor">${d.ferias_pendentes}</div><div class="rotulo"><a href="#/ferias?status=solicitada">Férias aguardando análise</a></div></div>` : ''}
  </div>
  ${d.por_unidade ? `<div class="cartao"><h2>Situação por núcleo e base regional</h2><div class="tabela-wrap"><table>
    <thead><tr><th>Unidade</th><th>Tipo</th><th>Profissionais</th><th>Em aberto</th><th>Atrasadas</th><th>Concluídas</th><th>Progresso médio</th><th>Última atualização</th></tr></thead>
    <tbody>${d.por_unidade.map((u) => `<tr class="clicavel" data-ir="#/tarefas?unidade_id=${u.id}">
      <td><b>${esc(u.sigla || '')}</b> ${esc(u.nome)}</td><td>${etq(u.tipo, ROTULOS.tipoUnidade[u.tipo])}</td><td>${u.profissionais}</td>
      <td>${u.abertas}</td><td>${u.atrasadas ? etq('atraso', u.atrasadas) : 0}</td><td>${u.concluidas}</td>
      <td>${u.progresso_medio == null ? '—' : barra(u.progresso_medio)}</td><td>${u.ultima_atualizacao ? dataHoraBR(u.ultima_atualizacao) : '<span class="sub">sem registros</span>'}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="grade duas">
    <div class="cartao"><h2>Prioridades e atrasos</h2>${d.tarefas_criticas.length ? `<div class="tabela-wrap"><table><tbody>${d.tarefas_criticas.map((t) => `
      <tr class="clicavel" data-ir="#/tarefas/${t.id}"><td>${esc(t.titulo)}<div class="sub" style="margin:2px 0 0">${esc(t.unidade_sigla)} · ${esc(t.responsavel_nome || 'sem responsável')}</div></td>
      <td>${etq(t.prioridade, ROTULOS.prioridade[t.prioridade])}<br>${t.prazo && t.prazo < d.data ? etq('atraso', 'Atrasada') : ''}</td><td>${dataBR(t.prazo)}<br>${barra(t.progresso)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhuma pendência crítica.</p>'}</div>
    <div class="cartao"><h2>Atualizações recentes</h2>${d.atualizacoes_recentes.length ? `<ul class="linha-tempo">${d.atualizacoes_recentes.map((a) => `
      <li><a href="#/tarefas/${a.tarefa_id}"><b>${esc(a.titulo)}</b></a> <span class="sub">(${esc(a.unidade_sigla)})</span><div>${esc(a.texto)}</div>
      <div class="meta">${esc(a.usuario_nome)} · ${dataHoraBR(a.criado_em)}${a.progresso != null ? ' · ' + a.progresso + '%' : ''}${a.status ? ' · ' + ROTULOS.status[a.status] : ''}</div></li>`).join('')}</ul>` : '<p class="vazio">Nenhuma atualização registrada.</p>'}</div>
  </div>`;
  ligarFiltros(c);
  $$('[data-ir]', c).forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.ir)));
}

// ---------- tarefas ----------
async function camposTarefa(t = {}) {
  const us = await usuariosAtribuiveis();
  return [
    { nome: 'titulo', rotulo: 'Título', obrigatorio: true, largo: true },
    { nome: 'descricao', rotulo: 'Descrição / objetivo', tipo: 'textarea', largo: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: opts(ROTULOS.tipoTarefa), vazio: false, valor: 'tarefa' },
    ...(ehGlobal() ? [{ nome: 'unidade_id', rotulo: 'Unidade', tipo: 'select', opcoes: optUnidades(), obrigatorio: true }] : []),
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'select', vazio: 'Sem responsável', opcoes: us.map((u) => ({ value: u.id, label: u.nome + (ehGlobal() && u.unidade_nome ? ' (' + u.unidade_nome + ')' : '') })) },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: opts(ROTULOS.prioridade), vazio: false, valor: 'media' },
    { nome: 'status', rotulo: 'Situação', tipo: 'select', opcoes: opts(ROTULOS.status), vazio: false, valor: 'a_fazer' },
    { nome: 'progresso', rotulo: 'Progresso (%)', tipo: 'number', extra: 'min="0" max="100" step="5"', valor: 0 },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'date' },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
  ];
}
async function novaTarefa() {
  const valores = ehGlobal() ? { unidade_id: qs().get('unidade_id') || S.me.unidade_id } : {};
  const r = await formulario('Nova tarefa / ação', await camposTarefa(), valores, { enviar: (d) => D.criarTarefa(d) });
  if (r) { aviso('Registrada com sucesso'); location.hash = '#/tarefas/' + r.id; }
}
async function telaTarefas(c) {
  const q = qs();
  const lista = await D.tarefas(filtros());
  const sel = (nome, obj, rot) => `<div class="campo"><label>${rot}</label><select data-filtro="${nome}"><option value="">Todos</option>${
    Object.entries(obj).map(([k, v]) => `<option value="${k}" ${q.get(nome) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
  c.innerHTML = `<div class="topo"><div><h1>Tarefas e ações</h1><p class="sub">Registre e atualize as atividades para acompanhamento da Direção.</p></div>
    <div class="acoes"><button data-nova>+ Nova tarefa / ação</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="filtros">${filtroUnidadeHTML(q.get('unidade_id'))}${sel('status', ROTULOS.status, 'Situação')}${sel('prioridade', ROTULOS.prioridade, 'Prioridade')}${sel('tipo', ROTULOS.tipoTarefa, 'Tipo')}
    <div class="campo"><label>Buscar</label><input data-filtro="busca" value="${esc(q.get('busca') || '')}" placeholder="Título ou descrição"></div>
    <div class="check"><label><input type="checkbox" data-filtro="minhas" ${q.get('minhas') ? 'checked' : ''}> Sob minha responsabilidade</label>
    <label><input type="checkbox" data-filtro="atrasadas" ${q.get('atrasadas') ? 'checked' : ''}> Somente atrasadas</label></div></div>
  <div class="tabela-wrap"><table><thead><tr><th>Tarefa / ação</th>${ehGlobal() ? '<th>Unidade</th>' : ''}<th>Responsável</th><th>Prioridade</th><th>Situação</th><th>Progresso</th><th>Prazo</th><th>Última atualização</th></tr></thead>
  <tbody>${lista.map((t) => `<tr class="clicavel" data-id="${t.id}"><td><b>${esc(t.titulo)}</b><div class="sub" style="margin:0">${ROTULOS.tipoTarefa[t.tipo] || esc(t.tipo)}</div></td>
    ${ehGlobal() ? `<td>${esc(t.unidade_sigla || t.unidade_nome)}</td>` : ''}<td>${esc(t.responsavel_nome || '—')}</td>
    <td>${etq(t.prioridade, ROTULOS.prioridade[t.prioridade])}</td><td>${etq(t.status, ROTULOS.status[t.status])}</td>
    <td>${barra(t.progresso)}</td><td>${dataBR(t.prazo)} ${t.atrasada ? etq('atraso', 'Atrasada') : ''}</td><td>${dataHoraBR(t.ultima_atualizacao || t.atualizado_em)}</td></tr>`).join('')
    || `<tr><td colspan="8" class="vazio">Nenhuma tarefa encontrada.</td></tr>`}</tbody></table></div>`;
  ligarFiltros(c);
  $('[data-nova]', c).onclick = tentar(novaTarefa);
  $('[data-csv]', c).onclick = () => baixarCSV('tarefas', lista, [['id', 'Nº'], ['titulo', 'Título'], [(t) => ROTULOS.tipoTarefa[t.tipo], 'Tipo'],
    ['unidade_nome', 'Unidade'], ['responsavel_nome', 'Responsável'], [(t) => ROTULOS.prioridade[t.prioridade], 'Prioridade'],
    [(t) => ROTULOS.status[t.status], 'Situação'], ['progresso', 'Progresso (%)'], ['data_inicio', 'Início'], ['prazo', 'Prazo'],
    ['concluida_em', 'Concluída em'], [(t) => (t.atrasada ? 'Sim' : 'Não'), 'Atrasada'], [(t) => dataHoraBR(t.ultima_atualizacao || t.atualizado_em), 'Última atualização']]);
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/tarefas/' + tr.dataset.id)));
}
async function telaTarefa(c, id) {
  const t = await D.tarefa(id);
  c.innerHTML = `<p><a href="#/tarefas">← Tarefas e ações</a></p>
  <div class="topo"><div><h1>${esc(t.titulo)}</h1><p class="sub">${ROTULOS.tipoTarefa[t.tipo] || ''} · ${esc(t.unidade_nome)} · criada por ${esc(t.criado_por_nome || '—')} em ${dataHoraBR(t.criado_em)}</p></div>
    <div class="acoes">${t.pode_editar ? '<button class="sec" data-editar>Editar</button>' : ''}${t.pode_excluir ? '<button class="perigo" data-excluir>Excluir</button>' : ''}</div></div>
  <div class="cartao"><dl class="dados">
    <div><dt>Situação</dt><dd>${etq(t.status, ROTULOS.status[t.status])}</dd></div>
    <div><dt>Prioridade</dt><dd>${etq(t.prioridade, ROTULOS.prioridade[t.prioridade])}</dd></div>
    <div><dt>Responsável</dt><dd>${esc(t.responsavel_nome || '—')}</dd></div>
    <div><dt>Progresso</dt><dd>${barra(t.progresso)}</dd></div>
    <div><dt>Início</dt><dd>${dataBR(t.data_inicio)}</dd></div>
    <div><dt>Prazo</dt><dd>${dataBR(t.prazo)} ${t.prazo && t.prazo < hojeISO() && !['concluida', 'cancelada'].includes(t.status) ? etq('atraso', 'Atrasada') : ''}</dd></div>
    ${t.concluida_em ? `<div><dt>Concluída em</dt><dd>${dataBR(t.concluida_em)}</dd></div>` : ''}
  </dl>${t.descricao ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(t.descricao)}</p>` : ''}</div>
  <div class="grade duas">
    <div class="cartao"><h2>Registrar andamento</h2><form data-andamento>
      <div class="campo"><label>O que foi feito / situação atual *</label><textarea name="texto" required></textarea></div>
      <div class="campos"><div class="campo"><label>Situação</label><select name="status"><option value="">(manter)</option>${opts(ROTULOS.status).map((o) => `<option value="${o.value}">${o.label}</option>`).join('')}</select></div>
      <div class="campo"><label>Progresso (%)</label><input name="progresso" type="number" min="0" max="100" step="5" placeholder="${t.progresso}"></div></div>
      <button type="submit">Registrar atualização</button></form></div>
    <div class="cartao"><h2>Histórico</h2>${t.atualizacoes.length ? `<ul class="linha-tempo">${t.atualizacoes.map((a) => `<li><div style="white-space:pre-wrap">${esc(a.texto)}</div>
      <div class="meta">${esc(a.usuario_nome)} · ${dataHoraBR(a.criado_em)}${a.status ? ' · ' + ROTULOS.status[a.status] : ''}${a.progresso != null ? ' · ' + a.progresso + '%' : ''}</div></li>`).join('')}</ul>` : '<p class="vazio">Sem atualizações ainda.</p>'}</div>
  </div>`;
  $('[data-andamento]', c).onsubmit = tentar(async (e) => {
    e.preventDefault();
    const f = e.target;
    await D.registrarAndamento(id, f.texto.value, f.status.value || null, f.progresso.value === '' ? null : Number(f.progresso.value));
    aviso('Andamento registrado');
    navegar();
  });
  const ed = $('[data-editar]', c);
  if (ed) ed.onclick = tentar(async () => {
    const r = await formulario('Editar tarefa / ação', await camposTarefa(t), t, { enviar: (d) => D.editarTarefa(id, d).then(() => true) });
    if (r) { aviso('Alterações salvas'); navegar(); }
  });
  const ex = $('[data-excluir]', c);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir definitivamente esta tarefa e seu histórico?')) return;
    await D.excluirTarefa(id);
    aviso('Tarefa excluída');
    location.hash = '#/tarefas';
  });
}

// ---------- escalas ----------
async function telaEscalas(c) {
  const q = qs();
  const mes = q.get('mes') || hojeISO().slice(0, 7);
  const un = ehGlobal() ? q.get('unidade_id') || S.me.unidade_id || '' : '';
  const d = await D.escalas(mes, un);
  const [a, m] = mes.split('-').map(Number);
  const nDias = new Date(a, m, 0).getDate();
  const dias = Array.from({ length: nDias }, (_, i) => {
    const iso = `${mes}-${String(i + 1).padStart(2, '0')}`;
    return { iso, n: i + 1, dow: new Date(a, m - 1, i + 1).getDay() };
  });
  const mapa = {};
  d.escalas.forEach((e) => ((mapa[e.profissional_id + '|' + e.data] ||= []).push(e)));
  const ausente = (pid, iso) => d.ausencias.find((f) => f.profissional_id === pid && iso >= f.data_inicio && iso <= f.data_fim);
  const podeLancar = ehGestor();
  const nomeMes = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const mesDesloc = (k) => { const x = new Date(a, m - 1 + k, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
  const totais = dias.map((dd) => new Set(d.escalas.filter((e) => e.data === dd.iso).map((e) => e.profissional_id)).size);
  c.innerHTML = `<div class="topo"><div><h1>Escalas</h1><p class="sub">${esc(nomeMes)}${un ? ' · ' + esc((S.unidades.find((u) => String(u.id) === String(un)) || {}).nome || '') : ' · todas as unidades'}</p></div>
    <div class="acoes">${podeLancar ? '<button data-lancar>+ Lançar escala</button>' : ''}<button class="sec" data-csv>Exportar CSV</button><button class="sec" data-imprimir>Imprimir</button></div></div>
  <div class="filtros">${filtroUnidadeHTML(un)}
    <div class="campo"><label>Mês</label><input type="month" data-filtro="mes" value="${mes}"></div>
    <div class="acoes"><button class="sec" data-mes="${mesDesloc(-1)}">◀ Anterior</button><button class="sec" data-mes="${mesDesloc(1)}">Próximo ▶</button></div></div>
  <div class="tabela-wrap"><table class="escala"><thead><tr><th class="nome">Profissional</th>${dias.map((x) => `<th class="${x.dow % 6 === 0 ? 'fds' : ''} ${x.iso === hojeISO() ? 'hoje' : ''}">${x.n}<br>${'DSTQQSS'[x.dow]}</th>`).join('')}</tr></thead>
  <tbody>${d.profissionais.map((p) => `<tr><td class="nome">${esc(p.nome)}<div class="sub" style="margin:0">${esc(p.cargo || p.categoria || '')}</div></td>${dias.map((x) => {
    const aus = ausente(p.id, x.iso);
    if (aus) return `<td class="aus" title="${esc(ROTULOS.tipoFerias[aus.tipo])}">F</td>`;
    const es = mapa[p.id + '|' + x.iso] || [];
    return `<td class="${x.dow % 6 === 0 ? 'fds' : ''}">${es.map((e) => `<span class="t ${e.turno}" data-esc="${e.id}" title="${esc(S.turnos[e.turno][0])} ${esc(e.hora_inicio || '')}–${esc(e.hora_fim || '')}${e.local ? ' · ' + esc(e.local) : ''}">${e.turno}</span>`).join('')}</td>`;
  }).join('')}</tr>`).join('') || `<tr><td class="vazio" colspan="${nDias + 1}">${un || !ehGlobal() ? 'Nenhum profissional cadastrado nesta unidade.' : 'Selecione uma unidade.'}</td></tr>`}
  <tr><td class="nome"><b>Total escalados</b></td>${totais.map((t) => `<td><b>${t || ''}</b></td>`).join('')}</tr></tbody></table></div>
  <div class="legenda">${Object.entries(S.turnos).map(([k, v]) => `<span><span class="escala"><span class="t ${k}">${k}</span></span> ${esc(v[0])}${v[1] ? ` (${v[1]}–${v[2]})` : ''}</span>`).join('')}<span><b style="color:var(--amarelo)">F</b> Férias/afastamento</span></div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
  $('[data-imprimir]', c).onclick = () => print();
  $('[data-csv]', c).onclick = () => baixarCSV('escalas-' + mes, d.escalas, [['data', 'Data'], ['profissional_nome', 'Profissional'],
    ['categoria', 'Categoria'], [(e) => S.turnos[e.turno][0], 'Turno'], ['hora_inicio', 'Início'], ['hora_fim', 'Fim'], ['local', 'Local'], ['observacao', 'Observação']]);
  const bl = $('[data-lancar]', c);
  if (bl) bl.onclick = tentar(async () => {
    if (!d.profissionais.length) throw new Error(ehGlobal() && !un ? 'Selecione uma unidade' : 'Cadastre profissionais nesta unidade primeiro');
    const r = await formulario('Lançar escala', [
      { nome: 'profissional_id', rotulo: 'Profissional', tipo: 'select', obrigatorio: true, largo: true, opcoes: d.profissionais.map((p) => ({ value: p.id, label: p.nome })) },
      { nome: 'turno', rotulo: 'Turno', tipo: 'select', obrigatorio: true, vazio: false, opcoes: Object.entries(S.turnos).map(([k, v]) => ({ value: k, label: `${k} — ${v[0]}` })) },
      { nome: 'local', rotulo: 'Local / posto (opcional)' },
      { nome: 'data_inicio', rotulo: 'Data inicial', tipo: 'date', obrigatorio: true, valor: `${mes}-01` },
      { nome: 'data_fim', rotulo: 'Data final', tipo: 'date', ajuda: 'Deixe em branco para um único dia' },
      { nome: 'intervalo', rotulo: 'Repetição', tipo: 'select', vazio: false, opcoes: [
        { value: 1, label: 'Todos os dias do período' }, { value: 2, label: 'Dia sim, dia não (12x36 / 24x24)' },
        { value: 3, label: 'A cada 3 dias (24x48)' }, { value: 4, label: 'A cada 4 dias (24x72)' }, { value: 7, label: 'Semanal' }] },
      { nome: 'dias_semana', rotulo: 'Somente nestes dias da semana (opcional)', tipo: 'dias', largo: true },
      { nome: 'hora_inicio', rotulo: 'Hora início (opcional)', tipo: 'time' },
      { nome: 'hora_fim', rotulo: 'Hora fim (opcional)', tipo: 'time' },
      { nome: 'observacao', rotulo: 'Observação', largo: true },
    ], {}, { botao: 'Lançar', enviar: (x) => D.lancarEscala(x) });
    if (r) {
      aviso(`${r.criadas} lançamento(s) registrado(s)` + (r.ignoradas ? ` · ${r.ignoradas} dia(s) ignorado(s) por férias/afastamento` : ''));
      navegar();
    }
  });
  $$('[data-esc]', c).forEach((s) => (s.onclick = tentar(async () => {
    const e = d.escalas.find((x) => String(x.id) === s.dataset.esc);
    const caixa = janela(`<h2>${esc(e.profissional_nome)}</h2><dl class="dados">
      <div><dt>Data</dt><dd>${dataBR(e.data)}</dd></div><div><dt>Turno</dt><dd>${esc(S.turnos[e.turno][0])}</dd></div>
      <div><dt>Horário</dt><dd>${esc(e.hora_inicio || '—')} – ${esc(e.hora_fim || '—')}</dd></div><div><dt>Local</dt><dd>${esc(e.local || '—')}</dd></div>
      ${e.observacao ? `<div><dt>Observação</dt><dd>${esc(e.observacao)}</dd></div>` : ''}</dl>
      ${ehGestor() ? '<p><button class="perigo peq" data-remover>Remover este lançamento</button></p>' : ''}`);
    const rm = $('[data-remover]', caixa);
    if (rm) rm.onclick = tentar(async () => { await D.excluirEscala(e.id); $('#modal').classList.add('oculto'); aviso('Lançamento removido'); navegar(); });
  })));
}

// ---------- férias ----------
async function telaFerias(c) {
  const q = qs();
  const lista = await D.ferias(filtros());
  c.innerHTML = `<div class="topo"><div><h1>Férias e afastamentos</h1><p class="sub">${ehGestor() ? 'Solicitações, aprovações e calendário de ausências.' : 'Solicite e acompanhe suas férias.'}</p></div>
    <div class="acoes"><button data-nova>+ ${ehGestor() ? 'Registrar' : 'Solicitar'} férias/afastamento</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="filtros">${filtroUnidadeHTML(q.get('unidade_id'))}
    <div class="campo"><label>Situação</label><select data-filtro="status"><option value="">Todas</option>${opts(ROTULOS.ferias).map((o) => `<option value="${o.value}" ${q.get('status') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div>
    <div class="campo"><label>Ano</label><input type="number" data-filtro="ano" value="${esc(q.get('ano') || '')}" placeholder="Todos"></div></div>
  <div class="tabela-wrap"><table><thead><tr><th>Profissional</th>${ehGestor() ? '<th>Unidade</th>' : ''}<th>Tipo</th><th>Período</th><th>Dias</th><th>Situação</th><th>Observações</th><th></th></tr></thead>
  <tbody>${lista.map((f) => `<tr><td>${esc(f.profissional_nome)}</td>${ehGestor() ? `<td>${esc(f.unidade_sigla || f.unidade_nome)}</td>` : ''}
    <td>${ROTULOS.tipoFerias[f.tipo] || esc(f.tipo)}</td><td>${dataBR(f.data_inicio)} a ${dataBR(f.data_fim)}${f.periodo_aquisitivo ? `<div class="sub" style="margin:0">Aquisitivo: ${esc(f.periodo_aquisitivo)}</div>` : ''}</td>
    <td>${f.dias}</td><td>${etq(f.status, ROTULOS.ferias[f.status])}${f.decidido_por_nome ? `<div class="sub" style="margin:0">${esc(f.decidido_por_nome)}</div>` : ''}</td>
    <td>${esc(f.observacao || '')}${f.parecer ? `<div><i>Parecer:</i> ${esc(f.parecer)}</div>` : ''}${f.escalas_conflitantes && f.status !== 'reprovada' && f.status !== 'cancelada' ? `<div class="erro">⚠ ${f.escalas_conflitantes} escala(s) lançada(s) no período</div>` : ''}</td>
    <td>${f.status === 'solicitada' && ehGestor() && f.profissional_id !== S.me.profissional_id ? `<div class="acoes"><button class="verde peq" data-dec="aprovada" data-id="${f.id}">Aprovar</button><button class="perigo peq" data-dec="reprovada" data-id="${f.id}">Reprovar</button></div>` : ''}
      ${f.status === 'aprovada' && ehGestor() ? `<button class="sec peq" data-dec="cancelada" data-id="${f.id}">Cancelar</button>` : ''}
      ${f.status === 'solicitada' && f.solicitado_por === S.me.id ? `<button class="sec peq" data-canc="${f.id}">Desistir</button>` : ''}</td></tr>`).join('')
    || '<tr><td colspan="8" class="vazio">Nenhum registro.</td></tr>'}</tbody></table></div>`;
  ligarFiltros(c);
  $('[data-csv]', c).onclick = () => baixarCSV('ferias', lista, [['profissional_nome', 'Profissional'], ['unidade_nome', 'Unidade'],
    [(f) => ROTULOS.tipoFerias[f.tipo], 'Tipo'], ['periodo_aquisitivo', 'Período aquisitivo'], ['data_inicio', 'Início'], ['data_fim', 'Fim'],
    ['dias', 'Dias'], [(f) => ROTULOS.ferias[f.status], 'Situação'], ['decidido_por_nome', 'Decidido por'], ['parecer', 'Parecer'], ['observacao', 'Observação']]);
  $('[data-nova]', c).onclick = tentar(async () => {
    const campos = [];
    if (ehGestor()) {
      const ps = await D.profissionais({ situacao: 'ativo' });
      campos.push({ nome: 'profissional_id', rotulo: 'Profissional', tipo: 'select', obrigatorio: true, largo: true, opcoes: ps.map((p) => ({ value: p.id, label: p.nome + (ehGlobal() ? ` (${p.unidade_sigla || ''})` : '') })) });
    }
    campos.push(
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.tipoFerias) },
      { nome: 'periodo_aquisitivo', rotulo: 'Período aquisitivo', ajuda: 'Ex.: 2025/2026' },
      { nome: 'data_inicio', rotulo: 'Início', tipo: 'date', obrigatorio: true },
      { nome: 'data_fim', rotulo: 'Fim', tipo: 'date', obrigatorio: true },
      { nome: 'observacao', rotulo: 'Observação', tipo: 'textarea', largo: true },
    );
    const r = await formulario(ehGestor() ? 'Registrar férias / afastamento' : 'Solicitar férias / afastamento', campos, {}, { enviar: (d) => D.solicitarFerias(d) });
    if (r) { aviso('Solicitação registrada'); navegar(); }
  });
  $$('[data-dec]', c).forEach((b) => (b.onclick = tentar(async () => {
    const rot = { aprovada: 'Aprovar', reprovada: 'Reprovar', cancelada: 'Cancelar' }[b.dataset.dec];
    const r = await formulario(`${rot} solicitação`, [{ nome: 'parecer', rotulo: 'Parecer / justificativa', tipo: 'textarea', largo: true, obrigatorio: b.dataset.dec !== 'aprovada' }], {}, {
      botao: rot, enviar: (d) => D.decidirFerias(b.dataset.id, b.dataset.dec, d.parecer).then(() => true),
    });
    if (r) { aviso('Decisão registrada'); navegar(); }
  })));
  $$('[data-canc]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm('Desistir desta solicitação?')) return;
    await D.cancelarFerias(b.dataset.canc);
    navegar();
  })));
}

// ---------- RH ----------
const CAMPOS_PROF = () => [
  { nome: 'nome', rotulo: 'Nome completo', obrigatorio: true, largo: true },
  { nome: 'cpf', rotulo: 'CPF' }, { nome: 'matricula', rotulo: 'Matrícula / SIAPE' },
  { nome: 'data_nascimento', rotulo: 'Data de nascimento', tipo: 'date' },
  { nome: 'sexo', rotulo: 'Sexo', tipo: 'select', opcoes: [{ value: 'F', label: 'Feminino' }, { value: 'M', label: 'Masculino' }, { value: 'O', label: 'Outro / não informado' }] },
  { nome: 'email', rotulo: 'E-mail', tipo: 'email' }, { nome: 'telefone', rotulo: 'Telefone' },
  { nome: 'endereco', rotulo: 'Endereço', largo: true },
  { nome: 'contato_emergencia', rotulo: 'Contato de emergência', largo: true },
  { nome: 'categoria', rotulo: 'Categoria profissional', ajuda: 'Médico(a), enfermeiro(a), técnico(a), administrativo…' },
  { nome: 'cargo', rotulo: 'Cargo / função' }, { nome: 'registro_conselho', rotulo: 'Registro no conselho (CRM, COREN…)' },
  { nome: 'vinculo', rotulo: 'Vínculo', tipo: 'select', opcoes: ['Servidor efetivo', 'Cargo comissionado', 'Contrato temporário', 'Cedido', 'Bolsista', 'Terceirizado', 'Voluntário'].map((v) => ({ value: v, label: v })) },
  { nome: 'carga_horaria', rotulo: 'Carga horária semanal (h)', tipo: 'number' },
  { nome: 'data_admissao', rotulo: 'Data de admissão', tipo: 'date' },
  ...(S.me.perfil !== 'coordenador' ? [{ nome: 'unidade_id', rotulo: 'Unidade de lotação', tipo: 'select', obrigatorio: true, opcoes: optUnidades() }] : []),
  { nome: 'situacao', rotulo: 'Situação', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.situacao) },
  { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
];
async function telaRH(c) {
  if (S.me.perfil === 'profissional') {
    if (!S.me.profissional_id) { c.innerHTML = '<div class="cartao">Seu usuário ainda não está vinculado a um cadastro funcional. Procure a coordenação da sua unidade.</div>'; return; }
    return telaProfissional(c, S.me.profissional_id);
  }
  const q = qs();
  const lista = await D.profissionais(filtros());
  c.innerHTML = `<div class="topo"><div><h1>Recursos humanos</h1><p class="sub">${lista.length} profissional(is) encontrado(s)</p></div>
    <div class="acoes"><button data-novo>+ Novo profissional</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="filtros">${filtroUnidadeHTML(q.get('unidade_id'))}
    <div class="campo"><label>Situação</label><select data-filtro="situacao"><option value="">Todas</option>${opts(ROTULOS.situacao).map((o) => `<option value="${o.value}" ${q.get('situacao') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div>
    <div class="campo"><label>Buscar</label><input data-filtro="busca" value="${esc(q.get('busca') || '')}" placeholder="Nome, CPF, matrícula, cargo"></div></div>
  <div class="tabela-wrap"><table><thead><tr><th>Nome</th><th>Categoria / cargo</th><th>Vínculo</th><th>Unidade</th><th>Contato</th><th>Situação</th></tr></thead>
  <tbody>${lista.map((p) => `<tr class="clicavel" data-id="${p.id}"><td><b>${esc(p.nome)}</b><div class="sub" style="margin:0">${esc(p.matricula ? 'Mat. ' + p.matricula : '')}</div></td>
    <td>${esc(p.categoria || '')}<div class="sub" style="margin:0">${esc(p.cargo || '')}</div></td><td>${esc(p.vinculo || '—')}</td>
    <td>${esc(p.unidade_sigla || p.unidade_nome || '')}</td><td>${esc(p.telefone || '')}<div class="sub" style="margin:0">${esc(p.email || '')}</div></td>
    <td>${etq(p.situacao, ROTULOS.situacao[p.situacao] || p.situacao)} ${p.de_ferias_hoje ? etq('afastado', 'De férias') : ''}</td></tr>`).join('')
    || '<tr><td colspan="6" class="vazio">Nenhum profissional cadastrado.</td></tr>'}</tbody></table></div>`;
  ligarFiltros(c);
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/rh/' + tr.dataset.id)));
  $('[data-csv]', c).onclick = () => baixarCSV('profissionais', lista, [['nome', 'Nome'], ['cpf', 'CPF'], ['matricula', 'Matrícula'],
    ['categoria', 'Categoria'], ['cargo', 'Cargo'], ['registro_conselho', 'Registro no conselho'], ['vinculo', 'Vínculo'], ['carga_horaria', 'Carga horária'],
    ['data_admissao', 'Admissão'], ['email', 'E-mail'], ['telefone', 'Telefone'], ['unidade_nome', 'Unidade'], [(p) => ROTULOS.situacao[p.situacao], 'Situação']]);
  $('[data-novo]', c).onclick = tentar(async () => {
    const r = await formulario('Novo profissional', CAMPOS_PROF(), { unidade_id: q.get('unidade_id') || S.me.unidade_id, situacao: 'ativo' }, { enviar: (d) => D.criarProfissional(d) });
    if (r) { aviso('Profissional cadastrado'); location.hash = '#/rh/' + r.id; }
  });
}
async function telaProfissional(c, id) {
  const p = await D.profissional(id);
  const item = (rot, v) => `<div><dt>${rot}</dt><dd>${v || '—'}</dd></div>`;
  c.innerHTML = `${ehGestor() ? '<p><a href="#/rh">← Recursos humanos</a></p>' : ''}
  <div class="topo"><div><h1>${esc(p.nome)}</h1><p class="sub">${esc(p.cargo || p.categoria || '')} · ${esc(p.unidade_nome || '')}</p></div>
    <div class="acoes">${ehGestor() ? '<button class="sec" data-editar>Editar dados</button>' : ''}${ehGestor() ? '<button data-acesso>Liberar acesso ao sistema</button>' : ''}${S.me.perfil === 'admin' ? '<button class="perigo" data-excluir>Excluir</button>' : ''}</div></div>
  <div class="cartao"><h2>Dados funcionais</h2><dl class="dados">
    ${item('Situação', etq(p.situacao, ROTULOS.situacao[p.situacao] || p.situacao))}${item('Matrícula', esc(p.matricula))}${item('Categoria', esc(p.categoria))}
    ${item('Cargo / função', esc(p.cargo))}${item('Registro no conselho', esc(p.registro_conselho))}${item('Vínculo', esc(p.vinculo))}
    ${item('Carga horária', p.carga_horaria ? p.carga_horaria + ' h/semana' : '')}${item('Admissão', dataBR(p.data_admissao))}${item('Unidade', esc(p.unidade_nome))}
  </dl></div>
  <div class="cartao"><h2>Dados pessoais e contato</h2><dl class="dados">
    ${item('CPF', esc(p.cpf))}${item('Nascimento', dataBR(p.data_nascimento))}${item('E-mail', esc(p.email))}${item('Telefone', esc(p.telefone))}
    ${item('Endereço', esc(p.endereco))}${item('Contato de emergência', esc(p.contato_emergencia))}
  </dl>${p.observacoes ? `<p style="white-space:pre-wrap">${esc(p.observacoes)}</p>` : ''}</div>
  <div class="grade duas">
    <div class="cartao"><h2>Próximas escalas</h2>${p.proximas_escalas.length ? `<table><tbody>${p.proximas_escalas.map((e) => `<tr><td>${dataBR(e.data)}</td><td>${esc(S.turnos[e.turno]?.[0] || e.turno)}</td><td>${esc(e.hora_inicio || '')}–${esc(e.hora_fim || '')}</td><td>${esc(e.local || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhuma escala futura.</p>'}</div>
    <div class="cartao"><h2>Férias e afastamentos</h2>${p.ferias.length ? `<table><tbody>${p.ferias.map((f) => `<tr><td>${ROTULOS.tipoFerias[f.tipo]}</td><td>${dataBR(f.data_inicio)} a ${dataBR(f.data_fim)}</td><td>${etq(f.status, ROTULOS.ferias[f.status])}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhum registro.</p>'}</div>
  </div>`;
  const ed = $('[data-editar]', c);
  if (ed) ed.onclick = tentar(async () => {
    const r = await formulario('Editar profissional', CAMPOS_PROF(), p, { enviar: (d) => D.editarProfissional(id, d).then(() => true) });
    if (r) { aviso('Dados atualizados'); navegar(); }
  });
  const ac = $('[data-acesso]', c);
  if (ac) ac.onclick = tentar(() => criarUsuario({ nome: p.nome, email: p.email, profissional_id: p.id, unidade_id: p.unidade_id, perfil: 'profissional' }));
  const ex = $('[data-excluir]', c);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir definitivamente este cadastro, suas escalas e férias? Prefira marcar como "Desligado".')) return;
    await D.excluirProfissional(id);
    location.hash = '#/rh';
  });
}

// ---------- usuários ----------
function perfisPermitidos() {
  if (S.me.perfil === 'admin') return ['admin', 'diretor', 'coordenador', 'profissional'];
  if (S.me.perfil === 'diretor') return ['diretor', 'coordenador', 'profissional'];
  return ['profissional'];
}
async function camposUsuario(novo) {
  const profs = await D.profissionais();
  return [
    ...(novo ? [{ nome: 'email', rotulo: 'E-mail da pessoa', tipo: 'email', obrigatorio: true, largo: true, ajuda: 'Ela usará este e-mail para criar a senha no primeiro acesso' }] : []),
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
    { nome: 'perfil', rotulo: 'Nível de acesso', tipo: 'select', obrigatorio: true, vazio: false, opcoes: perfisPermitidos().map((p) => ({ value: p, label: ROTULOS.perfil[p] })) },
    ...(S.me.perfil !== 'coordenador' ? [{ nome: 'unidade_id', rotulo: 'Unidade', tipo: 'select', opcoes: optUnidades() }] : []),
    { nome: 'profissional_id', rotulo: 'Vincular ao cadastro de RH', tipo: 'select', vazio: 'Sem vínculo', opcoes: profs.map((p) => ({ value: p.id, label: p.nome })) },
    ...(!novo ? [{ nome: 'ativo', rotulo: 'Situação do acesso', tipo: 'select', vazio: false, opcoes: [{ value: 1, label: 'Ativo' }, { value: 0, label: 'Bloqueado' }] }] : []),
  ];
}
const enderecoSite = () => location.origin + location.pathname;
function mostrarConvite(c) {
  janela(`<h2>Acesso liberado</h2><p>Envie à pessoa as instruções abaixo:</p>
    <div class="destaque">1. Acesse <b>${esc(enderecoSite())}</b><br>2. Clique em <b>"Primeiro acesso? Crie sua senha"</b><br>
    3. Use o e-mail <b>${esc(c.email)}</b> e crie a sua senha.</div>
    <p class="sub">Somente este e-mail consegue criar a conta. O convite aparece como pendente até a pessoa entrar.</p>`);
}
function mostrarSenha(u, senha) {
  janela(`<h2>Senha provisória gerada</h2><p>Repasse ao usuário por canal seguro. Ele deverá trocá-la ao entrar.</p>
    <div class="destaque">Endereço: <b>${esc(enderecoSite())}</b><br>E-mail: <b>${esc(u.email)}</b><br>
    Senha provisória: <b style="font-family:monospace;font-size:1.1rem">${esc(senha)}</b></div>`);
}
async function criarUsuario(valores = {}) {
  if (S.me.perfil === 'coordenador') valores.unidade_id = S.me.unidade_id;
  const r = await formulario('Liberar acesso', await camposUsuario(true), valores, { botao: 'Liberar acesso', enviar: (d) => D.convidar(d) });
  if (r) { S.usuarios = null; mostrarConvite(r); if (location.hash.startsWith('#/usuarios')) navegar(); }
}
async function telaUsuarios(c) {
  const [lista, convites] = await Promise.all([D.usuarios(), D.convites()]);
  c.innerHTML = `<div class="topo"><div><h1>Usuários e acessos</h1><p class="sub">Níveis: <b>Administrador</b> (tudo, inclusive unidades) · <b>Diretor(a)</b> (visão e gestão de todas as unidades) · <b>Coordenador(a)</b> (gestão da própria unidade) · <b>Profissional</b> (suas tarefas, escalas e férias).</p></div>
    <div class="acoes"><button data-novo>+ Liberar acesso</button></div></div>
  ${convites.length ? `<div class="cartao"><h2>Convites pendentes (a pessoa ainda não criou a senha)</h2><div class="tabela-wrap"><table>
    <thead><tr><th>E-mail</th><th>Nome</th><th>Nível</th><th>Unidade</th><th>Desde</th><th></th></tr></thead>
    <tbody>${convites.map((v) => `<tr><td>${esc(v.email)}</td><td>${esc(v.nome)}</td><td>${esc(ROTULOS.perfil[v.perfil])}</td>
      <td>${esc((S.unidades.find((x) => x.id === v.unidade_id) || {}).nome || '—')}</td><td>${dataHoraBR(v.criado_em)}</td>
      <td><div class="acoes"><button class="sec peq" data-instr="${esc(v.email)}">Instruções</button><button class="sec peq" data-cancelar-conv="${esc(v.email)}">Cancelar</button></div></td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="tabela-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Nível</th><th>Unidade</th><th>Último acesso</th><th>Situação</th><th></th></tr></thead>
  <tbody>${lista.map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${esc(ROTULOS.perfil[u.perfil])}</td><td>${esc(u.unidade_nome || '—')}</td>
    <td>${dataHoraBR(u.ultimo_acesso)}</td><td>${u.ativo ? etq('ativo', 'Ativo') : etq('desligado', 'Bloqueado')}${u.trocar_senha ? ' ' + etq('afastado', 'Senha provisória') : ''}</td>
    <td>${perfisPermitidos().includes(u.perfil) && u.id !== S.me.id && (S.me.perfil !== 'coordenador' || u.unidade_id === S.me.unidade_id) ? `<div class="acoes"><button class="sec peq" data-editar="${u.id}">Editar</button><button class="sec peq" data-senha="${u.id}">Senha provisória</button></div>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  $('[data-novo]', c).onclick = tentar(() => criarUsuario());
  $$('[data-instr]', c).forEach((b) => (b.onclick = () => mostrarConvite({ email: b.dataset.instr })));
  $$('[data-cancelar-conv]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm(`Cancelar o convite de ${b.dataset.cancelarConv}?`)) return;
    await D.cancelarConvite(b.dataset.cancelarConv);
    navegar();
  })));
  $$('[data-editar]', c).forEach((b) => (b.onclick = tentar(async () => {
    const u = lista.find((x) => x.id === b.dataset.editar);
    const r = await formulario('Editar usuário: ' + u.email, await camposUsuario(false), { ...u, ativo: u.ativo ? 1 : 0 }, {
      enviar: (d) => D.editarUsuario(u.id, { ...d, unidade_id: S.me.perfil === 'coordenador' ? S.me.unidade_id : d.unidade_id }).then(() => true),
    });
    if (r) { S.usuarios = null; aviso('Usuário atualizado'); navegar(); }
  })));
  $$('[data-senha]', c).forEach((b) => (b.onclick = tentar(async () => {
    const u = lista.find((x) => x.id === b.dataset.senha);
    if (!confirm(`Gerar nova senha provisória para ${u.nome}? A senha atual deixará de funcionar.`)) return;
    mostrarSenha(u, await D.redefinirSenha(u.id));
    navegar();
  })));
}

// ---------- unidades ----------
async function telaUnidades(c) {
  S.unidades = await D.unidades();
  const campos = [
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true }, { nome: 'sigla', rotulo: 'Sigla' },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', obrigatorio: true, opcoes: opts(ROTULOS.tipoUnidade) },
    { nome: 'uf', rotulo: 'UF', extra: 'maxlength="2"' }, { nome: 'cidade', rotulo: 'Cidade' },
    { nome: 'ativa', rotulo: 'Situação', tipo: 'select', vazio: false, opcoes: [{ value: 1, label: 'Ativa' }, { value: 0, label: 'Inativa' }] },
  ];
  c.innerHTML = `<div class="topo"><div><h1>Núcleos e bases regionais</h1><p class="sub">Unidades que acessam o sistema. Edite nomes e siglas conforme a estrutura oficial.</p></div>
    <div class="acoes"><button data-novo>+ Nova unidade</button></div></div>
  <div class="tabela-wrap"><table><thead><tr><th>Sigla</th><th>Nome</th><th>Tipo</th><th>Localização</th><th>Situação</th><th></th></tr></thead>
  <tbody>${S.unidades.map((u) => `<tr><td><b>${esc(u.sigla || '')}</b></td><td>${esc(u.nome)}</td><td>${etq(u.tipo, ROTULOS.tipoUnidade[u.tipo])}</td>
    <td>${esc([u.cidade, u.uf].filter(Boolean).join(' / '))}</td><td>${u.ativa ? etq('ativo', 'Ativa') : etq('desligado', 'Inativa')}</td>
    <td><button class="sec peq" data-editar="${u.id}">Editar</button></td></tr>`).join('')}</tbody></table></div>`;
  $('[data-novo]', c).onclick = tentar(async () => {
    const r = await formulario('Nova unidade', campos, { ativa: 1 }, { enviar: (d) => D.criarUnidade({ ...d, ativa: !!Number(d.ativa) }) });
    if (r) { aviso('Unidade criada'); navegar(); }
  });
  $$('[data-editar]', c).forEach((b) => (b.onclick = tentar(async () => {
    const u = S.unidades.find((x) => String(x.id) === b.dataset.editar);
    const r = await formulario('Editar unidade', campos, { ...u, ativa: u.ativa ? 1 : 0 }, { enviar: (d) => D.editarUnidade(u.id, { ...d, ativa: !!Number(d.ativa) }).then(() => true) });
    if (r) { aviso('Unidade atualizada'); navegar(); }
  })));
}

// ---------- auditoria ----------
async function telaAuditoria(c) {
  const lista = await D.auditoria();
  c.innerHTML = `<h1>Auditoria</h1><p class="sub">Últimas 300 operações registradas no sistema (acessos, cadastros, alterações e decisões).</p>
  <div class="tabela-wrap"><table><thead><tr><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Registro</th><th>Detalhe</th></tr></thead>
  <tbody>${lista.map((a) => `<tr><td>${dataHoraBR(a.criado_em)}</td><td>${esc(a.usuario_nome || '—')}</td><td>${esc(a.acao)}</td>
    <td>${esc(a.entidade || '')}${a.entidade_id ? ' #' + a.entidade_id : ''}</td><td>${esc(a.detalhe || '')}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- alerta de desastres (módulo reservado) ----------
async function telaAlertas(c) {
  c.innerHTML = `<h1>Alerta de desastres</h1><p class="sub">Módulo de preenchimento pelas bases regionais.</p>
  <div class="cartao"><p><b>Em construção.</b> Este espaço já está reservado no menu e nas permissões: as bases regionais
  terão acesso para registrar e atualizar alertas, e a Direção acompanhará tudo pelo painel.</p>
  <p class="sub">O formulário será montado conforme o modelo de alerta que será apresentado.</p></div>`;
}

iniciar();

// Sistema Gerencial FN-SUS — interface (SPA sem dependências)
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataBR = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
const dataHoraBR = (s) => (s ? new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const hojeISO = () => new Date().toLocaleDateString('sv-SE');

const ROTULOS = {
  perfil: { admin: 'Administrador', leitor: 'Consulta geral', diretor: 'Diretor(a)', coordenador: 'Coordenador(a)', profissional: 'Profissional', op_editor: 'Operações: edição', op_leitor: 'Operações: consulta' },
  status: { a_fazer: 'Não iniciado', iniciada: 'Iniciado', em_andamento: 'Em andamento', aguardando: 'Aguardando terceiros', concluida: 'Concluído', cancelada: 'Cancelado', sem_status: 'Sem status' },
  prioridade: { baixa: 'Baixa', media: 'Média', alta: 'Alta', critica: 'Crítica' },
  tipoTarefa: { acao: 'Ação/Atividade', rotina: 'Rotina', tarefa: 'Tarefa', missao: 'Missão', projeto: 'Projeto' },
  tipoUnidade: { nucleo: 'Núcleo', base_regional: 'Base regional' },
  ferias: { solicitada: 'Aguardando análise', aprovada: 'Aprovada', reprovada: 'Reprovada', cancelada: 'Cancelada' },
  tipoFerias: { ferias: 'Férias', licenca: 'Licença', abono: 'Abono / folga', afastamento: 'Afastamento', ausencia: 'Ausência justificada' },
  situacao: { ativo: 'Ativo', afastado: 'Afastado', desligado: 'Desligado', vaga: 'Vaga em aberto' },
  agendaStatus: { previsto: 'Previsto', em_andamento: 'Em andamento', realizado: 'Realizado', cancelado: 'Cancelado', a_definir: 'A definir' },
  agendaTipo: { missao: 'Missão', evento: 'Evento', curso: 'Curso' },
  pautaSituacao: { pendente: 'Pendente', em_andamento: 'Em andamento', concluido: 'Concluído', cancelado: 'Cancelado' },
  prioridadePauta: { alta: 'Alta', media: 'Média', baixa: 'Baixa' },
  sobreStatus: { previsto: 'Previsto', em_andamento: 'Em andamento', realizado: 'Realizado' },
  grupoSobre: { campo: 'Equipe de Campo (Missão Exploratória)', diretoria: 'Diretoria — Núcleo de Governança', base: 'Bases Regionais' },
};
// Listas das planilhas de RH
const LISTAS = {
  vinculo: ['Bolsa FIOTEC', 'Contrato CLT/FIOTEC', 'Contrato CLT/Terceirizada', 'Contrato CLT/AgSUS', 'Contrato OPAS', 'Convênio', 'Servidor'],
  nucleo: ['Núcleo de Educação Permanente', 'Núcleo de Missões e Operações', 'Núcleo de Governança, Planejamento e Prontidão',
    'Núcleo de Gestão das Bases Regionais', 'Assessoria Técnica', 'Assessoria Jurídica', 'Direção', 'Secretariado'],
  formato: ['PRESENCIAL', 'HÍBRIDO', 'HOME OFFICE', 'EXTERNO'],
  carga: [20, 30, 40],
  funcaoBase: ['Gestão', 'Administrativo', 'Assistência em Saúde', 'CORE', 'Logística'],
  siglasAgenda: ['DIREÇÃO FN-SUS', 'SEC', 'ASS-TEC', 'ASS-JUR', 'NGPP', 'NEP', 'NMO', 'NGBR', 'DGTA', 'GV', 'APPCAOF', 'GDI', 'LIS',
    'ADMCAMPO', 'GPED', 'GTI', 'GTC', 'GOP', 'GA', 'GP', 'GAM', 'CORE', 'SMAPS', 'CASE'],
};
const optsLista = (l) => l.map((v) => ({ value: v, label: String(v) }));
const turnoNome = (t) => (S.turnos[t] || D.turnosAntigos[t] || [t])[0];
function tempoCasa(iso) {
  if (!iso) return '';
  const a = new Date(iso + 'T12:00:00'), h = new Date();
  let m = (h.getFullYear() - a.getFullYear()) * 12 + h.getMonth() - a.getMonth() - (h.getDate() < a.getDate() ? 1 : 0);
  if (m < 0) return '';
  const anos = Math.floor(m / 12); m %= 12;
  return [anos ? `${anos} ano${anos > 1 ? 's' : ''}` : '', m || !anos ? `${m} ${m === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ');
}
// Campos em branco ou estranhos no cadastro (como a coluna "Conferência" da planilha)
function conferencia(p) {
  if (p.situacao === 'vaga' || p.situacao === 'desligado') return [];
  const faltam = [['vinculo', 'vínculo'], ['carga_horaria', 'carga horária'], ['formato_trabalho', 'formato de trabalho'],
    ['local_trabalho', 'local de trabalho'], ['data_admissao', 'data de admissão'], ['email', 'e-mail'], ['telefone', 'telefone'],
    ['cargo', 'função']].filter(([k]) => p[k] == null || p[k] === '').map(([, r]) => r + ' não preenchido');
  if (p.data_admissao && p.data_admissao < '2015-01-01') faltam.push(`admissão em ${dataBR(p.data_admissao)} parece incorreta`);
  if (p.data_admissao && p.data_admissao > hojeISO()) faltam.push('admissão no futuro');
  return faltam;
}
const opts = (obj) => Object.entries(obj).map(([value, label]) => ({ value, label }));
const etq = (classe, texto) => `<span class="etq ${esc(classe)}">${esc(texto)}</span>`;
const barra = (p) => `<div class="barra" title="${p}%"><div style="width:${Math.max(0, Math.min(100, p || 0))}%"></div></div><span class="barra-txt">${p || 0}%</span>`;

const S = { me: null, unidades: [], turnos: {}, usuarios: null, equipe: null };
// Acessos: "Consulta geral" vê tudo sem editar; "Operações" (edição ou consulta) só vê a área de Operações
const soOperacoes = () => !!S.me && ['op_editor', 'op_leitor'].includes(S.me.perfil);
const soLeitura = () => !!S.me && ['leitor', 'op_leitor'].includes(S.me.perfil);
const ehGlobal = () => ['admin', 'diretor', 'leitor'].includes(S.me.perfil);
const ehGestor = () => ['admin', 'diretor', 'coordenador', 'leitor'].includes(S.me.perfil);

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
    const ops = [...c.opcoes];
    if (val !== '' && val != null && !ops.some((o) => String(o.value) === String(val))) ops.push({ value: val, label: String(val) });
    input = `<select name="${c.nome}" ${req}>${c.vazio !== false ? `<option value="">${esc(c.vazio || '—')}</option>` : ''}${
      ops.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  } else if (c.tipo === 'login') {
    input = caixaLogin(c.nome, loginDoEmail(val), req);
  } else if (c.tipo === 'lista') {
    input = `<input name="${c.nome}" list="dl-${c.nome}" value="${esc(val)}" ${req} autocomplete="off"><datalist id="dl-${c.nome}">${
      (c.sugestoes || []).map((o) => `<option value="${esc(o)}">`).join('')}</datalist>`;
  } else if (c.tipo === 'pessoas') {
    const vs = Array.isArray(val) ? val : [];
    input = `<div class="pessoas" data-pessoas="${c.nome}"><div class="chips">${vs.map(chipHTML).join('')}</div>
      <div class="add"><input list="dl-${c.nome}" placeholder="Digite ou escolha um nome" autocomplete="off"><button type="button" class="sec peq">Adicionar</button></div>
      <datalist id="dl-${c.nome}">${(c.sugestoes || []).map((o) => `<option value="${esc(o)}">`).join('')}</datalist></div>`;
  } else if (c.tipo === 'checkbox') {
    return `<div class="campo ${c.largo ? 'largo' : ''}"><label class="check-linha"><input type="checkbox" name="${c.nome}" ${val === true || val === 'true' ? 'checked' : ''}> ${esc(c.rotulo)}</label>${c.ajuda ? `<small class="sub">${esc(c.ajuda)}</small>` : ''}</div>`;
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
// Campo de login: mostra o @saude.gov.br no fim; some quando a pessoa digita um e-mail inteiro
const caixaLogin = (nome, val = '', req = 'required', extra = '') => `<div class="cx-login ${String(val).includes('@') ? 'inteiro' : ''}"><input name="${nome}" value="${esc(val)}" ${req} ${extra} type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="120" placeholder="nome.sobrenome"><span aria-hidden="true">@${DOMINIO}</span></div>`;
document.addEventListener('input', (e) => { const cx = e.target.closest && e.target.closest('.cx-login'); if (cx) cx.classList.toggle('inteiro', e.target.value.includes('@')); });
const chipHTML = (v) => `<span class="chip" data-v="${esc(v)}">${esc(v)}<button type="button" class="x" title="Remover">×</button></span>`;
function ligarPessoas(caixa) {
  $$('[data-pessoas]', caixa).forEach((box) => {
    const inp = $('.add input', box);
    const add = () => {
      const v = inp.value.trim();
      if (v && !$$('.chip', box).some((x) => x.dataset.v.toLowerCase() === v.toLowerCase())) $('.chips', box).insertAdjacentHTML('beforeend', chipHTML(v));
      inp.value = '';
    };
    $('.add button', box).onclick = add;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    box.onclick = (e) => { if (e.target.classList.contains('x')) e.target.parentElement.remove(); };
    box.pendente = add;
  });
}
function formulario(titulo, campos, valores = {}, opcoes = {}) {
  if (S.me && soLeitura() && !opcoes.consulta) { aviso('Seu acesso é só de consulta.'); return Promise.resolve(null); }
  return new Promise((resolve) => {
    const caixa = $('#modal .modal-caixa');
    caixa.innerHTML = `<h2>${esc(titulo)}</h2>${opcoes.intro || ''}<form><div class="campos">${
      campos.map((c) => campoHTML(c, valores[c.nome])).join('')}</div><div class="erro oculto"></div>
      <div class="rodape"><button type="button" class="sec" data-cancelar>Cancelar</button><button type="submit">${esc(opcoes.botao || 'Salvar')}</button></div></form>`;
    $('#modal').classList.remove('oculto');
    const form = $('form', caixa);
    ligarPessoas(caixa);
    const fechar = (v) => { $('#modal').classList.add('oculto'); resolve(v); };
    $('[data-cancelar]', caixa).onclick = () => fechar(null);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = {};
      for (const c of campos) {
        if (c.tipo === 'checkbox') { d[c.nome] = form.elements[c.nome].checked; continue; }
        if (c.tipo === 'dias') { d[c.nome] = $$(`[name="${c.nome}"]:checked`, form).map((x) => Number(x.value)); continue; }
        if (c.tipo === 'pessoas') { const box = $(`[data-pessoas="${c.nome}"]`, form); box.pendente(); d[c.nome] = $$('.chip', box).map((x) => x.dataset.v); continue; }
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
    <div class="marca"><img src="img/fnsus-logo.png" alt="Força Nacional do SUS"></div><p>${primeiro ? 'Primeiro acesso: crie sua senha' : 'Sistema Gerencial — acesso restrito'}</p>
    ${primeiro ? '<div class="destaque" style="margin-top:0">Seu login é a parte do e-mail institucional antes do @. Exemplo: maria.silva</div>' : ''}
    <div class="campo"><label for="lg-login">Login</label>${caixaLogin('email', '', 'required', 'id="lg-login" autocomplete="username"')}</div>
    ${primeiro ? '<div class="campo"><label>Código do convite</label><input name="codigo" required maxlength="6" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-family:monospace"><small class="sub">6 caracteres, enviados por quem liberou o seu acesso</small></div>' : ''}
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
        const r = await D.primeiroAcesso(f.email.value, s, f.codigo.value);
        if (!r.sessao) { janela('<h2>Conta criada</h2><p>Abra o e-mail de confirmação que enviamos e clique no link. Depois, entre com seu login e senha.</p>'); telaLogin(); return; }
      } else {
        await D.entrar(f.email.value, f.senha.value);
      }
      location.hash = '';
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
const IC = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONES_MENU = {
  painel: IC('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  pautas: IC('<path d="M9 5h10M9 12h10M9 19h10"/><path d="m3 5 1.5 1.5L7 4M3 12l1.5 1.5L7 11M3 19l1.5 1.5L7 18"/>'),
  reuniao: IC('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14 15c3.5-.6 7 1.4 7 5"/>'),
  tarefas: IC('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v3h6V3M8 12l2.5 2.5L16 9"/>'),
  agenda: IC('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  rh: IC('<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5 17c.6-2 2.1-3 4-3s3.4 1 4 3M15 10h3M15 14h3"/>'),
  pessoas: IC('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  sobreaviso: IC('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/>'),
  escalas: IC('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M9 9v12M15 9v12M3 15h18"/>'),
  ferias: IC('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  alertas: IC('<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>'),
  usuarios: IC('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
  unidades: IC('<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-5h6v5"/>'),
  importar: IC('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'),
  auditoria: IC('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  mapa: IC('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>'),
  relatorio: IC('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
  prioridade: IC('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  contrato: IC('<path d="M7 3h10v18H7z"/><path d="M10 8h4M10 12h4M10 16h2"/>'),
  calendario: IC('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h2M11 14h2M15 14h2M7 18h2M11 18h2"/>'),
  nucleo: IC('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="1.6"/><circle cx="12" cy="20" r="1.6"/><circle cx="4" cy="12" r="1.6"/><circle cx="20" cy="12" r="1.6"/><path d="M12 6v3M12 15v3M6 12h3M15 12h3"/>'),
  base: IC('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>'),
};
// Menu enxuto: cada item abre uma área; as telas relacionadas ficam em abas dentro dela
const ADMIN_ABAS = () => (soLeitura() ? [] : [
  ...(ehGestor() ? [['#/usuarios', 'Usuários e acessos']] : []),
  ...(S.me.perfil === 'admin' ? [['#/unidades', 'Núcleos, bases e feriados']] : []),
  ...(ehGlobal() ? [['#/importar', 'Importar planilhas'], ['#/auditoria', 'Auditoria']] : []),
]);
// Operações: aparece para quem tem acesso a alguma missão (o administrador vê sempre)
const temOperacao = () => S.me.perfil === 'admin' || (S.operacoes || []).length > 0;
// abas de uma missão: #/operacao/ID, #/operacao/ID/qualidade ...
const abasMissao = (id) => { const b = `#/operacao/${id}`, ed = ['admin', 'diretor', 'op_editor'].includes(S.me.perfil);
  return [[b, 'Atendimentos'], [b + '/qualidade', 'Qualidade dos dados'], ...(ed ? [[b + '/informe', 'Informe diário']] : []), [b + '/relatorio', 'Relatório'],
    ...(['admin', 'op_editor'].includes(S.me.perfil) ? [[b + '/conexao', 'Conexão REDCap']] : [])]; };
const SECOES = () => (soOperacoes() ? [] : [
  ['#/painel', [['#/painel', 'Visão geral'], ...(ehGestor() ? [['#/relatorio', 'Gerar relatório']] : [])]],
  ['#/eventos', [['#/eventos', 'Eventos'], ...(podeMissoes() ? [['#/eventos/criterios', 'Fontes e critérios']] : [])]],
  ['#/agenda', [['#/agenda', 'Agenda FN-SUS']]],
  ['#/pautas', [['#/pautas', 'Pautas da Diretoria']]],
  ['#/tarefas', [['#/tarefas', 'Visão gerencial'], ['#/tarefas/atividades', 'Atividades'], ['#/tarefas/rotinas', 'Rotina']]],
  ['#/instrumentos', [['#/instrumentos', 'Contratos, compras e TED']]],
  ['#/rh', S.me.perfil === 'profissional' ? [['#/rh', 'Meus dados']] : [['#/rh', 'Visão gerencial'], ['#/rh/cadastro', 'Cadastro da equipe']]],
  ['#/calendario', [['#/calendario', 'Visão gerencial'], ['#/escalas', 'Escala diária'], ['#/sobreaviso', 'Sobreaviso'], ['#/ferias', 'Férias e afastamentos']]],
  ['#/bases', [['#/bases', 'Bases Regionais'], ...NUCLEOS_MENU.map((sg) => unidadePorSigla(sg)).filter(Boolean).map((u) => [`#/nucleos/${u.id}`, u.sigla])]],
  ...(ADMIN_ABAS().length ? [[ADMIN_ABAS()[0][0], ADMIN_ABAS()]] : []),
]);
// Seção e aba da rota atual (a aba de prefixo mais longo vence: #/eventos/criterios antes de #/eventos)
function secaoDe(h) {
  let melhor = null;
  if (/^#\/rh\/\d+$/.test(h)) h = '#/rh/cadastro'; // a ficha fica na aba do cadastro
  if (/^#\/tarefas\/\d+$/.test(h)) h = '#/tarefas/atividades';
  const mi = h.match(/^#\/operacao\/(\d+)(\/\w+)?$/);
  if (mi) { const abas = abasMissao(mi[1]), aba = (abas.find(([hr]) => hr === h) || abas[0])[0]; return { menu: '#/operacao', abas, aba }; }
  for (const [menu, abas] of SECOES()) for (const [hr] of abas) {
    if ((h === hr || h.startsWith(hr + '/')) && (!melhor || hr.length > melhor.aba.length)) melhor = { menu, abas, aba: hr };
  }
  return melhor;
}
// Quem é só de Operações vê no menu apenas as próprias missões, pelo nome
const MENU = () => (soOperacoes() ? [['Minhas missões'], ...(S.operacoes || []).map((o) => [`#/operacao/${o.id}`, o.nome, 'sobreaviso'])] : [
  ['Panorama'],
  ['#/painel', 'Visão geral', 'painel'],
  ['#/eventos', 'Eventos e alertas', 'mapa'],
  ...(temOperacao() ? [['#/operacao', 'Operações', 'sobreaviso']] : []),
  ['#/agenda', 'Agenda FN-SUS', 'agenda'],
  ['Planejamento'],
  ['#/pautas', 'Pautas da Diretoria', 'pautas'],
  ['#/tarefas', 'Ações e atividades', 'tarefas'],
  ['#/instrumentos', 'Contratos, compras e TED', 'contrato'],
  ['Pessoas'],
  ['#/rh', S.me.perfil === 'profissional' ? 'Meus dados' : 'Equipe', 'rh'],
  ['#/calendario', 'Disponibilidade', 'calendario'],
  ['Estrutura'],
  ['#/bases', 'Núcleos e Bases Regionais', 'base'],
  ...(ADMIN_ABAS().length ? [[ADMIN_ABAS()[0][0], 'Administração', 'usuarios']] : []),
]);
function moldura() {
  const iniciais = (S.me.nome || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  $('#app').innerHTML = `<div class="layout"><aside class="lateral">
    <div class="marca"><a href="${INICIO()}" class="marca-logo"><img class="logo-claro" src="img/fnsus-logo.png" alt="Força Nacional do SUS"><img class="logo-escuro" src="img/fnsus-logo-branco.png" alt="Força Nacional do SUS"><small>Sistema Gerencial</small></a>
      <button class="menu-btn" data-menu aria-label="Abrir menu">${IC('<path d="M4 7h16M4 12h16M4 17h16"/>')}</button></div>
    <nav>${MENU().map((m) => (m.length === 1 ? `<div class="grupo">${m[0]}</div>` : `<a href="${m[0]}">${ICONES_MENU[m[2]] || ''}<span>${esc(m[1])}</span></a>`)).join('')}</nav>
    <div class="usuario"><span class="avatar">${esc(iniciais)}</span><div><b>${esc(S.me.nome)}</b>${esc(ROTULOS.perfil[S.me.perfil])}${S.me.unidade_nome ? ' · ' + esc(S.me.unidade_nome) : ''}
      <div class="acoes"><button class="link" data-senha>Alterar senha</button><button class="link" data-sair>Sair</button></div></div></div>
    <label class="interruptor tema"><input type="checkbox" data-tema ${document.body.classList.contains('escuro') ? 'checked' : ''}><span class="trilho"></span>Modo escuro</label>
  </aside><main id="conteudo"></main></div>`;
  $('[data-sair]').onclick = tentar(async () => { await D.sair(); S.me = null; history.replaceState(null, '', location.pathname); telaLogin(); });
  $('[data-senha]').onclick = () => telaTrocaSenha(false);
  $('[data-menu]').onclick = () => $('.lateral').classList.toggle('aberto');
  $('[data-tema]').onchange = (e) => { document.body.classList.toggle('escuro', e.target.checked); try { localStorage.setItem('fnsus-tema', e.target.checked ? 'escuro' : 'claro'); } catch (_) { /* sem armazenamento */ } };
  $$('.lateral nav a').forEach((a) => a.addEventListener('click', () => $('.lateral').classList.remove('aberto')));
}

const ROTAS = [
  [/^#\/painel$/, telaPainel],
  [/^#\/tarefas$/, telaTarefas],
  [/^#\/tarefas\/(\d+)$/, telaTarefa],
  [/^#\/escalas$/, telaEscalas],
  [/^#\/ferias$/, telaFerias],
  [/^#\/rh$/, telaRH],
  [/^#\/rh\/cadastro$/, telaCadastroEquipe],
  [/^#\/rh\/(\d+)$/, telaProfissional],
  [/^#\/usuarios$/, telaUsuarios],
  [/^#\/unidades$/, telaUnidades],
  [/^#\/auditoria$/, telaAuditoria],
  [/^#\/alertas$/, () => { location.hash = '#/bases'; }],
  [/^#\/pessoas$/, () => { location.replace('#/rh'); }],
  [/^#\/sobreaviso$/, telaSobreaviso],
  [/^#\/agenda$/, telaAgendaMes],
  [/^#\/agenda\/lista$/, () => { location.replace('#/agenda'); }],
  [/^#\/pautas$/, telaPautas],
  [/^#\/pautas\/(\d+)$/, telaPauta],
  [/^#\/reuniao$/, telaReuniao],
  [/^#\/importar$/, telaImportar],
  [/^#\/eventos$/, telaEventos],
  [/^#\/eventos\/criterios$/, telaCriterios],
  [/^#\/eventos\/(\d+)$/, telaEvento],
  [/^#\/operacao$/, (c) => telaMissoes(c)],
  [/^#\/operacao\/(\d+)(?:\/(qualidade|informe|relatorio|conexao))?$/, (c, id, aba) => telaOperacao(c, id, aba || '')],
  [/^#\/operacao\/(qualidade|equipe|papel|registro|relatorio|conexao)$/, () => { location.replace('#/operacao'); }],
  [/^#\/bases$/, telaBases],
  [/^#\/bases\/(\d+)$/, telaBase],
  [/^#\/nucleos\/(\d+)$/, telaNucleo],
  [/^#\/tarefas\/atividades$/, (c) => telaTarefasLista(c, false)],
  [/^#\/tarefas\/rotinas$/, (c) => telaTarefasLista(c, true)],
  [/^#\/prioritarias$/, () => { const p = qs(); p.set('prioritarias', '1'); location.replace('#/tarefas?' + p); }],
  [/^#\/instrumentos$/, telaInstrumentos],
  [/^#\/calendario$/, telaCalendario],
  [/^#\/agenda\/calendario$/, () => { location.replace('#/agenda?' + qs()); }],
  [/^#\/relatorio$/, telaRelatorio],
  [/^#\/monitoramento$/, () => { location.hash = '#/eventos'; }],
];
async function navegar() {
  if (!S.me) return;
  const h = location.hash.split('?')[0] || INICIO();
  const sec = secaoDe(h);
  $$('.lateral nav a').forEach((a) => { const hr = a.getAttribute('href'); a.classList.toggle('ativo', (sec ? sec.menu === hr : false) || h === hr || h.startsWith(hr + '/')); });
  const r = ROTAS.find(([re]) => re.test(h));
  if (!r || (soOperacoes() && !/^#\/operacao/.test(h)) || (soLeitura() && /^#\/(usuarios|unidades|importar|auditoria)/.test(h))) { location.hash = INICIO(); return; }
  const ec = emConstrucao(h), bloqueada = ec && S.me.perfil !== 'admin';
  // Cada navegação desenha num quadro novo: uma tela que termina de carregar depois não sobrescreve a atual
  const tela = document.createElement('div');
  tela.className = 'tela';
  let c = tela;
  if (sec && sec.abas.length > 1 && (!bloqueada || sec.menu === '#/painel')) {
    tela.innerHTML = `<nav class="abas">${sec.abas.map(([hr, nome]) => `<a href="${hr}" class="${hr === sec.aba ? 'sel' : ''}">${esc(nome)}</a>`).join('')}</nav>`;
    c = document.createElement('div'); tela.appendChild(c);
  }
  c.innerHTML = '<p class="sub">Carregando…</p>';
  $('#conteudo').replaceChildren(tela);
  try {
    if (bloqueada) telaEmConstrucao(c, ec);
    else {
      await r[1](c, ...h.match(r[0]).slice(1));
      if (ec) c.insertAdjacentHTML('afterbegin', '<div class="aviso-construcao">Em construção: só o administrador geral vê esta área.</div>');
    }
  }
  catch (e) {
    if (e.status === 401) { S.me = null; return telaLogin(); }
    c.innerHTML = `<div class="cartao erro">${esc(e.message)}</div>`;
  }
  montarCabecalho(tela, c);
  if (soLeitura()) somenteConsulta(tela);
}
// Acesso de consulta: esconde os botões que mudam dados (o banco também recusa qualquer gravação)
const EDITA = /^\s*(\+|editar|excluir|remover|apagar|aprovar|reprovar|cancelar|concluir|salvar|alterar|incluir|inserir|lançar|escalar|criar|registrar|solicitar|nova|novo|trocar|bloquear|desbloquear|reativar|liberar|comentar|atualizar situação|mover|duplicar|importar|enviar|escolher arquivo|é repetida|são pacientes|contar|não contar|conferido|desfazer|gerar convite|ligar|desligar|ler agora)/i;
function somenteConsulta(raiz) {
  const passa = () => $$('button, a.botao, label.botao', raiz).forEach((b) => {
    if (b.closest('.modal') || b.closest('nav.abas') || b.hasAttribute('data-consulta')) return;
    if (EDITA.test(b.textContent)) b.classList.add('oculto-consulta');
  });
  passa();
  if (!raiz.dataset.vigia) { raiz.dataset.vigia = '1'; new MutationObserver(passa).observe(raiz, { childList: true, subtree: true }); }
}
// O 1º bloco de título da tela vira a faixa azul; as abas da área entram logo abaixo do título
function montarCabecalho(tela, c) {
  const abas = tela.querySelector(':scope > nav.abas');
  const topo = c.querySelector(':scope > .topo') || c.querySelector(':scope > div > .topo:first-child');
  if (!topo) return;
  topo.classList.add('faixa');
  const titulo = topo.firstElementChild;
  if (abas && titulo) { titulo.appendChild(abas); abas.classList.add('na-faixa'); }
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

try { if (localStorage.getItem('fnsus-tema') === 'escuro') document.body.classList.add('escuro'); } catch (_) { /* sem armazenamento */ }
// Segurança: encerra a sessão após 60 min sem uso (vale para todas as abas abertas)
const INATIVO_MIN = 60;
let marcouAtividade = 0;
function registrarAtividade() {
  const agora = Date.now();
  if (agora - marcouAtividade < 15000) return;
  marcouAtividade = agora;
  try { localStorage.setItem('fnsus-ativo', String(agora)); } catch (_) {}
}
['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach((ev) => addEventListener(ev, registrarAtividade, { passive: true }));
setInterval(async () => {
  if (!S.me) return;
  let ultima = marcouAtividade;
  try { ultima = Math.max(ultima, Number(localStorage.getItem('fnsus-ativo')) || 0); } catch (_) {}
  if (Date.now() - ultima < INATIVO_MIN * 60000) return;
  S.me = null;
  await D.sair();
  telaLogin();
  aviso(`Por segurança, a sessão foi encerrada após ${INATIVO_MIN} minutos sem uso. Entre novamente.`);
}, 60000);

// Segurança: o sistema não abre dentro de outro site (evita cliques enganosos)
function abertoEmMoldura() {
  try { return window.top !== window.self; } catch (_) { return true; }
}
function telaMoldura() {
  document.body.textContent = '';
  const p = document.createElement('p');
  p.style.cssText = 'font:16px sans-serif;padding:32px';
  const a = document.createElement('a');
  a.href = location.href; a.target = '_top'; a.rel = 'noopener'; a.textContent = 'abra o sistema em uma janela própria';
  p.append('Por segurança, ', a, '.');
  document.body.append(p);
}

async function iniciar() {
  if (abertoEmMoldura()) return telaMoldura();
  if (!D.configurado) return telaConfiguracao();
  try { S.me = await D.me(); } catch (e) { S.me = null; telaLogin(); if (e.status !== 401) aviso(e.message, true); return; }
  let ultima = 0;
  try { ultima = Number(localStorage.getItem('fnsus-ativo')) || 0; } catch (_) {}
  if (ultima && Date.now() - ultima > INATIVO_MIN * 60000) {
    S.me = null; await D.sair(); telaLogin();
    return aviso(`Por segurança, a sessão foi encerrada após ${INATIVO_MIN} minutos sem uso. Entre novamente.`);
  }
  marcouAtividade = 0; registrarAtividade();
  if (S.me.trocar_senha) return telaTrocaSenha(true);
  S.unidades = await D.unidades();
  S.operacoes = await D.operacoes().catch(() => []);
  S.turnos = D.turnos;
  S.usuarios = null;
  S.equipe = null;
  moldura();
  if (!location.hash || location.hash === '#') location.hash = INICIO();
  else navegar();
}
async function usuariosAtribuiveis() {
  if (S.usuarios) return S.usuarios;
  S.usuarios = (await D.usuarios()).filter((u) => u.ativo);
  return S.usuarios;
}

// ---------- painel ----------
const addDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
// Cores dos gráficos: série principal e paleta de composição (ordem fixa por situação)
const COR = { serie: '#257de0', em_andamento: '#257de0', pendente: '#f47230', concluido: '#00b894', cancelado: '#9aa5b1',
  a_fazer: '#f47230', bloqueada: '#dc3c3d', concluida: '#00b894', cancelada: '#9aa5b1',
  iniciada: '#7fb3ef', aguardando: '#fbb315', sem_status: '#c3cad3' };
const ICONE = {
  alerta: '<svg viewBox="0 0 24 24"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>',
  relogio: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pessoa: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
  escudo: '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
};

// Telas ainda sem dados da equipe técnica: só o administrador geral vê o conteúdo
const EM_CONSTRUCAO = [
  [/^#\/painel$/, 'Visão geral', 'O resumo para a Direção está sendo preparado com as informações do sistema.'],
  [/^#\/instrumentos/, 'Contratos, compras e TED', 'Os contratos, compras e TED serão organizados com os dados da equipe técnica.'],
  [/^#\/(bases|nucleos)/, 'Núcleos e Bases Regionais', 'As informações dos núcleos e das Bases Regionais estão sendo reunidas.'],
  [/^#\/eventos/, 'Eventos e alertas', 'O acompanhamento de eventos e alertas está sendo preparado.'],
];
// tela inicial: o administrador geral abre a Visão geral; os demais, Ações e atividades
const INICIO = () => (S.me && S.me.perfil === 'admin' ? '#/painel' : S.me && soOperacoes() ? ((S.operacoes || []).length === 1 ? `#/operacao/${S.operacoes[0].id}` : '#/operacao') : '#/tarefas');
const emConstrucao = (h) => EM_CONSTRUCAO.find(([re]) => re.test(h)) || null;
function telaEmConstrucao(c, [, titulo]) {
  c.innerHTML = `<div class="topo"><div><h1>${esc(titulo)}</h1></div></div>
  <div class="cartao em-construcao"><span class="ec-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h20M5 20V9l7-5 7 5v11"/><path d="M9 20v-6h6v6"/></svg></span>
    <h2>Área em construção</h2></div>`;
}

async function telaPainel(c) {
  const un = ehGlobal() ? qs().get('unidade_id') : '';
  const hoje = hojeISO(), fim30 = addDias(hoje, 29);
  const [d, g, tarefas, pautasT, profs, quadro] = await Promise.all([
    D.painel(un), D.painelGraficos(un, hoje, fim30), D.tarefas({ unidade_id: un }), D.pautas(),
    ehGlobal() ? D.profissionais().catch(() => []) : Promise.resolve([]),
    ehGlobal() && !un ? D.quadro().catch(() => []) : Promise.resolve([]),
  ]);
  const pautas = pautasT.filter((p) => p.situacao !== 'cancelado' && (!un || String(p.unidade_id) === String(un)));

  // --- ações ---
  const abertas = tarefas.filter((t) => !ENCERRADA.includes(t.status));
  const vencidas = abertas.filter((t) => t.atrasada);
  const paradas = abertas.filter((t) => (diasDesde(t.ultima_atualizacao || t.atualizado_em) ?? 0) > DIAS_PARADA);
  const prioritarias = abertas.filter((t) => t.prioritaria || ['alta', 'critica'].includes(t.prioridade));
  const STS = Object.keys(ROTULOS.status).filter((k) => !ENCERRADA.includes(k) && abertas.some((t) => t.status === k));
  const uoDe = (t) => t.uo || '(sem UO)';
  const uos = [...new Set(abertas.map(uoDe))].map((uo) => ({ uo, l: abertas.filter((t) => uoDe(t) === uo) })).sort((a, b) => b.l.length - a.l.length).slice(0, 8);
  const maxUo = Math.max(1, ...uos.map((x) => x.l.length));
  const barrasUO = uos.map(({ uo, l }) => {
    const v = l.filter((t) => t.atrasada).length;
    const segs = STS.map((k) => { const n = l.filter((t) => t.status === k).length;
      return n ? `<span class="seg" style="width:${(n / l.length) * 100}%;background:${COR[k]}" data-tip="${esc(uoCurta(uo) || uo)} · ${esc(ROTULOS.status[k])}: ${n}"></span>` : ''; }).join('');
    return `<a class="uo-linha" href="#/tarefas?uo=${encodeURIComponent(uo)}"><span class="uo-nome" title="${esc(uo)}">${esc(uoCurta(uo) || uo)}</span>
      <div class="uo-trilho"><div class="uo-barra" style="width:${(l.length / maxUo) * 100}%">${segs}</div></div>
      <span class="uo-total"><b>${l.length}</b>${v ? ` <span class="uo-venc">${v} venc.</span>` : ''}</span></a>`;
  }).join('');

  // --- pautas ---
  const nomeNuc = (p) => nomeNucleo(p.nucleo) || '(sem núcleo)';
  const semFocal = pautas.filter((p) => !p.pontos_focais).length;
  const nucs = [...new Set(pautas.map(nomeNuc))].map((n) => ({ n, l: pautas.filter((p) => nomeNuc(p) === n) })).sort((a, b) => b.l.length - a.l.length).slice(0, 8);
  const maxN = Math.max(1, ...nucs.map((x) => x.l.length));
  const barrasNuc = nucs.map(({ n, l }) => { const s = l.filter((p) => !p.pontos_focais).length, k = l.length - s;
    return `<a class="uo-linha" href="#/pautas?nucleo=${encodeURIComponent(n)}"><span class="uo-nome" title="${esc(n)}">${esc(n)}</span>
      <div class="uo-trilho"><div class="uo-barra" style="width:${(l.length / maxN) * 100}%" data-tip="${esc(n)}: ${l.length} pauta(s)${s ? `, ${s} sem ponto focal` : ''}">
        ${k ? `<span class="seg" style="width:${(k / l.length) * 100}%;background:#2f80e2"></span>` : ''}${s ? `<span class="seg" style="width:${(s / l.length) * 100}%;background:#e3a33b"></span>` : ''}</div></div>
      <span class="uo-total"><b>${l.length}</b></span></a>`; }).join('');

  // --- presença nos próximos 14 dias ---
  const feriado = Object.fromEntries(g.feriados.map((f) => [f.data, f.descricao]));
  const nac = ehGlobal() && !un;
  const minUtil = !nac ? 0 : Number(g.params.cobertura_dia_util) || 0, minFds = !nac ? 0 : Number(g.params.cobertura_fim_semana) || 0;
  const dias = [];
  for (let i = 0; i < 14; i++) {
    const iso = addDias(hoje, i), dow = new Date(iso + 'T12:00:00Z').getUTCDay();
    const doDia = g.escalas.filter((e) => e.data === iso);
    const pres = new Set(doDia.filter((e) => D.presentes.includes(e.turno)).map((e) => e.profissional_id)).size;
    const fds = dow % 6 === 0 || !!feriado[iso], min = fds ? minFds : minUtil;
    const baixo = !!doDia.length && min > 0 && pres < min;
    dias.push({ rotulo: iso.slice(8, 10) + '/' + iso.slice(5, 7), sub: i === 0 ? 'hoje' : DIAS_SEM[dow], valor: pres, minimo: doDia.length ? min : 0, fds, destaque: baixo,
      dica: `${DIAS_SEM[dow]} ${dataBR(iso)}${feriado[iso] ? ' · ' + feriado[iso] : ''}: ${pres} presente(s)${min ? ` · mínimo ${min}` : ''}${baixo ? ' · abaixo do mínimo' : ''}` });
  }
  const diasBaixos = dias.filter((x) => x.destaque).length;

  // --- sobreaviso (quinzena atual) ---
  const quinz = g.periodos.map((p) => { const v = g.vagas.filter((x) => x.periodo_id === p.id), cheias = v.filter((x) => x.profissional_id).length;
    return { p, total: v.length, cheias, abertas: v.length - cheias, conflitos: v.filter((x) => x.conflito_ferias).length }; }).filter((q) => q.total);
  const q1 = quinz[0];
  const vagasAbertas = quinz.reduce((a, q) => a + q.abertas, 0), conflitos = quinz.reduce((a, q) => a + q.conflitos, 0);

  // --- quadro de pessoal ---
  const ocup = profs.filter((p) => !['desligado', 'vaga'].includes(p.situacao) && p.unidade_tipo !== 'base_regional');
  const totProp = quadro.reduce((a, q) => a + (Number(q.proposta) || 0), 0);
  const totAtual = quadro.filter((q) => q.proposta).reduce((a, q) => a + ocup.filter((p) => p.nucleo === q.nucleo).length, 0);
  const pendRH = profs.filter((p) => p.situacao !== 'desligado' && conferencia(p).length).length;

  // --- férias (30 dias) ---
  const fer = g.ferias.slice(0, 8).map((f) => ({ rotulo: f.profissional_nome, sub: f.unidade_sigla || '', ini: f.data_inicio < hoje ? hoje : f.data_inicio, fim: f.data_fim > fim30 ? fim30 : f.data_fim,
    classe: f.status === 'solicitada' ? 'pend' : '', href: `#/ferias?status=${f.status}`,
    dica: `${f.profissional_nome} (${f.unidade_sigla || ''}): ${dataBR(f.data_inicio)} a ${dataBR(f.data_fim)} · ${f.status === 'solicitada' ? 'aguardando análise' : 'aprovada'}` }));

  // --- o que precisa de atenção (só o que pede decisão ou ação) ---
  const al = [];
  const add = (n, um, varios, href, nivel, icone = 'alerta') => n && al.push({ n, txt: n === 1 ? um : varios, href, nivel, icone });
  add(vencidas.length, 'ação vencida', 'ações vencidas', '#/tarefas?atrasadas=1', 'critico', 'relogio');
  add(diasBaixos, 'dia abaixo da cobertura mínima', 'dias abaixo da cobertura mínima', '#/escalas', 'critico');
  add(vagasAbertas, 'vaga de sobreaviso em aberto', 'vagas de sobreaviso em aberto', '#/sobreaviso', 'serio', 'escudo');
  add(conflitos, 'pessoa no sobreaviso durante as férias', 'pessoas no sobreaviso durante as férias', '#/sobreaviso', 'serio', 'escudo');
  add(semFocal, 'pauta sem ponto focal', 'pautas sem ponto focal', '#/pautas?alerta=sem_focal', 'serio', 'pessoa');
  if (ehGestor()) add(d.ferias_pendentes, 'pedido de férias aguardando análise', 'pedidos de férias aguardando análise', '#/ferias?status=solicitada', 'leve', 'cal');
  add(paradas.length, `ação sem atualização há mais de ${DIAS_PARADA} dias`, `ações sem atualização há mais de ${DIAS_PARADA} dias`, '#/tarefas', 'leve', 'relogio');
  add(pendRH, 'cadastro da equipe com pendência', 'cadastros da equipe com pendência', '#/rh/cadastro?conferir=1', 'info', 'pessoa');
  const NIVEL = { critico: 'Crítico', serio: 'Importante', leve: 'Atenção', info: 'Conferir' };

  const card = (href, n, t, cor, sub) => `<a class="cartao aa-at" href="${href}" style="--c:${cor}"><b>${n}</b><span>${t}</span>${sub ? `<small>${sub}</small>` : ''}</a>`;
  const hora = new Date().getHours();
  const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const primeiro = (S.me.nome || '').split(' ')[0];

  c.innerHTML = `<div class="topo"><div><h1>Visão geral</h1>
    <p class="sub">${saud}${primeiro ? ', ' + esc(primeiro) : ''} · ${esc(d.escopo)} · ${DIAS_SEM[new Date().getDay()]}, ${dataBR(hoje)}</p></div></div>
  ${ehGlobal() ? `<div class="cartao aa-barra-filtros"><select data-filtro="unidade_id" aria-label="Unidade"><option value="">Todas as unidades</option>${optUnidades().map((o) => `<option value="${o.value}" ${un === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>` : ''}

  <section class="atencao">
    <h2>O que precisa de atenção</h2>
    ${al.length ? `<div class="alertas">${al.map((a) => `<a class="alerta-item ${a.nivel}" href="${a.href}"><span class="ic">${ICONE[a.icone]}</span>
      <span><b>${a.n}</b> ${esc(a.txt)}<small>${NIVEL[a.nivel]}</small></span></a>`).join('')}</div>`
      : `<div class="tudo-ok"><span class="ic">${ICONE.ok}</span> Tudo em dia: nenhuma pendência no momento.</div>`}
  </section>

  <div class="pd-cards">
    ${card('#/tarefas', abertas.length, 'ações em aberto', '#1a56b8', `${vencidas.length} ${vencidas.length === 1 ? 'vencida' : 'vencidas'} · ${prioritarias.length} ${prioritarias.length === 1 ? 'prioritária' : 'prioritárias'}`)}
    ${card('#/pautas', pautas.length, 'pautas da Diretoria', '#2f80e2', semFocal ? `${semFocal} sem ponto focal` : 'todas com ponto focal')}
    ${card('#/rh', d.profissionais_ativos, 'no quadro atual', '#00a383', `${dias[0].valor} presentes hoje · ${d.de_ferias_hoje} de férias${totProp > totAtual ? ` · déficit de ${totProp - totAtual}` : ''}`)}
    ${q1 ? card('#/sobreaviso', `${q1.cheias}/${q1.total}`, 'vagas de sobreaviso', q1.abertas ? '#c27a1a' : '#00a383', `quinzena ${esc(q1.p.codigo)} · ${dataBR(q1.p.inicio).slice(0, 5)} a ${dataBR(q1.p.fim).slice(0, 5)}`)
      : card('#/sobreaviso', 0, 'quinzenas de sobreaviso', '#8a96a8', 'nenhuma cadastrada')}
  </div>

  <div class="pd-painel">
    <div class="cartao pd-nuc"><h2>Ações em aberto por UO</h2><div class="leg-sts estatica">${STS.map((k) => `<span class="leg-st"><i class="leg-q" style="background:${COR[k]}"></i>${esc(ROTULOS.status[k])}</span>`).join('')}</div>
      ${barrasUO || '<p class="vazio">Nenhuma ação em aberto.</p>'}</div>
    <div class="cartao"><h2>Presença da equipe · próximos 14 dias</h2><p class="sub">Pessoas trabalhando, de sobreaviso ou em missão${minUtil ? '; o traço marca a cobertura mínima' : ''}.</p>
      ${g.escalas.length ? G.colunas(dias) : '<p class="vazio">Nenhuma escala lançada para os próximos dias. <a href="#/escalas">Abrir a escala diária</a></p>'}</div>
  </div>

  <div class="pd-painel">
    <div class="cartao pd-nuc"><h2>Pautas da Diretoria por núcleo</h2><p class="sub"><i class="leg-q" style="background:#2f80e2"></i> com ponto focal <i class="leg-q" style="background:#e3a33b"></i> sem ponto focal</p>
      ${barrasNuc || '<p class="vazio">Nenhuma pauta.</p>'}</div>
    <div class="cartao"><h2>Férias e afastamentos · próximos 30 dias</h2><p class="sub">${g.ferias.length ? `${g.ferias.length} período(s)${g.ferias.length > 8 ? ' (os 8 primeiros)' : ''}` : ''}</p>
      ${G.linhaTempo(fer, hoje, fim30, { vazio: 'Ninguém de férias nos próximos 30 dias.' })}
      ${fer.length ? `<div class="g-legenda"><span><i style="background:${COR.serie}"></i>Aprovadas</span><span><i class="pend"></i>Aguardando análise</span></div>` : ''}
      ${g.agenda.length ? `<h3 style="margin-top:18px">Próximas ações da agenda</h3><ul class="agenda-mini">${g.agenda.slice(0, 4).map((a) => `<li><a href="#/agenda?mes=${a.data_inicio.slice(0, 7)}">
        <span class="dia"><b>${a.data_inicio.slice(8, 10)}</b>${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(a.data_inicio.slice(5, 7)) - 1]}</span>
        <span><b>${esc(a.titulo)}</b><small>${esc(ROTULOS.agendaTipo[a.tipo] || a.tipo || '')}${a.local ? ' · ' + esc(a.local) : ''}</small></span></a></li>`).join('')}</ul>` : ''}</div>
  </div>`;
  ligarFiltros(c);
  G.ligarDicas(c);
}

async function camposTarefa(t = {}) {
  const us = await usuariosAtribuiveis();
  const nomes = await nomesPessoas().catch(() => []);
  const uos = await D.uosTarefas().catch(() => []);
  return [
    { nome: 'titulo', rotulo: 'Demanda / título', obrigatorio: true, largo: true },
    { nome: 'descricao', rotulo: 'Descrição / objetivo', tipo: 'textarea', largo: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: opts(ROTULOS.tipoTarefa), vazio: false, valor: 'acao' },
    ...(ehGlobal() ? [{ nome: 'unidade_id', rotulo: 'Núcleo / unidade', tipo: 'select', opcoes: optUnidades(), obrigatorio: true }] : []),
    { nome: 'uo', rotulo: 'UO responsável', tipo: 'lista', sugestoes: uos, ajuda: 'Área dentro do núcleo (ex.: Prontidão, Planejamento, Governança)' },
    { nome: 'uo_apoio', rotulo: 'UO / núcleo de apoio', tipo: 'lista', sugestoes: uos },
    { nome: 'responsavel_texto', rotulo: 'Responsável (nome)', tipo: 'lista', sugestoes: nomes },
    { nome: 'responsavel_id', rotulo: 'Usuário responsável no sistema', tipo: 'select', vazio: 'Nenhum', opcoes: us.map((u) => ({ value: u.id, label: u.nome + (ehGlobal() && u.unidade_nome ? ' (' + u.unidade_nome + ')' : '') })),
      ajuda: 'Opcional: quem pode atualizar pelo login' },
    { nome: 'corresponsaveis', rotulo: 'Corresponsáveis', largo: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: opts(ROTULOS.prioridade), vazio: false, valor: 'media' },
    { nome: 'status', rotulo: 'Situação', tipo: 'select', opcoes: opts(ROTULOS.status), vazio: false, valor: 'a_fazer' },
    { nome: 'prioritaria', rotulo: 'Ação prioritária', tipo: 'checkbox' },
    { nome: 'progresso', rotulo: 'Progresso (%)', tipo: 'number', extra: 'min="0" max="100" step="5"', valor: 0 },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'date' },
    { nome: 'prazo', rotulo: 'Prazo (data)', tipo: 'date' },
    { nome: 'prazo_texto', rotulo: 'Prazo (texto)', tipo: 'lista', sugestoes: ['Não se aplica', 'Contínuo', 'Mensal', 'Semanal', 'A definir'], ajuda: 'Use quando não houver data (ex.: Não se aplica)' },
    { nome: 'periodicidade', rotulo: 'Periodicidade (rotinas)', tipo: 'lista', sugestoes: ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Bimestral', 'Trimestral', 'Semestral', 'Anual', 'Sob demanda'] },
    { nome: 'terceiros', rotulo: 'Terceiros envolvidos', largo: true },
    { nome: 'pontos_criticos', rotulo: 'Pontos críticos', tipo: 'textarea', largo: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
  ];
}
async function novaTarefa() {
  const valores = ehGlobal() ? { unidade_id: qs().get('unidade_id') || S.me.unidade_id } : {};
  const r = await formulario('Nova ação / atividade', await camposTarefa(), valores, { enviar: (d) => D.criarTarefa(d) });
  if (r) { aviso('Registrada com sucesso'); location.hash = '#/tarefas/' + r.id; }
}
const UO_SIGLAS = { 'assessoria de projetos parcerias convenios e acompanhamento orcamentario e financeiro': 'APPCAOF', 'gestao de dados e informacoes': 'GDI',
  'logistica infraestrutura e seguranca': 'LIS', 'gestao de voluntariado recrutamento selecao e acionamento': 'GV', 'divisao de gestao tecnica e administrativa recursos humanos': 'DGTA',
  'nucleo de governanca planejamento e prontidao': 'NGPP', 'planejamento e monitoramento': 'Planej. e Monitoramento' };
const uoCurta = (uo) => (uo ? UO_SIGLAS[norm(uo)] || uo : '');
const uoHTML = (uo) => (uo && UO_SIGLAS[norm(uo)] ? `<span title="${esc(uo)}">${esc(UO_SIGLAS[norm(uo)])}</span>` : esc(uo || '—'));
const DIAS_PARADA = 30;
const ENCERRADA = ['concluida', 'cancelada'];
const diasDesde = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : null);
const haDias = (n) => (n == null ? '—' : n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`);
// Gráfico de rosca: fatias clicáveis (data-st)
function rosca(itens, total, centro, legenda) {
  const R = 64, C = 2 * Math.PI * R;
  let ac = 0;
  const arcos = itens.filter((i) => i.valor).map((i) => {
    const l = (i.valor / total) * C;
    const s = `<circle r="${R}" cx="90" cy="90" stroke="${i.cor}" stroke-dasharray="${l.toFixed(2)} ${(C - l).toFixed(2)}" stroke-dashoffset="${(-ac).toFixed(2)}"
      class="${i.apagado ? 'apagado' : ''}" data-st="${i.k}" data-tip="${esc(i.rotulo)}: ${i.valor} (${pct(i.valor, total)})"></circle>`;
    ac += l;
    return s;
  }).join('');
  return `<svg viewBox="0 0 180 180" class="rosca" role="img" aria-label="Distribuição por situação"><g transform="rotate(-90 90 90)">${arcos}</g>
    <text x="90" y="88" class="rosca-n">${centro}</text><text x="90" y="110" class="rosca-s">${legenda}</text></svg>`;
}
// ---------- Ações e atividades: Visão gerencial | Atividades | Rotina ----------
const ehRotina = (t) => t.tipo === 'rotina';
const prioritariaT = (t) => t.prioritaria || ['alta', 'critica'].includes(t.prioridade);
const paradaT = (t) => !ENCERRADA.includes(t.status) && (diasDesde(t.ultima_atualizacao || t.atualizado_em) ?? 0) > DIAS_PARADA;
const uoDeT = (t) => t.uo || '(sem UO)';
// faixa de prazo das ações em aberto
const PRAZOS = [['venc', 'Vencidas', '#dc3c3d', 'Vencidas'], ['7', 'Até 7 dias', '#f47230', 'Vencem em até 7 dias'], ['30', 'De 8 a 30 dias', '#e3a33b', 'Vencem em 8 a 30 dias'],
  ['sem', 'Sem prazo', '#8a96a8', 'Sem prazo definido']];
function prazoDe(t) {
  if (ENCERRADA.includes(t.status)) return '';
  if (t.atrasada) return 'venc';
  if (!t.prazo) return 'sem';
  const h = hojeISO();
  if (t.prazo <= addDias(h, 7)) return '7';
  if (t.prazo <= addDias(h, 30)) return '30';
  return 'longe';
}
const FILTROS_LISTA = ['uo', 'status', 'pessoa', 'atrasadas', 'prioritarias', 'prazo', 'parada', 'busca', 'minhas', 'unidade_id', 'tipo'];
const topoAcoes = (botoes) => `<div class="topo"><div><h1>Ações e atividades</h1><p class="sub">Ações, atividades e rotinas das unidades</p></div>${botoes ? `<div class="acoes">${botoes}</div>` : ''}</div>`;

// Aba 1: visão gerencial (sem barra de busca; tudo clicável leva à lista filtrada)
async function telaTarefas(c) {
  const q = qs();
  // links antigos com filtros (#/tarefas?uo=…) vão direto para a lista
  if (FILTROS_LISTA.some((k) => q.get(k))) { location.replace(`#/tarefas/${q.get('tipo') === 'rotina' ? 'rotinas' : 'atividades'}?${q}`); return; }
  const geral = await D.tarefas({});
  const acoes = geral.filter((t) => !ehRotina(t)), rotinas = geral.filter(ehRotina);
  const abertas = acoes.filter((t) => !ENCERRADA.includes(t.status));
  const L = (o = {}) => '#/tarefas/atividades?' + new URLSearchParams(o);
  const CARDS = [[L(), 'ações e atividades', '#1a56b8', acoes.length], [L({ status: 'em_andamento' }), 'em andamento', '#2f80e2', acoes.filter((t) => t.status === 'em_andamento').length],
    [L({ atrasadas: '1' }), acoes.filter((t) => t.atrasada).length === 1 ? 'vencida' : 'vencidas', '#dc3c3d', acoes.filter((t) => t.atrasada).length],
    [L({ prioritarias: '1' }), acoes.filter(prioritariaT).length === 1 ? 'prioritária' : 'prioritárias', '#f47230', acoes.filter(prioritariaT).length],
    ['#/tarefas/rotinas', rotinas.length === 1 ? 'rotina' : 'rotinas', '#00a383', rotinas.length]];
  // situação (rosca)
  const STS = Object.keys(ROTULOS.status).filter((k) => acoes.some((t) => t.status === k));
  const itensSt = STS.map((k) => ({ k, rotulo: ROTULOS.status[k], valor: acoes.filter((t) => t.status === k).length, cor: COR[k] || '#8a96a8' }));
  const situacao = `<div class="cartao"><h2>Situação das ações e atividades</h2><p class="sub">Clique numa cor para ver a lista.</p>
    <div class="eq-rosca">${rosca(itensSt, acoes.length || 1, acoes.length, acoes.length === 1 ? 'registro' : 'registros')}
    <ul class="eq-leg">${itensSt.map((i) => `<li><a class="eq-leg-f" href="${L({ status: i.k })}"><i class="leg-q" style="background:${i.cor}"></i>${esc(i.rotulo)} <b>${i.valor}</b></a></li>`).join('')}</ul></div></div>`;
  // prazos e acompanhamento (só em aberto)
  const faixas = [...PRAZOS.map(([k, t, cor, d]) => [L({ prazo: k }), t, cor, abertas.filter((x) => prazoDe(x) === k).length, d]),
    [L({ parada: '1' }), 'Sem atualização', '#7b61c9', abertas.filter(paradaT).length, `Sem atualização há mais de ${DIAS_PARADA} dias`]];
  const maxF = Math.max(1, ...faixas.map((f) => f[3]));
  const prazos = `<div class="cartao aa-pessoas"><h2>Prazos e acompanhamento</h2><p class="sub">Prazo das ${abertas.length} em aberto · clique para ver a lista.</p>
    ${faixas.map(([h, t, cor, n, d]) => `<a class="uo-linha" href="${h}"><span class="uo-nome" title="${esc(d)}">${esc(t)}</span>
      <div class="uo-trilho" data-tip="${esc(d)}: ${n}"><div class="uo-barra" style="width:${(n / maxF) * 100}%">${n ? `<span class="seg" style="width:100%;background:${cor}"></span>` : ''}</div></div>
      <span class="uo-total"><b>${n}</b></span></a>`).join('')}</div>`;
  // por UO (barras pela situação; nome e pedaço clicáveis)
  const uos = [...new Set(acoes.map(uoDeT))].map((uo) => ({ uo, l: acoes.filter((t) => uoDeT(t) === uo) })).sort((a, b) => b.l.length - a.l.length);
  const maxUo = Math.max(1, ...uos.map((x) => x.l.length));
  const porUO = `<div class="cartao pd-nuc"><h2>Por UO responsável</h2><p class="sub">Clique no nome ou numa cor para ver a lista.</p>
    <div class="leg-sts estatica">${itensSt.map((i) => `<span class="leg-st"><i class="leg-q" style="background:${i.cor}"></i>${esc(i.rotulo)}</span>`).join('')}</div>
    ${uos.map(({ uo, l }) => { const v = l.filter((t) => t.atrasada).length;
      return `<a class="uo-linha" href="${L({ uo })}"><span class="uo-nome" title="${esc(uo)}">${esc(uoCurta(uo) || uo)}</span>
      <div class="uo-trilho"><div class="uo-barra" style="width:${(l.length / maxUo) * 100}%">${STS.map((k) => { const n = l.filter((t) => t.status === k).length;
        return n ? `<span class="seg" style="width:${(n / l.length) * 100}%;background:${COR[k] || '#8a96a8'}" data-ir="${esc(L({ uo, status: k }))}" data-tip="${esc(uoCurta(uo) || uo)} · ${esc(ROTULOS.status[k])}: ${n}"></span>` : ''; }).join('')}</div></div>
      <span class="uo-total"><b>${l.length}</b>${v ? ` <span class="uo-venc" title="vencidas">${v} venc.</span>` : ''}</span></a>`; }).join('') || '<p class="vazio">Sem registros.</p>'}</div>`;
  // carga por responsável (em aberto; vencidas em vermelho)
  const carga = {};
  abertas.forEach((t) => { const x = (carga[t.responsavel_nome || '(sem responsável)'] ||= { n: 0, v: 0 }); x.n++; if (t.atrasada) x.v++; });
  const pessoas = Object.entries(carga).sort((a, b) => b[1].n - a[1].n || b[1].v - a[1].v);
  const TOP = 12, maxP = Math.max(1, ...pessoas.map(([, x]) => x.n)), todasP = q.get('todaspessoas');
  const cargaH = `<div class="cartao aa-pessoas"><h2>Carga por responsável</h2><p class="sub">Em aberto · <i class="leg-q" style="background:#1a56b8"></i> no prazo ou sem prazo <i class="leg-q" style="background:#dc3c3d"></i> vencidas · clique para ver a lista</p>
    ${(todasP ? pessoas : pessoas.slice(0, TOP)).map(([n, x]) => `<a class="uo-linha pes" href="${L({ pessoa: n })}"><span class="uo-nome" title="${esc(n)}">${esc(n)}</span>
      <div class="uo-trilho"><div class="uo-barra" style="width:${(x.n / maxP) * 100}%" data-tip="${esc(n)}: ${x.n} em aberto${x.v ? `, ${x.v} ${x.v === 1 ? 'vencida' : 'vencidas'}` : ''}">
        ${x.n - x.v ? `<span class="seg" style="width:${((x.n - x.v) / x.n) * 100}%;background:#1a56b8"></span>` : ''}${x.v ? `<span class="seg" style="width:${(x.v / x.n) * 100}%;background:#dc3c3d"></span>` : ''}</div></div>
      <span class="uo-total"><b>${x.n}</b></span></a>`).join('') || '<p class="vazio">Nada em aberto.</p>'}
    ${pessoas.length > TOP && !todasP ? `<p style="margin:10px 0 0"><button class="sec peq" data-todaspes>Ver todos os ${pessoas.length} responsáveis</button></p>` : ''}</div>`;
  c.innerHTML = `${topoAcoes('<button data-nova>+ Nova ação / atividade</button>')}
  <div class="pd-cards cinco">${CARDS.map(([h, t, cor, n]) => `<a class="cartao aa-at" href="${h}" style="--c:${cor}"><b>${n}</b><span>${t}</span></a>`).join('')}</div>
  <div class="pd-painel">${situacao}${prazos}</div>
  <div class="pd-painel">${porUO}${cargaH}</div>`;
  G.ligarDicas(c);
  $$('[data-ir]', c).forEach((el) => (el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); location.hash = el.dataset.ir; }));
  $$('.rosca circle[data-st]', c).forEach((el) => (el.onclick = () => (location.hash = L({ status: el.dataset.st }))));
  const tp = $('[data-todaspes]', c);
  if (tp) tp.onclick = () => setQs({ todaspessoas: '1' });
  $('[data-nova]', c).onclick = tentar(novaTarefa);
}

// Abas 2 e 3: listas de atividades e de rotinas (com a barra de busca)
async function telaTarefasLista(c, rot) {
  const q = qs();
  const geral = await D.tarefas({ unidade_id: q.get('unidade_id'), busca: q.get('busca'), minhas: q.get('minhas') });
  const base = geral.filter((t) => ehRotina(t) === rot);
  const fSt = q.get('status'), fUo = q.get('uo'), fPes = q.get('pessoa'), fAt = q.get('atrasadas'), fPri = q.get('prioritarias'), fPz = q.get('prazo'), fPa = q.get('parada');
  const lista = base.filter((t) => (!fSt || t.status === fSt) && (!fUo || uoDeT(t) === fUo) && (!fPes || (t.responsavel_nome || '(sem responsável)') === fPes)
    && (!fAt || t.atrasada) && (!fPri || prioritariaT(t)) && (!fPz || prazoDe(t) === fPz) && (!fPa || paradaT(t)));
  const STS = Object.keys(ROTULOS.status).filter((k) => base.some((t) => t.status === k) || fSt === k);
  const chips = [fPri && ['prioritarias', 'Prioritárias'], fAt && ['atrasadas', 'Vencidas'], fPz && ['prazo', (PRAZOS.find(([k]) => k === fPz) || [, , , fPz])[3]],
    fPa && ['parada', `Sem atualização há mais de ${DIAS_PARADA} dias`], fUo && ['uo', `UO: ${uoCurta(fUo) || fUo}`], fPes && ['pessoa', `Responsável: ${fPes}`]].filter(Boolean);
  const LIM = 25, todas = q.get('todas'), linhas = todas ? lista : lista.slice(0, LIM);
  const nome = rot ? ['rotina', 'rotinas'] : ['registro', 'registros'];
  c.innerHTML = `${topoAcoes('<button data-nova>+ Nova ação / atividade</button><button class="sec" data-csv>Exportar CSV</button>')}
  <div class="cartao aa-barra-filtros">
    ${ehGlobal() ? `<select data-filtro="unidade_id" aria-label="Unidade"><option value="">Todas as unidades</option>${optUnidades().map((o) => `<option value="${o.value}" ${String(q.get('unidade_id')) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : ''}
    <input type="search" data-busca value="${esc(q.get('busca') || '')}" placeholder="Buscar demanda, responsável…" aria-label="Buscar">
    ${STS.length > 1 ? `<select data-filtro="status" aria-label="Situação"><option value="">Todas as situações</option>${STS.map((k) => `<option value="${k}" ${fSt === k ? 'selected' : ''}>${esc(ROTULOS.status[k])}</option>`).join('')}</select>` : ''}
    <label class="interruptor"><input type="checkbox" data-filtro="minhas" ${q.get('minhas') ? 'checked' : ''}><span class="trilho"></span>Só as minhas</label>
  </div>
  <div class="cartao aa-lista">
    <div class="aa-cab"><h2>${lista.length} ${lista.length === 1 ? nome[0] : nome[1]}</h2>
      ${chips.map(([k, t]) => `<button class="chip-filtro" data-tira="${k}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join('')}
      ${chips.length > 1 ? '<button class="sec peq" data-limpa>Limpar filtros</button>' : ''}</div>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>${rot ? 'Rotina' : 'Demanda'}</th><th>Responsável</th>${rot ? '<th>Periodicidade</th>' : ''}<th>Situação</th>${rot ? '' : '<th>Prazo</th>'}<th>Atualizado</th></tr></thead>
    <tbody>${linhas.map((t) => { const d = diasDesde(t.ultima_atualizacao || t.atualizado_em);
      return `<tr class="clicavel" data-id="${t.id}"><td><b>${esc(t.titulo)}</b><div class="sub" style="margin:0">${[rot ? '' : ROTULOS.tipoTarefa[t.tipo], uoCurta(t.uo), ehGlobal() && !q.get('unidade_id') ? t.unidade_sigla : ''].filter(Boolean).map(esc).join(' · ')}
        ${prioritariaT(t) ? etq('critica', 'Prioritária') : ''}</div></td>
      <td>${esc(t.responsavel_nome || '—')}</td>
      ${rot ? `<td>${esc(t.periodicidade || '—')}</td>` : ''}
      <td>${etq(t.status, ROTULOS.status[t.status] || t.status)}${t.progresso && !rot ? `<div style="margin-top:4px">${barra(t.progresso)}</div>` : ''}</td>
      ${rot ? '' : `<td>${t.prazo ? dataBR(t.prazo) : esc(t.prazo_texto || '—')}${t.atrasada ? ' ' + etq('atraso', 'Vencida') : ''}</td>`}
      <td class="${paradaT(t) ? 'aa-parada' : ''}">${haDias(d)}</td></tr>`; }).join('')
      || `<tr><td colspan="${rot ? 5 : 5}" class="vazio">Nenhum registro com esses filtros.</td></tr>`}</tbody></table></div>
    ${!todas && lista.length > LIM ? `<p style="text-align:center;margin:14px 0 0"><button class="sec" data-todas>Mostrar todos os ${lista.length}</button></p>` : ''}
  </div>`;
  ligarFiltros(c);
  $$('[data-tira]', c).forEach((b) => (b.onclick = () => setQs({ [b.dataset.tira]: '' })));
  const lp = $('[data-limpa]', c);
  if (lp) lp.onclick = () => setQs({ status: '', uo: '', pessoa: '', atrasadas: '', prioritarias: '', prazo: '', parada: '', todas: '' });
  const td = $('[data-todas]', c);
  if (td) td.onclick = () => setQs({ todas: '1' });
  const bu = $('[data-busca]', c);
  let tm;
  bu.oninput = () => { clearTimeout(tm); tm = setTimeout(() => setQs({ busca: bu.value.trim(), todas: '' }), 500); };
  if (q.get('busca')) { bu.focus(); bu.setSelectionRange(bu.value.length, bu.value.length); }
  $('[data-nova]', c).onclick = tentar(novaTarefa);
  $('[data-csv]', c).onclick = () => baixarCSV(rot ? 'rotinas' : 'acoes-atividades', lista, [['id', 'Nº'], ['unidade_sigla', 'Núcleo'], ['uo', 'UO responsável'], ['uo_apoio', 'UO/Núcleo apoio'],
    ['titulo', 'Demandas'], [(t) => ROTULOS.tipoTarefa[t.tipo], 'Tipo'], ['responsavel_nome', 'Responsável'], ['corresponsaveis', 'Corresponsável'],
    [(t) => (t.prazo ? dataBR(t.prazo) : t.prazo_texto || ''), 'Prazo'], [(t) => ROTULOS.status[t.status] || t.status, 'Status'], ['terceiros', 'Terceiros'],
    [(t) => dataHoraBR(t.ultima_atualizacao || t.atualizado_em), 'Atualização'], ['pontos_criticos', 'Pontos Críticos'], ['observacoes', 'Observações'],
    ['periodicidade', 'Periodicidade'], [(t) => (t.prioritaria ? 'Sim' : 'Não'), 'Prioritária'], [(t) => ROTULOS.prioridade[t.prioridade], 'Prioridade'], ['progresso', 'Progresso (%)']]);
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/tarefas/' + tr.dataset.id)));
}
async function telaTarefa(c, id) {
  const t = await D.tarefa(id);
  if (t.tipo === 'rotina') $$('nav.abas a').forEach((x) => x.classList.toggle('sel', x.getAttribute('href') === '#/tarefas/rotinas'));
  c.innerHTML = `<p><a href="${t.tipo === 'rotina' ? '#/tarefas/rotinas' : '#/tarefas/atividades'}">← ${t.tipo === 'rotina' ? 'Rotina' : 'Atividades'}</a></p>
  <div class="topo"><div><h1>${esc(t.titulo)}</h1><p class="sub">${ROTULOS.tipoTarefa[t.tipo] || ''} · ${esc(t.unidade_nome)} · criada por ${esc(t.criado_por_nome || '—')} em ${dataHoraBR(t.criado_em)}</p></div>
    <div class="acoes">${t.pode_editar ? '<button class="sec" data-editar>Editar</button>' : ''}${t.pode_excluir ? '<button class="perigo" data-excluir>Excluir</button>' : ''}</div></div>
  <div class="cartao"><dl class="dados">
    <div><dt>Situação</dt><dd>${etq(t.status, ROTULOS.status[t.status])}</dd></div>
    <div><dt>Prioridade</dt><dd>${etq(t.prioridade, ROTULOS.prioridade[t.prioridade])}${t.prioritaria ? ' ' + etq('critica', 'Prioritária') : ''}</dd></div>
    <div><dt>UO responsável</dt><dd>${esc(t.uo || '—')}${t.uo_apoio ? ` · apoio: ${esc(t.uo_apoio)}` : ''}</dd></div>
    <div><dt>Responsável</dt><dd>${esc(t.responsavel_nome || '—')}</dd></div>
    ${t.corresponsaveis ? `<div><dt>Corresponsáveis</dt><dd>${esc(t.corresponsaveis)}</dd></div>` : ''}
    ${t.terceiros ? `<div><dt>Terceiros</dt><dd>${esc(t.terceiros)}</dd></div>` : ''}
    ${t.periodicidade ? `<div><dt>Periodicidade</dt><dd>${esc(t.periodicidade)}</dd></div>` : ''}
    <div><dt>Progresso</dt><dd>${barra(t.progresso)}</dd></div>
    <div><dt>Início</dt><dd>${dataBR(t.data_inicio)}</dd></div>
    <div><dt>Prazo</dt><dd>${t.prazo ? dataBR(t.prazo) : esc(t.prazo_texto || '—')} ${t.prazo && t.prazo < hojeISO() && !['concluida', 'cancelada'].includes(t.status) ? etq('atraso', 'Atrasada') : ''}</dd></div>
    ${t.concluida_em ? `<div><dt>Concluída em</dt><dd>${dataBR(t.concluida_em)}</dd></div>` : ''}
  </dl>${t.descricao ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(t.descricao)}</p>` : ''}
  ${t.pontos_criticos ? `<h3>Pontos críticos</h3><p style="white-space:pre-wrap">${esc(t.pontos_criticos)}</p>` : ''}
  ${t.observacoes ? `<h3>Observações</h3><p style="white-space:pre-wrap">${esc(t.observacoes)}</p>` : ''}</div>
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
    const r = await formulario('Editar ação / atividade', await camposTarefa(t), t, { enviar: (d) => D.editarTarefa(id, d).then(() => true) });
    if (r) { aviso('Alterações salvas'); navegar(); }
  });
  const ex = $('[data-excluir]', c);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir definitivamente esta tarefa e seu histórico?')) return;
    await D.excluirTarefa(id);
    aviso('Tarefa excluída');
    location.hash = '#/tarefas/atividades';
  });
}

// ---------- escalas ----------
// ---------- Disponibilidade: cabeçalho e barra no padrão ----------
const topoDisp = (sub, botoes) => `<div class="topo"><div><h1>Disponibilidade</h1><p class="sub">${sub}</p></div>${botoes ? `<div class="acoes">${botoes}</div>` : ''}</div>`;
const selUnidade = (un, todas = 'Todas as unidades') => `<select data-filtro="unidade_id" aria-label="Unidade"><option value="">${todas}</option>${
  optUnidades().map((o) => `<option value="${o.value}" ${String(un || '') === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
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
  const ausente = (pid, iso) => d.ausencias.find((f) => f.status !== 'solicitada' && f.profissional_id === pid && iso >= f.data_inicio && iso <= f.data_fim);
  const podeLancar = ehGestor();
  const nomeMes = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const mesDesloc = (k) => { const x = new Date(a, m - 1 + k, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
  const feriado = Object.fromEntries(d.feriados.map((f) => [f.data, f.descricao]));
  // A cobertura mínima vale para a equipe toda (como na planilha): só é conferida na visão "todas as unidades"
  const minUtil = un ? 0 : Number(d.params.cobertura_dia_util) || 0, minFds = un ? 0 : Number(d.params.cobertura_fim_semana) || 0;
  const cobertura = dias.map((dd) => {
    const doDia = d.escalas.filter((e) => e.data === dd.iso);
    const pres = new Set(doDia.filter((e) => D.presentes.includes(e.turno)).map((e) => e.profissional_id)).size;
    const min = dd.dow % 6 === 0 || feriado[dd.iso] ? minFds : minUtil;
    return { pres, min, tem: doDia.length > 0, ok: !doDia.length || !min || pres >= min };
  });
  const classeDia = (x) => `${x.dow % 6 === 0 || feriado[x.iso] ? 'fds' : ''} ${x.iso === hojeISO() ? 'hoje' : ''}`;
  c.innerHTML = `${topoDisp('Escala diária e recesso de cada profissional', `${podeLancar ? '<button data-lancar>+ Lançar escala</button>' : ''}<button class="sec" data-csv>Exportar CSV</button><button class="sec" data-imprimir>Imprimir</button>`)}
  <div class="cartao aa-barra-filtros ag-filtros">${ehGlobal() ? selUnidade(un) : ''}
    <div class="ag-nav"><button class="sec" data-mes="${mesDesloc(-1)}" aria-label="Mês anterior">‹</button><b>${esc(nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1))}</b><button class="sec" data-mes="${mesDesloc(1)}" aria-label="Próximo mês">›</button>
      ${mes !== hojeISO().slice(0, 7) ? `<button class="sec peq" data-mes="${hojeISO().slice(0, 7)}">Hoje</button>` : ''}</div></div>
  <div class="tabela-wrap"><table class="escala"><thead><tr><th class="nome">Profissional</th>${dias.map((x) => `<th class="${classeDia(x)}" title="${esc(feriado[x.iso] || '')}">${x.n}<br>${feriado[x.iso] ? '★' : 'DSTQQSS'[x.dow]}</th>`).join('')}</tr></thead>
  <tbody>${d.profissionais.map((p) => `<tr><td class="nome">${esc(p.nome)}<div class="sub" style="margin:0">${esc(p.cargo || p.categoria || '')}</div></td>${dias.map((x) => {
    const aus = ausente(p.id, x.iso);
    if (aus) return `<td class="aus" title="${esc(ROTULOS.tipoFerias[aus.tipo])} (registrado em Férias)">F</td>`;
    const es = mapa[p.id + '|' + x.iso] || [];
    return `<td class="${x.dow % 6 === 0 || feriado[x.iso] ? 'fds' : ''}">${es.map((e) => `<span class="t ${e.turno}" data-esc="${e.id}" title="${esc(turnoNome(e.turno))}${e.hora_inicio ? ' ' + esc(e.hora_inicio) + '–' + esc(e.hora_fim || '') : ''}${e.local ? ' · ' + esc(e.local) : ''}">${e.turno}</span>`).join('')}</td>`;
  }).join('')}</tr>`).join('') || `<tr><td class="vazio" colspan="${nDias + 1}">${un || !ehGlobal() ? 'Nenhum profissional cadastrado nesta unidade.' : 'Selecione uma unidade.'}</td></tr>`}
  <tr><td class="nome"><b>Presentes (T + P)</b></td>${cobertura.map((t) => `<td class="${t.ok ? '' : 'falta'}"><b>${t.tem ? t.pres : ''}</b></td>`).join('')}</tr>
  ${minUtil || minFds ? `<tr><td class="nome">Cobertura mínima</td>${cobertura.map((t) => `<td class="sub">${t.tem ? t.min : ''}</td>`).join('')}</tr>
  <tr><td class="nome">Situação</td>${cobertura.map((t) => `<td>${t.tem ? (t.ok ? '<span class="ok">OK</span>' : '<b class="erro">!</b>') : ''}</td>`).join('')}</tr>` : ''}</tbody></table></div>
  <div class="legenda">${Object.entries(S.turnos).map(([k, v]) => `<span><span class="escala"><span class="t ${k}">${k}</span></span> ${esc(v[0])}</span>`).join('')}<span><b style="color:var(--amarelo)">F</b> (fundo amarelo) Férias aprovadas no sistema</span><span>★ Feriado</span>
  ${minUtil || minFds ? `<span>Cobertura mínima: ${minUtil} em dia útil, ${minFds} em fim de semana/feriado (em vermelho = abaixo do mínimo)</span>` : ''}</div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.mes })));
  $('[data-imprimir]', c).onclick = () => print();
  $('[data-csv]', c).onclick = () => baixarCSV('escalas-' + mes, d.escalas, [['data', 'Data'], ['profissional_nome', 'Profissional'],
    ['categoria', 'Categoria'], ['turno', 'Letra'], [(e) => turnoNome(e.turno), 'Significado'], ['hora_inicio', 'Início'], ['hora_fim', 'Fim'], ['local', 'Local'], ['observacao', 'Observação']]);
  const bl = $('[data-lancar]', c);
  if (bl) bl.onclick = tentar(async () => {
    if (!d.profissionais.length) throw new Error(ehGlobal() && !un ? 'Selecione uma unidade' : 'Cadastre profissionais nesta unidade primeiro');
    const r = await formulario('Lançar escala', [
      { nome: 'profissional_id', rotulo: 'Profissional', tipo: 'select', obrigatorio: true, largo: true, opcoes: d.profissionais.map((p) => ({ value: p.id, label: p.nome })) },
      { nome: 'turno', rotulo: 'Letra da escala', tipo: 'select', obrigatorio: true, vazio: false, opcoes: Object.entries(S.turnos).map(([k, v]) => ({ value: k, label: `${k} — ${v[0]}` })) },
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
      <div><dt>Data</dt><dd>${dataBR(e.data)}</dd></div><div><dt>Escala</dt><dd>${esc(e.turno)} — ${esc(turnoNome(e.turno))}</dd></div>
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
  const { status: fSt, ...semSt } = filtros();
  const todas = await D.ferias(semSt);
  const lista = todas.filter((f) => !fSt || f.status === fSt);
  const anoH = Number(hojeISO().slice(0, 4)), anos = [anoH + 1, anoH, anoH - 1, anoH - 2];
  const CORF = { solicitada: '#7b61c9', aprovada: '#00a383', reprovada: '#dc3c3d', cancelada: '#8a96a8' };
  c.innerHTML = `${topoDisp(ehGestor() ? 'Férias, licenças e afastamentos: pedidos, aprovações e registros' : 'Solicite e acompanhe suas férias',
    `<button data-nova>+ ${ehGestor() ? 'Registrar' : 'Solicitar'} férias/afastamento</button><button class="sec" data-csv>Exportar CSV</button>`)}
  <div class="cartao aa-barra-filtros">${ehGlobal() ? selUnidade(q.get('unidade_id')) : ''}
    <select data-filtro="ano" aria-label="Ano"><option value="">Todos os anos</option>${anos.map((a) => `<option ${q.get('ano') === String(a) ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
  <div class="pd-cards">${Object.entries(ROTULOS.ferias).map(([k, v]) => { const n = todas.filter((f) => f.status === k).length;
    return `<button class="cartao aa-at ${fSt === k ? 'sel' : ''}" data-st="${k}" style="--c:${CORF[k] || '#1a56b8'}"><b>${n}</b><span>${esc(k === 'solicitada' ? 'aguardando aprovação' : v.toLowerCase() + (n === 1 ? '' : 's'))}</span></button>`; }).join('')}</div>
  <div class="cartao aa-lista"><div class="aa-cab"><h2>${lista.length} ${lista.length === 1 ? 'registro' : 'registros'}</h2>
    ${fSt ? `<button class="chip-filtro" data-tira="status">${esc(ROTULOS.ferias[fSt] || fSt)} <span aria-hidden="true">✕</span></button>` : ''}</div>
  <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Profissional</th>${ehGestor() ? '<th>Unidade</th>' : ''}<th>Tipo</th><th>Período</th><th>Dias</th><th>Situação</th><th>Observações</th><th></th></tr></thead>
  <tbody>${lista.map((f) => `<tr><td>${esc(f.profissional_nome)}</td>${ehGestor() ? `<td>${esc(f.unidade_sigla || f.unidade_nome)}</td>` : ''}
    <td>${ROTULOS.tipoFerias[f.tipo] || esc(f.tipo)}</td><td>${dataBR(f.data_inicio)} a ${dataBR(f.data_fim)}${f.periodo_aquisitivo ? `<div class="sub" style="margin:0">Aquisitivo: ${esc(f.periodo_aquisitivo)}</div>` : ''}</td>
    <td>${f.dias}</td><td>${etq(f.status, ROTULOS.ferias[f.status])}${f.decidido_por_nome ? `<div class="sub" style="margin:0">${esc(f.decidido_por_nome)}</div>` : ''}</td>
    <td>${f.substituto ? `<div><i>Substituto:</i> ${esc(f.substituto)}</div>` : ''}${esc(f.observacao || '')}${f.parecer ? `<div><i>Parecer:</i> ${esc(f.parecer)}</div>` : ''}
      ${f.quinzenas_afetadas ? `<div class="sub" style="margin:0">${f.quinzenas_afetadas} quinzena(s) de sobreaviso afetada(s)</div>` : ''}
      ${f.status !== 'reprovada' && f.status !== 'cancelada' && f.sobreaviso_conflitante ? `<div class="erro">⚠ Escalado(a) no sobreaviso: ${esc(f.sobreaviso_conflitante)}</div>` : ''}
      ${f.escalas_conflitantes && f.status !== 'reprovada' && f.status !== 'cancelada' ? `<div class="erro">⚠ ${f.escalas_conflitantes} dia(s) de escala lançado(s) no período</div>` : ''}</td>
    <td>${f.status === 'solicitada' && ehGestor() && f.profissional_id !== S.me.profissional_id ? `<div class="acoes"><button class="verde peq" data-dec="aprovada" data-id="${f.id}">Aprovar</button><button class="perigo peq" data-dec="reprovada" data-id="${f.id}">Reprovar</button></div>` : ''}
      ${f.status === 'aprovada' && ehGestor() ? `<button class="sec peq" data-dec="cancelada" data-id="${f.id}">Cancelar</button>` : ''}
      ${f.status === 'solicitada' && f.solicitado_por === S.me.id ? `<button class="sec peq" data-canc="${f.id}">Desistir</button>` : ''}</td></tr>`).join('')
    || '<tr><td colspan="8" class="vazio">Nenhum registro.</td></tr>'}</tbody></table></div></div>`;
  ligarFiltros(c);
  $$('[data-st]', c).forEach((b) => (b.onclick = () => setQs({ status: fSt === b.dataset.st ? '' : b.dataset.st })));
  $$('[data-tira]', c).forEach((b) => (b.onclick = () => setQs({ [b.dataset.tira]: '' })));
  $('[data-csv]', c).onclick = () => baixarCSV('ferias', lista, [['profissional_nome', 'Profissional'], ['unidade_nome', 'Unidade'],
    [(f) => ROTULOS.tipoFerias[f.tipo], 'Tipo'], ['periodo_aquisitivo', 'Período aquisitivo'], ['data_inicio', 'Início'], ['data_fim', 'Fim'],
    ['dias', 'Dias'], ['quinzenas_afetadas', 'Quinzenas afetadas'], ['substituto', 'Substituto'], [(f) => ROTULOS.ferias[f.status], 'Situação'], ['decidido_por_nome', 'Decidido por'], ['parecer', 'Parecer'], ['observacao', 'Observação']]);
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
      { nome: 'substituto', rotulo: 'Substituto(a) no período', largo: true },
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
  { nome: 'nome', rotulo: 'Nome do profissional', obrigatorio: true, largo: true, ajuda: 'Para vaga em aberto, escreva "VAGA EM ABERTO" e escolha a situação "Vaga em aberto"' },
  { nome: 'telefone', rotulo: 'Contato telefônico' },
  { nome: 'email', rotulo: 'E-mail', tipo: 'email' }, { nome: 'data_admissao', rotulo: 'Data de admissão', tipo: 'date' },
  { nome: 'vinculo', rotulo: 'Vínculo', tipo: 'select', opcoes: optsLista(LISTAS.vinculo) },
  { nome: 'nucleo', rotulo: 'Núcleo / eixo', tipo: 'select', opcoes: optsLista(LISTAS.nucleo) },
  ...(S.me.perfil !== 'coordenador' ? [{ nome: 'unidade_id', rotulo: 'Lotação no sistema (núcleo ou base regional)', tipo: 'select', obrigatorio: true, opcoes: optUnidades(), ajuda: 'Para quem trabalha numa base, escolha a base regional' }] : []),
  { nome: 'chefia_imediata', rotulo: 'Chefia imediata' },
  { nome: 'cargo', rotulo: 'Função desempenhada', tipo: 'lista', sugestoes: LISTAS.funcaoBase },
  { nome: 'carga_horaria', rotulo: 'Carga horária (h/semana)', tipo: 'select', opcoes: optsLista(LISTAS.carga) },
  { nome: 'situacao', rotulo: 'Situação funcional', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.situacao) },
  { nome: 'formato_trabalho', rotulo: 'Formato de trabalho', tipo: 'select', opcoes: optsLista(LISTAS.formato) },
  { nome: 'local_trabalho', rotulo: 'Local de trabalho', ajuda: 'Ex.: BRASÍLIA/DF' },
  { nome: 'matricula', rotulo: 'Matrícula / SIAPE' },
  { nome: 'categoria', rotulo: 'Categoria profissional', ajuda: 'Médico(a), enfermeiro(a), administrativo…' },
  { nome: 'registro_conselho', rotulo: 'Registro no conselho (CRM, COREN…)' },
  { nome: 'data_nascimento', rotulo: 'Data de nascimento', tipo: 'date' },
  { nome: 'contato_emergencia', rotulo: 'Contato de emergência', largo: true },
  { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
];
// ---------- Equipe: cadastro e visão gerencial numa tela só ----------
// sigla do núcleo pelo nome cadastrado nas unidades ("Núcleo de Missões e Operações" → "NMO")
const siglaNucleo = (n) => { if (!n) return ''; const u = S.unidades.find((x) => norm(x.nome) === norm(n)); return u?.sigla || nomeNucleo(n); };
// "PRESENCIAL" → "Presencial"; "BRASÍLIA/DF" → "Brasília/DF" (siglas de UF ficam)
const capTexto = (t) => String(t || '').split('/').map((x, i, l) => (i > 0 && i === l.length - 1 && x.length <= 3) || x !== x.toUpperCase() ? x
  : x.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (w) => w.toLowerCase())).join('/');
async function editarQuadro(nucleos, qp) {
  const campos = nucleos.flatMap((n, i) => [
    { nome: 'p' + i, rotulo: `${n} — proposta`, tipo: 'number', extra: 'min="0"' },
    { nome: 'a' + i, rotulo: 'Aguardando autorização', tipo: 'number', extra: 'min="0"' }]);
  const val = {};
  nucleos.forEach((n, i) => { val['p' + i] = qp[n]?.proposta ?? ''; val['a' + i] = qp[n]?.aguardando ?? ''; });
  const r = await formulario('Quadro proposto por núcleo', campos, val, {
    enviar: (d) => D.salvarQuadro(nucleos.map((n, i) => ({ nucleo: n, proposta: d['p' + i] || 0, aguardando: d['a' + i] || 0 }))
      .filter((x, i) => x.proposta || x.aguardando || qp[nucleos[i]])).then(() => true),
  });
  if (r) { aviso('Quadro atualizado'); navegar(); }
}
// ---------- Equipe ----------
const nucDe = (p) => (p.unidade_tipo === 'base_regional' ? 'Bases Regionais' : p.nucleo || '(sem núcleo)');
const noQuadro = (p) => p.situacao === 'ativo' || p.situacao === 'afastado';
const topoEquipe = (botoes) => `<div class="topo"><div><h1>Equipe</h1><p class="sub">Profissionais da Diretoria da FN-SUS</p></div>${botoes ? `<div class="acoes">${botoes}</div>` : ''}</div>`;
const barraUnidade = (un, extra = '') => `<div class="cartao aa-barra-filtros">${ehGlobal() ? `<select data-filtro="unidade_id" aria-label="Unidade"><option value="">Todas as unidades</option>${
  optUnidades().map((o) => `<option value="${o.value}" ${un === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : ''}${extra}</div>`;
const linhaBarra = (href, rotulo, titulo, n, max, cor, extra = '') => `<a class="uo-linha" href="${href}"><span class="uo-nome" title="${esc(titulo)}">${esc(rotulo)}</span>
  <div class="uo-trilho eq-trilho"><div class="uo-barra" style="width:${(n / max) * 100}%"><span class="seg" style="width:100%;background:${cor}"></span></div>${extra}</div>`;

// Aba 1: visão gerencial (panorama em gráficos)
// formato × local de trabalho: uma barra por local, colorida por formato
function graficoFormatoLocal(atuais, cad) {
  const FCOR = { Presencial: '#1a56b8', Externo: '#00a383' }, FOUT = ['#e3a33b', '#8a96a8'];
  const fmt = (p) => capTexto(p.formato_trabalho) || '(não informado)', loc = (p) => capTexto(p.local_trabalho) || '(não informado)';
  const formatos = contar(atuais, fmt).map(([k]) => k);
  const corF = (k, i) => FCOR[k] || FOUT[i % FOUT.length];
  // clicar no local abre o cadastro daquele local; num pedaço da barra, local + formato; na legenda, só o formato
  const linha = (rot, n, max, segs) => `<a class="uo-linha" href="${esc(cad({ local: rot }))}"><span class="uo-nome" title="${esc(rot)}">${esc(rot)}</span>
    <div class="uo-trilho"><div class="uo-barra" style="width:${(n / max) * 100}%">${segs.filter((x) => x.n).map((x) => `<span class="seg" style="width:${(x.n / n) * 100}%;background:${x.cor}" data-tip="${esc(x.tip)}" data-ir="${esc(cad({ local: rot, formato: x.f }))}"></span>`).join('')}</div></div>
    <span class="uo-total"><b>${n}</b></span></a>`;
  const leg = (itens) => `<p class="sub eq-leg-l">${itens.map(([t, cor, f]) => `<a class="eq-leg-f" href="${esc(cad({ formato: f }))}"><i class="leg-q" style="background:${cor}"></i> ${esc(t)}</a>`).join('')}</p>`;
  const locais = contar(atuais, loc), max = Math.max(1, ...locais.map(([, n]) => n));
  return leg(formatos.map((f, i) => [`${f} ${atuais.filter((p) => fmt(p) === f).length}`, corF(f, i), f]))
    + locais.map(([l, n]) => linha(l, n, max, formatos.map((f, i) => { const k = atuais.filter((p) => loc(p) === l && fmt(p) === f).length;
      return { n: k, f, cor: corF(f, i), tip: `${l} · ${f}: ${k} (clique para ver)` }; }))).join('');
}
async function telaRH(c) {
  if (S.me.perfil === 'profissional') {
    if (!S.me.profissional_id) { c.innerHTML = '<div class="cartao">Seu usuário ainda não está vinculado a um cadastro funcional. Procure a coordenação da sua unidade.</div>'; return; }
    return telaProfissional(c, S.me.profissional_id);
  }
  const q = qs();
  const un = ehGlobal() ? q.get('unidade_id') || '' : '';
  const [todos, quadro] = await Promise.all([D.profissionais({ unidade_id: un }), D.quadro().catch(() => [])]);
  const atuais = todos.filter(noQuadro), vagas = todos.filter((p) => p.situacao === 'vaga');
  const pend = todos.filter((p) => conferencia(p).length).length;
  const cad = (o = {}) => '#/rh/cadastro?' + new URLSearchParams({ ...(un ? { unidade_id: un } : {}), ...o });
  // quadro comparativo do Gabinete: atual × proposta
  const gab = atuais.filter((p) => p.unidade_tipo !== 'base_regional');
  const qp = Object.fromEntries(quadro.map((x) => [x.nucleo, x]));
  const nucleos = [...new Set([...LISTAS.nucleo, ...quadro.map((x) => x.nucleo), ...gab.map((p) => p.nucleo).filter(Boolean)])];
  const comProp = ehGlobal() && !un;
  const linQ = [...new Set([...(comProp ? nucleos : []), ...gab.map(nucDe)])].map((n) => {
    const atual = gab.filter((p) => nucDe(p) === n).length, prop = comProp ? qp[n]?.proposta ?? null : null, ag = comProp ? qp[n]?.aguardando || 0 : 0;
    return { n, atual, prop, ag, def: prop == null ? null : Math.max(0, prop - atual - ag), vari: prop == null ? null : prop - atual };
  }).filter((l) => l.atual || l.prop);
  const tot = linQ.reduce((a, l) => ({ atual: a.atual + l.atual, prop: a.prop + (l.prop || 0), ag: a.ag + l.ag, def: a.def + (l.def || 0) }), { atual: 0, prop: 0, ag: 0, def: 0 });
  const tabQ = linQ.length ? `<div class="cartao"><div class="eq-cab"><h2>Quadro comparativo — situação atual × proposta</h2>${comProp ? '<button class="sec peq" data-quadro>Editar proposta</button>' : ''}</div>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Eixo / núcleo</th><th>Atual</th>${comProp ? '<th>Proposta</th><th>Aguardando autorização GAB/SAES</th><th>Déficit de profissionais</th><th>Variação (proposta − atual)</th>' : ''}</tr></thead>
    <tbody>${linQ.map((l) => `<tr class="clicavel" data-ir="${esc(cad({ nucleo: l.n }))}"><td>${esc(l.n)}</td><td>${l.atual}</td>${comProp ? `<td>${l.prop ?? '—'}</td><td>${l.ag}</td>
      <td>${l.def ? etq('alta', l.def) : l.def ?? '—'}</td><td>${l.vari ?? '—'}</td>` : ''}</tr>`).join('')}
    <tr><td><b>TOTAL</b></td><td><b>${tot.atual}</b></td>${comProp ? `<td><b>${tot.prop}</b></td><td><b>${tot.ag}</b></td><td><b>${tot.def}</b></td><td><b>${tot.prop - tot.atual}</b></td>` : ''}</tr></tbody></table></div>
    <p class="sub" style="margin:10px 0 0">"Atual" é contado automaticamente a partir do cadastro do Gabinete (sem Bases Regionais, vagas em aberto e desligados). Clique numa linha para ver os profissionais.</p></div>` : '';
  // bases regionais × situação funcional
  const bases = S.unidades.filter((u) => u.tipo === 'base_regional').map((u) => ({ u, n: atuais.filter((p) => p.unidade_id === u.id).length, vg: vagas.filter((p) => p.unidade_id === u.id).length }))
    .filter((b) => b.n || b.vg);
  const soma = (f) => bases.reduce((a, b) => a + f(b), 0);
  const tabB = bases.length ? `<div class="cartao"><h2>Quadro por base regional × situação funcional</h2>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Base regional</th><th>Quadro atual</th><th>Vaga em aberto</th><th>Total</th></tr></thead>
    <tbody>${bases.map((b) => `<tr class="clicavel" data-ir="#/rh/cadastro?unidade_id=${b.u.id}"><td>${esc(b.u.nome)} <span class="sub">${esc(b.u.cidade || '')}</span></td><td>${b.n}</td>
      <td>${b.vg ? etq('alta', b.vg) : 0}</td><td>${b.n + b.vg}</td></tr>`).join('')}
    <tr><td><b>TOTAL</b></td><td><b>${soma((b) => b.n)}</b></td><td><b>${soma((b) => b.vg)}</b></td><td><b>${soma((b) => b.n + b.vg)}</b></td></tr></tbody></table></div></div>` : '';
  // por vínculo (barras) e formato de trabalho (rosca)
  const vincs = contar(atuais, (p) => p.vinculo), maxV = Math.max(1, ...vincs.map(([, n]) => n));
  const barrasV = vincs.map(([v, n]) => linhaBarra(cad({ vinculo: v }), v, v, n, maxV, '#1a56b8').replace('<div class="uo-trilho', `<div data-tip="${esc(v)}: ${n} (${pct(n, atuais.length)})" class="uo-trilho`)
    + `<span class="uo-total"><b>${n}</b></span></a>`).join('');
  const FORM_COR = ['#1a56b8', '#00a383', '#e3a33b', '#8a96a8'];
  const formatos = contar(atuais, (p) => capTexto(p.formato_trabalho)).map(([k, n], i) => ({ k, rotulo: k, valor: n, cor: FORM_COR[i % FORM_COR.length] }));
  const fl = graficoFormatoLocal(atuais, cad);
  const graf = atuais.length ? `<div class="pd-painel">
    <div class="cartao aa-pessoas"><h2>Por vínculo</h2><p class="sub">Clique para ver os profissionais.</p>${barrasV}</div>
    <div class="cartao aa-pessoas"><h2>Formato e local de trabalho</h2><p class="sub">Clique num local, numa cor ou na legenda para ver os profissionais.</p>${fl}</div>
  </div>` : '';
  const extra = [pend && [cad({ conferir: '1' }), pend, pend === 1 ? 'cadastro com pendência' : 'cadastros com pendência']].filter(Boolean);
  c.innerHTML = `${topoEquipe('')}
  <div class="cartao pd-total eq-total" style="--c:#1a56b8"><b>${atuais.length}</b><span>no quadro atual</span>
    ${extra.length ? `<div class="eq-extra">${extra.map(([h, n, t]) => `<a href="${h}"><b>${n}</b> ${t}</a>`).join('')}</div>` : ''}</div>
  ${graf}${tabQ}${tabB}
  ${!atuais.length && !vagas.length ? '<div class="cartao vazio">Nenhum profissional cadastrado.</div>' : ''}`;
  ligarFiltros(c);
  G.ligarDicas(c);
  $$('[data-ir]', c).forEach((el) => (el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); location.hash = el.dataset.ir; }));
  const bq = $('[data-quadro]', c);
  if (bq) bq.onclick = tentar(() => editarQuadro(nucleos, qp));
}

// Aba 2: cadastro da equipe (a tabela com todos)
async function telaCadastroEquipe(c) {
  const q = qs();
  const un = ehGlobal() ? q.get('unidade_id') || '' : '';
  const todos = await D.profissionais({ unidade_id: un });
  const bu = norm(q.get('busca'));
  const fSit = q.get('situacao') || '', fNuc = q.get('nucleo') || '', fVin = q.get('vinculo') || '', fConf = q.get('conferir');
  const fFor = q.get('formato') || '', fLoc = q.get('local') || '';
  const SIT = [['', 'Quadro atual', noQuadro], ['ativo', 'Ativos', (p) => p.situacao === 'ativo'], ['afastado', 'Afastados', (p) => p.situacao === 'afastado'], ['vaga', 'Vagas em aberto', (p) => p.situacao === 'vaga'],
    ['desligado', 'Desligados', (p) => p.situacao === 'desligado'], ['todos', 'Todos os registros', () => true]];
  const fs = (SIT.find(([k]) => k === fSit) || SIT[0])[2];
  const lista = todos.filter((p) => fs(p) && (!fFor || (capTexto(p.formato_trabalho) || '(não informado)') === fFor)
    && (!fLoc || (capTexto(p.local_trabalho) || '(não informado)') === fLoc) && (!fNuc || nucDe(p) === fNuc) && (!fVin || (p.vinculo || '(não informado)') === fVin) && (!fConf || conferencia(p).length)
    && (!bu || norm([p.nome, p.cargo, p.nucleo, p.unidade_sigla, p.unidade_nome, p.vinculo, p.local_trabalho].join(' ')).includes(bu)));
  const opc = (nome, rot, vals, atual) => `<select data-filtro="${nome}" aria-label="${rot}"><option value="">${rot}</option>${
    vals.map(([v, t]) => `<option value="${esc(v)}" ${atual === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const nucs = [...new Set(todos.map(nucDe))].sort().map((n) => [n, siglaNucleo(n) === n ? n : `${siglaNucleo(n)} · ${n}`]);
  const vins = [...new Set(todos.map((p) => p.vinculo || '(não informado)'))].sort().map((v) => [v, v]);
  c.innerHTML = `${topoEquipe('<button data-novo>+ Novo profissional</button><button class="sec" data-csv>Exportar CSV</button>')}
  ${barraUnidade(un, `<input type="search" data-busca value="${esc(q.get('busca') || '')}" placeholder="Buscar nome, função, núcleo ou local…" aria-label="Buscar">
    <select data-filtro="situacao" aria-label="Situação">${SIT.map(([k, t]) => `<option value="${k}" ${fSit === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    ${opc('nucleo', 'Todos os núcleos', nucs, fNuc)}${opc('vinculo', 'Todos os vínculos', vins, fVin)}
    <label class="eq-check"><input type="checkbox" data-filtro="conferir" ${fConf ? 'checked' : ''}> Só com pendência</label>`).replace('class="cartao aa-barra-filtros"', 'class="cartao aa-barra-filtros eq-filtros"')}
  <div class="cartao aa-lista">
    <div class="aa-cab"><h2>Recursos humanos <span class="eq-n">${lista.length}</span></h2>
      ${[fFor && ['formato', `Formato: ${fFor}`], fLoc && ['local', `Local: ${fLoc}`]].filter(Boolean).map(([k, t]) => `<button class="chip-filtro" data-tira="${k}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join('')}</div>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Nome</th><th>Lotação</th><th>Vínculo</th><th>Situação</th><th>Cadastro</th></tr></thead>
    <tbody>${lista.map((p) => { const cf = conferencia(p);
      return `<tr class="clicavel" data-id="${p.id}"><td><b>${esc(p.nome)}</b><div class="sub" style="margin:0">${esc(p.cargo || '—')}</div></td>
      <td>${esc(p.unidade_tipo === 'base_regional' ? (p.unidade_nome || '') : siglaNucleo(p.nucleo || p.unidade_sigla || ''))}<div class="sub" style="margin:0">${esc([p.formato_trabalho, p.local_trabalho].filter(Boolean).map(capTexto).join(' · '))}</div></td>
      <td>${esc(p.vinculo || '—')}<div class="sub" style="margin:0">${esc(tempoCasa(p.data_admissao))}</div></td>
      <td>${p.situacao === 'ativo' ? '<span class="sub">Ativo</span>' : etq(p.situacao, ROTULOS.situacao[p.situacao] || p.situacao)}</td>
      <td>${cf.length ? `<span class="etq alta" title="${esc(cf.join('; '))}">${cf.length} ${cf.length === 1 ? 'pendência' : 'pendências'}</span>` : '<span class="sub">Completo</span>'}</td></tr>`; }).join('')
      || '<tr><td colspan="5" class="vazio">Nenhum registro com esses filtros.</td></tr>'}</tbody></table></div>
  </div>`;
  ligarFiltros(c);
  const bx = $('[data-busca]', c);
  let tm;
  bx.oninput = () => { clearTimeout(tm); tm = setTimeout(() => setQs({ busca: bx.value.trim() }), 500); };
  if (q.get('busca')) { bx.focus(); bx.setSelectionRange(bx.value.length, bx.value.length); }
  $$('[data-tira]', c).forEach((b) => (b.onclick = () => setQs({ [b.dataset.tira]: '' })));
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/rh/' + tr.dataset.id)));
  $('[data-csv]', c).onclick = () => baixarCSV('equipe', lista, [['nome', 'Nome do profissional'], ['telefone', 'Contato telefônico'],
    ['email', 'E-mail'], ['data_admissao', 'Data de admissão'], ['vinculo', 'Vínculo'], ['nucleo', 'Núcleo / eixo'], ['chefia_imediata', 'Chefia imediata'],
    [(p) => (p.unidade_tipo === 'base_regional' ? p.unidade_nome : ''), 'Base regional'], ['cargo', 'Função desempenhada'],
    [(p) => (p.carga_horaria ? p.carga_horaria + 'H' : ''), 'Carga horária'], [(p) => ROTULOS.situacao[p.situacao], 'Situação funcional'],
    ['formato_trabalho', 'Formato de trabalho'], ['local_trabalho', 'Local de trabalho'], [(p) => tempoCasa(p.data_admissao), 'Tempo de casa'],
    [(p) => conferencia(p).join('; ') || 'OK', 'Conferência'], ['unidade_nome', 'Lotação no sistema']]);
  $('[data-novo]', c).onclick = tentar(async () => {
    const r = await formulario('Novo profissional', CAMPOS_PROF(), { unidade_id: un || S.me.unidade_id, situacao: 'ativo' }, { enviar: (d) => D.criarProfissional(d) });
    if (r) { aviso('Profissional cadastrado'); location.hash = '#/rh/' + r.id; }
  });
}
async function telaProfissional(c, id) {
  const p = await D.profissional(id);
  const item = (rot, v) => `<div><dt>${rot}</dt><dd>${v || '—'}</dd></div>`;
  c.innerHTML = `${ehGestor() ? '<p><a href="#/rh/cadastro">← Cadastro da equipe</a></p>' : ''}
  <div class="topo"><div><h1>${esc(p.nome)}</h1><p class="sub">${esc(p.cargo || p.categoria || '')} · ${esc(p.unidade_nome || '')}</p></div>
    <div class="acoes">${ehGestor() ? '<button class="sec" data-editar>Editar dados</button>' : ''}${ehGestor() ? '<button data-acesso>Liberar acesso ao sistema</button>' : ''}${S.me.perfil === 'admin' ? '<button class="perigo" data-excluir>Excluir</button>' : ''}</div></div>
  ${conferencia(p).length ? `<div class="destaque"><b>Conferência do cadastro:</b> ${esc(conferencia(p).join('; '))}</div>` : ''}
  <div class="cartao"><h2>Dados funcionais</h2><dl class="dados">
    ${item('Situação funcional', etq(p.situacao, ROTULOS.situacao[p.situacao] || p.situacao))}${item('Núcleo / eixo', esc(p.nucleo))}${item('Lotação no sistema', esc(p.unidade_nome))}
    ${item('Função desempenhada', esc(p.cargo))}${item('Chefia imediata', esc(p.chefia_imediata))}${item('Vínculo', esc(p.vinculo))}
    ${item('Carga horária', p.carga_horaria ? p.carga_horaria + 'H' : '')}${item('Formato de trabalho', esc(p.formato_trabalho))}${item('Local de trabalho', esc(p.local_trabalho))}
    ${item('Data de admissão', dataBR(p.data_admissao))}${item('Tempo de casa', esc(tempoCasa(p.data_admissao)))}${item('Matrícula', esc(p.matricula))}
    ${item('Categoria', esc(p.categoria))}${item('Registro no conselho', esc(p.registro_conselho))}
  </dl></div>
  <div class="cartao"><h2>Dados pessoais e contato</h2><dl class="dados">
    ${item('Nascimento', dataBR(p.data_nascimento))}${item('E-mail', esc(p.email))}${item('Contato telefônico', esc(p.telefone))}
    ${item('Contato de emergência', esc(p.contato_emergencia))}
  </dl>${p.observacoes ? `<p style="white-space:pre-wrap">${esc(p.observacoes)}</p>` : ''}</div>
`;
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
    location.hash = '#/rh/cadastro';
  });
}

// ---------- usuários ----------
function perfisPermitidos() {
  if (S.me.perfil === 'admin') return ['admin', 'leitor', 'op_editor', 'op_leitor', 'diretor', 'coordenador', 'profissional'];
  if (S.me.perfil === 'diretor') return ['diretor', 'coordenador', 'profissional'];
  return ['profissional'];
}
async function camposUsuario(novo) {
  const profs = await D.profissionais();
  return [
    ...(novo ? [{ nome: 'email', rotulo: 'Login (e-mail institucional)', tipo: 'login', obrigatorio: true, largo: true, ajuda: 'Digite só a parte antes do @. Se a pessoa for de outro órgão, digite o e-mail inteiro.' }] : []),
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
    { nome: 'perfil', rotulo: 'Nível de acesso', tipo: 'select', obrigatorio: true, vazio: false, largo: true, ajuda: 'Administrador: vê e edita tudo. Consulta geral: vê tudo, sem editar. Operações: edição ou consulta só das missões liberadas na aba Conexão REDCap de cada missão. Diretor(a): todas as unidades. Coordenador(a): a própria unidade. Profissional: suas atividades, escalas e férias.', opcoes: perfisPermitidos().map((p) => ({ value: p, label: ROTULOS.perfil[p] })) },
    ...(S.me.perfil !== 'coordenador' ? [{ nome: 'unidade_id', rotulo: 'Unidade', tipo: 'select', opcoes: optUnidades() }] : []),
    { nome: 'profissional_id', rotulo: 'Vincular ao cadastro de RH', tipo: 'select', vazio: 'Sem vínculo', opcoes: profs.map((p) => ({ value: p.id, label: p.nome })) },
    ...(!novo ? [{ nome: 'ativo', rotulo: 'Situação do acesso', tipo: 'select', vazio: false, opcoes: [{ value: 1, label: 'Ativo' }, { value: 0, label: 'Bloqueado' }] }] : []),
  ];
}
const confirmaLogin = (v) => { const e = emailDoLogin(v); if (!ehInstitucional(e) && !confirm(`${e} não é um e-mail institucional (.gov.br). Usar assim mesmo?`)) throw new Error('Digite o e-mail institucional.'); return e; };
const loginHTML = (e) => `<b>${esc(loginDoEmail(e))}</b>${ehInstitucional(e) ? '' : ' ' + etq('afastado', 'E-mail pessoal')}`;
const enderecoSite = () => location.origin + location.pathname;
function mostrarConvite(c) {
  janela(`<h2>Acesso liberado</h2><p>Envie à pessoa as instruções abaixo (pelo e-mail institucional ou por outro canal de trabalho):</p>
    <div class="destaque">1. Acesse <b>${esc(enderecoSite())}</b><br>2. Clique em <b>"Primeiro acesso? Crie sua senha"</b><br>
    3. Seu login: <b>${esc(loginDoEmail(c.email))}</b><br>4. Código do convite: <b style="font-family:monospace;font-size:1.15rem;letter-spacing:.15em">${esc(c.codigo || '—')}</b></div>
    <p class="sub">Sem o código ninguém consegue criar a conta, mesmo sabendo o login. O código vale até ${dataHoraBR(c.validade)}; depois disso use "Novo código".</p>`);
}
function mostrarSenha(u, senha) {
  janela(`<h2>Senha provisória gerada</h2><p>Repasse ao usuário por canal seguro. Ele deverá trocá-la ao entrar.</p>
    <div class="destaque">Endereço: <b>${esc(enderecoSite())}</b><br>Login: <b>${esc(loginDoEmail(u.email))}</b><br>
    Senha provisória: <b style="font-family:monospace;font-size:1.1rem">${esc(senha)}</b></div>`);
}
async function criarUsuario(valores = {}) {
  valores = { perfil: 'profissional', ...valores };
  if (S.me.perfil === 'coordenador') valores.unidade_id = S.me.unidade_id;
  const r = await formulario('Liberar acesso', await camposUsuario(true), valores, { botao: 'Liberar acesso', enviar: async (d) => D.convidar({ ...d, email: confirmaLogin(d.email) }) });
  if (r) { S.usuarios = null; mostrarConvite(r); if (location.hash.startsWith('#/usuarios')) navegar(); }
}
async function telaUsuarios(c) {
  const [lista, convites] = await Promise.all([D.usuarios(), D.convites()]);
  c.innerHTML = `<div class="topo topo-op"><div><h1>Usuários e acessos</h1><p class="sub">Libere acessos e troque o login de quem usa e-mail pessoal.</p></div>
    <div class="acoes"><button data-novo>+ Liberar acesso</button></div></div>
  ${convites.length ? `<div class="cartao"><h2>Convites pendentes (a pessoa ainda não criou a senha)</h2><div class="tabela-wrap"><table>
    <thead><tr><th>Login</th><th>Nome</th><th>Nível</th><th>Unidade</th><th>Código vale até</th><th></th></tr></thead>
    <tbody>${convites.map((v) => `<tr><td>${loginHTML(v.email)}</td><td>${esc(v.nome)}</td><td>${esc(ROTULOS.perfil[v.perfil])}</td>
      <td>${esc((S.unidades.find((x) => x.id === v.unidade_id) || {}).nome || '—')}</td><td>${new Date(v.validade) < new Date() ? etq('desligado', 'Vencido') : dataHoraBR(v.validade)}</td>
      <td><div class="acoes"><button class="sec peq" data-instr="${esc(v.email)}">Instruções</button><button class="sec peq" data-renovar="${esc(v.email)}">Novo código</button><button class="sec peq" data-cancelar-conv="${esc(v.email)}">Cancelar</button></div></td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="tabela-wrap"><table><thead><tr><th>Nome</th><th>Login</th><th>Nível</th><th>Unidade</th><th>Último acesso</th><th>Situação</th><th></th></tr></thead>
  <tbody>${lista.map((u) => `<tr><td>${esc(u.nome)}</td><td>${loginHTML(u.email)}</td><td>${esc(ROTULOS.perfil[u.perfil])}</td><td>${esc(u.unidade_nome || '—')}</td>
    <td>${dataHoraBR(u.ultimo_acesso)}</td><td>${u.ativo ? etq('ativo', 'Ativo') : etq('desligado', 'Bloqueado')}${u.trocar_senha ? ' ' + etq('afastado', 'Senha provisória') : ''}</td>
    <td><div class="acoes">${S.me.perfil === 'admin' ? `<button class="sec peq" data-login="${u.id}">Trocar login</button>` : ''}${perfisPermitidos().includes(u.perfil) && u.id !== S.me.id && (S.me.perfil !== 'coordenador' || u.unidade_id === S.me.unidade_id) ? `<button class="sec peq" data-editar="${u.id}">Editar</button><button class="sec peq" data-senha="${u.id}">Senha provisória</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;
  $('[data-novo]', c).onclick = tentar(() => criarUsuario());
  $$('[data-instr]', c).forEach((b) => (b.onclick = () => mostrarConvite(convites.find((v) => v.email === b.dataset.instr))));
  $$('[data-renovar]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm(`Gerar novo código para ${b.dataset.renovar}? O código anterior deixará de funcionar.`)) return;
    await D.renovarConvite(b.dataset.renovar);
    const nov = (await D.convites()).find((v) => v.email === b.dataset.renovar);
    mostrarConvite(nov);
    navegar();
  })));
  $$('[data-cancelar-conv]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm(`Cancelar o convite de ${b.dataset.cancelarConv}?`)) return;
    await D.cancelarConvite(b.dataset.cancelarConv);
    navegar();
  })));
  $$('[data-editar]', c).forEach((b) => (b.onclick = tentar(async () => {
    const u = lista.find((x) => x.id === b.dataset.editar);
    const r = await formulario('Editar usuário: ' + u.nome, await camposUsuario(false), { ...u, ativo: u.ativo ? 1 : 0 }, {
      enviar: (d) => D.editarUsuario(u.id, { ...d, unidade_id: S.me.perfil === 'coordenador' ? S.me.unidade_id : d.unidade_id }).then(() => true),
    });
    if (r) { S.usuarios = null; aviso('Usuário atualizado'); navegar(); }
  })));
  $$('[data-login]', c).forEach((b) => (b.onclick = tentar(async () => {
    const u = lista.find((x) => x.id === b.dataset.login);
    const novo = await formulario('Trocar login de ' + u.nome, [{ nome: 'email', rotulo: 'Novo login (e-mail institucional)', tipo: 'login', obrigatorio: true, largo: true, ajuda: 'Digite só a parte antes do @. Se a pessoa for de outro órgão, digite o e-mail inteiro.' }],
      { email: ehInstitucional(u.email) ? u.email : '' }, { intro: `<p class="sub">Login atual: <b>${esc(loginDoEmail(u.email))}</b>. A senha, o histórico e as permissões continuam os mesmos.</p>`, botao: 'Trocar login', enviar: async (d) => D.trocarLogin(u.id, confirmaLogin(d.email)) });
    if (!novo) return;
    S.usuarios = null;
    await navegar();
    janela(`<h2>Login trocado</h2><p>Avise a pessoa. O login antigo deixou de funcionar.</p><div class="destaque">Novo login: <b>${esc(loginDoEmail(novo))}</b><br>Senha: <b>a mesma de antes</b></div>`);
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
  c.innerHTML = `<div class="topo"><div><h1>Núcleos e Bases Regionais</h1><p class="sub">Unidades que acessam o sistema. Edite nomes e siglas conforme a estrutura oficial.</p></div>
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
  await cartaoFeriados(c);
}

// ---------- auditoria ----------
async function telaAuditoria(c) {
  const lista = await D.auditoria();
  c.innerHTML = `<h1>Auditoria</h1><p class="sub">Últimas 300 operações registradas no sistema (acessos, cadastros, alterações e decisões).</p>
  <div class="tabela-wrap"><table><thead><tr><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Registro</th><th>Detalhe</th></tr></thead>
  <tbody>${lista.map((a) => `<tr><td>${dataHoraBR(a.criado_em)}</td><td>${esc(a.usuario_nome || '—')}</td><td>${esc(a.acao)}</td>
    <td>${esc(a.entidade || '')}${a.entidade_id ? ' #' + a.entidade_id : ''}</td><td>${esc(a.detalhe || '')}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- utilitários de nomes e unidades (também usados na importação) ----------
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
// Encontra o profissional pelo nome (aceita nome abreviado, ex.: "Danielle Tebet")
function acharPessoa(nome, lista, unidadeId) {
  const n = norm(nome);
  if (!n) return null;
  const exatos = lista.filter((p) => norm(p.nome) === n);
  if (exatos.length === 1) return exatos[0];
  const tk = n.split(' ').filter((t) => t.length > 1 && !PALAVRAS_VAZIAS.has(t));
  if (!tk.length) return null;
  let cand = lista.filter((p) => { const pt = norm(p.nome).split(' '); return tk.every((t) => pt.includes(t)); });
  if (cand.length > 1 && unidadeId) { const c2 = cand.filter((p) => p.unidade_id === unidadeId); if (c2.length) cand = c2; }
  if (cand.length > 1) cand = cand.filter((p) => p.situacao !== 'desligado' && p.situacao !== 'vaga');
  return cand.length === 1 ? cand[0] : null;
}
const APELIDOS_UNIDADE = { diretoria: 'DIREÇÃO', direcao: 'DIREÇÃO', 'direcao fn sus': 'DIREÇÃO', secretaria: 'SEC', secretariado: 'SEC',
  'assessoria tecnica': 'ASS-TEC', 'assessoria juridica': 'ASS-JUR' };
function acharUnidade(texto) {
  const n = norm(String(texto ?? '').split('/')[0]);
  if (!n) return null;
  const sig = APELIDOS_UNIDADE[n] ? norm(APELIDOS_UNIDADE[n]) : n;
  return S.unidades.find((u) => norm(u.sigla) === sig) || S.unidades.find((u) => norm(u.nome) === n)
    || S.unidades.find((u) => norm(u.nome) === 'base regional ' + n) || null;
}
const contar = (arr, f) => { const m = new Map(); arr.forEach((x) => { const k = f(x) || '(não informado)'; m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
const pct = (n, t) => (t ? (Math.round((n * 1000) / t) / 10).toLocaleString('pt-BR') + '%' : '—');
const kpi = (valor, rotulo, alerta) => `<div class="cartao ${alerta ? 'alerta' : ''}"><div class="valor">${valor}</div><div class="rotulo">${rotulo}</div></div>`;
const podeGerir = (unidadeId) => !soLeitura() && (ehGlobal() || (S.me.perfil === 'coordenador' && S.me.unidade_id === unidadeId));
async function nomesPessoas() {
  if (!S.equipe) S.equipe = await D.equipeVisivel();
  return S.equipe;
}

// ---------- gestão de pessoas (painel do RH) ----------
// ---------- sobreaviso por quinzena ----------
async function telaSobreaviso(c) {
  const q = qs();
  const anos = await D.anosSobreaviso();
  const anoHoje = Number(hojeISO().slice(0, 4));
  const ano = Number(q.get('ano')) || (anos.includes(anoHoje) ? anoHoje : anos.find((a) => a > anoHoje) || anos[0] || anoHoje);
  const { periodos, vagas } = await D.sobreaviso(ano);
  const opAnos = [...new Set([...anos, ano])].sort();
  const proximoSemGerar = !anos.includes(ano + 1) ? ano + 1 : null;
  const gereAlguma = vagas.some((v) => podeGerir(v.unidade_id));
  const topo = `<div class="topo"><div><h1>Disponibilidade</h1><p class="sub">Sobreaviso de ${ano} · Campo (Missão Exploratória), Diretoria e Bases Regionais</p></div>
    <div class="acoes">${periodos.length && gereAlguma ? '<button data-escalar>+ Escalar no sobreaviso</button>' : ''}${ehGlobal() && !periodos.length ? `<button data-gerar="${ano}">Criar as quinzenas de ${ano}</button>` : ''}
    ${ehGlobal() && periodos.length && proximoSemGerar ? `<button class="sec" data-gerar="${proximoSemGerar}">Criar quinzenas de ${proximoSemGerar}</button>` : ''}
    ${periodos.length ? '<button class="sec" data-csv>Exportar CSV (ano)</button><button class="sec" data-imprimir>Imprimir</button>' : ''}</div></div>`;
  const ligarGerar = () => $$('[data-gerar]', c).forEach((b) => (b.onclick = tentar(async () => {
    if (!confirm(`Criar as 25 quinzenas de ${b.dataset.gerar} com as 19 vagas de cada uma?`)) return;
    await D.gerarSobreaviso(b.dataset.gerar);
    aviso('Quinzenas criadas'); setQs({ ano: b.dataset.gerar });
  })));
  if (!periodos.length) {
    c.innerHTML = topo + `<div class="cartao vazio">Nenhuma quinzena cadastrada para ${ano}. ${ehGlobal() ? 'Use o botão acima ou importe a planilha de sobreaviso em "Importar planilhas".' : 'Aguarde a Direção abrir o ano.'}</div>`;
    ligarGerar();
    return;
  }
  const hoje = hojeISO();
  const atual = periodos.find((p) => p.fim >= hoje) || periodos[periodos.length - 1];
  const pid = Number(q.get('periodo')) || atual.id;
  const per = periodos.find((p) => p.id === pid) || atual;
  const doPer = (id) => vagas.filter((v) => v.periodo_id === id);
  const minhas = S.me.profissional_id ? vagas.filter((v) => v.profissional_id === S.me.profissional_id) : [];
  const linhaVaga = (v) => `<tr class="${v.profissional_id && v.profissional_id === S.me.profissional_id ? 'minha' : ''}">
    ${v.grupo === 'base' ? `<td><b>${esc(v.unidade_nome)}</b></td>` : ''}<td>${esc(v.funcao || '—')}</td>
    <td>${v.profissional_id ? `<b>${esc(v.profissional_nome)}</b>` : '<span class="etq alta">VAGA EM ABERTO</span>'}${v.conflito_ferias ? ' <span class="etq atraso" title="Há férias/afastamento no período">Férias no período</span>' : ''}</td>
    <td>${esc(v.profissional_unidade || '')}</td><td>${esc(v.profissional_cargo || '')}</td>
    <td>${v.profissional_id ? etq(v.status === 'realizado' ? 'concluida' : v.status === 'em_andamento' ? 'em_andamento' : 'media', ROTULOS.sobreStatus[v.status]) : ''}</td>
    <td>${esc(v.observacao || '')}</td><td>${podeGerir(v.unidade_id) ? `<button class="sec peq" data-vaga="${v.id}">Editar</button>` : ''}</td></tr>`;
  const grupoHTML = (g) => {
    const l = doPer(per.id).filter((v) => v.grupo === g);
    if (!l.length) return '';
    return `<div class="cartao"><h2>${ROTULOS.grupoSobre[g]} <span class="sub">(${l.filter((v) => v.profissional_id).length} de ${l.length} preenchidas)</span></h2>
      <div class="tabela-wrap"><table><thead><tr>${g === 'base' ? '<th>Base regional</th>' : ''}<th>Função</th><th>Nome completo</th><th>UO</th><th>Cargo / função</th><th>Status</th><th>Observações</th><th></th></tr></thead>
      <tbody>${l.map(linhaVaga).join('')}</tbody></table></div></div>`;
  };
  const dq = doPer(per.id), preench = dq.filter((v) => v.profissional_id).length;
  const CQ = [['quinzena', `vagas na ${esc(per.codigo)}`, '#1a56b8', dq.length], ['', 'preenchidas', '#00a383', preench], ['', 'em aberto', '#f47230', dq.length - preench],
    ['', 'com férias no período', '#dc3c3d', dq.filter((v) => v.conflito_ferias).length]];
  c.innerHTML = topo + `
  <div class="cartao aa-barra-filtros"><select data-filtro="ano" aria-label="Ano">${opAnos.map((a) => `<option ${a === ano ? 'selected' : ''}>${a}</option>`).join('')}</select>
    <select data-filtro="periodo" aria-label="Quinzena">${periodos.map((p) => `<option value="${p.id}" ${p.id === per.id ? 'selected' : ''}>${esc(p.codigo)} — ${dataBR(p.inicio)} a ${dataBR(p.fim)}${p.descricao ? ' (' + esc(p.descricao) + ')' : ''}</option>`).join('')}</select></div>
  <div class="pd-cards">${CQ.map(([, t, cor, n]) => `<div class="cartao aa-at estatico" style="--c:${cor}"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
  ${minhas.length ? `<div class="destaque">Você está escalado(a) no sobreaviso em: <b>${minhas.map((v) => `${esc(v.codigo)} (${dataBR(v.inicio)} a ${dataBR(v.fim)})`).join(', ')}</b></div>` : ''}
  <h2>${esc(per.codigo)} — ${dataBR(per.inicio)} a ${dataBR(per.fim)}${per.descricao ? ' · ' + esc(per.descricao) : ''}</h2>
  ${grupoHTML('campo')}${grupoHTML('diretoria')}${grupoHTML('base')}
  <div class="cartao"><h2>Painel de acompanhamento da escala — ${ano}</h2><div class="tabela-wrap"><table><thead><tr><th>Quinzena</th><th>Início</th><th>Fim</th><th>Vagas previstas</th><th>Preenchidas</th><th>Em aberto</th><th>% preenchimento</th><th>Status</th></tr></thead>
  <tbody>${periodos.map((p) => { const l = doPer(p.id); const pr = l.filter((v) => v.profissional_id).length; const cf = l.filter((v) => v.conflito_ferias).length;
    return `<tr class="clicavel ${p.id === per.id ? 'sel' : ''}" data-per="${p.id}"><td><b>${esc(p.codigo)}</b> ${p.descricao ? `<span class="sub">${esc(p.descricao)}</span>` : ''}</td><td>${dataBR(p.inicio)}</td><td>${dataBR(p.fim)}</td>
      <td>${l.length}</td><td>${pr}</td><td>${l.length - pr}</td><td>${barra(l.length ? Math.round((pr * 100) / l.length) : 0)}</td>
      <td>${l.length && pr === l.length ? etq('concluida', 'COMPLETA') : etq('media', 'PENDENTE')}${cf ? ' ' + etq('atraso', cf + ' com férias') : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  ligarFiltros(c);
  ligarGerar();
  $$('[data-per]', c).forEach((tr) => (tr.onclick = () => { setQs({ periodo: tr.dataset.per }); scrollTo(0, 0); }));
  $('[data-imprimir]', c).onclick = () => print();
  $('[data-csv]', c).onclick = () => baixarCSV('sobreaviso-' + ano, vagas, [['codigo', 'Quinzena'], ['inicio', 'Início'], ['fim', 'Fim'],
    [(v) => ROTULOS.grupoSobre[v.grupo], 'Equipe'], [(v) => (v.grupo === 'base' ? v.unidade_nome : ''), 'Base regional'], ['funcao', 'Função'],
    [(v) => v.profissional_nome || 'VAGA EM ABERTO', 'Nome completo'], ['profissional_unidade', 'UO'], ['profissional_cargo', 'Cargo/função'],
    [(v) => (v.profissional_id ? ROTULOS.sobreStatus[v.status] : ''), 'Status'], [(v) => (v.conflito_ferias ? 'Sim' : ''), 'Férias no período'], ['observacao', 'Observações']]);
  const be = $('[data-escalar]', c);
  if (be) be.onclick = tentar(async () => {
    const minhasV = dq.filter((v) => podeGerir(v.unidade_id));
    const eq = await nomesPessoas();
    const r = await formulario(`Escalar no sobreaviso — ${per.codigo} (${dataBR(per.inicio)} a ${dataBR(per.fim)})`, [
      { nome: 'vaga', rotulo: 'Vaga', tipo: 'select', obrigatorio: true, largo: true, opcoes: minhasV.map((v) => ({ value: v.id,
        label: `${ROTULOS.grupoSobre[v.grupo]}${v.grupo === 'base' ? ' · ' + v.unidade_nome : ''} · ${v.funcao || 'sem função'} — ${v.profissional_nome || 'EM ABERTO'}` })) },
      { nome: 'profissional_id', rotulo: 'Profissional', tipo: 'select', obrigatorio: true, largo: true, opcoes: eq.map((p) => ({ value: p.id, label: p.nome })) },
      { nome: 'status', rotulo: 'Status', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.sobreStatus) },
      { nome: 'observacao', rotulo: 'Observações (acionamentos, trocas…)', tipo: 'textarea', largo: true },
    ], { vaga: (minhasV.find((v) => !v.profissional_id) || minhasV[0] || {}).id || '' }, {
      intro: '<p class="sub">Para outra quinzena, escolha-a antes na barra de filtros. Regras: um nome por função; não escalar a mesma pessoa em duas funções; evitar quem estiver de férias.</p>',
      botao: 'Escalar', enviar: (d) => { const v = minhasV.find((x) => String(x.id) === String(d.vaga));
        return D.editarVaga(v.id, { funcao: v.funcao, profissional_id: d.profissional_id, status: d.status, observacao: d.observacao }).then(() => true); } });
    if (r) { aviso('Escala de sobreaviso atualizada'); navegar(); }
  });
  $$('[data-vaga]', c).forEach((b) => (b.onclick = tentar(async () => {
    const v = vagas.find((x) => String(x.id) === b.dataset.vaga);
    const eq = await nomesPessoas();
    const ops = eq.map((p) => ({ value: p.id, label: p.nome }));
    if (v.profissional_id && !ops.some((o) => o.value === v.profissional_id)) ops.unshift({ value: v.profissional_id, label: v.profissional_nome });
    const r = await formulario(`${v.codigo} — ${ROTULOS.grupoSobre[v.grupo]}${v.grupo === 'base' ? ' · ' + v.unidade_nome : ''}`, [
      { nome: 'funcao', rotulo: 'Função', tipo: 'lista', largo: true, sugestoes: [...new Set(vagas.filter((x) => x.grupo === v.grupo).map((x) => x.funcao).filter(Boolean))] },
      { nome: 'profissional_id', rotulo: 'Nome completo', tipo: 'select', vazio: 'VAGA EM ABERTO', largo: true, opcoes: ops },
      { nome: 'status', rotulo: 'Status', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.sobreStatus) },
      { nome: 'observacao', rotulo: 'Observações (acionamentos, trocas…)', tipo: 'textarea', largo: true },
    ], v, { intro: '<p class="sub">Regras: um nome por função por quinzena; não escalar a mesma pessoa em duas funções; evitar quem estiver de férias no período.</p>',
      enviar: (d) => D.editarVaga(v.id, d).then(() => true) });
    if (r) { aviso('Escala de sobreaviso atualizada'); navegar(); }
  })));
}

// ---------- agenda institucional ----------
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const periodoTexto = (a) => a.periodo || (a.data_inicio ? (a.data_fim && a.data_fim !== a.data_inicio
  ? `${dataBR(a.data_inicio).slice(0, 5)} a ${dataBR(a.data_fim).slice(0, 5)}` : dataBR(a.data_inicio)) : '');
const podeEditarAgenda = (a) => ehGlobal() || (a.unidade_id === S.me.unidade_id && (ehGestor() || a.criado_por === S.me.id));
function camposAgenda() {
  const sn = ['Sim', 'Não'];
  return [
    { nome: 'titulo', rotulo: 'Título / descrição da ação', obrigatorio: true, largo: true },
    { nome: 'status', rotulo: 'Status', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.agendaStatus), valor: 'previsto' },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.agendaTipo), valor: 'missao' },
    { nome: 'data_inicio', rotulo: 'Data de início', tipo: 'date' },
    { nome: 'data_fim', rotulo: 'Data de fim', tipo: 'date', ajuda: 'Em branco se for um dia só' },
    { nome: 'periodo', rotulo: 'Período (texto livre, opcional)', ajuda: 'Ex.: 04/01 a 07/01 — preenchido sozinho pelas datas' },
    { nome: 'local', rotulo: 'Local / UF' },
    { nome: 'unidade_resp', rotulo: 'Unidade responsável', tipo: 'lista', sugestoes: LISTAS.siglasAgenda },
    ...(ehGlobal() ? [{ nome: 'unidade_id', rotulo: 'Unidade no sistema (quem pode editar)', tipo: 'select', obrigatorio: true, opcoes: optUnidades() }] : []),
    { nome: 'responsavel', rotulo: 'Responsável técnico', largo: true },
    { nome: 'tecnicos', rotulo: 'Técnicos envolvidos / nº do processo ou ofício', tipo: 'textarea', largo: true },
    { nome: 'passagens', rotulo: 'Passagens e diárias', tipo: 'lista', sugestoes: sn },
    { nome: 'veiculos', rotulo: 'Veículos', tipo: 'lista', sugestoes: sn },
    { nome: 'uniformes', rotulo: 'Uniformes', tipo: 'lista', sugestoes: sn },
    { nome: 'relatorios', rotulo: 'Relatórios', tipo: 'lista', sugestoes: sn },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
  ];
}
// ---------- Agenda: calendário do mês ----------
const TIPO_AG = { missao: '#dc3c3d', evento: '#2f80e2', curso: '#00a383' };
const corTipoAg = (t) => TIPO_AG[t] || '#8a5cd6';
function detalheAgenda(a) {
  const it = (r, v) => `<div><dt>${r}</dt><dd>${esc(v || '—')}</dd></div>`;
  const caixa = janela(`<h2>${esc(a.codigo)} · ${esc(a.titulo)}</h2><dl class="dados">
    ${it('Status', ROTULOS.agendaStatus[a.status])}${it('Tipo', ROTULOS.agendaTipo[a.tipo])}${it('Período / data', periodoTexto(a))}${it('Local / UF', a.local)}
    ${it('Unidade responsável', a.unidade_resp)}${it('Unidade no sistema', a.unidade_nome)}${it('Responsável técnico', a.responsavel)}${it('Técnicos envolvidos', a.tecnicos)}
    ${it('Passagens e diárias', a.passagens)}${it('Veículos', a.veiculos)}${it('Uniformes', a.uniformes)}${it('Relatórios', a.relatorios)}
    ${it('Observações', a.observacoes)}${it('Última atualização', dataHoraBR(a.atualizado_em))}</dl>
    ${podeEditarAgenda(a) ? `<p class="acoes"><button class="sec" data-ed>Editar</button>${podeGerir(a.unidade_id) ? '<button class="perigo" data-ex>Excluir</button>' : ''}</p>` : ''}`);
  const ed = $('[data-ed]', caixa);
  if (ed) ed.onclick = tentar(async () => {
    const r = await formulario('Editar ação ' + a.codigo, camposAgenda(), a, { enviar: (d) => D.editarAgenda(a.id, d).then(() => true) });
    if (r) { aviso('Alterações salvas'); navegar(); }
  });
  const ex = $('[data-ex]', caixa);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir esta ação da agenda?')) return;
    await D.excluirAgenda(a.id); $('#modal').classList.add('oculto'); aviso('Ação excluída'); navegar();
  });
}
// Link do calendário da Diretoria (Outlook): só endereços https da Microsoft
const linkOutlookOk = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(outlook\.cloud\.microsoft|cloud\.microsoft|outlook\.office\.com|outlook\.office365\.com|outlook\.live\.com|office\.com|sharepoint\.com)$/i.test(x.hostname); } catch (_) { return false; } };
async function telaAgendaMes(c) {
  const q = qs();
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(q.get('mes') || '') ? q.get('mes') : hoje.slice(0, 7);
  const fTipo = q.get('tipo') || '', un = ehGlobal() ? q.get('unidade_id') : '';
  const [ano, m] = mes.split('-').map(Number);
  const ini = mes + '-01', fim = addDias(`${m === 12 ? ano + 1 : ano}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, -1);
  // a grade começa na segunda-feira da 1ª semana e termina no domingo da última
  const dow = (iso) => (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const g0 = addDias(ini, -dow(ini)), g1 = addDias(fim, 6 - dow(fim));
  const anos = [...new Set([g0.slice(0, 4), g1.slice(0, 4), String(ano - 1)])];
  const [listas, params, anivs] = await Promise.all([Promise.all(anos.map((a) => D.agenda({ ano: a, historico: 1, unidade_id: un }))), D.parametros().catch(() => ({})),
    D.aniversarios().catch(() => [])]);
  // aniversários: só dia e mês; quem nasceu em 29/02 aparece em 28/02 nos anos que não são bissextos
  const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  const anivDe = (iso) => { const [a, mm, dd] = iso.split('-').map(Number);
    return anivs.filter((x) => (!un || String(x.unidade_id) === un) && x.mes === mm && (x.dia === dd || (mm === 2 && dd === 28 && x.dia === 29 && !bissexto(a)))); };
  const BOLO = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M12 2c1 1.3 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.7 1.5-3zm-1 6h2v3h5a3 3 0 0 1 3 3v1.2c-.9.5-1.9.5-2.8 0a3.6 3.6 0 0 0-3.5 0 3.6 3.6 0 0 1-3.4 0 3.6 3.6 0 0 0-3.5 0c-.9.5-1.9.5-2.8 0V14a3 3 0 0 1 3-3h3V8zM3 17.4c1.4.6 2.9.5 4.2-.2.4-.2.9-.2 1.3 0 1.6.9 3.5.9 5 0 .4-.2.9-.2 1.3 0 1.3.7 2.8.8 4.2.2V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.6z"/></svg>';
  const vistos = new Set();
  const todas = listas.flat().filter((a) => a.data_inicio && a.status !== 'cancelado' && !vistos.has(a.id) && vistos.add(a.id));
  const fimDe = (a) => (a.data_fim && a.data_fim >= a.data_inicio ? a.data_fim : a.data_inicio);
  const doMesT = todas.filter((a) => a.data_inicio <= fim && fimDe(a) >= ini);
  const doMes = doMesT.filter((a) => !fTipo || a.tipo === fTipo);
  const naGrade = todas.filter((a) => (!fTipo || a.tipo === fTipo) && a.data_inicio <= g1 && fimDe(a) >= g0);
  const navM = (d) => { const x = new Date(Date.UTC(ano, m - 1 + d, 1)); return x.toISOString().slice(0, 7); };
  const nomeMes = `${MESES[m - 1]} de ${ano}`;
  // semanas com as barras em faixas (uma ação de vários dias vira uma barra contínua)
  const MAXF = 3, semanas = [];
  for (let s = g0; s <= g1; s = addDias(s, 7)) {
    const e = addDias(s, 6);
    const segs = naGrade.filter((a) => a.data_inicio <= e && fimDe(a) >= s)
      .map((a) => { const a0 = a.data_inicio < s ? s : a.data_inicio, a1 = fimDe(a) > e ? e : fimDe(a);
        return { a, c0: dow(a0), c1: dow(a1), corta0: a.data_inicio < s, corta1: fimDe(a) > e }; })
      .sort((x, y) => x.c0 - y.c0 || (y.c1 - y.c0) - (x.c1 - x.c0));
    const faixas = [];
    segs.forEach((g) => { let f = faixas.findIndex((ocup) => ocup.every((o) => g.c1 < o.c0 || g.c0 > o.c1)); if (f < 0) { f = faixas.length; faixas.push([]); } faixas[f].push(g); g.f = f; });
    semanas.push({ s, segs });
  }
  const dica = (a) => `${a.titulo} · ${ROTULOS.agendaTipo[a.tipo] || ''} · ${periodoTexto(a)}${a.local ? ' · ' + a.local : ''} · ${ROTULOS.agendaStatus[a.status] || ''}`;
  const grade = semanas.map(({ s, segs }) => {
    const dias = [0, 1, 2, 3, 4, 5, 6].map((i) => { const iso = addDias(s, i), fora = iso.slice(0, 7) !== mes;
      const escondidas = segs.filter((g) => g.f >= MAXF && g.c0 <= i && g.c1 >= i).length;
      return `<div class="ag-dia ${fora ? 'fora' : ''} ${i > 4 ? 'fds' : ''} ${iso === hoje ? 'hoje' : ''}" style="grid-column:${i + 1}">
        <span class="ag-topo"><span class="ag-num">${Number(iso.slice(8))}</span>${(() => { const l = anivDe(iso); return l.length ? `<button class="ag-aniv" data-aniv="${iso}"
          data-tip="${esc('Aniversário: ' + l.map((x) => x.nome).join(', '))}" aria-label="Aniversários do dia">${BOLO}${l.length > 1 ? l.length : ''}</button>` : ''; })()}</span>${escondidas ? `<button class="ag-mais" data-dia="${iso}">+${escondidas} mais</button>` : ''}</div>`; }).join('');
    const barras = segs.filter((g) => g.f < MAXF).map((g) => `<button class="ag-barra st-${g.a.status} ${g.corta0 ? 'corta0' : ''} ${g.corta1 ? 'corta1' : ''}" data-id="${g.a.id}"
      style="grid-column:${g.c0 + 1} / ${g.c1 + 2};grid-row:${g.f + 2};--c:${corTipoAg(g.a.tipo)}" data-tip="${esc(dica(g.a))}">${esc(g.a.titulo)}</button>`).join('');
    return `<div class="ag-semana">${dias}${barras}</div>`;
  }).join('');
  const CARDS = [['', mes === hoje.slice(0, 7) ? 'ações no mês vigente' : `ações em ${MESES[m - 1].toLowerCase()}`, '#1a56b8', doMesT.length], ...Object.entries(ROTULOS.agendaTipo).map(([k, v]) =>
    [k, (doMesT.filter((a) => a.tipo === k).length === 1 ? v : { missao: 'Missões', evento: 'Eventos', curso: 'Cursos' }[k] || v).toLowerCase(), corTipoAg(k), doMesT.filter((a) => a.tipo === k).length])];
  const urlDir = linkOutlookOk(params.agenda_diretoria_url || '') ? params.agenda_diretoria_url : '';
  c.innerHTML = `<div class="topo"><div><h1>Agenda FN-SUS</h1><p class="sub">Missões, eventos e cursos da Força Nacional do SUS</p></div>
    <div class="acoes">${urlDir ? `<a class="botao sec" href="${esc(urlDir)}" target="_blank" rel="noopener noreferrer">Calendário da Diretoria ↗</a>` : ''}<button data-nova>+ Nova ação</button><button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="cartao aa-barra-filtros ag-filtros">
    ${ehGlobal() ? `<select data-filtro="unidade_id" aria-label="Unidade"><option value="">Todas as unidades</option>${optUnidades().map((o) => `<option value="${o.value}" ${un === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : ''}
    <div class="ag-nav"><button class="sec" data-ir="${navM(-1)}" aria-label="Mês anterior">‹</button><b>${nomeMes}</b><button class="sec" data-ir="${navM(1)}" aria-label="Próximo mês">›</button>
      ${mes !== hoje.slice(0, 7) ? `<button class="sec peq" data-ir="${hoje.slice(0, 7)}">Hoje</button>` : ''}</div>
    ${ehGlobal() ? `<button class="sec peq ag-link" data-outlook>${urlDir ? 'Alterar link da Diretoria' : 'Ligar calendário da Diretoria'}</button>` : ''}
  </div>
  <div class="pd-cards">${CARDS.map(([k, t, cor, n]) => `<button class="cartao aa-at ${fTipo === k ? 'sel' : ''}" data-tipo="${k}" style="--c:${cor}"><b>${n}</b><span>${t}</span></button>`).join('')}</div>
  <div class="cartao ag-cal">
    <div class="ag-cab">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => `<span>${d}</span>`).join('')}</div>
    ${grade}
    <p class="sub ag-legenda">Cada barra vai do primeiro ao último dia da ação. Contorno tracejado: data a definir. Clique numa barra para ver os detalhes.${anivs.length ? ' <span class="ag-aniv-leg">' + BOLO + '</span> aniversário da equipe.' : ''}</p>
  </div>
  <div class="cartao aa-lista"><div class="aa-cab"><h2>${doMes.length} ${doMes.length === 1 ? 'ação' : 'ações'} em ${MESES[m - 1].toLowerCase()}</h2></div>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Período</th><th>Ação</th><th>Local</th><th>Situação</th></tr></thead><tbody>
    ${doMes.map((a) => `<tr class="clicavel" data-id="${a.id}"><td>${esc(periodoTexto(a))}</td><td><span class="ag-ponto" style="--c:${corTipoAg(a.tipo)}"></span><b>${esc(a.titulo)}</b>
      <div class="sub" style="margin:0">${[ROTULOS.agendaTipo[a.tipo], a.codigo, a.unidade_resp || a.unidade_sigla].filter(Boolean).map(esc).join(' · ')}</div></td>
      <td>${esc(a.local || '—')}</td><td>${etq('ag-' + a.status, ROTULOS.agendaStatus[a.status] || a.status)}</td></tr>`).join('')
      || '<tr><td colspan="4" class="vazio">Nenhuma ação neste mês.</td></tr>'}</tbody></table></div></div>`;
  ligarFiltros(c);
  G.ligarDicas(c);
  $$('[data-ir]', c).forEach((b) => (b.onclick = () => setQs({ mes: b.dataset.ir })));
  $$('[data-tipo]', c).forEach((b) => (b.onclick = () => setQs({ tipo: fTipo === b.dataset.tipo ? '' : b.dataset.tipo })));
  const porId = (id) => todas.find((a) => String(a.id) === String(id));
  $$('[data-id]', c).forEach((el) => (el.onclick = tentar(async () => detalheAgenda(porId(el.dataset.id)))));
  $$('[data-aniv]', c).forEach((b) => (b.onclick = () => {
    const l = anivDe(b.dataset.aniv);
    janela(`<h2>Aniversário · ${dataBR(b.dataset.aniv).slice(0, 5)}</h2><ul class="ag-dia-lista">${l.map((x) => `<li><span class="ag-aniv-leg">${BOLO}</span> <b>${esc(x.nome)}</b>
      <small>${esc(x.unidade_sigla || '')}</small></li>`).join('')}</ul>`);
  }));
  $$('[data-dia]', c).forEach((b) => (b.onclick = () => {
    const iso = b.dataset.dia, l = naGrade.filter((a) => a.data_inicio <= iso && fimDe(a) >= iso);
    const caixa = janela(`<h2>${dataBR(iso)}</h2><ul class="ag-dia-lista">${l.map((a) => `<li><button class="link" data-id="${a.id}"><span class="ag-ponto" style="--c:${corTipoAg(a.tipo)}"></span>${esc(a.titulo)}</button>
      <small>${esc(ROTULOS.agendaTipo[a.tipo] || '')} · ${esc(periodoTexto(a))}</small></li>`).join('')}</ul>`);
    $$('[data-id]', caixa).forEach((x) => (x.onclick = tentar(async () => detalheAgenda(porId(x.dataset.id)))));
  }));
  $('[data-nova]', c).onclick = tentar(async () => {
    const r = await formulario('Nova ação na agenda', camposAgenda(), { unidade_id: S.me.unidade_id, status: 'previsto', tipo: fTipo || 'missao' }, { enviar: (d) => D.criarAgenda(d) });
    if (r) { aviso(`Registrada com o número ${r.codigo}`); navegar(); }
  });
  $('[data-csv]', c).onclick = () => baixarCSV('agenda-' + mes, doMes, [['codigo', 'Nº/ID'], [(a) => ROTULOS.agendaStatus[a.status], 'Status'], [(a) => ROTULOS.agendaTipo[a.tipo], 'Tipo'],
    ['titulo', 'Título / Descrição da ação'], [periodoTexto, 'Período / Data'], ['data_inicio', 'Início'], ['data_fim', 'Fim'], ['local', 'Local / UF'], ['unidade_resp', 'Unidade responsável'],
    ['responsavel', 'Responsável técnico'], ['tecnicos', 'Técnicos envolvidos'], ['passagens', 'Passagens e diárias'], ['veiculos', 'Veículos'], ['uniformes', 'Uniformes'],
    ['relatorios', 'Relatórios'], ['observacoes', 'Observações'], [(a) => dataHoraBR(a.atualizado_em), 'Última atualização']]);
  const bo = $('[data-outlook]', c);
  if (bo) bo.onclick = tentar(async () => {
    const r = await formulario('Calendário da Diretoria (Outlook)', [
      { nome: 'url', rotulo: 'Endereço do calendário no Outlook', tipo: 'text', largo: true, ajuda: 'Cole o link do calendário compartilhado (começa com https://outlook.cloud.microsoft, https://outlook.office.com ou https://outlook.office365.com). Deixe em branco para tirar o botão.' },
    ], { url: params.agenda_diretoria_url || '' }, { enviar: async (d) => {
      const u = String(d.url || '').trim();
      if (u && !linkOutlookOk(u)) throw new Error('Use um link do Outlook (https://outlook.cloud.microsoft/..., https://outlook.office.com/... ou https://outlook.office365.com/...).');
      await D.salvarParametros({ agenda_diretoria_url: u || null }); return true; } });
    if (r) { aviso('Link salvo'); navegar(); }
  });
}
async function telaAgenda(c) {
  const q = qs();
  const anoHoje = hojeISO().slice(0, 4);
  const ano = q.get('ano') || anoHoje;
  const mes = q.get('mes') || '';
  const f = { ...filtros(), historico: 1 };
  if (mes === 'sem') { delete f.ano; f.sem_data = 1; } else f.ano = ano;
  let lista = await D.agenda(f);
  if (mes && mes !== 'sem') lista = lista.filter((a) => a.data_inicio && Number(a.data_inicio.slice(5, 7)) === Number(mes));
  const st = Object.fromEntries(Object.keys(ROTULOS.agendaStatus).map((k) => [k, lista.filter((a) => a.status === k).length]));
  const anos = []; for (let a = 2025; a <= Number(anoHoje) + 1; a++) anos.push(String(a));
  const sel = (nome, obj, rot) => `<div class="campo"><label>${rot}</label><select data-filtro="${nome}"><option value="">Todos</option>${
    Object.entries(obj).map(([k, v]) => `<option value="${k}" ${q.get(nome) === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`;
  const matriz = mes ? '' : `<div class="cartao"><h2>Painel gerencial — ${ano}</h2><div class="tabela-wrap"><table><thead><tr><th>Mês</th>${
    Object.values(ROTULOS.agendaStatus).map((v) => `<th>${v}</th>`).join('')}${Object.values(ROTULOS.agendaTipo).map((v) => `<th>${v}</th>`).join('')}<th>Total</th></tr></thead><tbody>${
    MESES.map((m, i) => { const l = lista.filter((a) => a.data_inicio && Number(a.data_inicio.slice(5, 7)) === i + 1);
      return `<tr class="clicavel" data-mes="${i + 1}"><td>${m}</td>${Object.keys(ROTULOS.agendaStatus).map((k) => `<td>${l.filter((a) => a.status === k).length || ''}</td>`).join('')}${
        Object.keys(ROTULOS.agendaTipo).map((k) => `<td>${l.filter((a) => a.tipo === k).length || ''}</td>`).join('')}<td><b>${l.length || ''}</b></td></tr>`; }).join('')}
    <tr><td><b>Total</b></td>${Object.keys(ROTULOS.agendaStatus).map((k) => `<td><b>${st[k]}</b></td>`).join('')}${Object.keys(ROTULOS.agendaTipo).map((k) => `<td><b>${lista.filter((a) => a.tipo === k).length}</b></td>`).join('')}<td><b>${lista.length}</b></td></tr>
    </tbody></table></div></div>`;
  c.innerHTML = `<div class="topo"><div><h1>Agenda FN-SUS</h1><p class="sub">Missões, eventos e cursos da Força Nacional do SUS</p></div>
    <div class="acoes"><button data-nova>+ Nova ação</button><button class="sec" data-csv>Exportar CSV</button><button class="sec" data-imprimir>Imprimir</button></div></div>
  <div class="filtros">
    <div class="campo"><label>Ano</label><select data-filtro="ano">${anos.map((a) => `<option ${a === ano ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    <div class="campo"><label>Mês</label><select data-filtro="mes"><option value="">Ano inteiro</option>${MESES.map((m, i) => `<option value="${i + 1}" ${mes === String(i + 1) ? 'selected' : ''}>${m}</option>`).join('')}<option value="sem" ${mes === 'sem' ? 'selected' : ''}>Sem data definida</option></select></div>
    ${sel('status', ROTULOS.agendaStatus, 'Status')}${sel('tipo', ROTULOS.agendaTipo, 'Tipo')}
    <div class="campo"><label>Unidade</label><select data-filtro="unidade_id"><option value="">Todas</option>${optUnidades().map((o) => `<option value="${o.value}" ${q.get('unidade_id') === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>
    <div class="campo"><label>Buscar</label><input data-filtro="busca" value="${esc(q.get('busca') || '')}" placeholder="Título, local, responsável"></div></div>
  <div class="grade kpi">${kpi(lista.length, 'Total de ações')}${kpi(st.realizado, 'Realizadas')}${kpi(st.em_andamento, 'Em andamento')}${kpi(st.previsto, 'Previstas')}
    ${kpi(st.cancelado, 'Canceladas')}${kpi(st.a_definir, 'A definir', st.a_definir)}${kpi(pct(st.realizado, lista.length - st.cancelado), '% realizado')}</div>
  ${matriz}
  <div class="tabela-wrap"><table><thead><tr><th>Nº/ID</th><th>Status</th><th>Tipo</th><th>Título / descrição</th><th>Período</th><th>Local / UF</th><th>Unid. resp.</th><th>Responsável técnico</th><th>Logística</th></tr></thead>
  <tbody>${lista.map((a) => `<tr class="clicavel" data-id="${a.id}"><td>${esc(a.codigo)}${a.historico ? '<div class="sub" style="margin:0">histórico</div>' : ''}</td>
    <td>${etq('ag-' + a.status, ROTULOS.agendaStatus[a.status])}</td><td>${ROTULOS.agendaTipo[a.tipo]}</td><td><b>${esc(a.titulo)}</b></td>
    <td>${esc(periodoTexto(a))}</td><td>${esc(a.local || '')}</td><td>${esc(a.unidade_resp || a.unidade_sigla || '')}</td><td>${esc(a.responsavel || '')}</td>
    <td class="sub">${[['passagens', 'Passagens'], ['veiculos', 'Veículos'], ['uniformes', 'Uniformes'], ['relatorios', 'Relatórios']].filter(([k]) => a[k] && norm(a[k]) !== 'nao').map(([, r]) => r).join(', ')}</td></tr>`).join('')
    || '<tr><td colspan="9" class="vazio">Nenhuma ação encontrada para este filtro.</td></tr>'}</tbody></table></div>`;
  ligarFiltros(c);
  $$('[data-mes]', c).forEach((tr) => (tr.onclick = () => setQs({ mes: tr.dataset.mes })));
  $('[data-imprimir]', c).onclick = () => print();
  $('[data-csv]', c).onclick = () => baixarCSV('agenda', lista, [['codigo', 'Nº/ID'], [(a) => ROTULOS.agendaStatus[a.status], 'Status'], [(a) => ROTULOS.agendaTipo[a.tipo], 'Tipo'],
    ['titulo', 'Título / Descrição da ação'], [periodoTexto, 'Período / Data'], ['data_inicio', 'Início'], ['data_fim', 'Fim'], ['local', 'Local / UF'], ['unidade_resp', 'Unidade responsável'],
    ['responsavel', 'Responsável técnico'], ['tecnicos', 'Técnicos envolvidos'], ['passagens', 'Passagens e diárias'], ['veiculos', 'Veículos'], ['uniformes', 'Uniformes'],
    ['relatorios', 'Relatórios'], ['observacoes', 'Observações'], [(a) => dataHoraBR(a.atualizado_em), 'Última atualização']]);
  $('[data-nova]', c).onclick = tentar(async () => {
    const r = await formulario('Nova ação na agenda', camposAgenda(), { unidade_id: S.me.unidade_id, status: 'previsto', tipo: 'missao' }, { enviar: (d) => D.criarAgenda(d) });
    if (r) { aviso(`Registrada com o número ${r.codigo}`); navegar(); }
  });
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = tentar(async () => detalheAgenda(lista.find((x) => String(x.id) === tr.dataset.id)))));
}

// ---------- pautas da Diretoria ----------
function alertaPauta(p) {
  if (['concluido', 'cancelado'].includes(p.situacao)) return ['ok', 'OK'];
  if (p.atrasada) return ['atraso', 'ATRASADA'];
  if (!p.pontos_focais) return ['alta', 'SEM PONTO FOCAL'];
  if (p.dias_prazo != null && p.dias_prazo <= 7) return ['alta', `Vence em ${p.dias_prazo} dia(s)`];
  if (p.dias_prazo != null && p.dias_prazo <= 30) return ['media', 'Próximos 30 dias'];
  return ['ok', 'OK'];
}
const etqAlerta = (p) => { const [c, t] = alertaPauta(p); return c === 'ok' ? '<span class="ok">OK</span>' : etq(c, t); };
async function camposPauta(p = {}) {
  const eq = await nomesPessoas().catch(() => []);
  const sugest = eq.map((x) => x.nome);
  const gerirTudo = !p.id || p.pode_gerir;
  return [
    ...(gerirTudo && S.me.perfil !== 'profissional' ? [{ nome: 'unidade_id', rotulo: 'Unidade organizacional', tipo: 'select', obrigatorio: true,
      opcoes: ehGlobal() ? optUnidades() : optUnidades().filter((o) => o.value === S.me.unidade_id) }] : []),
    { nome: 'nucleo', rotulo: 'Núcleo', tipo: 'lista', sugestoes: LISTAS.siglasAgenda },
    { nome: 'titulo', rotulo: 'Pauta', obrigatorio: true, largo: true },
    { nome: 'focais', rotulo: 'Ponto(s) focal(is)', tipo: 'pessoas', largo: true, sugestoes: sugest },
    { nome: 'apoios', rotulo: 'Apoio(s)', tipo: 'pessoas', largo: true, sugestoes: sugest },
    { nome: 'situacao', rotulo: 'Situação', tipo: 'select', vazio: false, opcoes: opts(ROTULOS.pautaSituacao), valor: 'em_andamento' },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: opts(ROTULOS.prioridadePauta) },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', largo: true },
  ];
}
const membrosDe = (p, papel) => (p.membros || []).filter((m) => m.papel === papel).map((m) => m.nome);
async function acharIdPessoa() {
  const eq = await nomesPessoas().catch(() => []);
  return (nome) => acharPessoa(nome, eq)?.id || null;
}
async function novaPauta() {
  const r = await formulario('Nova pauta', await camposPauta(), { unidade_id: S.me.unidade_id, situacao: 'em_andamento' }, {
    enviar: async (d) => D.criarPauta(d, await acharIdPessoa()) });
  if (r) { aviso('Pauta registrada'); location.hash = '#/pautas/' + r.id; }
}
// "ASSESSORIA TÉCNICA" → "Assessoria técnica"; siglas (curtas ou com /) ficam como estão
const nomeNucleo = (s) => { s = String(s || '').trim(); return !s ? '' : s.length <= 6 || (!/\s/.test(s) && !['DIRETORIA', 'SECRETARIA', 'GABINETE', 'ASSESSORIA', 'COORDENAÇÃO'].includes(s)) || /[\/\d]/.test(s) || s !== s.toUpperCase() ? s : s[0] + s.slice(1).toLowerCase(); };
// Pautas da Diretoria: agendas permanentes (sem conclusão nem prazo)
async function telaPautas(c) {
  const q = qs();
  const todas = (await D.pautas()).filter((p) => p.situacao !== 'cancelado');
  const un = q.get('unidade_id'), bu = norm(q.get('busca'));
  const fNuc = q.get('nucleo'), fPes = q.get('pessoa'), fAl = q.get('alerta'), fSit = q.get('situacao'), fPri = q.get('prioritarias');
  const prioritaria = (p) => p.prioridade === 'alta';
  const nucDe = (p) => nomeNucleo(p.nucleo) || '(sem núcleo)';
  const ALERTAS = {
    sem_focal: ['sem ponto focal', 'pautas sem responsável definido', '#c27a1a', (p) => !p.pontos_focais],
    parada: ['sem atualização', `há mais de ${DIAS_PARADA} dias`, '#8a96a8', (p) => (diasDesde(p.ultima_atualizacao || p.atualizado_em) ?? 0) > DIAS_PARADA],
  };
  // base: unidade + busca (valem para os gráficos); o resto filtra só a lista
  const base = todas.filter((p) => (!un || String(p.unidade_id) === un)
    && (!bu || norm([p.titulo, p.nucleo, p.pontos_focais, p.apoios, p.observacoes].join(' ')).includes(bu)));
  const lista = base.filter((p) => (!fSit || p.situacao === fSit) && (!fPri || prioritaria(p)) && (!fNuc || nucDe(p) === fNuc) && (!fPes || p.membros.some((m) => m.nome === fPes)) && (!fAl || (ALERTAS[fAl] && ALERTAS[fAl][3](p))));
  // por núcleo: com e sem ponto focal
  const nucs = [...new Set(base.map(nucDe))].map((n) => ({ n, l: base.filter((p) => nucDe(p) === n) })).sort((a, b) => b.l.length - a.l.length);
  const maxN = Math.max(1, ...nucs.map((x) => x.l.length));
  const barrasNuc = nucs.map(({ n, l }) => {
    const sem = l.filter((p) => !p.pontos_focais).length, com = l.length - sem;
    return `<div class="uo-linha ${fNuc === n ? 'sel' : ''} ${fNuc && fNuc !== n ? 'apagado' : ''}"><button class="uo-nome" data-nuc="${esc(n)}" title="${esc(n)}">${esc(n)}</button>
      <div class="uo-trilho"><div class="uo-barra" style="width:${(l.length / maxN) * 100}%" data-tip="${esc(n)}: ${l.length} pauta(s)${sem ? `, ${sem} sem ponto focal` : ''}">
        ${com ? `<span class="seg" style="width:${(com / l.length) * 100}%;background:#2f80e2"></span>` : ''}${sem ? `<span class="seg" style="width:${(sem / l.length) * 100}%;background:#e3a33b"></span>` : ''}</div></div>
      <span class="uo-total"><b>${l.length}</b></span></div>`;
  }).join('');
  // carga por pessoa
  const carga = {};
  base.forEach((p) => p.membros.forEach((m) => { const x = (carga[m.nome] ||= { f: 0, a: 0 }); m.papel === 'ponto_focal' ? x.f++ : x.a++; }));
  const pessoas = Object.entries(carga).sort((a, b) => (b[1].f + b[1].a) - (a[1].f + a[1].a) || b[1].f - a[1].f);
  const TOP = 12;
  const maxP = Math.max(1, ...pessoas.map(([, x]) => x.f + x.a));
  const listaPes = (q.get('todaspessoas') ? pessoas : pessoas.slice(0, TOP)).map(([n, x]) => `<div class="uo-linha pes ${fPes === n ? 'sel' : ''} ${fPes && fPes !== n ? 'apagado' : ''}">
    <button class="uo-nome" data-pes="${esc(n)}" title="${esc(n)}">${esc(n)}</button>
    <div class="uo-trilho"><div class="uo-barra" style="width:${((x.f + x.a) / maxP) * 100}%" data-tip="${esc(n)}: ${x.f} como ponto focal, ${x.a} como apoio">
      ${x.f ? `<span class="seg" style="width:${(x.f / (x.f + x.a)) * 100}%;background:#1a56b8"></span>` : ''}${x.a ? `<span class="seg" style="width:${(x.a / (x.f + x.a)) * 100}%;background:#9cc0ef"></span>` : ''}</div></div>
    <span class="uo-total"><b>${x.f + x.a}</b></span></div>`).join('');
  const chips = [
    fSit && ['situacao', ROTULOS.pautaSituacao[fSit] || fSit],
    fPri && ['prioritarias', 'Prioritárias'],
    fNuc && ['nucleo', `Núcleo: ${fNuc}`],
    fPes && ['pessoa', `Pessoa: ${fPes}`],
    fAl && ALERTAS[fAl] && ['alerta', ALERTAS[fAl][0][0].toUpperCase() + ALERTAS[fAl][0].slice(1)],
  ].filter(Boolean);
  c.innerHTML = `<div class="topo"><div><h1>Pautas da Diretoria</h1><p class="sub">Agendas permanentes acompanhadas pela Diretoria</p></div>
    <div class="acoes">${ehGestor() ? '<button data-nova>+ Nova pauta</button>' : ''}<button class="sec" data-csv>Exportar CSV</button></div></div>
  <div class="cartao aa-barra-filtros">
    ${ehGlobal() ? `<select data-filtro="unidade_id" aria-label="Unidade"><option value="">Todas as unidades</option>${optUnidades().map((o) => `<option value="${o.value}" ${un === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : ''}
    <input type="search" data-busca value="${esc(q.get('busca') || '')}" placeholder="Buscar pauta, núcleo ou pessoa…" aria-label="Buscar">
  </div>
  <div class="cartao pd-total" style="--c:#1a56b8"><b>${base.length}</b><span>${base.length === 1 ? 'pauta acompanhada' : 'pautas acompanhadas'}</span></div>
  <div class="pd-painel">
    <div class="cartao pd-nuc"><h2>Por núcleo</h2><p class="sub"><i class="leg-q" style="background:#2f80e2"></i> com ponto focal <i class="leg-q" style="background:#e3a33b"></i> sem ponto focal · clique para filtrar</p>${barrasNuc || '<p class="vazio">Sem pautas.</p>'}</div>
    <div class="cartao aa-pessoas"><h2>Carga por pessoa</h2><p class="sub"><i class="leg-q" style="background:#1a56b8"></i> ponto focal <i class="leg-q" style="background:#9cc0ef"></i> apoio · clique no nome para filtrar</p>
      ${listaPes || '<p class="vazio">Nenhuma pessoa vinculada.</p>'}
      ${pessoas.length > TOP && !q.get('todaspessoas') ? `<p style="margin:10px 0 0"><button class="sec peq" data-todaspes>Ver todas as ${pessoas.length} pessoas</button></p>` : ''}</div>
  </div>
  <div class="cartao aa-lista">
    <div class="aa-cab"><h2>${lista.length} ${lista.length === 1 ? 'pauta' : 'pautas'}</h2>
      ${chips.map(([k, t]) => `<button class="chip-filtro" data-tira="${k}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join('')}
      ${chips.length > 1 ? '<button class="sec peq" data-limpa>Limpar filtros</button>' : ''}</div>
    <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Pauta</th><th>Ponto focal</th><th>Apoio</th><th>Atualizada</th></tr></thead>
    <tbody>${lista.map((p) => { const d = diasDesde(p.ultima_atualizacao || p.atualizado_em);
      return `<tr class="clicavel" data-id="${p.id}"><td><b>${esc(p.titulo)}</b><div class="sub" style="margin:0">${[nomeNucleo(p.nucleo), !un && p.unidade_sigla !== p.nucleo ? p.unidade_sigla : ''].filter(Boolean).map(esc).join(' · ')}
        ${p.situacao !== 'em_andamento' ? etq('p-' + p.situacao, ROTULOS.pautaSituacao[p.situacao]) : ''}${prioritaria(p) ? etq('critica', 'Prioritária') : ''}</div></td>
      <td>${p.pontos_focais ? esc(p.pontos_focais) : etq('alta', 'Sem ponto focal')}</td>
      <td class="sub">${esc(p.apoios || '—')}</td>
      <td class="${ALERTAS.parada[3](p) ? 'aa-parada' : ''}">${haDias(d)}</td></tr>`; }).join('')
      || '<tr><td colspan="4" class="vazio">Nenhuma pauta com esses filtros.</td></tr>'}</tbody></table></div>
  </div>`;
  ligarFiltros(c);
  G.ligarDicas(c);
  const alterna = (k, v) => setQs({ [k]: q.get(k) === v ? '' : v });
  $$('button[data-nuc]', c).forEach((b) => (b.onclick = () => alterna('nucleo', b.dataset.nuc)));
  $$('button[data-pes]', c).forEach((b) => (b.onclick = () => alterna('pessoa', b.dataset.pes)));
  $$('[data-tira]', c).forEach((b) => (b.onclick = () => setQs({ [b.dataset.tira]: '' })));
  const lp = $('[data-limpa]', c);
  if (lp) lp.onclick = () => setQs({ nucleo: '', pessoa: '', alerta: '', situacao: '', prioritarias: '' });
  const tp = $('[data-todaspes]', c);
  if (tp) tp.onclick = () => setQs({ todaspessoas: '1' });
  const bx = $('[data-busca]', c);
  let tm;
  bx.oninput = () => { clearTimeout(tm); tm = setTimeout(() => setQs({ busca: bx.value.trim() }), 500); };
  if (q.get('busca')) { bx.focus(); bx.setSelectionRange(bx.value.length, bx.value.length); }
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/pautas/' + tr.dataset.id)));
  const bn = $('[data-nova]', c);
  if (bn) bn.onclick = tentar(novaPauta);
  $('[data-csv]', c).onclick = () => baixarCSV('pautas-diretoria', lista, [['id', 'Nº'], ['unidade_nome', 'Unidade organizacional'], ['nucleo', 'Núcleo'], ['titulo', 'Pauta'],
    ['pontos_focais', 'Pontos focais'], ['apoios', 'Apoios'], [(p) => ROTULOS.pautaSituacao[p.situacao], 'Situação'], [(p) => ROTULOS.prioridadePauta[p.prioridade] || '', 'Prioridade'],
    ['observacoes', 'Observações'], [(p) => dataHoraBR(p.ultima_atualizacao || p.atualizado_em), 'Última atualização']]);
}
async function telaPauta(c, id) {
  const p = await D.pauta(id);
  p.focais = membrosDe(p, 'ponto_focal'); p.apoios_l = membrosDe(p, 'apoio');
  c.innerHTML = `<p><a href="#/pautas">← Pautas da Diretoria</a></p>
  <div class="topo"><div><h1>${esc(p.titulo)}</h1><p class="sub">${esc(p.unidade_nome)}${p.nucleo ? ' · ' + esc(p.nucleo) : ''} · atualizada em ${dataHoraBR(p.ultima_atualizacao || p.atualizado_em)}</p></div>
    <div class="acoes">${p.pode_editar ? '<button class="sec" data-editar>Editar</button>' : ''}${p.pode_excluir ? '<button class="perigo" data-excluir>Excluir</button>' : ''}</div></div>
  <div class="cartao"><dl class="dados">
    <div><dt>Situação</dt><dd>${etq('p-' + p.situacao, ROTULOS.pautaSituacao[p.situacao])}</dd></div>
    <div><dt>Prioridade</dt><dd>${p.prioridade ? etq(p.prioridade, ROTULOS.prioridadePauta[p.prioridade]) : '—'}</dd></div>
    <div><dt>Prazo</dt><dd>${dataBR(p.prazo)}</dd></div><div><dt>Alerta</dt><dd>${etqAlerta(p)}</dd></div>
    <div><dt>Ponto(s) focal(is)</dt><dd>${p.focais.map((n) => `<span class="chip">${esc(n)}</span>`).join(' ') || '<span class="etq alta">SEM PONTO FOCAL</span>'}</dd></div>
    <div><dt>Apoio(s)</dt><dd>${p.apoios_l.map((n) => `<span class="chip">${esc(n)}</span>`).join(' ') || '—'}</dd></div>
  </dl>${p.observacoes ? `<p style="white-space:pre-wrap;margin-top:16px">${esc(p.observacoes)}</p>` : ''}</div>
  <div class="grade duas">
    ${p.pode_editar ? `<div class="cartao"><h2>Registrar andamento</h2><form data-andamento>
      <div class="campo"><label>O que avançou / situação atual *</label><textarea name="texto" required></textarea></div>
      <div class="campo"><label>Situação</label><select name="situacao"><option value="">(manter)</option>${opts(ROTULOS.pautaSituacao).map((o) => `<option value="${o.value}">${o.label}</option>`).join('')}</select></div>
      <button type="submit">Registrar</button></form></div>` : ''}
    <div class="cartao"><h2>Histórico</h2>${p.atualizacoes.length ? `<ul class="linha-tempo">${p.atualizacoes.map((a) => `<li><div style="white-space:pre-wrap">${esc(a.texto)}</div>
      <div class="meta">${esc(a.usuario_nome || '—')} · ${dataHoraBR(a.criado_em)}${a.situacao ? ' · ' + ROTULOS.pautaSituacao[a.situacao] : ''}</div></li>`).join('')}</ul>` : '<p class="vazio">Sem registros ainda.</p>'}</div>
  </div>`;
  const fa = $('[data-andamento]', c);
  if (fa) fa.onsubmit = tentar(async (e) => {
    e.preventDefault();
    await D.andamentoPauta(id, e.target.texto.value, e.target.situacao.value || null);
    aviso('Andamento registrado'); navegar();
  });
  const ed = $('[data-editar]', c);
  if (ed) ed.onclick = tentar(async () => {
    const r = await formulario('Editar pauta', await camposPauta(p), { ...p, apoios: p.apoios_l }, {
      enviar: async (d) => D.editarPauta(id, { ...d, unidade_id: d.unidade_id || p.unidade_id }, await acharIdPessoa(), true).then(() => true) });
    if (r) { aviso('Pauta atualizada'); navegar(); }
  });
  const ex = $('[data-excluir]', c);
  if (ex) ex.onclick = tentar(async () => {
    if (!confirm('Excluir definitivamente esta pauta e seu histórico?')) return;
    await D.excluirPauta(id); aviso('Pauta excluída'); location.hash = '#/pautas';
  });
}
async function telaReuniao(c) {
  const todas = (await D.pautas()).filter((p) => !['concluido', 'cancelado'].includes(p.situacao));
  const bloco = (titulo, l, vazio) => `<div class="cartao"><h2>${titulo} <span class="sub">(${l.length})</span></h2>${l.length ? `<div class="tabela-wrap"><table>
    <thead><tr><th>Nº</th><th>Unidade</th><th>Pauta</th><th>Ponto(s) focal(is)</th><th>Prioridade</th><th>Prazo</th><th>Situação</th><th>Alerta</th></tr></thead>
    <tbody>${l.map((p) => `<tr class="clicavel" data-id="${p.id}"><td>${p.id}</td><td>${esc(p.unidade_sigla)}</td><td><b>${esc(p.titulo)}</b></td><td>${esc(p.pontos_focais || '—')}</td>
      <td>${p.prioridade ? etq(p.prioridade, ROTULOS.prioridadePauta[p.prioridade]) : '—'}</td><td>${dataBR(p.prazo)}${p.atrasada ? `<div class="erro" style="margin:0">${-p.dias_prazo} dia(s) de atraso</div>` : ''}</td>
      <td>${ROTULOS.pautaSituacao[p.situacao]}</td><td>${etqAlerta(p)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="vazio">${vazio}</p>`}</div>`;
  const atras = todas.filter((p) => p.atrasada).sort((a, b) => a.dias_prazo - b.dias_prazo);
  const prior = todas.filter((p) => p.prioridade === 'alta' && !p.atrasada);
  const sete = todas.filter((p) => !p.atrasada && p.dias_prazo != null && p.dias_prazo <= 7).sort((a, b) => a.dias_prazo - b.dias_prazo);
  const trinta = todas.filter((p) => !p.atrasada && p.dias_prazo != null && p.dias_prazo > 7 && p.dias_prazo <= 30).sort((a, b) => a.dias_prazo - b.dias_prazo);
  const semFocal = todas.filter((p) => !p.pontos_focais);
  const porUO = contar(todas, (p) => p.unidade_nome);
  const pessoas = new Map();
  todas.forEach((p) => p.membros.forEach((m) => { const x = pessoas.get(m.nome) || { f: 0, a: 0 }; x[m.papel === 'ponto_focal' ? 'f' : 'a']++; pessoas.set(m.nome, x); }));
  c.innerHTML = `<div class="topo"><div><h1>Reunião de Gestão — Pautas da Diretoria</h1><p class="sub">Data de referência: ${dataBR(hojeISO())} · somente pautas em aberto</p></div>
    <div class="acoes"><button class="sec" data-imprimir>Imprimir</button></div></div>
  <div class="grade kpi">${kpi(todas.length, 'Pautas em aberto')}${kpi(porUO.length, 'Unidades com pautas')}${kpi(semFocal.length, 'Sem ponto focal', semFocal.length)}
    ${kpi(atras.length, 'Atrasadas', atras.length)}${kpi(sete.length, 'Vencem em 7 dias', sete.length)}${kpi(prior.length, 'Prioridade alta')}</div>
  ${bloco('1. Pautas atrasadas — prazo vencido e sem conclusão', atras, 'Nenhuma pauta atrasada.')}
  ${bloco('2. Pautas de prioridade alta', prior, 'Nenhuma pauta de prioridade alta em aberto.')}
  ${bloco('3. Vencem nos próximos 7 dias', sete, 'Nada vence nos próximos 7 dias.')}
  ${bloco('4. Vencem nos próximos 30 dias', trinta, 'Nada vence entre 8 e 30 dias.')}
  ${bloco('5. Pautas sem ponto focal', semFocal, 'Todas as pautas têm ponto focal.')}
  <div class="grade duas">
    <div class="cartao"><h2>6. Pautas por unidade organizacional</h2><table><tbody>${porUO.map(([k, n]) => `<tr><td>${esc(k)}</td><td><b>${n}</b></td></tr>`).join('')}</tbody></table></div>
    <div class="cartao"><h2>7. Pautas por colaborador</h2><table><thead><tr><th>Colaborador</th><th>Ponto focal</th><th>Apoio</th><th>Total</th></tr></thead><tbody>${
      [...pessoas].sort((a, b) => b[1].f + b[1].a - a[1].f - a[1].a).map(([n, x]) => `<tr class="clicavel" data-pessoa="${esc(n)}"><td>${esc(n)}</td><td>${x.f}</td><td>${x.a}</td><td><b>${x.f + x.a}</b></td></tr>`).join('')}</tbody></table></div>
  </div>`;
  $('[data-imprimir]', c).onclick = () => print();
  $$('tr[data-id]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/pautas/' + tr.dataset.id)));
  $$('tr[data-pessoa]', c).forEach((tr) => (tr.onclick = () => (location.hash = '#/pautas?pessoa=' + encodeURIComponent(tr.dataset.pessoa))));
}

// ---------- importação das planilhas ----------
async function telaImportar(c) {
  c.innerHTML = `<h1>Importar planilhas</h1><p class="sub">Traga para o sistema os dados das planilhas da FN-SUS. Os dados vão direto do seu computador para o banco do sistema.</p>
  <div class="cartao"><h2>Quais planilhas o sistema reconhece</h2><ul class="lista-simples">
    <li><b>Recursos Humanos</b> (Gabinete/SAES e Bases Regionais) — aba "Cadastro" e "Quadro Comparativo"</li>
    <li><b>Escala de Sobreaviso</b> do ano — abas de Campo, Diretoria, Bases Regionais e Férias do Período</li>
    <li><b>Escala de Recesso e Sobreaviso das Bases</b> — grade dia a dia (R, T, P, F), coberturas mínimas e feriados</li>
    <li><b>Agenda Institucional</b> — abas dos meses e "Histórico"</li>
    <li><b>Pautas acompanhadas pela Diretoria</b> — aba "PAUTAS GERAIS"</li>
    <li><b>Matriz de ações e atividades</b> (ex.: Matriz FN-SUS NGPP) — aba "Matriz"</li></ul>
    <p class="sub" style="margin:0">Dica: importe primeiro as planilhas de <b>Recursos Humanos</b>, para o sistema reconhecer os nomes das outras planilhas. Pode importar de novo depois: o sistema atualiza o que já existe em vez de duplicar.</p></div>
  <div class="cartao"><label>Escolha um ou mais arquivos .xlsx</label><input type="file" accept=".xlsx" multiple data-arquivo>
    <div data-resultado style="margin-top:14px"></div></div>`;
  const res = $('[data-resultado]', c);
  $('[data-arquivo]', c).onchange = tentar(async (e) => {
    const arquivos = [...e.target.files];
    res.innerHTML = '<p class="sub">Lendo…</p>';
    S.equipe = null;
    const ctx = { profissionais: await D.profissionais(), acharPessoa, acharUnidade, norm };
    const planos = [];
    for (const arq of arquivos) {
      try { planos.push(await Importador.analisar(arq, ctx)); }
      catch (er) { planos.push({ arquivo: arq.name, erro: er.message }); }
    }
    res.innerHTML = planos.map((p, i) => `<div class="cartao imp" data-i="${i}"><h2>${esc(p.arquivo)}</h2>${p.erro ? `<p class="erro">${esc(p.erro)}</p>` : `
      <p><b>${esc(p.tipo)}</b></p><ul class="lista-simples">${p.resumo.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${p.avisos.length ? `<details><summary class="erro">${p.avisos.length} aviso(s) — clique para ver</summary><ul class="lista-simples sub">${p.avisos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
      <div class="acoes" style="margin-top:10px"><button data-imp="${i}">Importar este arquivo</button></div><div data-status></div>`}</div>`).join('');
    $$('[data-imp]', res).forEach((b) => (b.onclick = tentar(async () => {
      const p = planos[Number(b.dataset.imp)];
      const box = b.closest('.imp');
      b.disabled = true;
      const st = $('[data-status]', box);
      st.innerHTML = '<p class="sub">Importando… não feche a página.</p>';
      try {
        const r = await p.executar((msg) => (st.innerHTML = `<p class="sub">${esc(msg)}</p>`));
        st.innerHTML = `<div class="destaque"><b>Importação concluída.</b><ul class="lista-simples">${r.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
        S.unidades = await D.unidades(); S.equipe = null;
      } catch (er) { st.innerHTML = `<p class="erro">${esc(er.message)}</p>`; b.disabled = false; }
    })));
  });
}

// ---------- feriados e cobertura mínima (tela de unidades) ----------
async function cartaoFeriados(c) {
  const [fer, par] = await Promise.all([D.feriados(), D.parametros()]);
  c.insertAdjacentHTML('beforeend', `<div class="grade duas" style="margin-top:18px">
    <div class="cartao"><div class="topo" style="margin:0 0 8px"><h2>Feriados e datas especiais</h2><button class="sec peq" data-novo-fer>+ Feriado</button></div>
      <table><tbody>${fer.map((f) => `<tr><td>${dataBR(f.data)}</td><td>${esc(f.descricao)}</td><td><button class="sec peq" data-del-fer="${f.data}">Remover</button></td></tr>`).join('') || '<tr><td class="vazio">Nenhum feriado cadastrado.</td></tr>'}</tbody></table></div>
    <div class="cartao"><h2>Cobertura mínima da escala diária</h2><p class="sub">Quantidade mínima de pessoas presentes (T + P) por dia. Dias abaixo do mínimo aparecem em vermelho na escala.</p>
      <dl class="dados"><div><dt>Dia útil</dt><dd>${esc(par.cobertura_dia_util || '—')}</dd></div><div><dt>Fim de semana / feriado</dt><dd>${esc(par.cobertura_fim_semana || '—')}</dd></div></dl>
      <p><button class="sec peq" data-cob>Alterar</button></p></div></div>`);
  $('[data-novo-fer]', c).onclick = tentar(async () => {
    const r = await formulario('Novo feriado', [{ nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true }, { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true }], {},
      { enviar: (d) => D.salvarFeriado(d).then(() => true) });
    if (r) navegar();
  });
  $$('[data-del-fer]', c).forEach((b) => (b.onclick = tentar(async () => { await D.excluirFeriado(b.dataset.delFer); navegar(); })));
  $('[data-cob]', c).onclick = tentar(async () => {
    const r = await formulario('Cobertura mínima', [{ nome: 'cobertura_dia_util', rotulo: 'Dia útil', tipo: 'number', extra: 'min="0"' },
      { nome: 'cobertura_fim_semana', rotulo: 'Fim de semana / feriado', tipo: 'number', extra: 'min="0"' }], par, { enviar: (d) => D.salvarParametros(d).then(() => true) });
    if (r) navegar();
  });
}

iniciar().catch((e) => (window.mostrarErroCarga ? window.mostrarErroCarga(e.stack || e.message) : console.error(e)));

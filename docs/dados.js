// Login = parte do e-mail institucional antes do @. Outros e-mails são digitados inteiros.
const DOMINIO = 'saude.gov.br';
const emailDoLogin = (v) => { const t = String(v || '').trim().toLowerCase().replace(/@$/, ''); return t && !t.includes('@') ? `${t}@${DOMINIO}` : t; };
const loginDoEmail = (e) => { const t = String(e || '').toLowerCase(); return t.endsWith('@' + DOMINIO) ? t.slice(0, -DOMINIO.length - 1) : t; };
const ehInstitucional = (e) => /@([a-z0-9-]+\.)*gov\.br$/.test(String(e || '').toLowerCase());
const EMAIL_OK = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

// Camada de dados: traduz as operações da interface para o Supabase.
// As permissões reais ficam no banco (Row Level Security em supabase/schema.sql).
(function () {
'use strict';

const CFG = window.FNSUS_CONFIG || {};
const CONFIGURADO = /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1))/.test(CFG.SUPABASE_URL || '') && CFG.SUPABASE_ANON_KEY && !/SUA-CHAVE/.test(CFG.SUPABASE_ANON_KEY);
const sb = CONFIGURADO ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

// Letras da escala (as mesmas das planilhas da FN-SUS)
const TURNOS = {
  T: ['Trabalho presencial / regular', null, null], P: ['Sobreaviso', null, null],
  R: ['Recesso – folga coletiva', null, null], F: ['Férias, folga ou indisponível', null, null],
  X: ['Missão / deslocamento', null, null],
};
// Códigos antigos (ainda aceitos no banco)
const TURNOS_ANTIGOS = { M: ['Manhã'], N: ['Noite'], D: ['Diurno 12h'], E: ['Expediente'], S: ['Sobreaviso'] };
const PRESENTES = ['T', 'P', 'X', 'M', 'N', 'D', 'E', 'S'];

class ErroApi extends Error {
  constructor(msg, status) { super(msg); this.status = status; }
}
function traduzir(e) {
  const m = (e && (e.message || e.msg || e.error_description)) || String(e);
  if (/JWT expired|invalid JWT|not authenticated|Auth session missing/i.test(m)) return new ErroApi('Sessão expirada. Entre novamente.', 401);
  if (/Invalid login credentials/i.test(m)) return new ErroApi('Login ou senha inválidos');
  if (/Database error saving new user|sem convite|Código do convite|Convite vencido/i.test(m)) return new ErroApi('Não foi possível criar a conta. Confira o login e o código do convite (o código vale 15 dias). Se precisar, peça um novo código à coordenação da sua unidade.');
  if (/User already registered/i.test(m)) return new ErroApi('Este e-mail já tem conta. Use "Entrar" ou peça uma senha provisória à coordenação.');
  if (/Email not confirmed/i.test(m)) return new ErroApi('Confirme seu e-mail pelo link enviado antes de entrar.');
  if (/row-level security|permission denied/i.test(m)) return new ErroApi('Acesso negado para seu nível de acesso');
  if (/duplicate key/i.test(m)) return new ErroApi('Registro duplicado (já existe um cadastro com esses dados)');
  if (/Password should be/i.test(m)) return new ErroApi('Senha fraca: use ao menos 8 caracteres, com letras e números');
  return new ErroApi(m);
}
const ok = (r) => { if (r.error) throw traduzir(r.error); return r.data; };
const limpar = (obj, campos) => {
  const o = {};
  for (const c of campos) if (obj[c] !== undefined) o[c] = obj[c] === '' ? null : obj[c];
  return o;
};
const hojeLocal = () => new Date().toLocaleDateString('sv-SE');
const termoBusca = (s) => String(s).replace(/[,()*%\\]/g, ' ').trim();

const CAMPOS_PROF = ['nome', 'matricula', 'data_nascimento', 'sexo', 'email', 'telefone', 'endereco',
  'contato_emergencia', 'categoria', 'cargo', 'registro_conselho', 'vinculo', 'carga_horaria', 'data_admissao',
  'unidade_id', 'situacao', 'observacoes', 'nucleo', 'chefia_imediata', 'formato_trabalho', 'local_trabalho'];
const CAMPOS_AGENDA = ['status', 'tipo', 'titulo', 'periodo', 'data_inicio', 'data_fim', 'local', 'unidade_resp', 'responsavel',
  'tecnicos', 'passagens', 'veiculos', 'uniformes', 'relatorios', 'observacoes', 'unidade_id'];
const CAMPOS_PAUTA = ['unidade_id', 'nucleo', 'titulo', 'situacao', 'prioridade', 'prazo', 'observacoes'];
const CAMPOS_TAREFA = ['titulo', 'descricao', 'tipo', 'unidade_id', 'responsavel_id', 'prioridade', 'status', 'progresso', 'data_inicio', 'prazo',
  'uo', 'uo_apoio', 'responsavel_texto', 'responsavel_prof', 'corresponsaveis', 'terceiros', 'pontos_criticos', 'observacoes', 'prazo_texto', 'periodicidade', 'prioritaria'];
const CAMPOS_EVENTO = ['unidade_id', 'local', 'uf', 'tipo_evento', 'status', 'data_inicio', 'data_fim', 'periodo_texto', 'rotulo_descricao', 'descricao', 'profissionais', 'documento', 'ativo',
  'tipologias', 'confiabilidade', 'fonte_captacao', 'fonte_detalhe', 'municipios', 'data_sinal', 'respostas', 'solicitacao_diretoria'];
const CAMPOS_RESUMO = ['evento_id', 'situacao', 'populacao', 'impacto_saude', 'capacidade_resposta', 'acoes', 'necessidades', 'recomendacao', 'fontes'];
const CAMPOS_CRITERIO = ['codigo', 'nome', 'ajuda', 'link', 'categorias', 'tipologias', 'tipo', 'opcoes', 'unidade', 'obrigatorio', 'confirma_extremo', 'ordem', 'ativo'];
const CAMPOS_BOLETIM = ['unidade_id', 'data', 'fonte', 'nivel', 'acoes', 'proximos_passos', 'monitoramento'];
const CAMPOS_INSTR = ['tipo', 'numero', 'processo_sei', 'objeto', 'parceiro', 'valor', 'vigencia_inicio', 'vigencia_fim', 'situacao', 'unidade_id',
  'responsavel', 'fiscal', 'proxima_etapa', 'observacoes'];
const CAMPOS_UNIDADE = ['nome', 'sigla', 'tipo', 'uf', 'cidade', 'ativa'];

const ORDEM_STATUS = { sem_status: 1, concluida: 2, cancelada: 3 };
const ORDEM_PRIOR = { critica: 0, alta: 1, media: 2, baixa: 3 };

// Usuário logado (preenchido em me())
let EU = null;
const global_ = () => EU && ['admin', 'diretor'].includes(EU.perfil);

const D = {
  configurado: CONFIGURADO,
  turnos: TURNOS,
  turnosAntigos: TURNOS_ANTIGOS,
  presentes: PRESENTES,
  sb,
  ok,
  ErroApi,

  // ----- autenticação -----
  async entrar(email, senha) { ok(await sb.auth.signInWithPassword({ email: emailDoLogin(email), password: senha })); },
  async sair() { await sb.auth.signOut(); EU = null; },
  async primeiroAcesso(email, senha, codigo) {
    const r = ok(await sb.auth.signUp({ email: emailDoLogin(email), password: senha,
      options: { data: { codigo: String(codigo || '').trim().toUpperCase() } } }));
    return { sessao: !!r.session };
  },
  async me() {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new ErroApi('Não autenticado', 401);
    EU = ok(await sb.rpc('registrar_acesso'));
    return EU;
  },
  async trocarSenha(atual, nova) {
    if (typeof nova !== 'string' || nova.length < 8 || !/\d/.test(nova) || !/[a-zA-Z]/.test(nova)) {
      throw new ErroApi('A nova senha deve ter ao menos 8 caracteres, com letras e números');
    }
    if (nova === atual) throw new ErroApi('A nova senha deve ser diferente da atual');
    const r = await sb.auth.signInWithPassword({ email: EU.email, password: atual });
    if (r.error) throw new ErroApi('Senha atual incorreta');
    ok(await sb.auth.updateUser({ password: nova }));
    ok(await sb.rpc('senha_trocada'));
  },

  // ----- unidades -----
  unidades: async () => ok(await sb.from('unidades').select('*').order('ordem').order('nome')),
  criarUnidade: async (d) => ok(await sb.from('unidades').insert(limpar(d, CAMPOS_UNIDADE)).select('id').single()),
  editarUnidade: async (id, d) => ok(await sb.from('unidades').update(limpar(d, CAMPOS_UNIDADE)).eq('id', id)),

  // ----- usuários e convites -----
  usuarios: async () => ok(await sb.from('v_usuarios').select('*').order('nome')),
  convites: async () => ok(await sb.from('convites').select('*').order('criado_em', { ascending: false })),
  async convidar(d) {
    const c = limpar(d, ['email', 'nome', 'perfil', 'unidade_id', 'profissional_id']);
    c.email = emailDoLogin(c.email);
    if (!EMAIL_OK.test(c.email)) throw new ErroApi('Login inválido. Use só letras sem acento, números, ponto ou hífen. Exemplo: maria.silva');
    if (EU.perfil === 'coordenador') { c.unidade_id = EU.unidade_id; c.perfil = 'profissional'; }
    if (!c.unidade_id && !['admin', 'diretor'].includes(c.perfil)) throw new ErroApi('Informe a unidade');
    const ja = ok(await sb.from('v_usuarios').select('id').eq('email', c.email));
    if (ja.length) throw new ErroApi('Já existe uma conta com este login');
    return ok(await sb.from('convites').insert(c).select().single());
  },
  renovarConvite: async (email) => ok(await sb.rpc('renovar_convite', { p_email: email })),
  cancelarConvite: async (email) => ok(await sb.from('convites').delete().eq('email', email)),
  editarUsuario: async (id, d) => ok(await sb.rpc('atualizar_usuario', {
    alvo: id, p_nome: d.nome, p_perfil: d.perfil, p_unidade: d.unidade_id ? Number(d.unidade_id) : null,
    p_profissional: d.profissional_id ? Number(d.profissional_id) : null, p_ativo: !!Number(d.ativo),
  })),
  async trocarLogin(id, login) {
    const e = emailDoLogin(login);
    if (!EMAIL_OK.test(e)) throw new ErroApi('Login inválido. Use só letras sem acento, números, ponto ou hífen. Exemplo: maria.silva');
    ok(await sb.rpc('trocar_login', { alvo: id, p_email: e }));
    if (EU && EU.id === id) EU.email = e;
    return e;
  },
  redefinirSenha: async (id) => ok(await sb.rpc('redefinir_senha', { alvo: id })),

  // ----- painel -----
  painel: async (unidade) => ok(await sb.rpc('painel', { p_unidade: unidade ? Number(unidade) : null })),
  painelExtra: async (unidade) => ok(await sb.rpc('painel_extra', { p_unidade: unidade ? Number(unidade) : null })),
  // Dados do painel gráfico (tudo lido com as mesmas permissões da tela correspondente)
  async painelGraficos(unidade, ini, fim) {
    const un = global_() ? unidade : EU.unidade_id;
    let qe = sb.from('v_escalas').select('data, turno, profissional_id, unidade_id').gte('data', ini).lte('data', fim);
    let qf = sb.from('v_ferias').select('id, profissional_nome, unidade_id, unidade_sigla, data_inicio, data_fim, tipo, status, substituto')
      .in('status', ['aprovada', 'solicitada']).lte('data_inicio', fim).gte('data_fim', ini).order('data_inicio');
    let qa = sb.from('v_agenda').select('id, codigo, titulo, tipo, status, data_inicio, data_fim, local, unidade_id').eq('historico', false)
      .gte('data_inicio', ini).order('data_inicio').limit(8);
    if (un) { qe = qe.eq('unidade_id', un); qf = qf.eq('unidade_id', un); qa = qa.eq('unidade_id', un); }
    const qp = sb.from('sobreaviso_periodos').select('*').gte('fim', ini).order('inicio').limit(3);
    const [escalas, ferias, agenda, periodos, feriados, pautas, params] = await Promise.all([
      qe.then(ok), qf.then(ok), qa.then(ok), qp.then(ok),
      sb.from('feriados').select('*').gte('data', ini).lte('data', fim).then(ok),
      sb.from('v_pautas').select('id, unidade_id, unidade_sigla, unidade_nome, situacao, prioridade, prazo, atrasada, dias_prazo, pontos_focais').then(ok),
      D.parametros(),
    ]);
    let vagas = [];
    if (periodos.length) {
      let qv = sb.from('v_sobreaviso').select('periodo_id, grupo, unidade_id, profissional_id, conflito_ferias').in('periodo_id', periodos.map((x) => x.id));
      if (un) qv = qv.eq('unidade_id', un);
      vagas = ok(await qv);
    }
    return { escalas, ferias, agenda, periodos, vagas, feriados, params, pautas: un ? pautas.filter((p) => p.unidade_id === Number(un)) : pautas };
  },

  // ----- tarefas -----
  async tarefas(f = {}) {
    let q = sb.from('v_tarefas').select('*');
    const un = global_() ? f.unidade_id : EU.unidade_id;
    if (un) q = q.eq('unidade_id', un);
    for (const k of ['status', 'prioridade', 'tipo', 'uo']) if (f[k]) q = q.eq(k, f[k]);
    if (f.prioritarias) q = q.or('prioritaria.eq.true,prioridade.eq.alta,prioridade.eq.critica');
    if (f.minhas) q = EU.profissional_id ? q.or(`responsavel_id.eq.${EU.id},responsavel_prof.eq.${EU.profissional_id}`) : q.eq('responsavel_id', EU.id);
    if (f.atrasadas) q = q.eq('atrasada', true);
    if (f.busca && termoBusca(f.busca)) { const b = termoBusca(f.busca); q = q.or(`titulo.ilike.*${b}*,descricao.ilike.*${b}*,responsavel_texto.ilike.*${b}*,corresponsaveis.ilike.*${b}*,observacoes.ilike.*${b}*,terceiros.ilike.*${b}*`); }
    const l = ok(await q);
    return l.sort((a, b) => (ORDEM_STATUS[a.status] || 1) - (ORDEM_STATUS[b.status] || 1)
      || ORDEM_PRIOR[a.prioridade] - ORDEM_PRIOR[b.prioridade]
      || (a.prazo || '9999').localeCompare(b.prazo || '9999'));
  },
  async tarefa(id) {
    const t = ok(await sb.from('v_tarefas').select('*').eq('id', id).maybeSingle());
    if (!t) throw new ErroApi('Tarefa não encontrada');
    const gere = global_() || (EU.perfil === 'coordenador' && EU.unidade_id === t.unidade_id);
    t.pode_editar = gere || t.criado_por === EU.id || t.responsavel_id === EU.id || (!!EU.profissional_id && t.responsavel_prof === EU.profissional_id);
    t.pode_excluir = gere;
    t.atualizacoes = ok(await sb.from('v_atualizacoes').select('*').eq('tarefa_id', id).order('criado_em', { ascending: false }));
    return t;
  },
  async criarTarefa(d) {
    const t = limpar(d, CAMPOS_TAREFA);
    if (!global_()) t.unidade_id = EU.unidade_id;
    if (EU.perfil === 'profissional' && !t.responsavel_id) t.responsavel_id = EU.id;
    return ok(await sb.from('tarefas').insert(t).select('id').single());
  },
  async editarTarefa(id, d) {
    const t = limpar(d, CAMPOS_TAREFA);
    if (!global_()) delete t.unidade_id;
    const r = ok(await sb.from('tarefas').update(t).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar esta tarefa');
  },
  uosTarefas: async () => [...new Set(ok(await sb.from('tarefas').select('uo').not('uo', 'is', null).limit(2000)).map((x) => x.uo))].sort(),
  registrarAndamento: async (id, texto, status, progresso) =>
    ok(await sb.rpc('registrar_andamento', { p_tarefa: Number(id), p_texto: texto, p_status: status || null, p_progresso: progresso ?? null })),
  async excluirTarefa(id) {
    const r = ok(await sb.from('tarefas').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da unidade ou a Direção pode excluir');
  },

  // ----- escalas -----
  async escalas(mes, unidade) {
    const un = global_() ? unidade : EU.unidade_id;
    const [a, m] = mes.split('-').map(Number);
    const fim = `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`;
    let qe = sb.from('v_escalas').select('*').gte('data', `${mes}-01`).lte('data', fim).order('data');
    let qp = sb.from('v_equipe').select('*').neq('situacao', 'desligado').order('nome');
    let qa = sb.from('v_ausencias').select('*').lte('data_inicio', fim).gte('data_fim', `${mes}-01`);
    if (un) { qe = qe.eq('unidade_id', un); qp = qp.eq('unidade_id', un); qa = qa.eq('unidade_id', un); }
    const qf = sb.from('feriados').select('*').gte('data', `${mes}-01`).lte('data', fim);
    const [escalas, profissionais, ausencias, feriados] = await Promise.all([qe, qp, qa, qf].map(async (q) => ok(await q)));
    const params = await D.parametros();
    return { mes, unidade_id: un, escalas, profissionais, ausencias, feriados, params };
  },
  async lancarEscala(x) {
    const p = ok(await sb.from('v_equipe').select('id, unidade_id').eq('id', x.profissional_id).maybeSingle());
    if (!p) throw new ErroApi('Profissional inválido');
    if (!TURNOS[x.turno]) throw new ErroApi('Turno inválido');
    if (!x.data_inicio) throw new ErroApi('Informe a data inicial');
    const fim = x.data_fim || x.data_inicio;
    if (fim < x.data_inicio) throw new ErroApi('Data final anterior à inicial');
    const passo = Math.max(1, Number(x.intervalo) || 1);
    const dias = Array.isArray(x.dias_semana) && x.dias_semana.length ? x.dias_semana.map(Number) : null;
    const d = new Date(x.data_inicio + 'T12:00:00Z');
    const dFim = new Date(fim + 'T12:00:00Z');
    if ((dFim - d) / 864e5 > 370) throw new ErroApi('Intervalo máximo de 1 ano');
    const linhas = [];
    for (; d <= dFim; d.setUTCDate(d.getUTCDate() + passo)) {
      if (dias && !dias.includes(d.getUTCDay())) continue;
      linhas.push({
        profissional_id: p.id, unidade_id: p.unidade_id, data: d.toISOString().slice(0, 10), turno: x.turno,
        hora_inicio: x.hora_inicio || null, hora_fim: x.hora_fim || null,
        local: x.local || null, observacao: x.observacao || null,
      });
    }
    if (!linhas.length) throw new ErroApi('Nenhum dia corresponde aos critérios escolhidos');
    const r = ok(await sb.from('escalas').upsert(linhas, { onConflict: 'profissional_id,data,turno' }).select('id'));
    return { criadas: r.length, ignoradas: linhas.length - r.length };
  },
  async excluirEscala(id) {
    const r = ok(await sb.from('escalas').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Acesso negado');
  },

  // ----- férias -----
  async ferias(f = {}) {
    let q = sb.from('v_ferias').select('*').order('data_inicio', { ascending: false });
    if (global_() && f.unidade_id) q = q.eq('unidade_id', f.unidade_id);
    if (f.status) q = q.eq('status', f.status);
    if (f.ano && /^\d{4}$/.test(f.ano)) q = q.gte('data_inicio', `${f.ano}-01-01`).lte('data_inicio', `${f.ano}-12-31`);
    return ok(await q);
  },
  async solicitarFerias(d) {
    const f = limpar(d, ['profissional_id', 'data_inicio', 'data_fim', 'periodo_aquisitivo', 'tipo', 'observacao', 'substituto']);
    if (EU.perfil === 'profissional') {
      if (!EU.profissional_id) throw new ErroApi('Seu usuário não está vinculado a um cadastro de profissional. Procure a coordenação.');
      f.profissional_id = EU.profissional_id;
    }
    if (!f.data_inicio || !f.data_fim || f.data_fim < f.data_inicio) throw new ErroApi('Período inválido');
    return ok(await sb.from('ferias').insert(f).select('id').single());
  },
  decidirFerias: async (id, status, parecer) => ok(await sb.rpc('decidir_ferias', { p_id: Number(id), p_status: status, p_parecer: parecer || null })),
  cancelarFerias: async (id) => ok(await sb.rpc('cancelar_ferias', { p_id: Number(id) })),

  // ----- profissionais (RH) -----
  async profissionais(f = {}) {
    let q = sb.from('v_profissionais').select('*').order('nome');
    if (global_() && f.unidade_id) q = q.eq('unidade_id', f.unidade_id);
    if (f.situacao) q = q.eq('situacao', f.situacao);
    if (f.busca && termoBusca(f.busca)) {
      const b = termoBusca(f.busca);
      q = q.or(`nome.ilike.*${b}*,matricula.ilike.*${b}*,cargo.ilike.*${b}*,vinculo.ilike.*${b}*,nucleo.ilike.*${b}*`);
    }
    if (f.vinculo) q = q.eq('vinculo', f.vinculo);
    return ok(await q);
  },
  async profissional(id) {
    const p = ok(await sb.from('v_profissionais').select('*').eq('id', id).maybeSingle());
    if (!p) throw new ErroApi('Profissional não encontrado');
    [p.ferias, p.proximas_escalas] = await Promise.all([
      sb.from('ferias').select('*').eq('profissional_id', id).order('data_inicio', { ascending: false }).then(ok),
      sb.from('v_escalas').select('*').eq('profissional_id', id).gte('data', hojeLocal()).order('data').limit(15).then(ok),
    ]);
    return p;
  },
  async criarProfissional(d) {
    const p = limpar(d, CAMPOS_PROF);
    if (EU.perfil === 'coordenador') p.unidade_id = EU.unidade_id;
    return ok(await sb.from('profissionais').insert(p).select('id').single());
  },
  async editarProfissional(id, d) {
    const p = limpar(d, CAMPOS_PROF);
    if (EU.perfil === 'coordenador') delete p.unidade_id;
    const r = ok(await sb.from('profissionais').update(p).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Acesso negado');
  },
  async excluirProfissional(id) {
    const r = ok(await sb.from('profissionais').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente administradores podem excluir');
  },

  // ----- quadro proposto, feriados e parâmetros -----
  quadro: async () => ok(await sb.from('quadro_proposto').select('*')),
  // só nome, dia e mês (sem o ano de nascimento)
  aniversarios: async () => ok(await sb.from('v_aniversarios').select('id,nome,unidade_id,unidade_sigla,dia,mes')),
  salvarQuadro: async (linhas) => ok(await sb.from('quadro_proposto').upsert(linhas, { onConflict: 'nucleo' })),
  feriados: async () => ok(await sb.from('feriados').select('*').order('data', { ascending: false })),
  salvarFeriado: async (d) => ok(await sb.from('feriados').upsert(limpar(d, ['data', 'descricao']), { onConflict: 'data' })),
  excluirFeriado: async (data) => ok(await sb.from('feriados').delete().eq('data', data)),
  async parametros() {
    const l = ok(await sb.from('parametros').select('*'));
    return Object.fromEntries(l.map((x) => [x.chave, x.valor]));
  },
  salvarParametros: async (obj) => ok(await sb.from('parametros').upsert(Object.entries(obj).map(([chave, valor]) => ({ chave, valor: valor == null ? null : String(valor) })), { onConflict: 'chave' })),

  // ----- sobreaviso por quinzena -----
  async sobreaviso(ano) {
    const [periodos, vagas] = await Promise.all([
      sb.from('sobreaviso_periodos').select('*').eq('ano', ano).order('inicio').then(ok),
      sb.from('v_sobreaviso').select('*').eq('ano', ano).then(ok),
    ]);
    const G = { campo: 0, diretoria: 1, base: 2 };
    vagas.sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0) || G[a.grupo] - G[b.grupo]
      || (a.unidade_ordem || 0) - (b.unidade_ordem || 0) || a.ordem - b.ordem);
    return { periodos, vagas };
  },
  anosSobreaviso: async () => [...new Set(ok(await sb.from('sobreaviso_periodos').select('ano')).map((x) => x.ano))].sort(),
  gerarSobreaviso: async (ano) => ok(await sb.rpc('gerar_sobreaviso', { p_ano: Number(ano) })),
  async editarVaga(id, d) {
    const v = limpar(d, ['funcao', 'profissional_id', 'status', 'observacao']);
    if (v.profissional_id) v.profissional_id = Number(v.profissional_id);
    const r = ok(await sb.from('sobreaviso').update(v).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação responsável por esta vaga (ou a Direção) pode alterá-la');
  },
  equipeVisivel: async () => ok(await sb.from('v_equipe').select('*').neq('situacao', 'desligado').neq('situacao', 'vaga').order('nome')),

  // ----- agenda institucional -----
  async agenda(f = {}) {
    let q = sb.from('v_agenda').select('*');
    if (f.ano && /^\d{4}$/.test(f.ano)) q = q.gte('data_inicio', `${f.ano}-01-01`).lte('data_inicio', `${f.ano}-12-31`);
    if (f.sem_data) q = q.is('data_inicio', null);
    for (const k of ['status', 'tipo', 'unidade_id']) if (f[k]) q = q.eq(k, f[k]);
    if (!f.historico) q = q.eq('historico', false);
    if (f.busca && termoBusca(f.busca)) {
      const b = termoBusca(f.busca);
      q = q.or(`titulo.ilike.*${b}*,local.ilike.*${b}*,responsavel.ilike.*${b}*,tecnicos.ilike.*${b}*,codigo.ilike.*${b}*`);
    }
    const l = ok(await q);
    return l.sort((a, b) => (a.data_inicio || '9999').localeCompare(b.data_inicio || '9999') || String(a.codigo).localeCompare(String(b.codigo)));
  },
  async criarAgenda(d) {
    const a = limpar(d, CAMPOS_AGENDA);
    if (!global_()) a.unidade_id = EU.unidade_id;
    return ok(await sb.from('agenda').insert(a).select('id, codigo').single());
  },
  async editarAgenda(id, d) {
    const a = limpar(d, CAMPOS_AGENDA);
    if (!global_()) delete a.unidade_id;
    const r = ok(await sb.from('agenda').update(a).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar este registro');
  },
  async excluirAgenda(id) {
    const r = ok(await sb.from('agenda').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da unidade ou a Direção pode excluir');
  },

  // ----- pautas da Diretoria -----
  async pautas() {
    const [pautas, membros] = await Promise.all([
      sb.from('v_pautas').select('*').order('id').then(ok),
      sb.from('pauta_membros').select('*').then(ok),
    ]);
    const por = {};
    membros.forEach((m) => (por[m.pauta_id] ||= []).push(m));
    pautas.forEach((p) => (p.membros = por[p.id] || []));
    return pautas;
  },
  async pauta(id) {
    const p = ok(await sb.from('v_pautas').select('*').eq('id', id).maybeSingle());
    if (!p) throw new ErroApi('Pauta não encontrada');
    [p.membros, p.atualizacoes] = await Promise.all([
      sb.from('pauta_membros').select('*').eq('pauta_id', id).order('nome').then(ok),
      sb.from('v_pauta_atualizacoes').select('*').eq('pauta_id', id).order('criado_em', { ascending: false }).then(ok),
    ]);
    const gere = global_() || (EU.perfil === 'coordenador' && EU.unidade_id === p.unidade_id);
    p.pode_editar = gere || p.membros.some((m) => m.profissional_id && m.profissional_id === EU.profissional_id);
    p.pode_excluir = gere;
    p.pode_gerir = gere;
    return p;
  },
  // acharId(nome) devolve o id do profissional correspondente (ou null)
  async salvarMembros(pautaId, focais, apoios, acharId) {
    const achar = (n) => ({ id: acharId ? acharId(n) : null });
    ok(await sb.from('pauta_membros').delete().eq('pauta_id', pautaId));
    const vistos = new Set();
    const linhas = [];
    for (const [lista, papel] of [[focais, 'ponto_focal'], [apoios, 'apoio']]) {
      for (const nome of lista || []) {
        const k = nome.trim().toLowerCase();
        if (!k || vistos.has(k)) continue;
        vistos.add(k);
        linhas.push({ pauta_id: Number(pautaId), nome: nome.trim(), papel, profissional_id: achar(nome.trim()).id || null });
      }
    }
    if (linhas.length) ok(await sb.from('pauta_membros').insert(linhas));
  },
  async criarPauta(d, pessoas) {
    const p = ok(await sb.from('pautas').insert(limpar(d, CAMPOS_PAUTA)).select('id').single());
    await D.salvarMembros(p.id, d.focais, d.apoios, pessoas);
    return p;
  },
  async editarPauta(id, d, pessoas, membrosTambem) {
    const r = ok(await sb.from('pautas').update(limpar(d, CAMPOS_PAUTA)).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar esta pauta');
    if (membrosTambem) await D.salvarMembros(id, d.focais, d.apoios, pessoas);
  },
  andamentoPauta: async (id, texto, situacao) => ok(await sb.rpc('registrar_andamento_pauta', { p_pauta: Number(id), p_texto: texto, p_situacao: situacao || null })),
  async excluirPauta(id) {
    const r = ok(await sb.from('pautas').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da unidade ou a Direção pode excluir');
  },

  // ----- eventos e missões -----
  async eventos(f = {}) {
    let q = sb.from('v_eventos').select('*');
    if (!f.todos) q = q.eq('ativo', true);
    if (f.unidade_id) q = q.eq('unidade_id', f.unidade_id);
    const l = ok(await q);
    const O = { em_missao: 0, em_preparacao: 1, potencial_missao: 2, acompanhamento: 3, sinal: 4, normalidade: 5, sem_informacao: 6 };
    return l.sort((a, b) => (b.ativo - a.ativo) || (O[a.status] - O[b.status]) || ((b.nivel || 0) - (a.nivel || 0)) || ((a.unidade_ordem || 0) - (b.unidade_ordem || 0)) || a.local.localeCompare(b.local));
  },
  async salvarEvento(id, d) {
    const x = limpar(d, CAMPOS_EVENTO);
    if (x.uf) x.uf = String(x.uf).toUpperCase();
    if (x.profissionais != null) x.profissionais = Number(x.profissionais);
    if (!id) return ok(await sb.from('eventos').insert(x).select('id').single());
    const r = ok(await sb.from('eventos').update(x).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar este evento');
    return r[0];
  },
  async evento(id) {
    const r = ok(await sb.from('v_eventos').select('*').eq('id', id));
    if (!r.length) throw new ErroApi('Evento não encontrado');
    return r[0];
  },
  async ajustarNivel(id, nivel, justificativa) {
    const r = ok(await sb.from('eventos').update({ nivel_manual: nivel || null, nivel_justificativa: nivel ? justificativa : null }).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a Direção ou o NMO podem ajustar o nível');
  },
  async pedirResumo(id, motivo, horas) {
    const agora = new Date();
    const r = ok(await sb.from('eventos').update({ resumo_solicitado_em: agora.toISOString(), resumo_prazo: new Date(agora.getTime() + horas * 3600e3).toISOString(),
      resumo_motivo: motivo || 'Solicitação da Direção' }).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a Direção ou o NMO podem solicitar o resumo');
  },
  resumos: async (eventoId) => ok(await sb.from('v_resumos').select('*').eq('evento_id', eventoId).order('numero', { ascending: false })),
  async salvarResumo(id, d) {
    const x = limpar(d, CAMPOS_RESUMO);
    if (!id) return ok(await sb.from('resumos').insert(x).select('id').single());
    const r = ok(await sb.from('resumos').update(x).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar este resumo');
    return r[0];
  },
  linhaEvento: async (eventoId) => ok(await sb.from('v_evento_linha').select('*').eq('evento_id', eventoId).order('criado_em', { ascending: false }).order('id', { ascending: false })),
  notaEvento: async (eventoId, texto) => ok(await sb.from('evento_linha').insert({ evento_id: eventoId, texto, tipo: 'nota', usuario_id: S.me.id })),
  excluirNota: async (id) => ok(await sb.from('evento_linha').delete().eq('id', id)),
  tipologias: async () => ok(await sb.from('tipologias').select('*').order('ordem').order('nome')),
  criterios: async () => ok(await sb.from('criterios').select('*').order('ordem').order('id')),
  async salvarTipologia(id, d) {
    const x = limpar(d, ['nome', 'categoria', 'grupo', 'ordem', 'ativa']);
    const r = id ? ok(await sb.from('tipologias').update(x).eq('id', id).select('id')) : [ok(await sb.from('tipologias').insert(x).select('id').single())];
    if (!r.length) throw new ErroApi('Somente a Direção ou o NMO podem alterar as tipologias');
  },
  async salvarCriterio(id, d) {
    const x = limpar(d, CAMPOS_CRITERIO);
    const r = id ? ok(await sb.from('criterios').update(x).eq('id', id).select('id')) : [ok(await sb.from('criterios').insert(x).select('id').single())];
    if (!r.length) throw new ErroApi('Somente a Direção ou o NMO podem alterar os critérios');
  },
  async excluirEvento(id) {
    const r = ok(await sb.from('eventos').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da base, o NMO ou a Direção podem excluir');
  },

  // ----- boletins das bases -----
  async boletins(f = {}) {
    let q = sb.from('v_boletins').select('*').order('data', { ascending: false }).order('id', { ascending: false });
    if (f.unidade_id) q = q.eq('unidade_id', f.unidade_id);
    if (f.limite) q = q.limit(f.limite);
    return ok(await q);
  },
  async ultimosBoletins() {
    const l = ok(await sb.from('v_boletins').select('*').order('data', { ascending: false }).order('id', { ascending: false }).limit(300));
    const por = {};
    l.forEach((b) => { if (!por[b.unidade_id]) por[b.unidade_id] = b; });
    return Object.values(por).sort((a, b) => (a.unidade_ordem || 0) - (b.unidade_ordem || 0));
  },
  async salvarBoletim(id, d) {
    const x = limpar(d, CAMPOS_BOLETIM);
    if (!id) return ok(await sb.from('boletins').insert(x).select('id').single());
    const r = ok(await sb.from('boletins').update(x).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar este boletim');
    return r[0];
  },
  async excluirBoletim(id) {
    const r = ok(await sb.from('boletins').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da base (ou quem registrou) pode excluir');
  },

  // ----- ficha das unidades (núcleos e bases) -----
  salvarFicha: async (id, obj) => ok(await sb.rpc('salvar_ficha_unidade', { p_id: Number(id), p: obj })),
  equipeUnidade: async (id) => ok(await sb.from('v_equipe').select('*').eq('unidade_id', id).neq('situacao', 'desligado').order('nome')),

  // ----- contratos, compras e TED -----
  async instrumentos(f = {}) {
    let q = sb.from('v_instrumentos').select('*');
    if (global_() && f.unidade_id) q = q.eq('unidade_id', f.unidade_id);
    for (const k of ['tipo', 'situacao']) if (f[k]) q = q.eq(k, f[k]);
    if (f.busca && termoBusca(f.busca)) {
      const b = termoBusca(f.busca);
      q = q.or(`objeto.ilike.*${b}*,numero.ilike.*${b}*,processo_sei.ilike.*${b}*,parceiro.ilike.*${b}*,responsavel.ilike.*${b}*`);
    }
    const l = ok(await q);
    return l.sort((a, b) => (a.vigencia_fim || '9999').localeCompare(b.vigencia_fim || '9999') || a.objeto.localeCompare(b.objeto));
  },
  async salvarInstrumento(id, d) {
    const x = limpar(d, CAMPOS_INSTR);
    if (x.valor != null) x.valor = Number(String(x.valor).replace(/\./g, '').replace(',', '.')) || null;
    if (!global_()) { if (!id) x.unidade_id = EU.unidade_id; else delete x.unidade_id; }
    if (!id) return ok(await sb.from('instrumentos').insert(x).select('id').single());
    const r = ok(await sb.from('instrumentos').update(x).eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Você não pode editar este registro');
  },
  async excluirInstrumento(id) {
    const r = ok(await sb.from('instrumentos').delete().eq('id', id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da unidade ou a Direção pode excluir');
  },

  // ----- documentos e relatórios (Storage) -----
  async documentos(unidadeId) {
    let q = sb.from('v_documentos').select('*').order('criado_em', { ascending: false });
    if (unidadeId) q = q.eq('unidade_id', unidadeId);
    return ok(await q);
  },
  async enviarDocumento(unidadeId, arquivo, meta) {
    if (arquivo.size > 25 * 1024 * 1024) throw new ErroApi('Arquivo maior que 25 MB');
    const limpo = arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
    const caminho = `${unidadeId}/${Date.now()}-${limpo}`;
    const up = await sb.storage.from('documentos').upload(caminho, arquivo, { contentType: arquivo.type || 'application/octet-stream', upsert: false });
    if (up.error) throw traduzir(up.error);
    const r = await sb.from('documentos').insert({ unidade_id: Number(unidadeId), titulo: meta.titulo || arquivo.name, categoria: meta.categoria || 'documento',
      descricao: meta.descricao || null, caminho, nome_arquivo: arquivo.name, tamanho: arquivo.size, tipo_mime: arquivo.type || null }).select('id').single();
    if (r.error) { await sb.storage.from('documentos').remove([caminho]); throw traduzir(r.error); }
    return r.data;
  },
  async linkDocumento(caminho, baixar) {
    const r = await sb.storage.from('documentos').createSignedUrl(caminho, 120, baixar ? { download: baixar } : undefined);
    if (r.error) throw traduzir(r.error);
    return r.data.signedUrl;
  },
  async excluirDocumento(doc) {
    const r = ok(await sb.from('documentos').delete().eq('id', doc.id).select('id'));
    if (!r.length) throw new ErroApi('Somente a coordenação da unidade (ou quem enviou) pode excluir');
    await sb.storage.from('documentos').remove([doc.caminho]);
  },

  // ----- relatório (panorama) -----
  ultimoPanorama: async () => ok(await sb.from('panoramas').select('*').order('criado_em', { ascending: false }).limit(1))[0] || null,
  salvarPanorama: async (d) => ok(await sb.from('panoramas').insert(limpar(d, ['titulo', 'data', 'contextualizacao'])).select('id').single()),

  // ----- operação em campo -----
  // null = as tabelas ainda não existem (falta a atualização 09)
  async operacoes() {
    const r = await sb.from('operacoes').select('*').order('data_inicio', { ascending: false });
    if (r.error && /schema cache|does not exist/i.test(r.error.message)) return null;
    return ok(r);
  },
  async operacao(id) {
    const fichas = async () => {
      const tudo = [];
      for (let i = 0; ; i += 1000) {
        const p = ok(await sb.from('op_fichas').select('*').eq('operacao_id', id).order('registro').range(i, i + 999));
        tudo.push(...p);
        if (p.length < 1000) return tudo;
      }
    };
    const [op, f, decisoes, registros] = await Promise.all([
      sb.from('operacoes').select('*').eq('id', id).single(), fichas(),
      sb.from('op_decisoes').select('chave, decisao, criado_em, usuario:perfis(nome)').eq('operacao_id', id),
      sb.from('op_registros').select('*, usuario:perfis(nome)').eq('operacao_id', id)]);
    return { op: ok(op), fichas: f, decisoes: ok(decisoes), registros: ok(registros) };
  },
  async opCriar(d) {
    const v = limpar(d, ['nome', 'tipologia', 'local', 'data_inicio', 'data_fim']);
    if (v.data_fim < v.data_inicio) throw new ErroApi('O fim não pode ser antes do início');
    return ok(await sb.from('operacoes').insert(v).select('id').single());
  },
  async opContagens(ids) {
    const r = await Promise.all(ids.map(async (id) => [id, (await sb.from('op_fichas').select('registro', { count: 'exact', head: true }).eq('operacao_id', id)).count || 0]));
    return Object.fromEntries(r);
  },
  opEditar: async (id, d) => ok(await sb.from('operacoes').update(limpar(d, ['nome', 'tipologia', 'local', 'data_inicio', 'data_fim', 'api_ativa'])).eq('id', id)),
  opSincronizar: async (id, fichas, forcar) => ok(await sb.rpc('op_sincronizar', { p_op: id, p_fichas: fichas, p_origem: 'csv', p_forcar: !!forcar })),
  async opFichaPapel(id, ficha) {
    const r = await sb.rpc('op_ficha_papel', { p_op: id, p_ficha: ficha });
    if (r.error && /schema cache/i.test(r.error.message)) throw new ErroApi('Falta rodar a atualização 11 no banco de dados. A ficha ainda não foi salva.');
    return ok(r);
  },
  opApagarPapel: async (id, registro) => ok(await sb.rpc('op_apagar_papel', { p_op: id, p_registro: registro || null })),
  async opLerRedcap(id, forcar) {
    const r = await sb.functions.invoke('ler-redcap', { body: { operacao: id, forcar: !!forcar } });
    if (!r.error) return r.data;
    let m = '';
    try { m = (await r.error.context.json()).erro; } catch (_) { /* sem detalhe */ }
    throw new ErroApi(m || 'Não foi possível ler o REDCap agora. O painel continua com a última leitura.');
  },
  opDecidir: async (id, chave, decisao, descricao) => ok(await sb.from('op_decisoes').insert({ operacao_id: id, chave, decisao, descricao })),
  opDesfazer: async (id, chave) => ok(await sb.from('op_decisoes').delete().eq('operacao_id', id).eq('chave', chave)),
  // se outra pessoa salvou o mesmo dia nesse meio tempo, não sobrescreve
  async opSalvarRegistro(id, data, r) {
    const x = limpar(r, ['efetivo', 'entradas', 'saidas', 'previstas', 'textos', 'concluido']);
    const conflito = new ErroApi('Outra pessoa salvou este dia enquanto você preenchia. Copie o que escreveu, recarregue a página e junte as informações.');
    if (!r.atualizado_em) {
      const q = await sb.from('op_registros').insert({ ...x, operacao_id: id, data });
      if (q.error && /duplicate key/i.test(q.error.message)) throw conflito;
      return ok(q);
    }
    const q = ok(await sb.from('op_registros').update(x).eq('operacao_id', id).eq('data', data).eq('atualizado_em', r.atualizado_em).select('data'));
    if (!q.length) throw conflito;
  },
  opAcessos: async (id) => ok(await sb.from('op_acessos').select('usuario_id').eq('operacao_id', id).order('criado_em')),
  opDarAcesso: async (id, usuario) => ok(await sb.from('op_acessos').insert({ operacao_id: id, usuario_id: usuario })),
  opTirarAcesso: async (id, usuario) => ok(await sb.from('op_acessos').delete().eq('operacao_id', id).eq('usuario_id', usuario)),

  // ----- auditoria -----
  auditoria: async () => ok(await sb.from('v_auditoria').select('*').order('id', { ascending: false }).limit(300)),
};

// Exporta uma lista para CSV (abre no Excel)
function baixarCSV(nome, linhas, colunas) {
  const esc = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const corpo = [colunas.map((c) => esc(c[1])).join(';'),
    ...linhas.map((l) => colunas.map(([k]) => esc(typeof k === 'function' ? k(l) : l[k])).join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + corpo], { type: 'text/csv;charset=utf-8' }));
  a.download = `fnsus-${nome}-${hojeLocal()}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

window.D = D;
window.baixarCSV = baixarCSV;
})();

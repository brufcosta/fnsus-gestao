// Camada de dados: traduz as operações da interface para o Supabase.
// As permissões reais ficam no banco (Row Level Security em supabase/schema.sql).
(function () {
'use strict';

const CFG = window.FNSUS_CONFIG || {};
const CONFIGURADO = /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1))/.test(CFG.SUPABASE_URL || '') && CFG.SUPABASE_ANON_KEY && !/SUA-CHAVE/.test(CFG.SUPABASE_ANON_KEY);
const sb = CONFIGURADO ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

const TURNOS = {
  M: ['Manhã', '07:00', '13:00'], T: ['Tarde', '13:00', '19:00'], N: ['Noite', '19:00', '07:00'],
  D: ['Diurno 12h', '07:00', '19:00'], P: ['Plantão 24h', '07:00', '07:00'], E: ['Expediente', '08:00', '17:00'],
  S: ['Sobreaviso', null, null], X: ['Missão / Deslocamento', null, null],
};

class ErroApi extends Error {
  constructor(msg, status) { super(msg); this.status = status; }
}
function traduzir(e) {
  const m = (e && (e.message || e.msg || e.error_description)) || String(e);
  if (/JWT expired|invalid JWT|not authenticated|Auth session missing/i.test(m)) return new ErroApi('Sessão expirada. Entre novamente.', 401);
  if (/Invalid login credentials/i.test(m)) return new ErroApi('E-mail ou senha inválidos');
  if (/Database error saving new user|sem convite/i.test(m)) return new ErroApi('Este e-mail não tem convite. Peça o cadastro à coordenação da sua unidade.');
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

const CAMPOS_PROF = ['nome', 'cpf', 'matricula', 'data_nascimento', 'sexo', 'email', 'telefone', 'endereco',
  'contato_emergencia', 'categoria', 'cargo', 'registro_conselho', 'vinculo', 'carga_horaria', 'data_admissao',
  'unidade_id', 'situacao', 'observacoes'];
const CAMPOS_TAREFA = ['titulo', 'descricao', 'tipo', 'unidade_id', 'responsavel_id', 'prioridade', 'status', 'progresso', 'data_inicio', 'prazo'];
const CAMPOS_UNIDADE = ['nome', 'sigla', 'tipo', 'uf', 'cidade', 'ativa'];

const ORDEM_STATUS = { concluida: 2, cancelada: 3 };
const ORDEM_PRIOR = { critica: 0, alta: 1, media: 2, baixa: 3 };

// Usuário logado (preenchido em me())
let EU = null;
const global_ = () => EU && ['admin', 'diretor'].includes(EU.perfil);

const D = {
  configurado: CONFIGURADO,
  turnos: TURNOS,

  // ----- autenticação -----
  async entrar(email, senha) { ok(await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha })); },
  async sair() { await sb.auth.signOut(); EU = null; },
  async primeiroAcesso(email, senha) {
    const r = ok(await sb.auth.signUp({ email: email.trim().toLowerCase(), password: senha }));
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
  unidades: async () => ok(await sb.from('unidades').select('*').order('tipo', { ascending: false }).order('nome')),
  criarUnidade: async (d) => ok(await sb.from('unidades').insert(limpar(d, CAMPOS_UNIDADE)).select('id').single()),
  editarUnidade: async (id, d) => ok(await sb.from('unidades').update(limpar(d, CAMPOS_UNIDADE)).eq('id', id)),

  // ----- usuários e convites -----
  usuarios: async () => ok(await sb.from('v_usuarios').select('*').order('nome')),
  convites: async () => ok(await sb.from('convites').select('*').order('criado_em', { ascending: false })),
  async convidar(d) {
    const c = limpar(d, ['email', 'nome', 'perfil', 'unidade_id', 'profissional_id']);
    c.email = String(c.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) throw new ErroApi('E-mail inválido');
    if (EU.perfil === 'coordenador') { c.unidade_id = EU.unidade_id; c.perfil = 'profissional'; }
    if (!c.unidade_id && !['admin', 'diretor'].includes(c.perfil)) throw new ErroApi('Informe a unidade');
    const ja = ok(await sb.from('v_usuarios').select('id').eq('email', c.email));
    if (ja.length) throw new ErroApi('Já existe uma conta com este e-mail');
    ok(await sb.from('convites').insert(c));
    return c;
  },
  cancelarConvite: async (email) => ok(await sb.from('convites').delete().eq('email', email)),
  editarUsuario: async (id, d) => ok(await sb.rpc('atualizar_usuario', {
    alvo: id, p_nome: d.nome, p_perfil: d.perfil, p_unidade: d.unidade_id ? Number(d.unidade_id) : null,
    p_profissional: d.profissional_id ? Number(d.profissional_id) : null, p_ativo: !!Number(d.ativo),
  })),
  redefinirSenha: async (id) => ok(await sb.rpc('redefinir_senha', { alvo: id })),

  // ----- painel -----
  painel: async (unidade) => ok(await sb.rpc('painel', { p_unidade: unidade ? Number(unidade) : null })),

  // ----- tarefas -----
  async tarefas(f = {}) {
    let q = sb.from('v_tarefas').select('*');
    const un = global_() ? f.unidade_id : EU.unidade_id;
    if (un) q = q.eq('unidade_id', un);
    for (const k of ['status', 'prioridade', 'tipo']) if (f[k]) q = q.eq(k, f[k]);
    if (f.minhas) q = q.eq('responsavel_id', EU.id);
    if (f.atrasadas) q = q.eq('atrasada', true);
    if (f.busca && termoBusca(f.busca)) { const b = termoBusca(f.busca); q = q.or(`titulo.ilike.*${b}*,descricao.ilike.*${b}*`); }
    const l = ok(await q);
    return l.sort((a, b) => (ORDEM_STATUS[a.status] || 1) - (ORDEM_STATUS[b.status] || 1)
      || ORDEM_PRIOR[a.prioridade] - ORDEM_PRIOR[b.prioridade]
      || (a.prazo || '9999').localeCompare(b.prazo || '9999'));
  },
  async tarefa(id) {
    const t = ok(await sb.from('v_tarefas').select('*').eq('id', id).maybeSingle());
    if (!t) throw new ErroApi('Tarefa não encontrada');
    const gere = global_() || (EU.perfil === 'coordenador' && EU.unidade_id === t.unidade_id);
    t.pode_editar = gere || t.criado_por === EU.id || t.responsavel_id === EU.id;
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
    const [escalas, profissionais, ausencias] = await Promise.all([qe, qp, qa].map(async (q) => ok(await q)));
    return { mes, unidade_id: un, escalas, profissionais, ausencias };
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
        hora_inicio: x.hora_inicio || TURNOS[x.turno][1], hora_fim: x.hora_fim || TURNOS[x.turno][2],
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
    const f = limpar(d, ['profissional_id', 'data_inicio', 'data_fim', 'periodo_aquisitivo', 'tipo', 'observacao']);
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
      q = q.or(`nome.ilike.*${b}*,cpf.ilike.*${b}*,matricula.ilike.*${b}*,cargo.ilike.*${b}*`);
    }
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

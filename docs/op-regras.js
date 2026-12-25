// Operação em campo: leitura das fichas do REDCap e regras de limpeza.
// Sem tela e sem banco, para poder ser testado à parte.
(function (raiz) {
'use strict';
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Opções da ficha (código no REDCap → texto)
const OPCOES = {
  unidade: { 1: 'USA', 2: 'SIV', 3: 'USB', 4: 'Posto' },
  sexo: { 1: 'F', 2: 'M' },
  tipo_vitima: { 1: 'Cliente', 2: 'Atleta', 3: 'Staff', 4: 'Produção', 5: 'Outros' },
  tipo_ocorrencia: { 1: 'Clínico', 2: 'Trauma', 3: 'Psiquiátrico', 4: 'Obstétrico' },
  gravidade: { 1: 'Leve', 2: 'Moderado', 3: 'Severo' },
};
// Títulos da ficha, para o arquivo exportado com rótulos
const ROTULOS = {
  record_id: 'ID do registro', data_evento: 'Data', local: 'Local', num_ocorrencia: 'Nº Ocorrência', horario: 'Horário', unidade: 'Unidade de atendimento',
  sexo: 'Sexo', dn: 'Data de nascimento', idade: 'Idade (anos)', tipo_vitima: 'Tipo de vítima', tipo_ocorrencia: 'Tipo de ocorrência', gravidade: 'Gravidade da ocorrência',
  acidente_trabalho: 'Acidente de Trabalho', hipotese_diagnostica: 'Hipótese diagnóstica', recusa: 'Houve recusa de atendimento?',
  desfecho: 'Desfecho', atendimento_eventos_massa_complete: 'Complete?',
};
const OBRIGATORIOS = ['record_id', 'data_evento', 'local', 'num_ocorrencia', 'horario', 'tipo_ocorrencia', 'gravidade'];
// Datas da ficha (código no REDCap → dia)
const DATAS = { 1: '2027-01-04', 2: '2027-01-05', 3: '2027-01-06' };

function opcao(campo, v) {
  const t = String(v ?? '').trim();
  if (!t) return null;
  if (OPCOES[campo][t]) return OPCOES[campo][t];
  return Object.values(OPCOES[campo]).find((o) => norm(o) === norm(t)) || null;
}
function simNao(v) {
  const t = norm(v);
  return ['1', 'sim', 'yes'].includes(t) ? true : ['0', 'nao', 'no'].includes(t) ? false : null;
}
// Aceita 2027-01-05 11:04:00, 05-01-2027 11:04 e 05/01/2027 11:04. Devolve texto ISO, sem fuso.
function dataHora(v) {
  const t = String(v ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/), p;
  if (m) p = [m[1], m[2], m[3], m[4], m[5], m[6]];
  else {
    m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    p = [m[3], m[2], m[1], m[4], m[5], m[6]];
  }
  const [a, me, d, h, mi, s] = p.map((x) => Number(x || 0));
  const dt = new Date(Date.UTC(a, me - 1, d, h, mi, s));
  if (dt.getUTCMonth() !== me - 1 || dt.getUTCDate() !== d || h > 23 || mi > 59) return null;
  return dt.toISOString().slice(0, 19);
}
// Dia e horário da ficha. Sem horário, guarda 00:00:01, para não confundir com um atendimento à meia-noite.
const SEM_HORA = '00:00:01';
function quandoFoi(r) {
  const v = String(r.data_evento ?? '').trim(), d = dataHora(DATAS[v] || v), h = String(r.horario ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!d) return null;
  return h && Number(h[1]) < 24 && Number(h[2]) < 60 ? `${d.slice(0, 10)}T${h[1].padStart(2, '0')}:${h[2]}:00` : d.slice(0, 10) + 'T' + SEM_HORA;
}
function idadeEm(nasc, quando) {
  const n = dataHora(nasc), q = dataHora(quando);
  if (!n || !q) return null;
  const i = Number(q.slice(0, 4)) - Number(n.slice(0, 4)) - (q.slice(5, 10) < n.slice(5, 10) ? 1 : 0);
  return i >= 0 && i <= 120 ? i : null;
}
// Uma linha do REDCap → uma ficha do sistema. A data de nascimento vira idade e não segue adiante.
function normalizarFicha(r) {
  // A idade do REDCap é calculada na data em que a ficha é salva; com a data de nascimento, vale a idade no dia do evento
  const quando = quandoFoi(r), noDia = idadeEm(r.dn, quando), idade = noDia != null ? noDia : String(r.idade ?? '').trim() !== '' ? Math.floor(Number(String(r.idade).replace(',', '.'))) : null;
  const loc = String(r.local ?? '').match(/\d+/);
  const comp = norm(r.atendimento_eventos_massa_complete);
  const tx = (v) => String(v ?? '').trim() || null;
  return {
    registro: String(r.record_id ?? '').trim(), id_atendimento: tx(r.num_ocorrencia), relancamento: false, motivo_relancamento: null, coletado_em: quando, unidade: opcao('unidade', r.unidade),
    local_num: loc ? Number(loc[0]) : null, sexo: opcao('sexo', r.sexo), idade: idade != null && idade >= 0 && idade <= 120 ? idade : null,
    tipo_vitima: opcao('tipo_vitima', r.tipo_vitima), tipo_ocorrencia: opcao('tipo_ocorrencia', r.tipo_ocorrencia), gravidade: opcao('gravidade', r.gravidade),
    acidente_trabalho: simNao(r.acidente_trabalho), hipotese: tx(r.hipotese_diagnostica), recusa: simNao(r.recusa), desfecho: tx(r.desfecho),
    completa: !comp || comp === '2' || comp === 'complete' || comp === 'completo',
  };
}

function lerCSV(texto) {
  const t = String(texto).replace(/^\uFEFF/, '');
  const prim = t.slice(0, (t.indexOf('\n') + 1 || t.length + 1) - 1).replace(/"[^"]*"/g, '');
  const sep = [',', ';', '\t'].sort((a, b) => prim.split(b).length - prim.split(a).length)[0];
  const linhas = [];
  let lin = [], cel = '', asp = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (asp) { if (c === '"') { if (t[i + 1] === '"') { cel += '"'; i++; } else asp = false; } else cel += c; }
    else if (c === '"') asp = true;
    else if (c === sep) { lin.push(cel); cel = ''; }
    else if (c === '\n') { lin.push(cel); linhas.push(lin); lin = []; cel = ''; }
    else if (c !== '\r') cel += c;
  }
  if (cel || lin.length) { lin.push(cel); linhas.push(lin); }
  return linhas.filter((l) => l.some((x) => x.trim()));
}
// Arquivo CSV → fichas prontas para o banco
function fichasDoCSV(texto) {
  const [cab, ...linhas] = lerCSV(texto);
  if (!cab) throw new Error('O arquivo está vazio.');
  const porRotulo = Object.fromEntries(Object.entries(ROTULOS).map(([k, v]) => [norm(v), k]));
  const campos = cab.map((c) => (ROTULOS[c.trim()] ? c.trim() : porRotulo[norm(c)] || null));
  const falta = OBRIGATORIOS.filter((c) => !campos.includes(c));
  if (falta.length) throw new Error(`Este arquivo não parece ser a exportação da ficha. Faltam as colunas: ${falta.map((c) => ROTULOS[c]).join(', ')}.`);
  const fichas = linhas.map((l) => { const o = {}; campos.forEach((c, i) => { if (c && !(c in o)) o[c] = l[i]; }); return normalizarFicha(o); }).filter((f) => f.registro);
  const vistos = new Set();
  fichas.forEach((f) => { if (vistos.has(f.registro)) throw new Error(`O registro ${f.registro} aparece duas vezes no arquivo. Exporte de novo pelo REDCap.`); vistos.add(f.registro); });
  if (!fichas.length) throw new Error('O arquivo não tem nenhuma ficha.');
  return fichas;
}

// Texto digitado → tema
const TEMAS = [
  ['Dor torácica', /toracic|\bpeito\b|precordial|infarto|\biam\b|\bsca\b/],
  ['Intercorrência na gestação', /gesta|gravid|contrac|obstet/],
  ['Cefaleia', /cefal|dor de cabeca|enxaqueca/],
  ['Mal-estar por calor', /calor|insola|desidrat|exaust|mal[- ]?estar|intermac/],
  ['Hipertensão', /hipertens|pressao alta|\bhas\b|pico hipert/],
  ['Hipotensão', /hipotens|pressao baixa/],
  ['Hipoglicemia ou hiperglicemia', /glicemi|diabet/],
  ['Náusea, vômito ou diarreia', /nause|vomit|emese|enjoo|diarr|gastroent/],
  ['Síncope ou lipotimia', /sincop|desmai|lipotim/],
  ['Convulsão', /convuls|epilep/],
  ['Intoxicação por álcool ou drogas', /alcool|etilic|embriag|intoxica|droga|overdose/],
  ['Fratura ou luxação', /fratur|luxac/],
  ['Entorse ou contusão', /entors|torcao|contus|queda|trauma/],
  ['Ferimento', /escoria|corte|cortant|ferimen|lacera|abras/],
  ['Ansiedade ou crise de pânico', /ansie|panico/],
  ['Alergia', /alerg|urticari|anafil/],
  ['Falta de ar', /dispne|falta de ar|asma|bronco/],
  ['Dor abdominal', /abdom|epigas|colica|gastrit/],
  ['Dor lombar ou muscular', /lomba|mialg|muscul|caimbra/],
];
const tema = (t) => (!norm(t) ? 'Não informada' : (TEMAS.find((g) => g[1].test(norm(t))) || ['Outras hipóteses'])[0]);
const FAIXAS = [['Lactente (menos de 2 anos)', 0, 2], ['Pré-escolar (2 a < 6 anos)', 2, 6], ['Escolar (6 a < 10 anos)', 6, 10],
  ['Adolescente (10 a 19 anos)', 10, 20], ['Adulto (20 a 59 anos)', 20, 60], ['Idoso (60 anos ou mais)', 60, 121]];
const SEM_IDADE = 'Idade não informada';
const faixa = (i) => (i == null ? SEM_IDADE : FAIXAS.find((f) => i >= f[1] && i < f[2])[0]);

// "012" e "12" são o mesmo número de ocorrência
function idPadrao(v) {
  const n = String(v ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return n || null;
}
const COMPARA = [['tipo_ocorrencia', 'Tipo'], ['hipotese', 'Hipótese'], ['sexo', 'Sexo'], ['idade', 'Idade'], ['local', 'Local'], ['unidade', 'Unidade'], ['gravidade', 'Gravidade'], ['tipo_vitima', 'Vítima']];
// Campos que precisam ser todos iguais para suspeitar que o paciente é o mesmo
const PACIENTE = ['sexo', 'idade', 'tipo_ocorrencia', 'gravidade', 'unidade', 'tipo_vitima', 'tema'];
// Só compara horários quando as duas fichas têm; a diferença aceita é de 15 minutos
const minutos = (f) => f.hora * 60 + Number(f.coletado_em.slice(14, 16));
const horaPerto = (a, b) => a.hora == null || b.hora == null || Math.abs(minutos(a) - minutos(b)) <= 15;
const mesmoPaciente = (a, b) => horaPerto(a, b) && a.sexo && a.idade != null && PACIENTE.every((k) => a[k] === b[k]);

// Situações: valida, repetida, incompleta, fora
function limpar(fichas, decisoes, op) {
  const dec = Object.fromEntries((decisoes || []).map((d) => [d.chave, d.decisao]));
  const comHora = (f) => !!f.coletado_em && f.coletado_em.slice(11, 19) !== SEM_HORA, temHora = fichas.some(comHora);
  const todas = fichas.map((f) => ({ ...f, id: idPadrao(f.id_atendimento), local: f.local_num ? 'Posto ' + f.local_num : null, tema: tema(f.hipotese), faixa: faixa(f.idade),
    dia: f.coletado_em ? f.coletado_em.slice(0, 10) : null, hora: comHora(f) ? Number(f.coletado_em.slice(11, 13)) : null, st: 'valida', conferir: false }))
    .sort((a, b) => a.registro.localeCompare(b.registro, 'pt-BR', { numeric: true }));
  const casos = [];
  const caso = (chave, titulo, texto, a, b, par) => casos.push({ chave, titulo, texto, a, b, par, decisao: dec[chave] || null });
  todas.forEach((f) => {
    if (!f.tipo_ocorrencia && !f.gravidade) f.st = 'incompleta';
    else if (f.dia && (f.dia < op.data_inicio || f.dia > op.data_fim)) f.st = 'fora';
  });
  const juntar = (l, chave) => { const g = new Map(); l.forEach((f) => { const k = chave(f); g.set(k, [...(g.get(k) || []), f]); }); return [...g.values()].filter((x) => x.length > 1); };
  // mesmo número, no mesmo posto e no mesmo dia (na ordem em que chegaram ao REDCap)
  juntar(todas.filter((f) => f.st === 'valida' && f.id && f.local_num && f.dia), (f) => [f.id, f.local_num, f.dia].join('|')).forEach((g) => g.forEach((b, i) => {
    const antes = g.slice(0, i).filter((x) => x.st === 'valida');
    if (!antes.length) return;
    if (antes.some((a) => a.coletado_em === b.coletado_em && COMPARA.every(([k]) => a[k] === b[k]))) { b.st = 'repetida'; return; }
    const a = antes[antes.length - 1];
    caso(`id:${a.registro}:${b.registro}`, 'Mesmo número em fichas diferentes', `A ocorrência nº ${b.id} aparece mais de uma vez no ${b.local}, no mesmo dia, e os dados não são iguais.`, a, b, true);
  }));
  const vivas = todas.filter((f) => f.st === 'valida');
  // mesmo número em outro posto ou dia: só chama atenção se o paciente também parecer o mesmo
  juntar(vivas.filter((f) => f.id), (f) => f.id).forEach((g) => g.forEach((b, i) => {
    const a = g.slice(0, i).reverse().find((x) => (x.local_num !== b.local_num || x.dia !== b.dia) && mesmoPaciente(x, b));
    if (a) caso(`num:${a.registro}:${b.registro}`, 'Mesma ocorrência em outro posto ou dia', `A ocorrência nº ${b.id} aparece com o mesmo paciente, mas com posto ou data diferente. Pode ser erro ao marcar.`, a, b, true);
  }));
  // números diferentes, paciente igual em tudo
  juntar(vivas.filter((f) => f.local_num && f.dia), (f) => [f.local_num, f.dia].join('|')).forEach((g) => g.forEach((b, i) => {
    const a = g.slice(0, i).reverse().find((x) => x.id !== b.id && mesmoPaciente(x, b));
    if (a) caso(`par:${a.registro}:${b.registro}`, 'Paciente igual com outro número', 'Mesmo posto e dia, horário próximo e os mesmos dados do paciente. O número pode ter sido digitado errado.', a, b, true);
  }));
  vivas.forEach((f) => {
    const falta = [[f.id, 'nº da ocorrência'], [f.dia, 'data'], [!f.dia || !temHora || f.hora != null, 'horário'], [f.local_num, 'local'], [f.tipo_ocorrencia, 'tipo de ocorrência'], [f.gravidade, 'gravidade']].filter(([v]) => !v).map(([, n]) => n);
    if (falta.length) caso(`inc:${f.registro}`, 'Ficha incompleta', `Falta: ${falta.join(', ')}.`, null, f, false);
  });
  casos.forEach((c) => { if (c.decisao === 'nao_contar') c.b.st = c.par ? 'repetida' : 'incompleta'; });
  // Uma ficha já retirada por uma decisão não precisa de outra
  const abertos = casos.filter((c) => !c.decisao && c.b.st === 'valida' && (!c.a || c.a.st === 'valida'));
  abertos.forEach((c) => { c.b.conferir = true; if (c.a) c.a.conferir = true; });
  const n = (s) => todas.filter((f) => f.st === s).length;
  return { todas, validas: todas.filter((f) => f.st === 'valida'), casos, abertos, temHora, repetidas: n('repetida'), incompletas: n('incompleta'), fora: n('fora') };
}
raiz.OpRegras = { OPCOES, OBRIGATORIOS, ROTULOS, COMPARA, FAIXAS, SEM_IDADE, TEMAS, norm, normalizarFicha, lerCSV, fichasDoCSV, limpar, idPadrao, tema, faixa, dataHora, idadeEm };
})(typeof window !== 'undefined' ? window : globalThis);

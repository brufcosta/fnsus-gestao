// Operações: missões, fichas do REDCap, conferência, informe diário e relatório
(function () {
'use strict';
const R = window.OpRegras;
const NAO = 'Não informado';
const GRAV = [['Leve', '#13a05a'], ['Moderado', '#f0b800'], ['Severo', '#c9252d']], CINZA = '#8a96a8';
const SEXO = [['F', 'Feminino', '#f47230'], ['M', 'Masculino', '#2f80e2']];
const corG = (g) => (GRAV.find((x) => x[0] === g) || [0, CINZA])[1];
const TIPOS = Object.values(R.OPCOES.tipo_ocorrencia), UNIDADES = ['Posto', 'USB', 'SIV', 'USA'], VITIMAS = Object.values(R.OPCOES.tipo_vitima);
const PERFIS = ['Enfermeiro', 'Médico', 'Técnico de Enfermagem', 'Comunicação de Risco e Engajamento Comunitário (CORE)', 'Cuidado e Atenção à Saúde das Equipes (CASE)',
  'Gestão', 'Logística', 'Saúde Mental e Atenção Psicossocial (SMAPS)', 'Administrativo'];
const TEXTOS = [['agenda', 'Agenda descritiva'], ['articulacoes', 'Articulações e Pactuações'], ['logistica', 'Logística e suprimentos'], ['comunicacao', 'Comunicação'],
  ['recursos', 'Recursos críticos'], ['desafios', 'Desafios encontrados'], ['encaminhamentos', 'Encaminhamentos (um por linha)']];
const ESPECIAIS = { severos: ['severos', 'Gravidade severa', '#c9252d', (x) => x.gravidade === 'Severo'], recusas: ['recusas', 'Recusa de atendimento', '#f47230', (x) => x.recusa],
  acidentes: ['acidentes de trabalho', 'Acidente de trabalho', '#7b61c9', (x) => x.acidente_trabalho] };

const novoFiltro = () => ({ local: '', gravidade: '', hora: '', tipo_ocorrencia: '', unidade: '', tipo_vitima: '', tema: '', idade: '', intervalo: '', sexo: '', especial: '' });
let E = null; // estado da área (recomeça quando muda o usuário)
let relogio = null, missaoAtual = null;
function estado() {
  if (!E || E.usuario !== S.me.id || E.missao !== missaoAtual) {
    E = { usuario: S.me.id, missao: missaoAtual, dia: '', busca: '', verIdade: 'sexo', f: novoFiltro(), mais: 10, rasc: {}, sujo: new Set(), regDia: null, relDia: null, relNum: null, relLocal: null, modo: 'oficial', blocos: new Set(BLOCOS.map((b) => b[0])) };
  }
  return E;
}

const dm = (iso) => dataBR(iso).slice(0, 5);
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSem = (iso) => `${dataBR(iso).slice(0, 5)}, ${SEMANA[new Date(iso + 'T12:00:00Z').getUTCDay()]}`;
const quando = (x) => (!x.dia ? 'sem data' : dm(x.dia) + (x.hora == null ? '' : ', ' + hm(x.coletado_em)));
const hm = (iso) => (iso ? `${iso.slice(11, 13)}h${iso.slice(14, 16)}` : '—');
const horaAgora = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`; };
const dec = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const p1 = (a, b) => dec(b ? (a / b) * 100 : 0) + '%';
const nx = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const soma = (l) => l.reduce((a, b) => a + (Number(b) || 0), 0);
const contar = (l, k, v) => l.filter((x) => x[k] === v).length;
const inteiro = (v) => Math.max(0, Math.floor(Number(v) || 0));
const regVazio = () => ({ efetivo: {}, entradas: 0, saidas: 0, previstas: [], textos: {}, concluido: false, atualizado_em: null });
const efetivoDe = (r) => soma(PERFIS.map((p) => r.efetivo[p]));

// ---------- dados ----------
const opEdita = () => ['admin', 'diretor', 'op_editor'].includes(S.me.perfil);
const opEnvia = () => ['admin', 'op_editor'].includes(S.me.perfil);
const rotaM = (M) => `#/operacao/${M.op.id}`;
async function carregar(id) {
  const op = (S.operacoes || []).find((o) => String(o.id) === String(id));
  if (!op) return null;
  const d = await D.operacao(op.id);
  const limpo = R.limpar(d.fichas, d.decisoes, d.op);
  const dias = [];
  for (let x = d.op.data_inicio; x <= d.op.data_fim; x = addDias(x, 1)) dias.push(x);
  const conferir = new Set(limpo.abertos.map((c) => c.b.registro)); // esperam análise: só entram no oficial se alguém inserir
  const validas = limpo.validas.map((x) => ({ ...x, conferir: conferir.has(x.registro), local: x.local || NAO, unidade: x.unidade || NAO, tipo_ocorrencia: x.tipo_ocorrencia || NAO,
    tipo_vitima: x.tipo_vitima || NAO, gravidade: x.gravidade || NAO }));
  const hoje = hojeISO();
  return { op: d.op, limpo, validas, dias, decisoes: d.decisoes, regs: Object.fromEntries(d.registros.map((r) => [r.data, r])), hoje,
    ref: hoje < dias[0] ? dias[0] : hoje > dias[dias.length - 1] ? dias[dias.length - 1] : hoje };
}
// ---------- dado oficial e dado preliminar ----------
// Oficial: fichas válidas (entram sozinhas) e as que uma pessoa mandou inserir. Preliminar: soma as que ainda esperam análise.
// Só quem pode editar Operações vê o preliminar; os perfis de consulta recebem sempre o oficial.
const modoAtual = () => (opEdita() ? E.modo : 'oficial');
const visao = (M) => { const modo = modoAtual(); return { ...M, modo, espera: M.validas.filter((x) => x.conferir).length, validas: modo === 'oficial' ? M.validas.filter((x) => !x.conferir) : M.validas }; };
const trocaModo = (M) => `<div class="troca" role="group" aria-label="Situação dos dados">${[['oficial', 'Oficial'], ['preliminar', 'Preliminar']].map(([k, t]) => `<button type="button" data-modo="${k}" class="${M.modo === k ? 'sel' : ''}" aria-pressed="${M.modo === k}">${t}</button>`).join('')}</div>`;
const faixaDados = (M) => `<div class="cartao dado ${M.modo === 'oficial' ? 'of' : 'pre'}">${trocaModo(M)}<div>${M.modo === 'oficial'
  ? `<b>Dados oficiais</b><span>É o que os perfis de consulta veem.${M.espera ? ` ${nx(M.espera, 'ficha espera', 'fichas esperam')} análise e ainda não ${M.espera === 1 ? 'entrou' : 'entraram'}.` : ' Nenhuma ficha espera análise.'}</span>`
  : `<b>Dados preliminares, sujeitos a alteração</b><span>Só quem administra vê. ${M.espera ? `${M.espera === 1 ? 'Inclui 1 ficha que espera' : `Inclui ${M.espera} fichas que esperam`} análise.` : 'Nenhuma ficha espera análise: iguais aos oficiais.'}</span>`}</div></div>`;
// o que está sendo digitado vale na tela de registro; painel e relatório usam só o que foi salvo
const registro = (M, dia) => M.regs[dia] || regVazio();
function rascunho(M, dia) {
  if (!E.sujo.has(dia)) E.rasc[dia] = JSON.parse(JSON.stringify(registro(M, dia)));
  return E.rasc[dia];
}

// ---------- peças comuns ----------
function textoLeitura(M) {
  if (!M.op.lido_em) return 'nenhuma ficha recebida ainda';
  return `última leitura do REDCap em ${dataHoraBR(M.op.lido_em)}${M.op.lido_origem === 'csv' ? ' (arquivo enviado)' : ''}`;
}
const periodo = (M) => (M.dias.length === 1 ? dataBR(M.dias[0]) : `${dataBR(M.op.data_inicio)} a ${dataBR(M.op.data_fim)}`);
const topo = (M, sub, botoes = '') => `<div class="topo topo-op nao-imprimir"><div>${S.me.perfil.startsWith('op_') && (S.operacoes || []).length < 2 ? '' : '<a class="voltar" href="#/operacao">← Todas as missões</a>'}<h1>${esc(M.op.nome)}</h1><p class="sub" data-sub>${esc(sub)}</p></div><div class="acoes">${botoes}</div></div>`;
const linha = (campo, v, n, max, cor, partes, extra) => {
  const at = campo && E.f[campo], sel = at === v;
  return `<div class="uo-linha ${campo ? '' : 'fixa'} ${sel ? 'sel' : ''} ${at && !sel ? 'apagado' : ''}"><button type="button" class="uo-nome" ${campo ? `data-k="${campo}" data-v="${esc(v)}"` : 'tabindex="-1"'} title="${esc(v)}">${esc(v)}</button>
    <div class="uo-trilho"><div class="uo-barra" style="width:${(n / max) * 100}%" data-tip="${esc(v)}: ${n}">${n ? partes || `<span class="seg" style="width:100%;background:${cor}"></span>` : ''}</div></div><span class="uo-total"><b>${n}</b></span>${extra == null ? '' : `<span class="extra">${extra}</span>`}</div>`;
};
const partes = (l, defs) => defs.map(([nome, cor, fn]) => { const n = l.filter(fn).length; return n ? `<span class="seg" style="width:${(n / l.length) * 100}%;background:${cor}" data-tip="${nome}: ${n}"></span>` : ''; }).join('');
const leg = (cor, t) => `<i class="leg-q" style="background:${cor}"></i> ${t}`;
const comOutros = (ordem, l, campo) => [...ordem, ...[...new Set(l.map((x) => x[campo]))].filter((v) => !ordem.includes(v)).sort()];
const locais = (M) => comOutros([1, 2, 3, 4, 5, 6, 7].map((n) => 'Posto ' + n), M.validas, 'local');

// ---------- Idade exata (0 a 100 anos) ----------
const anos = (i) => (i === 0 ? 'menos de 1 ano' : i === 1 ? '1 ano' : i + ' anos');
const mediana = (v) => { const o = [...v].sort((a, b) => a - b), m = o.length >> 1; return o.length ? (o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2) : null; };
// uma coluna por ano de idade; por sexo: feminino para cima, masculino para baixo
function colunasIdade(l, modo, clicavel) {
  const com = l.filter((x) => x.idade != null), fim = Math.max(100, ...com.map((x) => x.idade)), por = Array.from({ length: fim + 1 }, () => []);
  com.forEach((x) => por[x.idade].push(x));
  const max = Math.max(4, ...por.map((a) => (modo === 'sexo' ? Math.max(contar(a, 'sexo', 'F'), contar(a, 'sexo', 'M')) : a.length))), h = (n) => `height:${(n / max) * 100}%`;
  const grad = [max, Math.round(max / 2)];
  return `<div class="ida ${modo}"><div class="ida-eixo">${(modo === 'sexo' ? [...grad.map((g) => [50 + (g / max) * 50, g]), [50, 0], ...grad.map((g) => [50 - (g / max) * 50, g])] : [...grad.map((g) => [(g / max) * 100, g]), [0, 0]]).map(([y, t]) => `<span style="bottom:${y}%">${t}</span>`).join('')}</div>
    <div class="ida-area" style="--n:${fim + 1}">${por.map((a, i) => {
      const f = contar(a, 'sexo', 'F'), m = contar(a, 'sexo', 'M'), at = E.f.idade !== '' && clicavel, tip = a.length ? (modo === 'sexo' ? `${f} F, ${m} M` : GRAV.map(([g]) => [g, contar(a, 'gravidade', g)]).filter((x) => x[1]).map(([g, n]) => `${n} ${g.toLowerCase()}`).join(', ')) : 'nenhum atendimento';
      return `<div class="ida-col ${i % 10 === 0 ? 'dez' : ''} ${at && Number(E.f.idade) !== i ? 'apagado' : ''}" ${clicavel ? `${a.length ? `data-k="idade" data-v="${i}"` : ''} data-tip="${anos(i)}: ${tip}"` : ''}>${modo === 'sexo'
        ? `<div class="cima">${f ? `<i style="${h(f)};background:${SEXO[0][2]}"></i>` : ''}</div><div class="baixo">${m ? `<i style="${h(m)};background:${SEXO[1][2]}"></i>` : ''}</div>`
        : `<div class="cima">${[...GRAV].reverse().map(([g, c]) => { const n = contar(a, 'gravidade', g); return n ? `<i style="${h(n)};background:${c}"></i>` : ''; }).join('')}</div>`}${i % 10 === 0 ? `<b>${i}</b>` : ''}</div>`;
    }).join('')}</div></div>`;
}
// todas as idades com o número escrito: a linha é a dezena, a coluna é o final
function tabelaIdade(l, clicavel) {
  const c = {}; l.forEach((x) => { if (x.idade != null) c[x.idade] = (c[x.idade] || 0) + 1; });
  const fim = Math.max(100, ...Object.keys(c).map(Number)), max = Math.max(1, ...Object.values(c));
  return `<div class="ida-tab"><span></span>${Array.from({ length: 10 }, (_, u) => `<span class="cab">final ${u}</span>`).join('')}${Array.from({ length: Math.floor(fim / 10) + 1 }, (_, d) => `<span class="cab">${d * 10}${d === 10 ? ' ou mais' : ` a ${d * 10 + 9}`}</span>${Array.from({ length: 10 }, (_, u) => {
    const i = d * 10 + u, n = c[i] || 0;
    return `<${clicavel && n ? `button type="button" data-k="idade" data-v="${i}"` : 'div'} class="cel ${n / max > 0.55 ? 'forte' : ''} ${n ? '' : 'zero'} ${clicavel && E.f.idade !== '' && Number(E.f.idade) !== i ? 'apagado' : ''}" style="--p:${n ? 12 + (n / max) * 88 : 0}%" ${clicavel ? `data-tip="${anos(i)}: ${n}"` : ''}><small>${i}</small><b>${n || ''}</b></${clicavel && n ? 'button' : 'div'}>`; }).join('')}`).join('')}</div>`;
}
function resumoIdade(l) {
  const v = l.map((x) => x.idade).filter((i) => i != null);
  return { v, min: v.length ? Math.min(...v) : null, max: v.length ? Math.max(...v) : null, med: mediana(v), sem: l.length - v.length };
}

// ---------- Atendimentos ----------
const limites = () => { const [a, b] = String(E.f.intervalo).split('-'); return [a === '' || a == null ? 0 : Number(a), b === '' || b == null ? 120 : Number(b)]; };
const noIntervalo = (i) => { const [a, b] = limites(); return i != null && i >= a && i <= b; };
const naBusca = (x) => (!E.dia || x.dia === E.dia) && noTexto(x);
const noTexto = (x) => (!E.busca || R.norm([x.id, x.tema, x.hipotese, x.local, x.tipo_ocorrencia, x.registro].join(' ')).includes(R.norm(E.busca)));
const semDia = (M, ...menos) => M.validas.filter((x) => noTexto(x) && Object.keys(E.f).every((k) => menos.includes(k) || E.f[k] === '' || passa(x, k)));
const passa = (x, k) => (k === 'especial' ? ESPECIAIS[E.f.especial][3](x) : k === 'hora' ? x.hora === Number(E.f.hora) : k === 'idade' ? (E.f.idade === 'NI' ? x.idade == null : x.idade === Number(E.f.idade))
  : k === 'intervalo' ? noIntervalo(x.idade) : x[k] === E.f[k]);
const filtrar = (M, menos) => M.validas.filter((x) => naBusca(x) && Object.keys(E.f).every((k) => k === menos || E.f[k] === '' || passa(x, k)));

function vAtendimentos(M0) {
  const M = visao(M0);
  const l = filtrar(M), base = M.validas.filter(naBusca), n = base.length;
  const barras = (campo, ordem, cor, pt, extra) => {
    const lc = filtrar(M, campo), its = comOutros(ordem, base, campo).map((v) => [v, lc.filter((x) => x[campo] === v)]), max = Math.max(1, ...its.map((i) => i[1].length));
    return its.map(([v, a]) => linha(campo, v, a.length, max, cor, pt && pt(a), extra && (a.length ? extra(a) : '—'))).join('');
  };
  const li = filtrar(M, 'idade'), lsx = filtrar(M, 'sexo'), ri = resumoIdade(li);
  const card = (at, sel, num, t, sub, cor) => `<button type="button" class="cartao aa-at ${sel ? 'sel' : ''}" style="--c:${cor}" ${at}><b>${num}</b><span>${t}</span><small>${sub}</small></button>`;
  const lg = filtrar(M, 'gravidade');
  const itG = [...GRAV, ...(contar(base, 'gravidade', NAO) ? [[NAO, CINZA]] : [])].map(([k, cor]) => ({ k, rotulo: k, cor, valor: contar(lg, 'gravidade', k), apagado: E.f.gravidade && E.f.gravidade !== k }));
  // por hora: um dia por cor (até 3 dias); acima disso, soma
  const lh = filtrar(M, 'hora').filter((x) => x.hora != null), dias = E.dia ? [E.dia] : M.dias, series = dias.length <= 3 ? dias.map((d) => [dm(d), (x) => x.dia === d]) : [['todos os dias', () => true]];
  const cores = E.dia || series.length === 1 ? ['#1a56b8'] : series.length === 2 ? ['#9cc0ef', '#1a56b8'] : ['#b9d3f4', '#5b97e0', '#143f8a'];
  const hIni = Math.min(7, ...base.filter((x) => x.hora != null).map((x) => x.hora)), hFim = Math.max(19, ...base.filter((x) => x.hora != null).map((x) => x.hora));
  const horas = Array.from({ length: hFim - hIni + 1 }, (_, i) => i + hIni).map((h) => [h, series.map(([, fn]) => lh.filter((x) => x.hora === h && fn(x)).length)]);
  const maior = Math.max(4, ...horas.flatMap((h) => h[1])), teto = maior * 1.15;
  const temas = [...new Set(base.map((x) => x.tema))], cont = (t) => contar(base, 'tema', t), fim = ['Outras hipóteses', 'Não informada'];
  const ordTemas = [...temas.filter((t) => !fim.includes(t)).sort((a, b) => cont(b) - cont(a) || a.localeCompare(b)), ...fim.filter((t) => temas.includes(t))];
  const temHip = M.validas.some((x) => x.hipotese);
  const legG = GRAV.map(([k, c]) => leg(c, k.toLowerCase())).join(' ');
  const ld = semDia(M), md = Math.max(1, ...M.dias.map((d) => contar(ld, 'dia', d)));
  const porDia = `<div class="cartao"><h2>Atendimentos por dia</h2><p class="sub">${legG} · clique para filtrar</p><div class="tabela-wrap liso"><table class="loc dias"><thead><tr><th>Dia</th><th>Atendimentos</th><th>Severos</th><th>Recusas</th><th>Acid. trab.</th></tr></thead><tbody>${M.dias.map((d) => { const a = ld.filter((x) => x.dia === d);
    return `<tr data-umdia="${d}" class="${E.dia === d ? 'sel' : E.dia ? 'apagado' : ''}"><td><button type="button" class="uo-nome" data-umdia="${d}">${diaSem(d)}</button></td><td><div class="bl2"><div class="uo-barra" style="width:${(a.length / md) * 78}%">${partes(a, [...GRAV, [NAO, CINZA]].map(([k, c]) => [k, c, (x) => x.gravidade === k]))}</div><b>${a.length}</b></div></td>${Object.values(ESPECIAIS).map((e) => { const q = a.filter(e[3]).length; return `<td class="num ${q ? '' : 'zero'}">${q}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div></div>`;
  const cTipo = `<div class="cartao"><h2>Tipo de ocorrência e gravidade</h2><p class="sub">${GRAV.map(([k, c]) => leg(c, k.toLowerCase())).join(' ')} · à direita, quanto é moderado ou severo</p><div class="com-extra">${barras('tipo_ocorrencia', TIPOS, '', (a) => partes(a, [...GRAV, [NAO, CINZA]].map(([k, c]) => [k, c, (x) => x.gravidade === k])), (a) => pct(a.filter((x) => ['Moderado', 'Severo'].includes(x.gravidade)).length, a.length))}</div></div>`;
  const cUnidade = `<div class="cartao"><h2>Unidade de atendimento</h2>${(() => { const lu = filtrar(M, 'unidade'), us = comOutros(UNIDADES, base, 'unidade').map((u, i) => [u, contar(lu, 'unidade', u), ['#143f8a', '#2f80e2', '#1a9c96', '#7b61c9', CINZA][i] || CINZA]);
      return `<div class="fatia">${us.map(([u, q, c]) => (q ? `<button type="button" data-k="unidade" data-v="${esc(u)}" class="${E.f.unidade && E.f.unidade !== u ? 'apagado' : ''}" style="flex:${q};background:${c}" data-tip="${esc(u)}: ${q}" aria-label="${esc(u)}: ${q}">${q / (lu.length || 1) > 0.09 ? q : ''}</button>` : '')).join('')}</div><ul class="eq-leg uni">${us.map(([u, q, c]) => `<li><button type="button" data-k="unidade" data-v="${esc(u)}" class="${E.f.unidade === u ? 'sel' : ''}">${leg(c, esc(u))} <b>${q}</b> <span class="sub">${pct(q, lu.length)}</span></button></li>`).join('')}</ul>`; })()}</div>`;
  const cVitima = `<div class="cartao"><h2>Tipo de vítima e acidente de trabalho</h2><p class="sub">${leg('#7b61c9', 'acidente de trabalho')} ${leg('#b9d3f4', 'demais')} · à direita, os acidentes</p><div class="com-extra">${barras('tipo_vitima', VITIMAS, '', (a) => partes(a, [['Acidente de trabalho', '#7b61c9', (x) => x.acidente_trabalho], ['Demais', '#b9d3f4', (x) => !x.acidente_trabalho]]), (a) => String(a.filter((x) => x.acidente_trabalho).length))}</div></div>`;
  // A hipótese está em espera: o cartão só aparece quando alguma ficha tiver esse campo preenchido
  const cHip = () => `<div class="cartao"><h2>Hipóteses diagnósticas</h2><p class="sub">Da mais para a menos frequente. Textos da ficha, agrupados pelo sistema.</p>${barras('tema', ordTemas, '#2f80e2') || '<p class="vazio">Sem dados ainda.</p>'}</div>`;
  const rot = { local: 'Local: ', gravidade: 'Gravidade: ', hora: 'Hora: ', tipo_ocorrencia: 'Tipo: ', unidade: 'Unidade: ', tipo_vitima: 'Vítima: ', tema: 'Hipótese: ', idade: 'Idade: ', intervalo: 'Idade: ', sexo: 'Sexo: ', especial: '' };
  const chips = Object.keys(E.f).filter((k) => E.f[k] !== '').map((k) => [k, rot[k] + (k === 'especial' ? ESPECIAIS[E.f[k]][1] : k === 'hora' ? E.f[k] + 'h' : k === 'idade' ? (E.f.idade === 'NI' ? 'não informada' : anos(Number(E.f.idade))) : k === 'intervalo' ? limites().join(' a ') + ' anos' : E.f[k])]);
  const ab = M.espera;
  const vazio = !M.validas.length ? `<div class="cartao"><h2>Ainda não há atendimentos</h2><p class="sub" style="margin:0">${opEnvia()
    ? `Envie o arquivo do REDCap em <a href="${rotaM(M)}/conexao">Conexão REDCap</a>. Os gráficos aparecem em seguida.` : 'Os gráficos aparecem assim que as fichas do REDCap chegarem.'}</p></div>` : '';
  return `${opEdita() ? faixaDados(M) : ''}${M.op.api_ativa && Date.now() - new Date(M.op.lido_em).getTime() > 15 * 60000 ? `<p class="nota ruim" style="margin:0 0 18px">A leitura automática está atrasada: ${esc(textoLeitura(M))}. Os números podem estar desatualizados.</p>` : ''}
  ${M.limpo.fora && opEdita() ? `<p class="nota ruim" style="margin:0 0 18px">${nx(M.limpo.fora, 'ficha está fora', 'fichas estão fora')} das datas da operação (${periodo(M)}) e não ${M.limpo.fora === 1 ? 'entra' : 'entram'} na conta.</p>` : ''}${vazio}
  <div class="cartao aa-barra-filtros"><select data-dia aria-label="Dia"><option value="">${M.dias.length === 2 ? 'Os dois dias' : 'Todos os dias'}</option>${M.dias.map((d) => `<option value="${d}" ${E.dia === d ? 'selected' : ''}>${dm(d)}${d === M.hoje ? ' (hoje)' : ''}</option>`).join('')}</select>
    <input type="search" data-busca value="${esc(E.busca)}" placeholder="Buscar nº, ${M.validas.some((x) => x.hipotese) ? 'hipótese, ' : ''}posto ou tipo…" aria-label="Buscar">
    <div class="de-ate"><span>Idade de</span><input type="number" min="0" max="120" data-de value="${E.f.intervalo.split('-')[0] || ''}" aria-label="Idade mínima"><span>a</span><input type="number" min="0" max="120" data-ate value="${E.f.intervalo.split('-')[1] || ''}" aria-label="Idade máxima"><span>anos</span></div></div>
  <div class="pd-cards ${opEdita() ? 'cinco' : ''}">${card('data-limpa', false, n, n === 1 ? 'atendimento' : 'atendimentos', 'já sem duplicidades', '#1a56b8')}${Object.entries(ESPECIAIS).map(([k, [t, , cor, fn]]) => { const q = base.filter(fn).length;
    return card(`data-k="especial" data-v="${k}"`, E.f.especial === k, q, t, pct(q, n) + ' dos atendimentos', cor); }).join('')}${opEdita() ? card(`data-ir="${rotaM(M)}/qualidade"`, false, ab, ab === 1 ? 'ficha em análise' : 'fichas em análise', 'ver Qualidade dos dados', '#c27a1a') : ''}</div>
  <div class="par p21">${M.limpo.temHora ? `<div class="cartao"><h2>Atendimentos por hora</h2><p class="sub">${series.map(([t], i) => leg(cores[i], `${t} (${lh.filter(series[i][1]).length})`)).join(' ')}</p><div class="g-colunas h"><div class="g-eixo">${[maior, Math.round(maior / 2), 0].map((t) => `<span style="bottom:${(t / teto) * 100}%">${t}</span>`).join('')}</div>
    <div class="g-area" style="--n:${horas.length}">${horas.map(([h, v]) => `<div class="g-col ${E.f.hora !== '' && Number(E.f.hora) !== h ? 'apagado' : ''}" role="button" tabindex="0" aria-label="Filtrar ${h} horas" data-k="hora" data-v="${h}" data-tip="${h}h: ${series.map(([t], i) => `${v[i]} em ${t}`).join(', ')}"><div class="g-plot"><div class="dup">${
      v.map((q, i) => `<span class="g-c" style="height:${(q / teto) * 100}%;background:${cores[i]}"></span>`).join('')}</div></div><div class="g-x">${h}h</div></div>`).join('')}</div></div></div>` : porDia}
  <div class="cartao"><h2>Gravidade</h2><p class="sub">Clique para filtrar.</p><div class="eq-rosca">${rosca(itG, lg.length || 1, lg.length, lg.length === 1 ? 'atendimento' : 'atendimentos')}<ul class="eq-leg">${itG.map((i) =>
    `<li><button type="button" data-k="gravidade" data-v="${i.k}" class="${E.f.gravidade === i.k ? 'sel' : ''} ${i.apagado ? 'apagado' : ''}">${leg(i.cor, i.k)} <b>${i.valor}</b> <span class="sub">${pct(i.valor, lg.length)}</span></button></li>`).join('')}</ul></div></div></div>
  <div class="cartao"><div class="ida-cab"><div><h2>Idade e sexo</h2><p class="sub">${E.verIdade === 'tabela' ? 'O número é a quantidade de atendimentos em cada idade.' : 'Cada coluna é uma idade, de 0 a 100 anos. ' + (E.verIdade === 'sexo' ? 'Feminino para cima, masculino para baixo.' : GRAV.map(([k, c]) => leg(c, k.toLowerCase())).join(' '))}</p></div>
      <div class="troca" role="group" aria-label="Forma de ver">${[['sexo', 'Por sexo'], ['gravidade', 'Por gravidade'], ['tabela', 'Idade a idade']].map(([k, t]) => `<button type="button" data-ver="${k}" class="${E.verIdade === k ? 'sel' : ''}" aria-pressed="${E.verIdade === k}">${t}</button>`).join('')}</div></div>
    <div class="ida-num">${SEXO.map(([k, t, c]) => { const q = contar(lsx, 'sexo', k); return `<button type="button" data-k="sexo" data-v="${k}" class="${E.f.sexo === k ? 'sel' : ''} ${E.f.sexo && E.f.sexo !== k ? 'apagado' : ''}"><span>${leg(c, t)}</span><b>${q}</b><small>${pct(q, lsx.length)}</small></button>`; }).join('')}
      ${[['Mais novo', ri.min], ['Metade tem até', ri.med], ['Mais velho', ri.max]].map(([t, v]) => `<div><span>${t}</span><b>${v == null ? '—' : v === 0 ? '< 1' : String(v).replace('.', ',')}</b><small>${v === 1 || v === 0 ? 'ano' : 'anos'}</small></div>`).join('')}
      <button type="button" data-k="idade" data-v="NI" class="${E.f.idade === 'NI' ? 'sel' : ''}"><span>Sem data de nascimento</span><b>${ri.sem}</b><small>${pct(ri.sem, li.length)}</small></button></div>
    <div class="rolar">${E.verIdade === 'tabela' ? tabelaIdade(li, true) : colunasIdade(li, E.verIdade, true)}</div></div>
  <div class="par"><div class="cartao"><h2>Por local de atendimento</h2><p class="sub">${GRAV.map(([k, c]) => leg(c, k.toLowerCase())).join(' ')}</p><div class="tabela-wrap liso"><table class="loc"><thead><tr><th>Local</th><th>Atendimentos</th><th>Severos</th><th>Recusas</th><th>Acid. trab.</th></tr></thead><tbody>${
    (() => { const lc = filtrar(M, 'local'), its = comOutros(locais(M), base, 'local').map((v) => [v, lc.filter((x) => x.local === v)]), mx = Math.max(1, ...its.map((i) => i[1].length));
      return its.map(([v, a]) => `<tr data-k="local" data-v="${esc(v)}" class="${E.f.local === v ? 'sel' : E.f.local ? 'apagado' : ''}"><td><button type="button" class="uo-nome" data-k="local" data-v="${esc(v)}">${esc(v)}</button></td><td><div class="bl2"><div class="uo-barra" style="width:${(a.length / mx) * 78}%">${partes(a, [...GRAV, [NAO, CINZA]].map(([k, c]) => [k, c, (x) => x.gravidade === k]))}</div><b>${a.length}</b></div></td>${Object.values(ESPECIAIS).map((e) => { const q = a.filter(e[3]).length; return `<td class="num ${q ? '' : 'zero'}">${q}</td>`; }).join('')}</tr>`).join(''); })()}</tbody></table></div></div>
  <div class="cartao"><h2>Onde e quando</h2><p class="sub">Quanto mais escuro, mais atendimentos no local ${M.limpo.temHora ? 'naquela hora' : 'naquele dia'}.</p><div class="rolar">${!M.limpo.temHora ? localDia(M, base) : (() => { const lm = base.filter((x) => x.hora != null && Object.keys(E.f).every((k) => ['local', 'hora'].includes(k) || E.f[k] === '' || passa(x, k))), hs = horas.map((h) => h[0]), ls = comOutros(locais(M), base, 'local');
      const v = ls.map((lo) => hs.map((h) => lm.filter((x) => x.local === lo && x.hora === h).length)), mx = Math.max(1, ...v.flat());
      return `<div class="mapa-calor" style="--n:${hs.length}"><span></span>${hs.map((h) => `<span class="cab">${h}h</span>`).join('')}${ls.map((lo, i) => `<span class="cab esq">${esc(lo)}</span>${hs.map((h, j) => { const q = v[i][j], fora = (E.f.local && E.f.local !== lo) || (E.f.hora !== '' && Number(E.f.hora) !== h); return `<button type="button" class="cel ${q / mx > 0.55 ? 'forte' : ''} ${q ? '' : 'zero'} ${fora ? 'apagado' : ''}" style="--p:${q ? 12 + (q / mx) * 88 : 0}%" data-cruza="${esc(lo)}|${h}" data-tip="${esc(lo)}, ${h}h: ${q}"><b>${q || ''}</b></button>`; }).join('')}`).join('')}</div>`; })()}</div></div></div>
  ${temHip ? `<div class="par lar"><div>${cTipo}${cUnidade}${cVitima}</div>${cHip()}</div>` : `<div class="par">${cTipo}${cVitima}</div>${cUnidade}`}
  <div class="cartao aa-lista"><div class="aa-cab"><h2>${nx(l.length, 'atendimento', 'atendimentos')}</h2>${chips.map(([k, t]) => `<button type="button" class="chip-filtro" data-tira="${k}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join('')}${chips.length > 1 ? '<button type="button" class="sec peq" data-limpa>Limpar filtros</button>' : ''}</div>
  <div class="tabela-wrap"><table class="aa-tab"><thead><tr><th>Nº</th><th>Ocorrência</th><th>Local</th><th>Vítima</th><th>Gravidade</th></tr></thead><tbody>${
    [...l].sort((a, b) => String(b.coletado_em || '').localeCompare(String(a.coletado_em || '')) || b.registro.localeCompare(a.registro, 'pt-BR', { numeric: true })).slice(0, E.mais).map((x) => `<tr><td><b>${esc(x.id || 'Sem nº')}</b><div class="sub">${quando(x)}</div></td>
      <td>${temHip ? `<span title="${esc(x.hipotese || '')}">${esc(x.tema)}</span><div class="sub">${esc(x.tipo_ocorrencia)}</div>` : esc(x.tipo_ocorrencia)}</td><td>${esc(x.local)}<div class="sub">${x.unidade === 'Posto' ? '' : esc(x.unidade)}</div></td>
      <td>${esc(x.tipo_vitima)}<div class="sub">${x.sexo || 'sexo não informado'}, ${x.idade == null ? 'idade não informada' : x.idade === 1 ? '1 ano' : x.idade + ' anos'}</div></td>
      <td><span class="cor"><i style="background:${corG(x.gravidade)}"></i>${esc(x.gravidade)}</span> ${x.recusa ? '<span class="etq media">Recusa</span>' : ''}${x.conferir ? '<span class="etq media">Em análise</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="vazio">Nenhum atendimento para mostrar.</td></tr>'}</tbody></table></div>
  ${l.length > E.mais ? '<p style="margin:12px 0 0"><button type="button" class="sec peq" data-mais>Ver mais</button></p>' : ''}</div>`;
}
function localDia(M, base) {
  const lm = semDia(M, 'local'), ls = comOutros(locais(M), base, 'local'), ds = M.dias.slice(0, 14), v = ls.map((lo) => ds.map((d) => lm.filter((x) => x.local === lo && x.dia === d).length)), mx = Math.max(1, ...v.flat());
  return `<div class="mapa-calor md" style="--n:${ds.length}"><span></span>${ds.map((d) => `<span class="cab">${dm(d)}</span>`).join('')}${ls.map((lo, i) => `<span class="cab esq">${esc(lo)}</span>${ds.map((d, j) => { const q = v[i][j], fora = (E.f.local && E.f.local !== lo) || (E.dia && E.dia !== d);
    return `<button type="button" class="cel ${q / mx > 0.55 ? 'forte' : ''} ${q ? '' : 'zero'} ${fora ? 'apagado' : ''}" style="--p:${q ? 12 + (q / mx) * 88 : 0}%" data-cruza="${esc(lo)}|${d}" data-tip="${esc(lo)}, ${dm(d)}: ${q}"><b>${q || ''}</b></button>`; }).join('')}`).join('')}</div>`;
}
function exportar(M) {
  const simNao = (v) => (v == null ? '' : v ? 'Sim' : 'Não');
  baixarCSV(`atendimentos-${M.modo === 'oficial' ? 'oficiais' : 'preliminares'}`, filtrar(M), [['id', 'Nº Ocorrência'], ['registro', 'Registro no REDCap'], [(x) => (x.dia ? dataBR(x.dia) : ''), 'Data'], ...(M.limpo.temHora ? [[(x) => (x.coletado_em ? x.coletado_em.slice(11, 16) : ''), 'Hora']] : []), ['local', 'Local'], ['unidade', 'Unidade'],
    ['tipo_ocorrencia', 'Tipo de ocorrência'], ['gravidade', 'Gravidade'], ['tema', 'Hipótese (grupo)'], ['hipotese', 'Hipótese (texto da ficha)'], ['sexo', 'Sexo'], ['idade', 'Idade'], ['tipo_vitima', 'Tipo de vítima'],
    [(x) => simNao(x.recusa), 'Recusa'], [(x) => simNao(x.acidente_trabalho), 'Acidente de trabalho'], ['desfecho', 'Desfecho'], ...(M.modo === 'oficial' ? [] : [[(x) => (x.conferir ? 'Sim' : 'Não'), 'Em análise']])]);
}

// ---------- Qualidade dos dados ----------
function vQualidade(M) {
  const q = M.limpo, temHip = q.todas.some((x) => x.hipotese), C = R.COMPARA.filter(([k]) => k !== 'hipotese' || temHip), tipo = (p) => q.casos.filter((c) => c.chave.startsWith(p + ':')).length, val = (x, k) => (x[k] == null || x[k] === '' ? '—' : String(x[k]));
  const espera = M.validas.filter((x) => x.conferir).length;
  const manuais = q.casos.filter((c) => c.decisao === 'nao_contar' && c.par).length;
  const cards = [[q.todas.length, 'fichas recebidas', 'tudo o que está no REDCap'], [q.repetidas, 'repetidas', 'mesma ficha digitada mais de uma vez'], [q.incompletas + q.fora, 'não contadas', 'vazias ou fora das datas'],
    [espera, 'em análise', 'fora do oficial até a decisão'], [q.validas.length - espera, 'atendimentos oficiais', 'número do painel e do relatório']];
  const regras = [['Mesmo número, posto, dia e horário, com dados iguais', 'Conta uma vez só', q.repetidas - manuais],
    ['Mesmo número, posto e dia, com dados diferentes', 'Espera análise', tipo('id')],
    ['Mesmo número e paciente, em outro posto ou dia, com horário próximo', 'Espera análise', tipo('num')],
    ['Números diferentes, paciente igual em tudo, no mesmo posto, em até 15 minutos', 'Espera análise', tipo('par')],
    ['Ficha sem número, data, horário, local, tipo ou gravidade', 'Espera análise', tipo('inc')],
    ['Ficha aberta e não preenchida', 'Não conta', q.incompletas - q.casos.filter((c) => c.decisao === 'nao_contar' && !c.par).length],
    ['Data fora dos dias da operação', 'Não conta (em geral, ficha de teste)', q.fora],
    ['Ficha corrigida no REDCap', 'Vale sempre a versão atual, na próxima leitura', '—'],
    ...(!temHip ? [] : [['Hipótese escrita de formas diferentes', 'Agrupa ("dor de cabeça" e "CEFALEIA" viram Cefaleia); o texto original fica guardado', q.validas.filter((x) => x.hipotese && x.hipotese !== x.tema).length]]),
    ['Data de nascimento vazia', 'Conta e mostra como "Idade não informada"', q.validas.filter((x) => x.idade == null).length]];
  const TXT = { id: { contar: 'inserida, são pacientes diferentes', nao_contar: 'descartada, é repetida' }, inc: { contar: 'inserida assim mesmo', nao_contar: 'descartada' } };
  TXT.par = TXT.num = TXT.id;
  const quem = (c) => { const d = M.decisoes.find((x) => x.chave === c.chave); return d ? ` <span class="sub">${esc(d.usuario ? d.usuario.nome : '')}${d.usuario ? ', ' : ''}${dataHoraBR(d.criado_em)}</span>` : ''; };
  const decididos = q.casos.filter((c) => c.decisao);
  return `<div class="fun">${cards.map(([n, t, s], i) => `<div class="cartao ${i === 4 ? 'fim' : ''}"><b>${n}</b><span>${t}</span><br><small>${s}</small></div>`).join('')}</div>
  <div class="cartao"><h2>Fichas em análise</h2><p class="sub">As fichas válidas entram sozinhas no oficial. Estas só entram se alguém inserir. Em amarelo, o que muda entre as fichas.</p>${q.abertos.map((c) => `<div class="caso"><h3>${esc(c.titulo)}</h3><p class="sub">${esc(c.texto)}</p>
    <div class="tabela-wrap"><table><thead><tr><th>Registro</th><th>Nº</th><th>Data e horário</th>${C.map((k) => `<th>${k[1]}</th>`).join('')}</tr></thead><tbody>${[c.a, c.b].filter(Boolean).map((x) => { const o = c.a && (x === c.a ? c.b : c.a);
      return `<tr><td><b>nº ${esc(x.registro)}</b>${x === c.b ? ' <span class="etq media">Em análise</span>' : ''}</td><td class="${o && o.id !== x.id ? 'dif' : ''}">${esc(x.id || '—')}</td><td class="${o && o.coletado_em !== x.coletado_em ? 'dif' : ''}">${quando(x)}</td>${C.map(([k]) => `<td class="${o && o[k] !== x[k] ? 'dif' : ''}">${esc(val(x, k))}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
    <div class="acoes">${!opEdita() ? '' : (c.par ? [['contar', 'Inserir: são pacientes diferentes'], ['nao_contar', 'Descartar: é repetida']] : [['contar', 'Inserir assim mesmo'], ['nao_contar', 'Descartar']]).map(([d, t], i) =>
      `<button type="button" class="${i ? 'sec ' : ''}peq" data-caso="${esc(c.chave)}" data-decisao="${d}">${t}</button>`).join('')}</div></div>`).join('') || (q.todas.length ? '<p class="nota">Nenhuma ficha em análise. O painel oficial está completo.</p>' : '<p class="vazio">Nenhuma ficha recebida ainda.</p>')}
  ${decididos.length ? `<h2 class="seg-tit">Decisões registradas</h2><ul class="leit">${decididos.map((c) => `<li>Registro ${esc(c.b.registro)} (ocorrência ${esc(c.b.id || 'sem número')}): ${TXT[c.chave.split(':')[0]][c.decisao]}.${quem(c)} <button type="button" class="sec peq" data-desfaz="${esc(c.chave)}">Desfazer</button></li>`).join('')}</ul>` : ''}</div>
  <div class="cartao"><h2>Regras automáticas</h2><p class="sub">Rodam a cada leitura. A ficha original nunca é alterada no REDCap.</p><div class="tabela-wrap"><table><thead><tr><th>Situação</th><th>O que o sistema faz</th><th>Agora</th></tr></thead><tbody>${
    regras.map(([a, b, n]) => `<tr><td><b>${a}</b></td><td>${b}</td><td>${n}</td></tr>`).join('')}</tbody></table></div></div>`;
}

// ---------- Equipe em campo ----------
function vEquipe(M) {
  const d = M.ref, r = registro(M, d), at = contar(M.validas, 'dia', d), as = soma(PERFIS.slice(0, 3).map((p) => r.efetivo[p])), quando = d === M.hoje ? 'hoje' : 'em ' + dm(d), ant = M.regs[addDias(d, -1)];
  const cards = [[efetivoDe(r), 'profissionais em campo', ant ? `no dia anterior, ${efetivoDe(ant)}` : quando, '#1a56b8'], [r.entradas, r.entradas === 1 ? 'entrada' : 'entradas', quando, '#13a05a'], [r.saidas, r.saidas === 1 ? 'saída' : 'saídas', quando, '#f47230'],
    [as ? dec(at / as) : '—', 'atendimentos por profissional', 'médicos, enfermeiros e técnicos, ' + quando, '#7b61c9']];
  const max = Math.max(1, ...PERFIS.map((p) => Number(r.efetivo[p]) || 0));
  return `${M.regs[d] ? '' : `<p class="nota ruim" style="margin:0 0 18px">O registro de ${dataBR(d)} ainda não foi preenchido.</p>`}<div class="pd-cards">${cards.map(([n, t, s, c]) => `<div class="cartao aa-at estatico" style="--c:${c}"><b>${n}</b><span>${t}</span><small>${s}</small></div>`).join('')}</div>
  <div class="par lar"><div class="cartao"><h2>Efetivo por perfil de atuação</h2><p class="sub">Informe diário de ${dataBR(d)}.</p>${PERFIS.map((p) => [p.replace(/.*\((\w+)\)/, '$1'), Number(r.efetivo[p]) || 0]).sort((a, b) => b[1] - a[1]).map(([p, n]) => linha('', p, n, max, '#2f80e2')).join('')}</div>
  <div class="cartao"><h2>Composição das equipes</h2><p style="white-space:pre-line">${esc(r.textos.composicao || 'Não informada.')}</p><h2 class="seg-tit">Entradas e saídas previstas</h2><div class="tabela-wrap"><table><thead><tr><th>Data ida</th><th>Data partida</th><th>Profissionais</th></tr></thead><tbody>${
    r.previstas.map((p) => `<tr><td>${dataBR(p.ida)}</td><td>${dataBR(p.partida)}</td><td>${esc(p.n)}</td></tr>`).join('') || '<tr><td colspan="3" class="vazio">Nada previsto.</td></tr>'}</tbody></table></div></div></div>`;
}

// ---------- Informe diário (preenchido pela equipe) ----------
function vRegistro(M) {
  const d = E.regDia, r = rascunho(M, d), ant = M.regs[addDias(d, -1)];
  return `<div class="cartao aa-barra-filtros"><select data-regdia aria-label="Dia do registro">${M.dias.map((x) => `<option value="${x}" ${x === d ? 'selected' : ''}>${dataBR(x)}${x === M.hoje ? ' (hoje)' : ''}</option>`).join('')}</select>
    <span class="etq ${r.concluido ? 'concluida' : 'media'}">${r.concluido ? 'Concluído' : 'Em preenchimento'}</span><span class="sub" data-salvo style="margin:0"></span>${ant ? '<button type="button" class="sec peq" data-copia>Copiar o efetivo do dia anterior</button>' : ''}</div>
  <div class="form2"><div><div class="cartao"><h2>Efetivo atual</h2>${PERFIS.map((p, j) => `<div class="cat"><label for="op-c${j}">${p}</label><div class="passo"><button type="button" class="sec" data-passo="${j}" data-s="-1" aria-label="Menos um, ${p}">−</button>
      <input id="op-c${j}" data-perfil="${j}" type="number" min="0" inputmode="numeric" value="${inteiro(r.efetivo[p])}"><button type="button" class="sec" data-passo="${j}" data-s="1" aria-label="Mais um, ${p}">+</button></div></div>`).join('')}
      <div class="cat tot"><span>Total</span><span data-total></span></div><div class="campo" style="margin:10px 0 0"><label for="op-comp">Composição das equipes por posto</label><textarea id="op-comp" data-texto="composicao">${esc(r.textos.composicao || '')}</textarea></div></div>
    <div class="cartao"><h2>Entradas e saídas de equipe</h2><div class="campos"><div class="campo"><label for="op-ent">Entradas no dia</label><input id="op-ent" data-num="entradas" type="number" min="0" value="${r.entradas}"></div><div class="campo"><label for="op-sai">Saídas no dia</label><input id="op-sai" data-num="saidas" type="number" min="0" value="${r.saidas}"></div></div><div data-confere></div></div>
    <div class="cartao"><h2>Entradas e saídas previstas</h2><div class="prev"><label>Data ida</label><label>Data partida</label><label>Nº</label><span></span></div>${r.previstas.map((p, j) => `<div class="prev"><input type="date" aria-label="Data ida" data-prev="${j}" data-c="ida" value="${esc(p.ida || '')}"><input type="date" aria-label="Data partida" data-prev="${j}" data-c="partida" value="${esc(p.partida || '')}">
      <input type="number" min="0" aria-label="Número de profissionais" data-prev="${j}" data-c="n" value="${esc(p.n ?? '')}"><button type="button" class="sec" data-tiraprev="${j}" aria-label="Excluir linha">×</button></div>`).join('')}<button type="button" class="sec peq" data-maisprev>+ Linha</button></div></div>
  <div class="cartao"><h2>Atividades e encaminhamentos</h2><p class="sub">Não escreva nome nem outro dado de paciente. A assistência à saúde vem do REDCap. Tópico vazio não aparece no informe.</p>${TEXTOS.map(([k, n]) => `<div class="campo"><label for="op-${k}">${n}</label><textarea id="op-${k}" data-texto="${k}">${esc(r.textos[k] || '')}</textarea></div>`).join('')}</div></div>`;
}
function conferirRegistro(M, c) {
  const r = E.rasc[E.regDia], n = efetivoDe(r), ant = M.regs[addDias(E.regDia, -1)];
  $('[data-total]', c).textContent = n;
  $('[data-salvo]', c).textContent = E.sujo.has(E.regDia) ? 'Há alterações não salvas' : r.atualizado_em ? `Salvo em ${dataHoraBR(r.atualizado_em)}${r.usuario ? ' por ' + r.usuario.nome : ''}` : '';
  if (!ant) { $('[data-confere]', c).innerHTML = ''; return; }
  const o = efetivoDe(ant), q = o + r.entradas - r.saidas, conta = `dia anterior ${o}, mais ${r.entradas}, menos ${r.saidas}`;
  $('[data-confere]', c).innerHTML = q === n ? `<p class="nota">Confere: ${conta} = ${n}.</p>` : `<p class="nota ruim">Não confere: ${conta} daria ${q}, mas o total está em ${n}.</p>`;
}

// ---------- Fichas em papel (reserva, se o REDCap falhar) ----------
const fichaVazia = () => ({ id: '', data: '', hora: '', relancamento: '', unidade: '', local: '', sexo: '', nasc: '', idade: '', tipo_vitima: '', tipo_ocorrencia: '', gravidade: '', acidente_trabalho: '', hipotese: '', recusa: '' });
function vPapel(M) {
  const f = E.papel || (E.papel = fichaVazia()), feitas = M.limpo.todas.filter((x) => x.papel).reverse();
  const op = (k, t, its) => `<fieldset class="esc"><legend>${t}</legend>${its.map(([v, r]) => `<label><input type="radio" name="pp-${k}" data-pp="${k}" value="${esc(v)}" ${String(f[k]) === String(v) ? 'checked' : ''}><span>${esc(r)}</span></label>`).join('')}</fieldset>`, sn = [['1', 'Sim'], ['0', 'Não']], mesmo = (l) => l.map((v) => [v, v]);
  return `<p class="nota ruim" style="margin:0 0 18px">Use só se o REDCap estiver fora do ar. Não há campo para nome: não escreva nome, documento nem telefone em lugar nenhum.</p>
  <div class="form2 papel"><div class="cartao foto"><h2>Foto da ficha</h2><p class="sub">A foto aparece só nesta tela, para você copiar os dados. Ela não é enviada nem guardada pelo sistema.</p>
    ${E.foto ? `<div class="foto-area"><img src="${E.foto}" alt="Foto da ficha em papel"></div><div class="acoes" style="margin-top:12px"><button type="button" class="sec" data-tirafoto>Tirar da tela</button></div>` : '<label class="botao" for="pp-foto">Abrir foto</label><input id="pp-foto" class="escondido" type="file" accept="image/*" data-foto><p class="sub" style="margin:14px 0 0">Também dá para digitar com o papel na mão, sem foto.</p>'}</div>
  <div class="cartao"><h2>Dados da ficha</h2><div class="campos"><div class="campo"><label for="pp-id">ID do atendimento *</label><input id="pp-id" data-pp="id" value="${esc(f.id)}" placeholder="01013" inputmode="numeric"></div>
      <div class="campo"><label for="pp-data">Data *</label><select id="pp-data" data-pp="data"><option value=""></option>${M.dias.map((d) => `<option value="${d}" ${f.data === d ? 'selected' : ''}>${dataBR(d)}</option>`).join('')}</select></div><div class="campo"><label for="pp-hora">Hora *</label><input id="pp-hora" type="time" data-pp="hora" value="${esc(f.hora)}"></div></div>
    ${op('relancamento', 'Substitui um lançamento anterior? *', sn)}${op('unidade', 'Unidade *', mesmo(Object.values(R.OPCOES.unidade)))}${op('local', 'Local *', [1, 2, 3, 4, 5, 6, 7].map((x) => [x, 'Posto ' + x]))}${op('sexo', 'Sexo *', mesmo(['F', 'M']))}
    <div class="campos"><div class="campo"><label for="pp-nasc">Data de nascimento</label><input id="pp-nasc" type="date" data-pp="nasc" value="${esc(f.nasc)}"><small class="sub">Só calcula a idade. Não é guardada.</small></div><div class="campo"><label for="pp-idade">Idade</label><input id="pp-idade" type="number" min="0" max="120" data-pp="idade" value="${esc(f.idade)}"></div></div>
    ${op('tipo_vitima', 'Tipo de vítima *', mesmo(VITIMAS))}${op('tipo_ocorrencia', 'Tipo de ocorrência *', mesmo(TIPOS))}${op('gravidade', 'Gravidade *', mesmo(GRAV.map((g) => g[0])))}${op('acidente_trabalho', 'Acidente de trabalho? *', sn)}
    <div class="campo"><label for="pp-hip">Hipótese diagnóstica</label><input id="pp-hip" data-pp="hipotese" value="${esc(f.hipotese)}"></div>${op('recusa', 'Houve recusa de atendimento? *', sn)}
    <button type="button" data-salvapapel>Salvar e abrir a próxima</button></div></div>
  <div class="cartao"><h2>${nx(feitas.length, 'ficha digitada', 'fichas digitadas')}</h2>${feitas.length ? `<div class="tabela-wrap"><table><thead><tr><th>ID</th><th>Coleta</th><th>Local</th><th>Ocorrência</th><th>Idade</th><th></th></tr></thead><tbody>${feitas.slice(0, 10).map((x) => `<tr><td><b>${esc(x.id)}</b></td><td>${dm(x.dia)}, ${hm(x.coletado_em)}</td><td>${esc(x.local)}</td><td>${esc(x.tema)}</td><td>${x.idade ?? '—'}</td><td>${S.me.perfil === 'admin' || x.digitado_por === S.me.id ? `<button type="button" class="sec" data-apagapapel="${esc(x.registro)}" data-num="${esc(x.id)}">Apagar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="sub" style="margin:0">Elas entram no painel e passam pelas mesmas regras de duplicidade das fichas do REDCap.</p>'}</div>`;
}

// ---------- Conexão REDCap (só o administrador) ----------
const CAMPOS_FICHA = [['Data e horário', 'data_evento, horario', 'Gráfico por hora e filtro por dia', 1], ['Local e unidade', 'local, unidade', 'Gráficos', 1], ['Nº Ocorrência', 'num_ocorrencia', 'Identifica e remove duplicidades', 1],
  ['Sexo', 'sexo', 'Gráfico', 1], ['Data de nascimento e idade', 'dn, idade', 'Fica só a idade; a data não é guardada', 2], ['Tipo de vítima', 'tipo_vitima', 'Gráfico; o texto de "Outros" não é lido', 1],
  ['Tipo, gravidade e acidente de trabalho', 'tipo_ocorrencia, gravidade, acidente_trabalho', 'Gráficos e cartões', 1], ['Hipótese diagnóstica', 'hipotese_diagnostica', 'Em espera: o gráfico só aparece quando for preenchida', 2], ['Houve recusa?', 'recusa', 'Só o Sim ou Não', 1],
  ['Textos do termo e assinaturas', 'recusa_necessidade, recusa_aceitar, recusa_termo, recusa_assinatura', 'Ficam só no REDCap', 0]];
function vConexao(M) {
  const ativa = M.op.api_ativa, livres = (M.usuarios || []).filter((u) => u.ativo && !['admin', 'diretor'].includes(u.perfil) && !(M.acessos || []).some((a) => a.usuario_id === u.id));
  const adm = S.me.perfil === 'admin';
  const html = `<div class="par"><!--adm--><div class="cartao"><span class="etq ${ativa ? 'concluida' : 'media'}">${ativa ? 'Ligada' : 'Aguardando a liberação da API'}</span><h2 class="seg-tit">Leitura automática</h2><p>O servidor lê o REDCap de tempos em tempos e atualiza o painel. A chave fica guardada no servidor, fora da tela e do GitHub.</p>
      ${ativa ? '<div class="acoes"><button type="button" data-lerapi>Ler agora</button><button type="button" class="sec" data-desliga>Desligar</button></div>' : '<p class="sub" style="margin:0">Depende da chave que a sua empresa vai liberar. Enquanto isso, use o envio de arquivo.</p><div class="acoes" style="margin-top:14px"><button type="button" class="sec" data-lerapi>Testar e ligar</button></div>'}</div><!--/adm-->
    <div class="cartao"><span class="etq concluida">Funciona agora</span><h2 class="seg-tit">Enviar o arquivo do REDCap</h2><p>No REDCap, exporte todas as fichas em CSV e escolha o arquivo aqui. Cada envio substitui o anterior, então envie sempre a exportação completa.</p>
      <label class="botao" for="op-csv">Escolher arquivo CSV</label><input id="op-csv" class="escondido" type="file" accept=".csv,text/csv" data-arquivo><p class="sub" style="margin:12px 0 0">Situação: ${esc(textoLeitura(M))}. Data de nascimento e assinaturas não saem do seu computador.</p></div></div>
  <!--adm--><div class="par"><div class="cartao"><h2>Dados da operação</h2><p class="sub">Só entram na conta as fichas com estas datas.</p><div class="tabela-wrap"><table><tbody>${[['Nome', M.op.nome], ['Tipologia', M.op.tipologia || '—'], ['Local', M.op.local || 'A confirmar'], ['Datas', periodo(M)]].map(([a, b]) => `<tr><td><b>${a}</b></td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>
      <div class="acoes" style="margin-top:14px"><button type="button" class="sec" data-editaop>Alterar</button>${M.limpo.todas.length ? '<button type="button" class="sec" data-zerar>Apagar as fichas de teste</button>' : ''}</div></div>
    <div class="cartao"><h2>Quem pode ver e preencher</h2><p class="sub">Administração e Direção já têm acesso. Inclua aqui quem vai trabalhar na operação.</p><ul class="leit">${(M.acessos || []).map((a) => { const u = M.usuarios.find((x) => x.id === a.usuario_id); return `<li>${esc(u ? u.nome : 'Usuário')} <button type="button" class="sec peq" data-tiraacesso="${a.usuario_id}">Retirar</button></li>`; }).join('') || '<li class="sub">Ninguém incluído ainda.</li>'}</ul>
      ${livres.length ? `<div class="add-acesso"><select data-novo aria-label="Usuário">${livres.map((u) => `<option value="${u.id}">${esc(u.nome)}</option>`).join('')}</select><button type="button" class="sec" data-daacesso>Incluir</button></div>` : '<p class="sub" style="margin:0">Não há outros usuários para incluir.</p>'}</div></div><!--/adm-->
  <div class="cartao"><h2>Campos da sua ficha</h2><div class="tabela-wrap"><table class="campos-ficha"><thead><tr><th>Na ficha</th><th>Campo</th><th>No sistema</th></tr></thead><tbody>${CAMPOS_FICHA.map(([a, b, c, d]) => `<tr><td><b>${a}</b></td><td>${b}</td><td><span class="etq ${['alta', 'concluida', 'media'][d]}">${c}</span></td></tr>`).join('')}</tbody></table></div></div>`;
  return adm ? html : html.replace(/<!--adm-->[\s\S]*?<!--\/adm-->/g, '');
}
// Envia o conjunto de fichas; se vier bem menos que antes, pede confirmação
async function sincronizar(fn) {
  try { return await fn(false); } catch (e) {
    if (!/MENOS_FICHAS/.test(e.message)) throw e;
    const [novo, antes] = e.message.match(/\d+/g) || [];
    if (!confirm(`Esta leitura tem ${novo} fichas e o sistema tem ${antes}. Se fichas de teste foram apagadas no REDCap, está certo. Substituir assim mesmo?`)) return null;
    return fn(true);
  }
}
const resumoLeitura = (r) => `Leitura concluída: ${nx(r.total, 'ficha', 'fichas')}, ${nx(r.novas, 'nova', 'novas')}${r.retiradas ? `, ${nx(r.retiradas, 'retirada', 'retiradas')}` : ''}.`;

// ---------- Relatório ----------
const BLOCOS = [['atend', 'Atendimentos por local, dia e horário', 'REDCap'], ['tipo', 'Tipo, gravidade e unidade', 'REDCap'], ['perfil', 'Perfil dos pacientes', 'REDCap'], ['hip', 'Hipóteses diagnósticas', 'REDCap'], ['rec', 'Recusas e acidentes de trabalho', 'REDCap'],
  ['agenda', 'Agenda descritiva', 'Informe diário'], ['articulacoes', 'Articulações e Pactuações', 'Informe diário'], ['logistica', 'Logística e suprimentos', 'Informe diário'], ['comunicacao', 'Comunicação', 'Informe diário'], ['efetivo', 'Efetivo atual', 'Informe diário'],
  ['mov', 'Entradas e saídas de equipe', 'Informe diário'], ['recursos', 'Recursos críticos', 'Informe diário'], ['desafios', 'Desafios encontrados', 'Informe diário'], ['encaminhamentos', 'Encaminhamentos', 'Informe diário']];
const numeroDe = (M, d) => String(M.dias.indexOf(d) + 1).padStart(2, '0');
function vRelatorio(M0) {
  const M = visao(M0);
  return `<div class="rel-layout"><aside class="cartao rel-opcoes nao-imprimir"><div class="campo"><label for="op-rn">Informe nº</label><input id="op-rn" data-relnum value="${esc(E.relNum ?? (E.relDia ? numeroDe(M, E.relDia) : ''))}"></div>
    <div class="campo"><label for="op-rd">Período de referência</label><select id="op-rd" data-reldia>${M.dias.map((d) => `<option value="${d}" ${E.relDia === d ? 'selected' : ''}>${dataBR(d)}</option>`).join('')}${M.dias.length > 1 ? `<option value="" ${E.relDia === '' ? 'selected' : ''}>Consolidado (${M.dias.length} dias)</option>` : ''}</select></div>
    <div class="campo"><label for="op-rl">Local</label><input id="op-rl" data-rellocal value="${esc(E.relLocal ?? (M.op.local || 'A confirmar'))}"></div>${!opEdita() ? '' : `<div class="campo"><span class="rot">Situação dos dados</span>${trocaModo(M)}<small class="sub">${M.modo === 'preliminar' ? 'Só para uso interno' : M.espera ? `${nx(M.espera, 'ficha em análise não entrou', 'fichas em análise não entraram')}` : 'Nenhuma ficha em análise'}</small></div>`}<h3>Blocos do relatório</h3><div class="rel-blocos">${BLOCOS.map(([k, n, f]) => `<label><input type="checkbox" value="${k}" ${E.blocos.has(k) ? 'checked' : ''}><span><b>${n}</b><small>${f}</small></span></label>`).join('')}</div></aside>
    <div class="rel-previa"><div class="folha" data-folha></div></div></div>`;
}
// Parágrafos longos são divididos para caber na página
function pedacos(texto, max = 900) {
  return String(texto || '').split(/\n+/).map((x) => x.trim()).filter(Boolean).flatMap((par) => {
    const out = [];
    while (par.length > max) {
      let i = par.lastIndexOf('. ', max) + 1;
      if (i < max / 3) i = par.lastIndexOf(' ', max);
      if (i < 1) i = max;
      out.push(par.slice(0, i).trim()); par = par.slice(i).trim();
    }
    return [...out, par];
  });
}
function montarRelatorio(M0) {
  const M = visao(M0), prel = M.modo === 'preliminar';
  const co = E.relDia === '', d = co ? M.ref : E.relDia, dias = co ? M.dias : [d], r = registro(M, d), sel = E.blocos;
  const l = M.validas.filter((x) => (co ? true : x.dia === d)), n = l.length, agora = horaAgora(), hojeBR = dataBR(M.hoje);
  const abertos = l.filter((x) => x.conferir).length;
  const leitura = M.op.lido_em ? new Date(M.op.lido_em) : null, extracao = leitura ? `${leitura.toLocaleDateString('pt-BR')}, às ${String(leitura.getHours()).padStart(2, '0')}h${String(leitura.getMinutes()).padStart(2, '0')}` : 'sem leitura';
  const B = [], sum = [], AZ = '#12305f'; let fig = 0;
  const C = (k, v) => contar(l, k, v), um = (x) => B.push(x), h = (t, x) => um(`<${t} data-cola><span>${x}</span></${t}>`), p = (t) => um(`<p>${t}</p>`), livre = (t) => pedacos(t).forEach((x) => p(esc(x)));
  const legenda = (t, s) => `<div class="cap"><b>Figura ${++fig}. ${t}</b> · ${s || 'nº de atendimentos (% do total)'}.</div>`;
  const barras = (t, its, s) => { const m = Math.max(1, ...its.map((x) => x[1])); um(`<div class="fig2"><div>${its.map(([k, v, c]) => `<div class="bl"><span>${esc(k)}</span><div><i style="width:${(v / m) * 68}%;background:${c || AZ}"></i><b>${v} (${p1(v, n)})</b></div></div>`).join('')}${legenda(t, s)}</div></div>`); };
  const empilhada = (t, its) => um(`<div class="fig2"><div><div class="emp">${its.map(([, v, c, w]) => (v ? `<span style="flex:${v};background:${c};color:${w || '#fff'}">${v / n > 0.12 ? `${v} (${p1(v, n)})` : ''}</span>` : '')).join('')}</div><div class="lgd">${its.map(([k, v, c]) => `<span><i style="background:${c}"></i>${esc(k)}: ${v} (${p1(v, n)})</span>`).join('')}</div>${legenda(t)}</div></div>`);
  const ordem = (k, op) => comOutros(op, l, k).map((v) => [v, C(k, v)]).sort((a, b) => b[1] - a[1]);
  const h2 = (t) => { sum.push(['t', t]); h('h2', t); }, h3 = (i, t) => { sum.push(['s', `${i}. ${t}`]); um(`<h3 data-cola><b>${i}.</b>${t}</h3>`); };
  const tabela = (cab, ls, total) => { for (let i = 0; i < ls.length; i += 22) um(`<div><table><thead><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${ls.slice(i, i + 22).map((x, j) => `<tr class="${total && i + j === ls.length - 1 ? 'total' : ''}">${x.map((y) => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); };
  const per = co ? `${dataBR(dias[0])} a ${dataBR(dias[dias.length - 1])}` : dataBR(d), parcial = dias.includes(M.hoje) ? `, até ${agora}` : '';
  um(`<div class="c1" data-cola><div><i>I</i>Missão ${esc(M.op.nome)}</div></div>`);
  um(`<div class="ms" data-cola>Data de elaboração: <b>${hojeBR}, às ${agora}</b> Período de Referência: <b>${per}${parcial}</b></div>`);
  let k = 0;
  const temTexto = ['agenda', 'articulacoes', 'logistica', 'comunicacao'].filter((a) => sel.has(a) && pedacos(r.textos[a]).length), temRed = ['atend', 'tipo', 'perfil', 'hip', 'rec'].some((x) => sel.has(x));
  if (temRed || temTexto.length) h2('Atividades Realizadas no Período');
  if (temRed) {
    h3(++k, 'Assistência à saúde');
    um(`<div class="ft ft1" data-cola><div>FONTE 1 · Dados ${prel ? 'preliminares' : 'oficiais'} coletados via REDCap (extração: ${extracao})${l.some((x) => x.papel) ? ` e ${nx(l.filter((x) => x.papel).length, 'ficha em papel digitada', 'fichas em papel digitadas')} no sistema` : ''}</div></div>`);
    let q = 0;
    if (!n) p('Não houve atendimentos registrados no período.');
    else {
      if (sel.has('atend')) {
        h('h4', ++q + '. Atendimentos');
        const t = ordem('local', locais(M)), usados = t.filter((x) => x[1] && x[0] !== NAO), lider = usados[0], empate = lider && usados[1] && usados[1][1] === lider[1];
        p(`${n === 1 ? 'Foi registrado' : 'Foram registrados'} ${nx(n, 'atendimento', 'atendimentos')}${co ? `, com média de ${dec(n / Math.max(1, dias.filter((x) => x <= M.hoje).length))} por dia,` : ''} em ${nx(usados.length, 'local', 'locais')}.${lider && !empate && usados.length > 1 ? ` O ${lider[0]} concentrou o maior volume (${lider[1]}; ${p1(lider[1], n)}).` : ''}${abertos ? ` Dados preliminares: ${nx(abertos, 'ficha', 'fichas')} em análise.` : ''}`);
        barras('Atendimentos por local de atendimento', t);
        if (co) barras('Atendimentos por dia', dias.map((x) => [dataBR(x), C('dia', x)]));
        if (M.limpo.temHora) {
        const cheia = l.some((x) => x.hora != null && (x.hora < 7 || x.hora > 19)) ? [[0, 7], [7, 10], [10, 13], [13, 16], [16, 20], [20, 24]] : [[7, 10], [10, 13], [13, 16], [16, 20]];
        const sh = l.filter((x) => x.hora == null).length;
        barras('Atendimentos por faixa de horário', [...cheia.map(([a, b]) => [`${a}h às ${b - 1}h59`, l.filter((x) => x.hora != null && x.hora >= a && x.hora < b).length]), ...(sh ? [[NAO, sh, '#7d8894']] : [])]);
        }
      }
      if (sel.has('tipo')) {
        h('h4', ++q + '. Tipo, gravidade e unidade');
        const t = ordem('tipo_ocorrencia', TIPOS), sv = C('gravidade', 'Severo');
        p(`${t[0][0] !== NAO && t[0][1] !== t[1][1] ? `Predominaram as ocorrências do tipo ${t[0][0].toLowerCase()} (${t[0][1]}; ${p1(t[0][1], n)}). ` : ''}${sv ? `Quanto à gravidade, ${nx(sv, 'atendimento foi classificado como severo', 'atendimentos foram classificados como severos')} (${p1(sv, n)}).` : 'Nenhum atendimento foi classificado como severo.'}`);
        barras('Atendimentos por tipo de ocorrência', t);
        empilhada('Gravidade da ocorrência', [...GRAV, ...(C('gravidade', NAO) ? [[NAO, CINZA]] : [])].map(([g, c]) => [g, C('gravidade', g), c, g === 'Moderado' ? '#111' : '#fff']));
        empilhada('Unidade de atendimento', comOutros(UNIDADES, l, 'unidade').map((u, j) => [u, C('unidade', u), ['#12305f', '#1f5fae', '#5aa5de', '#c9d1da', '#8a96a8'][j], j === 3 || j === 2 ? '#111' : '#fff']));
      }
      if (sel.has('perfil')) {
        h('h4', ++q + '. Perfil dos pacientes');
        const F = C('sexo', 'F'), Mc = C('sexo', 'M'), ss = n - F - Mc, ri = resumoIdade(l), nm = (v) => (v === 0 ? 'menos de 1 ano' : `${String(v).replace('.', ',')} ${v === 1 ? 'ano' : 'anos'}`);
        p(`Dos atendimentos, ${F} (${p1(F, n)}) foram de pessoas do sexo feminino e ${Mc} (${p1(Mc, n)}) do sexo masculino${ss ? `; em ${ss} o sexo não foi informado` : ''}.${ri.v.length ? ` As idades variaram de ${nm(ri.min)} a ${nm(ri.max)}, e metade das pessoas tinha até ${nm(ri.med)}.` : ''}${ri.sem ? ` Em ${nx(ri.sem, 'atendimento', 'atendimentos')} a data de nascimento não foi informada.` : ''}`);
        if (ri.v.length) {
          um(`<div class="fig2 larga"><div><div class="lgd">${SEXO.map(([, t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>${colunasIdade(l.filter((x) => x.sexo), 'sexo', false)}${legenda('Atendimentos por idade e sexo', 'nº de atendimentos em cada idade, em anos completos')}</div></div>`);
          um(`<div class="fig2 larga"><div>${tabelaIdade(l, false)}${legenda('Atendimentos idade a idade', 'nº de atendimentos em cada idade, em anos completos')}</div></div>`);
        }
        barras('Atendimentos por tipo de vítima', ordem('tipo_vitima', VITIMAS));
      }
      if (sel.has('hip') && l.some((x) => x.hipotese)) {
        h('h4', ++q + '. Hipóteses diagnósticas');
        const t = ordem('tema', []).filter((x) => !['Outras hipóteses', 'Não informada'].includes(x[0])), s = C('tema', 'Não informada'), o = C('tema', 'Outras hipóteses'), top = t.slice(0, 3).map((x) => `${x[0]} (${x[1]}; ${p1(x[1], n)})`);
        p(`Houve hipótese diagnóstica em ${nx(n - s, 'atendimento', 'atendimentos')} (${p1(n - s, n)}).${top.length > 1 ? ` As mais frequentes foram ${top.slice(0, -1).join(', ')} e ${top[top.length - 1]}.` : top.length ? ` A mais frequente foi ${top[0]}.` : ''}`);
        barras('Hipóteses diagnósticas registradas', [...t, ...(o ? [['Outras hipóteses', o, '#7d8894']] : []), ...(s ? [['Não informada', s, '#7d8894']] : [])], 'nº de atendimentos (% do total). Texto livre da ficha, agrupado por tema');
      }
      if (sel.has('rec')) {
        h('h4', ++q + '. Recusas e acidentes de trabalho');
        const a = l.filter((x) => x.recusa).length, b = l.filter((x) => x.acidente_trabalho).length;
        p(!a && !b ? 'Não houve recusas de atendimento nem acidentes de trabalho no período.' : `${a === 1 ? 'Foi registrada' : 'Foram registradas'} ${nx(a, 'recusa', 'recusas')} de atendimento (${p1(a, n)}) e ${nx(b, 'acidente', 'acidentes')} de trabalho (${p1(b, n)}).`);
      }
    }
  }
  let jaF2 = false;
  const f2 = () => { if (!jaF2) um(`<div class="ft ft2" data-cola><div>FONTE 2 · Informe diário, preenchido pela equipe em campo${co ? ` (${dataBR(d)})` : ''}</div></div>`); jaF2 = true; };
  temTexto.forEach((a) => { f2(); h3(++k, TEXTOS.find((x) => x[0] === a)[1]); livre(r.textos[a]); });
  k = 0;
  const temEf = sel.has('efetivo') && efetivoDe(r) > 0, temMov = sel.has('mov') && dias.some((x) => M.regs[x]), temRec = sel.has('recursos') && pedacos(r.textos.recursos).length;
  if (temEf || temMov || temRec) { h2('Recursos Humanos e Materiais'); f2(); }
  if (temEf) { h3(++k, 'Efetivo atual'); tabela(['Perfil de Atuação', 'Total'], [...PERFIS.map((x) => [x, Number(r.efetivo[x]) || 0]).filter((x) => x[1]), ['TOTAL GERAL', efetivoDe(r)]], true); livre(r.textos.composicao); }
  if (temMov) {
    const s = (c) => soma(dias.map((x) => registro(M, x)[c]));
    h3(++k, 'Entradas/saídas de equipe'); tabela(['Movimentação', 'Número de profissionais'], [['Entrada de profissionais', s('entradas')], ['Saída de profissionais', s('saidas')]]);
    const pv = r.previstas.filter((x) => x.ida || x.partida);
    if (pv.length) { h3(++k, 'Entradas e saídas previstas'); tabela(['Data ida', 'Data partida', 'Número de profissionais'], pv.map((x) => [dataBR(x.ida), dataBR(x.partida), x.n || '—'])); }
  }
  if (temRec) { h3(++k, 'Recursos críticos'); livre(r.textos.recursos); }
  if (sel.has('desafios') && pedacos(r.textos.desafios).length) { h2('Desafios encontrados'); f2(); livre(r.textos.desafios); }
  const enc = sel.has('encaminhamentos') ? String(r.textos.encaminhamentos || '').split('\n').map((x) => x.trim()).filter(Boolean) : [];
  if (enc.length) { h2('Encaminhamentos'); f2(); enc.forEach((x, i) => um(`<ol start="${i + 1}"><li>${esc(x)}</li></ol>`)); }
  const local = E.relLocal ?? (M.op.local || 'A confirmar'), num = E.relNum ?? (co ? '' : numeroDe(M, d));
  const capa = [`<div class="capa1"><img src="img/brasao.png" alt="">Ministério da Saúde<br>Secretaria de Atenção Especializada à Saúde<br>Diretoria da Força Nacional do SUS<h1>${co ? 'INFORME CONSOLIDADO' : 'INFORME DIÁRIO'}</h1></div>`,
    `<div class="capa2">${num ? `<div>Informe nº ${esc(num)}</div>` : ''}<div style="padding-bottom:18px">Data: <b>${hojeBR}</b></div>${[['Missão', M.op.nome], ['Tipologia', M.op.tipologia], ['Local', local], ['Período de Referência', per + parcial], ['Situação dos dados', prel ? 'preliminares, sujeitos a alteração' : 'oficiais'], ['Data de atualização', `extração do REDCap em ${extracao}`], ['Data de elaboração', `${hojeBR}, às ${agora}`]].filter((x) => x[1]).map(([a, b]) => `<div><b>${a}:</b> ${esc(b)}</div>`).join('')}</div>`];
  return [capa, [`<div class="sum"><div><strong>Sumário</strong><b style="margin-left:0">I. Missão ${esc(M.op.nome)}</b>${sum.map(([a, t]) => (a === 't' ? `<b>${t}</b>` : `<span>${t}</span>`)).join('')}</div></div>`], B];
}
// Distribui os blocos em páginas A4, sem separar título do conteúdo
function paginar(M, c) {
  const alvo = $('[data-folha]', c);
  if (!alvo || !alvo.isConnected) return;
  const [capa, sumario, B] = montarRelatorio(M), med = document.createElement('div');
  med.className = 'op'; med.innerHTML = `<div class="med rf">${B.join('')}</div>`; document.body.append(med);
  const els = [...med.firstChild.children], alt = els.map((x) => x.getBoundingClientRect().height), H = 905, pags = [[]];
  let usado = 0, j = 0;
  while (j < els.length) {
    let z = j, a = 0;
    while (z < els.length && 'cola' in els[z].dataset) a += alt[z++];
    if (z < els.length) a += alt[z++];
    if (usado && usado + a > H) { pags.push([]); usado = 0; }
    for (; j < z; j++) pags[pags.length - 1].push(els[j].outerHTML);
    usado += a;
  }
  med.remove();
  const zoom = Math.min(1, ($('.rel-previa', c).clientWidth - 20) / 794);
  alvo.innerHTML = [capa, sumario, ...pags].map((x) => `<div class="pg rf ${modoAtual() === 'preliminar' ? 'prel' : ''}" style="zoom:${zoom}">${x.join('')}<img class="rod" src="img/rodape-logos.png" alt="FN-SUS, SUS, Ministério da Saúde e Governo do Brasil"></div>`).join('');
}

// ---------- tela ----------
const TELAS = { '': [vAtendimentos], qualidade: [vQualidade, 'O que o sistema limpou sozinho e o que precisa de análise'],
  informe: [vRegistro, 'Preenchido uma vez por dia pela equipe: efetivo, movimentação e os tópicos do informe'], relatorio: [vRelatorio, 'Informe montado com as fichas e o informe diário da equipe'],
  conexao: [vConexao, 'Envio das fichas do REDCap'] };
const BOTOES = { '': '<button type="button" data-atualiza data-consulta>Atualizar agora</button><button type="button" class="sec" data-csv>Exportar CSV</button>',
  informe: '<button type="button" data-salva="1">Salvar e concluir</button><button type="button" class="sec" data-salva="">Salvar rascunho</button>', relatorio: '<button type="button" data-pdf>Imprimir / Salvar PDF</button>' };

async function telaOperacao(c, id, aba = '') {
  clearInterval(relogio);
  missaoAtual = String(id);
  if (S.operacoes === null) {
    c.innerHTML = `<div class="topo"><div><h1>Operações</h1></div></div><div class="cartao"><h2>Falta atualizar o banco de dados</h2><p style="margin:0">Rode a atualização 09 no Supabase e entre de novo no sistema.</p></div>`;
    return;
  }
  if ((aba === 'conexao' && !opEnvia()) || (['informe', 'qualidade'].includes(aba) && !opEdita())) { location.replace(`#/operacao/${id}`); return; }
  estado();
  let M = await carregar(id);
  if (!M) { location.replace('#/operacao'); return; }
  const extras = async () => { if (aba === 'conexao' && S.me.perfil === 'admin') { M.acessos = await D.opAcessos(M.op.id); M.usuarios = await D.usuarios(); } };
  await extras();
  if (!M.dias.includes(E.regDia)) E.regDia = M.ref;
  if (E.relDia !== '' && !M.dias.includes(E.relDia)) E.relDia = M.ref;
  if (E.dia && !M.dias.includes(E.dia)) E.dia = '';
  const [ver, sub] = TELAS[aba];
  c.innerHTML = topo(M, sub || `${periodo(M)} · ${textoLeitura(M)}`, BOTOES[aba]) + '<div class="op" data-corpo></div>';
  const corpo = $('[data-corpo]', c);
  const viva = () => c.isConnected;
  const contador = () => { const a = document.querySelector(`.abas a[href="${rotaM(M)}/qualidade"]`); if (a) a.textContent = 'Qualidade dos dados' + (M.validas.some((x) => x.conferir) ? ` (${M.validas.filter((x) => x.conferir).length})` : ''); };
  const desenhar = () => {
    const y = scrollY;
    corpo.innerHTML = ver(M);
    if (aba === 'informe') conferirRegistro(M, corpo);
    if (aba === 'relatorio') requestAnimationFrame(() => paginar(M, corpo));
    if (!aba) $('[data-sub]', c).textContent = `${periodo(M)} · ${textoLeitura(M)}`;
    contador();
    G.ligarDicas(corpo);
    if (viva()) scrollTo(0, y);
  };
  const recarregar = async () => { const n = await carregar(id); if (!n) return; const guarda = { acessos: M.acessos, usuarios: M.usuarios }; M = Object.assign(n, guarda); await extras(); if (viva()) desenhar(); };
  desenhar();
  requestAnimationFrame(contador);

  // painel e conferência se atualizam sozinhos a cada minuto, sem atrapalhar quem está digitando
  if (!aba || aba === 'qualidade') relogio = setInterval(() => {
    if (!viva() || !S.me) return clearInterval(relogio);
    if (document.hidden || corpo.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
    recarregar().catch(() => { /* tenta de novo no próximo minuto */ });
  }, 60000);
  if (aba === 'relatorio') { const aj = () => { if (!viva()) return removeEventListener('resize', aj); paginar(M, corpo); }; addEventListener('resize', aj); }

  const mudou = () => { E.sujo.add(E.regDia); conferirRegistro(M, corpo); };
  const lerAPI = async () => { const r = await sincronizar((forcar) => D.opLerRedcap(M.op.id, forcar)); if (!r) return; S.operacoes = await D.operacoes(); await recarregar(); aviso(resumoLeitura(r)); };
  const salvar = async (concluir) => {
    const dia = E.regDia, r = E.rasc[dia], limpo = { ...r, previstas: r.previstas.filter((p) => p.ida || p.partida || p.n), concluido: concluir };
    await D.opSalvarRegistro(M.op.id, dia, limpo);
    E.sujo.delete(dia);
    await recarregar();
    aviso(concluir ? 'Informe diário concluído. O relatório já está atualizado.' : 'Rascunho salvo.');
  };
  const acoes = {
    k: (d) => { E.f[d.k] = String(E.f[d.k]) === d.v ? '' : d.v; desenhar(); },
    ver: (d) => { E.verIdade = d.ver; desenhar(); },
    umdia: (d) => { E.dia = E.dia === d.umdia ? '' : d.umdia; desenhar(); },
    cruza: (d) => { const [lo, h] = d.cruza.split('|'); if (h.includes('-')) { const ig = E.f.local === lo && E.dia === h; E.f.local = ig ? '' : lo; E.dia = ig ? '' : h; desenhar(); return; } const igual = E.f.local === lo && String(E.f.hora) === h; E.f.local = igual ? '' : lo; E.f.hora = igual ? '' : h; desenhar(); },
    st: (d) => { E.f.gravidade = E.f.gravidade === d.st ? '' : d.st; desenhar(); },
    tira: (d) => { E.f[d.tira] = ''; desenhar(); },
    limpa: () => { E.f = novoFiltro(); desenhar(); },
    mais: () => { E.mais += 20; desenhar(); },
    ir: (d) => { location.hash = d.ir; },
    csv: () => exportar(visao(M)),
    modo: (d) => { E.modo = d.modo; desenhar(); },
    pdf: () => { const antes = document.title; document.title = `${modoAtual() === 'preliminar' ? 'PRELIMINAR - ' : ''}Informe ${E.relDia === '' ? 'consolidado' : 'diário ' + dataBR(E.relDia).replaceAll('/', '-')} - ${M.op.nome}`; print(); document.title = antes; },
    atualiza: async () => { if (S.me.perfil === 'admin' && M.op.api_ativa) return lerAPI(); await recarregar(); aviso('Painel atualizado.'); },
    decisao: async (d) => { const k = M.limpo.casos.find((x) => x.chave === d.caso); await D.opDecidir(M.op.id, d.caso, d.decisao, `Fichas ${[k.a, k.b].filter(Boolean).map((x) => x.registro).join(' e ')}: ${d.decisao === 'contar' ? 'inserida' : 'descartada'}`); await recarregar(); aviso(M.validas.some((x) => x.registro === k.b.registro && x.conferir) ? 'Decisão registrada. Esta ficha ainda tem outra dúvida para analisar.' : d.decisao === 'contar' ? 'Ficha inserida nos dados oficiais.' : 'Ficha descartada.'); },
    desfaz: async (d) => { await D.opDesfazer(M.op.id, d.desfaz); await recarregar(); aviso('Decisão desfeita.'); },
    passo: (d) => { const r = E.rasc[E.regDia], p = PERFIS[d.passo]; r.efetivo[p] = Math.max(0, inteiro(r.efetivo[p]) + Number(d.s)); $(`#op-c${d.passo}`, corpo).value = r.efetivo[p]; mudou(); },
    maisprev: () => { E.rasc[E.regDia].previstas.push({ ida: '', partida: '', n: '' }); E.sujo.add(E.regDia); desenhar(); },
    tiraprev: (d) => { E.rasc[E.regDia].previstas.splice(d.tiraprev, 1); E.sujo.add(E.regDia); desenhar(); },
    copia: () => { E.rasc[E.regDia].efetivo = { ...M.regs[addDias(E.regDia, -1)].efetivo }; E.sujo.add(E.regDia); desenhar(); aviso('Efetivo copiado. Confira e salve.'); },
    tirafoto: () => { E.foto = null; desenhar(); },
    apagapapel: async (d) => { if (!confirm(`Apagar a ficha em papel de ID ${d.num}?`)) return; await D.opApagarPapel(M.op.id, d.apagapapel); await recarregar(); aviso('Ficha apagada.'); },
    salvapapel: async () => {
      const f = E.papel, falta = [['id', 'ID'], ['data', 'data'], ['hora', 'hora'], ['relancamento', 'lançamento anterior'], ['unidade', 'unidade'], ['local', 'local'], ['sexo', 'sexo'], ['tipo_vitima', 'tipo de vítima'], ['tipo_ocorrencia', 'tipo de ocorrência'], ['gravidade', 'gravidade'], ['acidente_trabalho', 'acidente de trabalho'], ['recusa', 'recusa']].filter(([k]) => f[k] === '').map((x) => x[1]);
      if (falta.length) throw new Error('Falta preencher: ' + falta.join(', ') + '.');
      await D.opFichaPapel(M.op.id, { id_atendimento: f.id, relancamento: f.relancamento === '1', coletado_em: `${f.data}T${f.hora}:00`, unidade: f.unidade, local_num: Number(f.local), sexo: f.sexo, idade: f.idade === '' ? null : Number(f.idade), tipo_vitima: f.tipo_vitima,
        tipo_ocorrencia: f.tipo_ocorrencia, gravidade: f.gravidade, acidente_trabalho: f.acidente_trabalho === '1', hipotese: f.hipotese || null, recusa: f.recusa === '1', completa: true });
      E.papel = fichaVazia(); E.foto = null; await recarregar(); scrollTo(0, 0); aviso('Ficha salva. Ela já está no painel.');
    },
    salva: (d) => salvar(!!d.salva),
    lerapi: lerAPI,
    desliga: async () => { if (!confirm('Desligar a leitura automática do REDCap?')) return; await D.opEditar(M.op.id, { api_ativa: false }); await recarregar(); },
    zerar: async () => { if (!confirm(`Apagar do sistema as ${M.limpo.todas.length} fichas e as decisões de conferência? No REDCap nada muda. Faça isso só com fichas de teste, antes da operação começar.`)) return; await D.opSincronizar(M.op.id, [], true); if (M.limpo.todas.some((x) => x.papel)) await D.opApagarPapel(M.op.id); E.f = novoFiltro(); await recarregar(); aviso('Fichas apagadas do sistema.'); },
    daacesso: async () => { await D.opDarAcesso(M.op.id, $('[data-novo]', corpo).value); await recarregar(); aviso('Pessoa incluída na operação.'); },
    tiraacesso: async (d) => { await D.opTirarAcesso(M.op.id, d.tiraacesso); await recarregar(); aviso('Acesso retirado.'); },
    editaop: async () => {
      const ok = await formulario('Dados da operação', [{ nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true }, { nome: 'tipologia', rotulo: 'Tipologia' }, { nome: 'local', rotulo: 'Local' }, { nome: 'data_inicio', rotulo: 'Primeiro dia', tipo: 'date', obrigatorio: true }, { nome: 'data_fim', rotulo: 'Último dia', tipo: 'date', obrigatorio: true }], M.op,
        { enviar: async (d) => { if (d.data_fim < d.data_inicio) throw new Error('O último dia vem antes do primeiro'); if ((Date.parse(d.data_fim) - Date.parse(d.data_inicio)) / 864e5 > 60) throw new Error('A operação pode ter no máximo 60 dias'); await D.opEditar(M.op.id, d); return true; } });
      if (ok) { E.relLocal = null; navegar(); }
    },
  };
  const ORDEM = ['decisao', ...Object.keys(acoes).filter((k) => k !== 'decisao')];
  c.onclick = tentar(async (e) => {
    const alvo = e.target.closest('button, [data-k], [data-umdia], circle[data-st]');
    if (!alvo || !c.contains(alvo) || alvo.disabled) return;
    const nome = ORDEM.find((k) => k in alvo.dataset);
    if (!nome) return;
    const r = acoes[nome](alvo.dataset);
    if (r && r.then) { alvo.disabled = true; try { await r; } finally { alvo.disabled = false; } }
  });
  c.onkeydown = (e) => { if (['Enter', ' '].includes(e.key) && e.target.matches('.g-col')) { e.preventDefault(); e.target.click(); } };
  let espera;
  c.oninput = (e) => {
    const t = e.target, d = t.dataset, r = E.rasc[E.regDia];
    if ('busca' in d) { clearTimeout(espera); espera = setTimeout(() => { if (!viva()) return; E.busca = t.value.trim(); desenhar(); const b = $('[data-busca]', corpo); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 350); }
    else if ('perfil' in d) { r.efetivo[PERFIS[d.perfil]] = inteiro(t.value); mudou(); }
    else if ('num' in d) { r[d.num] = inteiro(t.value); mudou(); }
    else if ('texto' in d) { r.textos[d.texto] = t.value; mudou(); }
    else if ('prev' in d) { r.previstas[d.prev][d.c] = t.value; mudou(); }
    else if ('pp' in d) { E.papel[d.pp] = t.value; if (d.pp === 'nasc' || d.pp === 'data') { const i = R.idadeEm(E.papel.nasc, E.papel.data || M.ref); if (i != null) { E.papel.idade = String(i); $('#pp-idade', corpo).value = i; } } }
    else if ('relnum' in d) { E.relNum = t.value; paginar(M, corpo); }
    else if ('rellocal' in d) { E.relLocal = t.value; paginar(M, corpo); }
  };
  c.onchange = tentar(async (e) => {
    const t = e.target, d = t.dataset;
    if ('de' in d || 'ate' in d) { const a = $('[data-de]', corpo).value, b = $('[data-ate]', corpo).value; E.f.intervalo = a === '' && b === '' ? '' : `${a}-${b}`; E.f.idade = ''; desenhar(); }
    else if ('dia' in d) { E.dia = t.value; desenhar(); }
    else if ('regdia' in d) { E.regDia = t.value; desenhar(); }
    else if ('reldia' in d) { E.relDia = t.value; E.relNum = null; desenhar(); }
    else if (t.closest('.rel-blocos')) { t.checked ? E.blocos.add(t.value) : E.blocos.delete(t.value); paginar(M, corpo); }
    else if ('foto' in d && t.files[0]) { const lt = new FileReader(); lt.onload = () => { const im = new Image(); im.onload = () => { E.foto = lt.result; desenhar(); }; im.onerror = () => aviso('O navegador não abre esse tipo de foto. Use JPG ou PNG.', true); im.src = lt.result; }; lt.readAsDataURL(t.files[0]); }
    else if ('arquivo' in d && t.files[0]) {
      const arq = t.files[0]; t.value = '';
      if (arq.size > 30 * 1024 * 1024) throw new Error('Arquivo maior que 30 MB');
      const buf = await arq.arrayBuffer();
      let texto; try { texto = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (_) { texto = new TextDecoder('windows-1252').decode(buf); }
      const fichas = R.fichasDoCSV(texto);
      const r = await sincronizar((forcar) => D.opSincronizar(M.op.id, fichas, forcar));
      if (!r) return;
      await recarregar(); aviso(resumoLeitura(r));
    }
  });
}
addEventListener('beforeunload', (e) => { if (S.me && E && E.usuario === S.me.id && (E.sujo.size || (E.papel && Object.values(E.papel).some((v) => v !== '')))) e.preventDefault(); });
window.telaOperacao = telaOperacao;

// ---------- Lista de missões ----------
const situacaoMissao = (o, hoje) => (hoje < o.data_inicio ? ['Em preparação', '#e3a33b'] : hoje > o.data_fim ? ['Encerrada', '#8a96a8'] : ['Em andamento', '#00a383']);
async function telaMissoes(c) {
  clearInterval(relogio);
  if (S.operacoes === null) { c.innerHTML = '<div class="topo"><div><h1>Operações</h1></div></div><div class="cartao"><h2>Falta atualizar o banco de dados</h2></div>'; return; }
  const lista = S.operacoes || [], hoje = hojeISO(), q = qs(), st = q.get('situacao') || '';
  if (S.me.perfil.startsWith('op_') && lista.length === 1) { location.replace(`#/operacao/${lista[0].id}`); return; }
  const contagem = opEdita() ? await D.opContagens(lista.map((o) => o.id)).catch(() => ({})) : {};
  const comSit = lista.map((o) => ({ ...o, sit: situacaoMissao(o, hoje) }));
  const vis = comSit.filter((o) => !st || o.sit[0] === st);
  const CARDS = [['Em andamento', '#00a383'], ['Em preparação', '#e3a33b'], ['Encerrada', '#8a96a8']];
  c.innerHTML = `<div class="topo"><div><h1>Operações</h1><p class="sub">Missões da FN-SUS: atendimentos, qualidade dos dados, informe diário e relatório</p></div>
    ${S.me.perfil === 'admin' ? '<div class="acoes"><button data-nova>+ Nova missão</button></div>' : ''}</div>
  <div class="pd-cards tres">${CARDS.map(([t, cor]) => { const n = comSit.filter((o) => o.sit[0] === t).length;
    return `<button class="cartao aa-at ${st === t ? 'sel' : ''}" data-st="${t}" style="--c:${cor}"><b>${n}</b><span>${n === 1 ? 'missão' : 'missões'} ${t.toLowerCase().replace('encerrada', n === 1 ? 'encerrada' : 'encerradas')}</span></button>`; }).join('')}</div>
  <div class="cartao aa-lista"><div class="aa-cab"><h2>${vis.length} ${vis.length === 1 ? 'missão' : 'missões'}</h2>
    ${st ? `<button class="chip-filtro" data-tira>${esc(st)} <span aria-hidden="true">✕</span></button>` : ''}</div>
  ${vis.length ? `<div class="missoes">${vis.map((o) => `<a class="missao" href="#/operacao/${o.id}" style="--c:${o.sit[1]}">
      <span class="etq-sit">${o.sit[0]}</span><b>${esc(o.nome)}</b>
      <span class="sub">${esc([o.tipologia, o.local].filter(Boolean).join(' · ') || 'Tipologia e local a definir')}</span>
      <span class="sub">${dataBR(o.data_inicio)}${o.data_fim !== o.data_inicio ? ' a ' + dataBR(o.data_fim) : ''}</span>
      ${opEdita() ? `<span class="num"><b>${contagem[o.id] ?? '—'}</b> ${contagem[o.id] === 1 ? 'ficha recebida' : 'fichas recebidas'}</span>` : ''}</a>`).join('')}</div>`
    : `<p class="vazio">${lista.length ? 'Nenhuma missão nesta situação.' : 'Nenhuma missão liberada para você.'}</p>`}</div>`;
  $$('[data-st]', c).forEach((b) => (b.onclick = () => setQs({ situacao: st === b.dataset.st ? '' : b.dataset.st })));
  const t = $('[data-tira]', c); if (t) t.onclick = () => setQs({ situacao: '' });
  const n = $('[data-nova]', c);
  if (n) n.onclick = tentar(async () => {
    const r = await formulario('Nova missão', [
      { nome: 'nome', rotulo: 'Nome da missão', obrigatorio: true, largo: true },
      { nome: 'tipologia', rotulo: 'Tipologia', ajuda: 'Ex.: evento de massa, desastre, desassistência' },
      { nome: 'local', rotulo: 'Local' },
      { nome: 'data_inicio', rotulo: 'Início', tipo: 'date', obrigatorio: true },
      { nome: 'data_fim', rotulo: 'Fim', tipo: 'date', obrigatorio: true, ajuda: 'Até 60 dias depois do início' },
    ], {}, { botao: 'Criar missão', enviar: (d) => D.opCriar(d) });
    if (r) { S.operacoes = await D.operacoes(); aviso('Missão criada'); location.hash = `#/operacao/${r.id}`; }
  });
}
window.telaMissoes = telaMissoes;
})();

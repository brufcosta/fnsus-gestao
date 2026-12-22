// Importação das planilhas da FN-SUS (.xlsx) direto no navegador.
// O arquivo é lido no computador de quem importa e os dados vão direto para o banco do sistema.
(function () {
'use strict';

// ---------- leitor de .xlsx (zip + XML), sem bibliotecas externas ----------
async function abrirZip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder();
  let fimDir = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fimDir = i; break; }
  }
  if (fimDir < 0) throw new Error('Este arquivo não é uma planilha .xlsx válida');
  const total = dv.getUint16(fimDir + 10, true);
  let p = dv.getUint32(fimDir + 16, true);
  const itens = {};
  for (let k = 0; k < total && dv.getUint32(p, true) === 0x02014b50; k++) {
    const ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true);
    itens[td.decode(u8.subarray(p + 46, p + 46 + ln))] = {
      metodo: dv.getUint16(p + 10, true), tam: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true),
    };
    p += 46 + ln + le + lc;
  }
  return async (nome) => {
    const a = itens[nome];
    if (!a) return null;
    const ini = a.off + 30 + dv.getUint16(a.off + 26, true) + dv.getUint16(a.off + 28, true);
    const dados = u8.subarray(ini, ini + a.tam);
    if (a.metodo === 0) return td.decode(dados);
    if (a.metodo !== 8) throw new Error('Formato de compressão não suportado');
    if (typeof DecompressionStream === 'undefined') throw new Error('Navegador desatualizado: use o Chrome ou o Edge atualizados');
    return new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
}
const xml = (t) => (t ? new DOMParser().parseFromString(t, 'application/xml') : null);
const tags = (doc, n) => (doc ? [...doc.getElementsByTagNameNS('*', n)] : []);
const colIdx = (letras) => [...letras].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;

async function lerPlanilha(arquivo) {
  const ler = await abrirZip(await arquivo.arrayBuffer());
  const wb = xml(await ler('xl/workbook.xml'));
  if (!wb) throw new Error('Este arquivo não é uma planilha do Excel (.xlsx)');
  const alvo = {};
  tags(xml(await ler('xl/_rels/workbook.xml.rels')), 'Relationship').forEach((r) => (alvo[r.getAttribute('Id')] = r.getAttribute('Target')));
  const strings = tags(xml(await ler('xl/sharedStrings.xml')), 'si')
    .map((si) => tags(si, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join(''));
  const abas = tags(wb, 'sheet').map((s) => {
    const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
    const t = alvo[rid] || '';
    return { nome: s.getAttribute('name'), caminho: t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '') };
  });
  const cache = {};
  return {
    nomes: abas.map((a) => a.nome),
    async aba(nome) {
      if (cache[nome]) return cache[nome];
      const a = abas.find((x) => x.nome === nome);
      if (!a) return [];
      const doc = xml(await ler(a.caminho));
      const linhas = [];
      for (const c of tags(doc, 'c')) {
        const m = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r') || '');
        if (!m) continue;
        const t = c.getAttribute('t');
        const vEl = tags(c, 'v')[0];
        let v = vEl ? vEl.textContent : null;
        if (t === 's') v = strings[Number(v)] ?? null;
        else if (t === 'inlineStr') v = tags(c, 't').map((x) => x.textContent).join('');
        else if (t === 'b') v = v === '1';
        else if (t === 'e') v = null;
        else if (t !== 'str' && v !== null && v !== '') v = Number(v);
        (linhas[Number(m[2]) - 1] ||= [])[colIdx(m[1])] = v;
      }
      for (let i = 0; i < linhas.length; i++) linhas[i] ||= [];
      return (cache[nome] = linhas);
    },
  };
}

// ---------- utilitários ----------
let N; // normalização de textos (vem do app)
const txt = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
function dataISO(v, anoPadrao) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (v < 1) return null;
    return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
  }
  const s = txt(v);
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s);
  if (m) {
    let a = m[3] ? Number(m[3]) : anoPadrao;
    if (!a) return null;
    if (a < 100) a += 2000;
    return `${a}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  }
  return null;
}
// Localiza colunas pelo texto do cabeçalho
function colunas(cab) {
  const h = (cab || []).map((x) => N(x));
  return (...nomes) => {
    for (const n of nomes.map(N)) {
      const i = h.findIndex((x) => x === n);
      if (i >= 0) return i;
    }
    for (const n of nomes.map(N)) {
      const i = h.findIndex((x) => x && x.startsWith(n));
      if (i >= 0) return i;
    }
    return -1;
  };
}
const achaLinha = (L, teste) => L.findIndex((r) => r && r.some((v) => teste(N(v))));
const lotes = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const sb = () => D.sb;
const ok = (r) => D.ok(r);
const unicos = (arr) => [...new Set(arr)];
const mapaStatus = (v, mapa, padrao) => mapa[N(v)] || padrao;

// ---------- 1. Recursos humanos ----------
async function planoRH(wb, ctx, arquivo) {
  const aba = wb.nomes.find((n) => N(n) === 'cadastro') || wb.nomes.find((n) => N(n) === 'lista');
  const L = await wb.aba(aba);
  const h = achaLinha(L, (v) => v === 'nome do profissional');
  if (h < 0) throw new Error('Não encontrei a coluna "NOME DO PROFISSIONAL" na aba ' + aba);
  const col = colunas(L[h]);
  const C = {
    nome: col('nome do profissional'), cpf: col('cpf'), tel: col('contato telefonico', 'telefone'), email: col('e-mail', 'email'),
    adm: col('data de admissao'), vinc: col('vinculo'), nuc: col('nucleo / eixo', 'nucleo'), chefia: col('chefia imediata'),
    base: col('base regional'), func: col('funcao desempenhada', 'funcao'), carga: col('carga horaria'), sit: col('situacao funcional'),
    formato: col('formato de trabalho'), local: col('local de trabalho'),
  };
  const g = (r, k) => (C[k] >= 0 ? r[C[k]] : null);
  const SIT = { ativo: 'ativo', afastado: 'afastado', desligado: 'desligado', 'vaga em aberto': 'vaga', vaga: 'vaga' };
  const avisos = [], linhas = [];
  for (let i = h + 1; i < L.length; i++) {
    const r = L[i];
    let nome = txt(g(r, 'nome'));
    const sitT = N(g(r, 'sit'));
    if (!nome && !sitT.includes('vaga')) continue;
    if (/^total/i.test(nome)) continue;
    if (!nome) nome = 'VAGA EM ABERTO';
    const situacao = SIT[sitT] || (N(nome).includes('vaga em aberto') ? 'vaga' : 'ativo');
    const nucleoT = txt(g(r, 'nuc'));
    const nucleo = LISTAS.nucleo.find((x) => N(x) === N(nucleoT)) || nucleoT || null;
    const baseT = txt(g(r, 'base'));
    const un = (baseT && ctx.acharUnidade(baseT)) || ctx.acharUnidade(nucleoT);
    if (!un) { avisos.push(`Linha ${i + 1} (${nome}): não encontrei a unidade "${baseT || nucleoT || 'vazia'}" — linha ignorada`); continue; }
    const p = {
      nome, cpf: txt(g(r, 'cpf')) || null, telefone: txt(g(r, 'tel')) || null, email: txt(g(r, 'email')).toLowerCase() || null,
      data_admissao: dataISO(g(r, 'adm')), vinculo: txt(g(r, 'vinc')) || null, nucleo, chefia_imediata: txt(g(r, 'chefia')) || null,
      cargo: txt(g(r, 'func')) || null, carga_horaria: parseInt(txt(g(r, 'carga')), 10) || null, situacao,
      formato_trabalho: txt(g(r, 'formato')) || null, local_trabalho: txt(g(r, 'local')) || null, unidade_id: un.id,
    };
    linhas.push(p);
  }
  // casa com o que já existe (CPF, depois nome)
  const dig = (s) => String(s || '').replace(/\D/g, '');
  const usados = new Set();
  const cpfsArq = {};
  linhas.forEach((p) => {
    if (p.cpf) { if (cpfsArq[dig(p.cpf)]) avisos.push(`CPF repetido na planilha: ${p.nome} e ${cpfsArq[dig(p.cpf)]}`); cpfsArq[dig(p.cpf)] = p.nome; }
    let ex = null;
    if (p.situacao === 'vaga') {
      ex = ctx.profissionais.find((x) => !usados.has(x.id) && x.situacao === 'vaga' && x.unidade_id === p.unidade_id && (x.cargo || '') === (p.cargo || ''));
    } else {
      ex = (p.cpf && ctx.profissionais.find((x) => dig(x.cpf) === dig(p.cpf)))
        || ctx.profissionais.find((x) => !usados.has(x.id) && x.situacao !== 'vaga' && N(x.nome) === N(p.nome));
    }
    if (ex) { p._id = ex.id; usados.add(ex.id); }
  });
  // quadro comparativo (proposta por núcleo), se existir
  const quadro = [];
  const abaQ = wb.nomes.find((n) => N(n) === 'quadro comparativo');
  if (abaQ) {
    const Q = await wb.aba(abaQ);
    const hq = Q.findIndex((r) => r && r.some((v) => N(v) === 'eixo') && r.some((v) => N(v) === 'proposta'));
    if (hq >= 0) {
      const cq = colunas(Q[hq]);
      const ie = cq('eixo'), ip = cq('proposta'), ia = cq('aguardando autorizacao');
      for (let i = hq + 1; i < Q.length; i++) {
        const n = txt(Q[i][ie]);
        if (!n || /^total/i.test(n)) break;
        quadro.push({ nucleo: LISTAS.nucleo.find((x) => N(x) === N(n)) || n, proposta: Number(Q[i][ip]) || 0, aguardando: Number(Q[i][ia]) || 0 });
      }
    }
  }
  const novos = linhas.filter((p) => !p._id), atual = linhas.filter((p) => p._id);
  return {
    arquivo, tipo: 'Recursos Humanos — cadastro de profissionais', avisos,
    resumo: [`${linhas.length} linha(s) na aba "${aba}": ${linhas.filter((p) => p.situacao !== 'vaga').length} profissional(is) e ${linhas.filter((p) => p.situacao === 'vaga').length} vaga(s) em aberto`,
      `${novos.length} novo(s) cadastro(s) e ${atual.length} atualização(ões) de cadastros existentes`,
      ...unicos(linhas.map((p) => (S.unidades.find((u) => u.id === p.unidade_id) || {}).nome)).map((u) => `→ ${u}: ${linhas.filter((p) => (S.unidades.find((x) => x.id === p.unidade_id) || {}).nome === u).length}`),
      ...(quadro.length ? [`Quadro comparativo: proposta de ${quadro.reduce((a, x) => a + x.proposta, 0)} profissionais em ${quadro.length} núcleos`] : [])],
    async executar(prog) {
      const semVazios = (p) => Object.fromEntries(Object.entries(p).filter(([k, v]) => !k.startsWith('_') && v !== null && v !== ''));
      let n = 0;
      for (const p of atual) {
        prog(`Atualizando cadastros… ${++n} de ${atual.length}`);
        ok(await sb().from('profissionais').update(semVazios(p)).eq('id', p._id));
      }
      for (const l of lotes(novos, 100)) {
        prog('Gravando cadastros novos…');
        ok(await sb().from('profissionais').insert(l.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('_'))))));
      }
      if (quadro.length) ok(await sb().from('quadro_proposto').upsert(quadro, { onConflict: 'nucleo' }));
      return [`${novos.length} cadastro(s) criado(s)`, `${atual.length} cadastro(s) atualizado(s)`, ...(quadro.length ? ['Quadro proposto atualizado'] : [])];
    },
  };
}

// ---------- 2. Agenda institucional ----------
const MES_N = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
function lerPeriodo(v, ano, mes) {
  if (typeof v === 'number') { const d = dataISO(v); return { ini: d, fim: null, texto: d ? d.split('-').reverse().join('/') : '' }; }
  const s = txt(v);
  const toks = [...s.matchAll(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g)];
  const mk = (t, anoBase) => {
    const mm = Number(t[2]), dd = Number(t[1]);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
    let a = t[3] ? Number(t[3]) : anoBase;
    if (a < 100) a += 2000;
    return `${a}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  };
  let ini = null, fim = null;
  if (toks.length && ano) {
    let a = ano;
    if (mes && !toks[0][3] && Number(toks[0][2]) < mes && mes - Number(toks[0][2]) > 6) a += 1;
    ini = mk(toks[0], a);
    if (toks[1]) { fim = mk(toks[1], ini ? Number(ini.slice(0, 4)) : a); if (fim && ini && fim < ini) fim = mk(toks[1], Number(ini.slice(0, 4)) + 1); }
  }
  if (!ini && ano && mes) ini = `${ano}-${String(mes).padStart(2, '0')}-01`;
  return { ini, fim, texto: s };
}
async function planoAgenda(wb, ctx, arquivo) {
  const ST = { realizado: 'realizado', 'em andamento': 'em_andamento', previsto: 'previsto', cancelado: 'cancelado', 'a definir': 'a_definir' };
  const TP = { missao: 'missao', evento: 'evento', curso: 'curso' };
  const ngpp = S.unidades.find((u) => u.sigla === 'NGPP');
  const avisos = [], linhas = [];
  for (const aba of wb.nomes) {
    const na = N(aba);
    const hist = na.startsWith('historico');
    const mm = /^(\d\d) /.exec(na);
    if (!hist && !mm) continue;
    const L = await wb.aba(aba);
    const anoAba = Number((txt(L[0] && L[0].find((v) => v)) .match(/20\d\d/) || [])[0]) || null;
    const h = achaLinha(L, (v) => v.startsWith('titulo'));
    if (h < 0) continue;
    const col = colunas(L[h]);
    const C = { id: col('n / id', 'no / id', 'n id', 'nº/id'), st: col('status'), tp: col('tipo'), ti: col('titulo'), pe: col('periodo'), lo: col('local'),
      ur: col('unidade responsavel'), rt: col('responsavel tecnico'), te: col('tecnicos envolvidos'), pa: col('passagens'), ve: col('veiculos'),
      un: col('uniformes'), re: col('relatorios'), ob: col('observacoes'), mr: col('mes de referencia') };
    const g = (r, k) => (C[k] >= 0 ? r[C[k]] : null);
    for (let i = h + 1; i < L.length; i++) {
      const r = L[i];
      const titulo = txt(g(r, 'ti'));
      if (!titulo) continue;
      let ano = anoAba, mes = mm ? Number(mm[1]) || null : null;
      if (hist) {
        const ref = N(g(r, 'mr'));
        const m2 = /([a-z]+) (\d{4})/.exec(ref);
        if (m2) { mes = MES_N[m2[1]] || null; ano = Number(m2[2]); }
      }
      const per = lerPeriodo(g(r, 'pe'), ano, mes);
      const ur = txt(g(r, 'ur'));
      const id = txt(g(r, 'id'));
      linhas.push({
        status: ST[N(g(r, 'st'))] || 'a_definir', tipo: TP[N(g(r, 'tp'))] || 'missao', titulo, periodo: per.texto || null,
        data_inicio: per.ini, data_fim: per.fim, local: txt(g(r, 'lo')) || null, unidade_resp: ur || null,
        responsavel: txt(g(r, 'rt')) || null, tecnicos: txt(g(r, 'te')) || null, passagens: txt(g(r, 'pa')) || null,
        veiculos: txt(g(r, 've')) || null, uniformes: txt(g(r, 'un')) || null, relatorios: txt(g(r, 're')) || null,
        observacoes: txt(g(r, 'ob')) || null, historico: hist,
        unidade_id: (ur && ctx.acharUnidade(ur.replace(/fn-?sus/i, '')))?.id || (ngpp || {}).id || S.me.unidade_id,
        chave_import: `agenda:${hist ? 'hist' : ano}:${N(aba)}:${id || N(titulo).slice(0, 60)}:${N(per.texto)}`,
      });
      if (!per.ini) avisos.push(`"${titulo.slice(0, 60)}": período "${per.texto}" sem data reconhecível — ficará como "sem data"`);
    }
  }
  const vistos = new Set();
  const finais = linhas.filter((l) => { if (vistos.has(l.chave_import)) { avisos.push(`Registro repetido ignorado: ${l.titulo.slice(0, 60)}`); return false; } vistos.add(l.chave_import); return true; });
  if (!finais.length) avisos.push('Nenhuma ação preenchida nas abas dos meses (a agenda pode estar em branco).');
  return {
    arquivo, tipo: 'Agenda Institucional — missões, eventos e cursos', avisos,
    resumo: [`${finais.filter((l) => !l.historico).length} ação(ões) nas abas dos meses`, `${finais.filter((l) => l.historico).length} registro(s) do histórico (consulta)`],
    async executar(prog) {
      let n = 0;
      for (const l of lotes(finais, 200)) {
        prog(`Gravando agenda… ${n += l.length} de ${finais.length}`);
        ok(await sb().from('agenda').upsert(l, { onConflict: 'chave_import' }));
      }
      return [`${finais.length} registro(s) gravado(s) na agenda`];
    },
  };
}

// ---------- 3. Pautas da Diretoria ----------
async function planoPautas(wb, ctx, arquivo) {
  const aba = wb.nomes.find((n) => N(n) === 'pautas gerais');
  const L = await wb.aba(aba);
  const h = L.findIndex((r) => r && r.some((v) => N(v) === 'unidade organizacional') && r.some((v) => N(v) === 'pauta'));
  if (h < 0) throw new Error('Não encontrei o cabeçalho da aba PAUTAS GERAIS');
  const cab = L[h].map((v) => N(v));
  const iUO = cab.indexOf('unidade organizacional'), iNuc = cab.indexOf('nucleo'), iP = cab.indexOf('pauta');
  const iPF = cab.indexOf('pontos focais');
  const iSit = cab.indexOf('situacao'), iPri = cab.indexOf('prioridade'), iPr = cab.indexOf('prazo');
  const pessoas = [];
  for (let j = iP + 1; j < (iPF > 0 ? iPF : iP + 1); j++) if (txt(L[h][j])) pessoas.push([j, txt(L[h][j])]);
  const SIT = { concluido: 'concluido', 'em andamento': 'em_andamento', pendente: 'pendente', atrasado: 'em_andamento', cancelado: 'cancelado' };
  const PRI = { alta: 'alta', media: 'media', baixa: 'baixa' };
  const avisos = [], pautas = [], vistos = new Set();
  const direcao = S.unidades.find((u) => u.sigla === 'DIREÇÃO');
  for (let i = h + 1; i < L.length; i++) {
    const r = L[i];
    const titulo = txt(r[iP]);
    if (!titulo) continue;
    const uo = txt(r[iUO]);
    const un = ctx.acharUnidade(uo);
    if (!un) avisos.push(`Pauta "${titulo}": unidade "${uo}" não encontrada — colocada na Direção`);
    const chave = `pauta:${N(uo)}:${N(titulo)}`;
    if (vistos.has(chave)) { avisos.push(`Pauta repetida ignorada: ${titulo}`); continue; }
    vistos.add(chave);
    const membros = pessoas.map(([j, nome]) => [nome, N(r[j])]).filter(([, v]) => v === 'ponto focal' || v === 'apoio')
      .map(([nome, v]) => ({ nome, papel: v === 'ponto focal' ? 'ponto_focal' : 'apoio' }));
    pautas.push({
      p: { unidade_id: (un || direcao || {}).id, nucleo: txt(r[iNuc]) || null, titulo, situacao: SIT[N(r[iSit])] || 'em_andamento',
        prioridade: PRI[N(r[iPri])] || null, prazo: dataISO(r[iPr]), chave_import: chave },
      membros,
    });
  }
  const nomes = unicos(pautas.flatMap((x) => x.membros.map((m) => m.nome)));
  const idDe = {};
  nomes.forEach((n) => { const p = ctx.acharPessoa(n, ctx.profissionais); idDe[n] = p ? p.id : null; });
  const semCad = nomes.filter((n) => !idDe[n]);
  if (semCad.length) avisos.push(`Pessoas sem cadastro correspondente no RH (ficam só com o nome): ${semCad.join(', ')}`);
  return {
    arquivo, tipo: 'Pautas acompanhadas pela Diretoria', avisos,
    resumo: [`${pautas.length} pauta(s)`, `${nomes.length} colaborador(es) envolvido(s)`,
      `${pautas.filter((x) => x.membros.some((m) => m.papel === 'ponto_focal')).length} com ponto focal · ${pautas.filter((x) => !x.membros.some((m) => m.papel === 'ponto_focal')).length} sem ponto focal`],
    async executar(prog) {
      prog('Gravando pautas…');
      const salvas = ok(await sb().from('pautas').upsert(pautas.map((x) => x.p), { onConflict: 'chave_import' }).select('id, chave_import'));
      const idP = Object.fromEntries(salvas.map((x) => [x.chave_import, x.id]));
      const ids = salvas.map((x) => x.id);
      prog('Gravando pontos focais e apoios…');
      for (const l of lotes(ids, 100)) ok(await sb().from('pauta_membros').delete().in('pauta_id', l));
      const membros = pautas.flatMap((x) => x.membros.map((m) => ({ pauta_id: idP[x.p.chave_import], nome: m.nome, papel: m.papel, profissional_id: idDe[m.nome] })));
      for (const l of lotes(membros, 300)) ok(await sb().from('pauta_membros').insert(l));
      return [`${salvas.length} pauta(s) gravada(s)`, `${membros.length} participação(ões) de pontos focais e apoios`];
    },
  };
}

// ---------- 4. Escala de sobreaviso por quinzena (+ férias do período) ----------
async function planoSobreaviso(wb, ctx, arquivo) {
  const STS = { previsto: 'previsto', 'em andamento': 'em_andamento', realizado: 'realizado' };
  const avisos = [], vagas = [];
  const nmo = S.unidades.find((u) => u.sigla === 'NMO'), ngpp = S.unidades.find((u) => u.sigla === 'NGPP');
  if (!nmo || !ngpp) throw new Error('Rode a atualização do banco (unidades NMO e NGPP não encontradas)');
  let ano = null;
  const semNome = new Set();
  for (const [prefixo, grupo] of [['1 ', 'campo'], ['2 ', 'diretoria'], ['3 ', 'base']]) {
    const aba = wb.nomes.find((n) => N(n).startsWith(prefixo));
    if (!aba) continue;
    const L = await wb.aba(aba);
    const h = L.findIndex((r) => r && r.some((v) => N(v) === 'quinzena') && r.some((v) => N(v) === 'funcao'));
    if (h < 0) continue;
    const col = colunas(L[h]);
    const C = { q: col('quinzena'), ini: col('inicio'), fim: col('fim'), f: col('funcao'), nome: col('nome completo'), st: col('status'), ob: col('observacoes'), base: col('base regional') };
    const contagem = {};
    for (let i = h + 1; i < L.length; i++) {
      const r = L[i];
      const cod = txt(r[C.q]).toUpperCase();
      if (!/^Q\d+$/.test(cod)) continue;
      ano ||= Number((dataISO(r[C.ini]) || '').slice(0, 4)) || null;
      let un = grupo === 'campo' ? nmo : grupo === 'diretoria' ? ngpp : ctx.acharUnidade(txt(r[C.base]));
      if (!un) { avisos.push(`${cod}: base "${txt(r[C.base])}" não encontrada`); continue; }
      const k = `${cod}|${un.id}`;
      contagem[k] = (contagem[k] ?? (grupo === 'base' ? -1 : 0)) + 1;
      const nome = txt(r[C.nome]);
      const pessoa = nome ? ctx.acharPessoa(nome, ctx.profissionais, grupo === 'base' ? un.id : null) : null;
      if (nome && !pessoa) semNome.add(nome);
      vagas.push({ cod, grupo, ordem: contagem[k], unidade_id: un.id, funcao: txt(r[C.f]) || null, nome, profissional_id: pessoa ? pessoa.id : null,
        status: STS[N(r[C.st])] || 'previsto', observacao: txt(r[C.ob]) || null });
    }
  }
  if (!vagas.length) throw new Error('Não encontrei as abas de Campo, Diretoria e Bases Regionais');
  // férias do período
  const ferias = [];
  const abaF = wb.nomes.find((n) => N(n).startsWith('4 '));
  if (abaF) {
    const L = await wb.aba(abaF);
    const h = L.findIndex((r) => r && r.some((v) => N(v) === 'nome') && r.some((v) => N(v).includes('periodo') && N(v).includes('inicio')));
    if (h >= 0) {
      const cab = L[h].map((v) => N(v));
      const iN = cab.indexOf('nome');
      const ach = (k, palavra) => cab.findIndex((v) => v.startsWith(k + ' periodo') && v.includes(palavra));
      for (let i = h + 1; i < L.length; i++) {
        const nome = txt(L[i][iN]);
        if (!nome) continue;
        const pessoa = ctx.acharPessoa(nome, ctx.profissionais);
        for (const k of [1, 2]) {
          const ini = dataISO(L[i][ach(k, 'inicio')]), fim = dataISO(L[i][ach(k, 'fim')]);
          if (!ini || !fim) continue;
          if (!pessoa) { semNome.add(nome); continue; }
          const sub = txt(L[i][ach(k, 'substituto')]);
          ferias.push({ nome, profissional_id: pessoa.id, data_inicio: ini, data_fim: fim, tipo: 'ferias', periodo_aquisitivo: null,
            substituto: sub && N(sub) !== 'n a' ? sub : null, observacao: `${k}º período — importado da planilha de sobreaviso (${txt(L[i][ach(k, 'status')]) || 'PREVISTO'})` });
        }
      }
    }
  }
  if (semNome.size) avisos.push(`Nomes não encontrados no cadastro de RH (importe o RH antes): ${[...semNome].join(', ')}`);
  const preenchidas = vagas.filter((v) => v.profissional_id).length;
  return {
    arquivo, tipo: `Escala de Sobreaviso ${ano || ''}`, avisos,
    resumo: [`${unicos(vagas.map((v) => v.cod)).length} quinzena(s) e ${vagas.length} vaga(s)`, `${preenchidas} vaga(s) com nome definido`,
      `${ferias.length} período(s) de férias (serão registrados como aprovados, com substituto)`],
    async executar(prog) {
      prog('Conferindo as quinzenas…');
      let pers = ok(await sb().from('sobreaviso_periodos').select('*').eq('ano', ano));
      if (!pers.length) { ok(await sb().rpc('gerar_sobreaviso', { p_ano: ano })); pers = ok(await sb().from('sobreaviso_periodos').select('*').eq('ano', ano)); }
      const idPer = Object.fromEntries(pers.map((p) => [p.codigo, p.id]));
      const linhas = vagas.filter((v) => idPer[v.cod]).map((v) => ({ periodo_id: idPer[v.cod], grupo: v.grupo, ordem: v.ordem, unidade_id: v.unidade_id,
        funcao: v.funcao, status: v.status, observacao: v.observacao, profissional_id: null }));
      for (const l of lotes(linhas, 200)) { prog('Gravando vagas…'); ok(await sb().from('sobreaviso').upsert(l, { onConflict: 'periodo_id,grupo,unidade_id,ordem' })); }
      const comNome = vagas.filter((v) => v.profissional_id && idPer[v.cod]);
      const erros = [];
      let n = 0;
      for (const v of comNome) {
        prog(`Escalando nomes… ${++n} de ${comNome.length}`);
        const r = await sb().from('sobreaviso').update({ profissional_id: v.profissional_id }).eq('periodo_id', idPer[v.cod]).eq('grupo', v.grupo).eq('unidade_id', v.unidade_id).eq('ordem', v.ordem);
        if (r.error) erros.push(`${v.cod} · ${v.funcao || ''}: ${v.nome} — ${r.error.message}`);
      }
      let fOk = 0, fJa = 0;
      for (const f of ferias) {
        prog('Registrando férias…');
        const { nome, ...dados } = f;
        const r = await sb().from('ferias').insert(dados).select('id').single();
        if (r.error) { fJa++; continue; }
        const d = await sb().rpc('decidir_ferias', { p_id: r.data.id, p_status: 'aprovada', p_parecer: 'Importado da planilha de sobreaviso' });
        if (d.error) erros.push(`Férias de ${nome}: ${d.error.message}`); else fOk++;
      }
      return [`${linhas.length} vaga(s) de sobreaviso gravada(s)`, `${comNome.length - erros.filter((e) => e.startsWith('Q')).length} nome(s) escalado(s)`,
        `${fOk} período(s) de férias registrado(s)${fJa ? ` · ${fJa} já existiam` : ''}`,
        ...erros.map((e) => 'Não escalado: ' + e)];
    },
  };
}

// ---------- 5. Escala diária de recesso / sobreaviso das bases ----------
async function planoEscalaDiaria(wb, ctx, arquivo) {
  const avisos = [], lanc = [], semNome = new Set(), params = {}, feriados = [];
  const faixas = [];
  for (const aba of wb.nomes) {
    const na = N(aba);
    if (na === 'feriados') {
      const L = await wb.aba(aba);
      L.forEach((r) => { const d = typeof r[0] === 'number' ? dataISO(r[0]) : null; if (d && txt(r[1])) feriados.push({ data: d, descricao: txt(r[1]) }); });
      continue;
    }
    if (!(na.startsWith('escala recesso') || /^sobreaviso \d/.test(na))) continue;
    const L = await wb.aba(aba);
    L.forEach((r) => {
      const t = N(r[0]);
      const v = r.slice(1).find((x) => typeof x === 'number');
      if (t.startsWith('cobertura minima em dia util') && v != null) params.cobertura_dia_util = v;
      if (t.startsWith('cobertura minima em fim') && v != null) params.cobertura_fim_semana = v;
    });
    const hd = L.findIndex((r) => r.filter((v) => typeof v === 'number' && v > 40000 && v < 80000).length >= 5);
    const hc = achaLinha(L, (v) => v === 'colaborador');
    if (hd < 0 || hc < 0) continue;
    const iNome = L[hc].findIndex((v) => N(v) === 'colaborador');
    const dias = [];
    L[hd].forEach((v, j) => { if (typeof v === 'number' && v > 40000 && v < 80000) dias.push([j, dataISO(v)]); });
    faixas.push([dias[0][1], dias[dias.length - 1][1]]);
    let unAtual = null;
    for (let i = hd + 1; i < L.length; i++) {
      const r = L[i];
      const primeiro = txt(r.find((v) => v != null && v !== ''));
      if (/^base regional/i.test(primeiro) && !txt(r[iNome])) { unAtual = ctx.acharUnidade(primeiro.replace(/^base regional\s*/i, '')); continue; }
      const nome = txt(r[iNome]);
      if (!nome || typeof r[iNome] === 'number') continue;
      const codigos = dias.map(([j, d]) => [d, txt(r[j]).toUpperCase()]).filter(([, cod]) => ['R', 'T', 'P', 'F'].includes(cod));
      if (!codigos.length) continue;
      const p = ctx.acharPessoa(nome, ctx.profissionais, unAtual ? unAtual.id : null);
      if (!p) { semNome.add(nome); continue; }
      codigos.forEach(([d, cod]) => lanc.push({ profissional_id: p.id, unidade_id: p.unidade_id, data: d, turno: cod }));
    }
  }
  if (!faixas.length) throw new Error('Não encontrei a grade de dias (linha com as datas) nesta planilha');
  if (semNome.size) avisos.push(`Nomes não encontrados no cadastro de RH (não importados): ${[...semNome].join(', ')}`);
  const chave = (l) => `${l.profissional_id}|${l.data}|${l.turno}`;
  const unicosL = [...new Map(lanc.map((l) => [chave(l), l])).values()];
  const ini = faixas.map((f) => f[0]).sort()[0], fim = faixas.map((f) => f[1]).sort().pop();
  return {
    arquivo, tipo: 'Escala diária — recesso e sobreaviso das bases (R, T, P, F)', avisos,
    resumo: [`${unicosL.length} marcação(ões) de ${unicos(unicosL.map((l) => l.profissional_id)).length} pessoa(s), de ${ini.split('-').reverse().join('/')} a ${fim.split('-').reverse().join('/')}`,
      `${unicosL.filter((l) => l.turno === 'P').length} P (plantão/sobreaviso) · ${unicosL.filter((l) => l.turno === 'R').length} R (recesso) · ${unicosL.filter((l) => l.turno === 'T').length} T (trabalho) · ${unicosL.filter((l) => l.turno === 'F').length} F (indisponível)`,
      ...(params.cobertura_dia_util ? [`Cobertura mínima: ${params.cobertura_dia_util} em dia útil e ${params.cobertura_fim_semana ?? '—'} em fim de semana/feriado`] : []),
      ...(feriados.length ? [`${feriados.length} feriado(s): ${feriados.map((f) => f.descricao).join(', ')}`] : [])],
    async executar(prog) {
      const ids = unicos(unicosL.map((l) => l.profissional_id));
      prog('Limpando marcações antigas do período…');
      for (const l of lotes(ids, 100)) ok(await sb().from('escalas').delete().in('profissional_id', l).gte('data', ini).lte('data', fim).in('turno', ['R', 'T', 'P', 'F']));
      let n = 0, gravadas = 0;
      for (const l of lotes(unicosL, 400)) {
        prog(`Gravando escala… ${n += l.length} de ${unicosL.length}`);
        gravadas += ok(await sb().from('escalas').upsert(l, { onConflict: 'profissional_id,data,turno' }).select('id')).length;
      }
      if (feriados.length) ok(await sb().from('feriados').upsert(feriados, { onConflict: 'data' }));
      if (params.cobertura_dia_util != null) await D.salvarParametros(params);
      return [`${gravadas} marcação(ões) gravada(s)${unicosL.length - gravadas ? ` · ${unicosL.length - gravadas} ignorada(s) por férias aprovadas` : ''}`,
        ...(feriados.length ? [`${feriados.length} feriado(s) cadastrado(s)`] : []), ...(params.cobertura_dia_util != null ? ['Cobertura mínima atualizada'] : [])];
    },
  };
}

// ---------- 6. Matriz de ações e atividades (NGPP) ----------
async function planoMatriz(wb, ctx, arquivo) {
  const aba = wb.nomes.find((n) => N(n) === 'matriz');
  const L = await wb.aba(aba);
  const h = L.findIndex((r) => r && r.some((v) => N(v) === 'demandas'));
  if (h < 0) throw new Error('Não encontrei a coluna "Demandas" na aba Matriz');
  const col = colunas(L[h]);
  const iNuc = col('nucleo'), iUO = col('unidade organizacional (uo) responsavel', 'unidade organizacional'), iApoio = col('uo/nucleo apoio', 'uo nucleo apoio');
  const iD = col('demandas'), iTipo = col('tipo'), iResp = col('responsavel'), iCo = col('corresponsavel'), iPr = col('prazo'), iSt = col('status');
  const iTer = col('terceiros'), iAt = col('atualizacao'), iPC = col('pontos criticos'), iObs = col('observacoes');
  const iPer = col('periodicidade'), iPri = col('prioritaria');
  const ST = { 'nao iniciado': 'a_fazer', iniciado: 'iniciada', 'em andamento': 'em_andamento', 'aguardando terceiros': 'aguardando', aguardando: 'aguardando',
    concluido: 'concluida', cancelado: 'cancelada', bloqueado: 'bloqueada' };
  const NUC = { 'governanca planejamento e prontidao': 'NGPP', 'missoes e operacoes': 'NMO', 'gestao das bases regionais': 'NGBR', 'educacao permanente': 'NEP', diretoria: 'DIREÇÃO', direcao: 'DIREÇÃO' };
  const porSigla = (sg) => S.unidades.find((u) => u.sigla === sg);
  const avisos = [], linhas = [], vistos = new Set();
  const semPessoa = new Set();
  for (let i = h + 1; i < L.length; i++) {
    const r = L[i];
    const titulo = txt(r[iD]);
    if (!titulo) continue;
    const nuc = txt(r[iNuc]);
    const un = porSigla(NUC[N(nuc).replace(/^nucleo (de |da |do )?/, '')]) || ctx.acharUnidade(nuc) || porSigla('NGPP');
    const uo = txt(r[iUO]);
    let chave = `matriz:${N(nuc)}:${N(uo)}:${N(titulo).slice(0, 150)}`;
    if (vistos.has(chave)) { let k = 2; while (vistos.has(chave + ':' + k)) k++; chave += ':' + k; }
    vistos.add(chave);
    const prazoBruto = r[iPr];
    const prazo = typeof prazoBruto === 'number' ? dataISO(prazoBruto) : dataISO(prazoBruto);
    const resp = txt(r[iResp]);
    const prof = resp ? ctx.acharPessoa(resp, ctx.profissionais) : null;
    if (resp && !prof) semPessoa.add(resp);
    const stTxt = txt(r[iSt]);
    if (stTxt && !ST[N(stTxt)]) avisos.push(`Status "${stTxt}" não reconhecido em "${titulo.slice(0, 60)}" — ficou "Sem status"`);
    const obs = [txt(r[iObs]), iAt >= 0 && txt(r[iAt]) ? 'Atualização: ' + txt(r[iAt]) : ''].filter(Boolean).join('\n');
    linhas.push({
      unidade_id: un.id, titulo, tipo: N(r[iTipo]) === 'rotina' ? 'rotina' : 'acao',
      uo: uo && N(uo) !== 'nao informada' ? uo : null, uo_apoio: txt(r[iApoio]) || null,
      responsavel_texto: resp || null, responsavel_prof: prof ? prof.id : null,
      corresponsaveis: txt(r[iCo]) || null, terceiros: txt(r[iTer]) || null,
      pontos_criticos: txt(r[iPC]) || null, observacoes: obs || null,
      prazo, prazo_texto: prazo ? null : txt(prazoBruto) || null,
      status: stTxt ? ST[N(stTxt)] || 'sem_status' : 'sem_status',
      periodicidade: iPer >= 0 ? txt(r[iPer]) || null : null,
      prioritaria: iPri >= 0 ? N(r[iPri]) === 'sim' : false,
      chave_import: chave,
    });
    // Colunas que a planilha não tem não apagam o que foi marcado no sistema
    if (iPer < 0) delete linhas[linhas.length - 1].periodicidade;
    if (iPri < 0) delete linhas[linhas.length - 1].prioritaria;
  }
  if (!linhas.length) throw new Error('A aba Matriz não tem demandas preenchidas');
  if (semPessoa.size) avisos.push(`Responsáveis sem cadastro correspondente no RH (ficam só com o nome): ${[...semPessoa].join(', ')}`);
  const cont = (f) => linhas.filter(f).length;
  const porUn = {};
  linhas.forEach((l) => { const u = S.unidades.find((x) => x.id === l.unidade_id); porUn[u.sigla || u.nome] = (porUn[u.sigla || u.nome] || 0) + 1; });
  return {
    arquivo, tipo: 'Matriz de ações e atividades', avisos,
    resumo: [`${linhas.length} demanda(s): ${cont((l) => l.tipo === 'acao')} ação(ões)/atividade(s) e ${cont((l) => l.tipo === 'rotina')} rotina(s)`,
      `Por núcleo: ${Object.entries(porUn).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
      `${cont((l) => l.status === 'em_andamento')} em andamento · ${cont((l) => l.status === 'aguardando')} aguardando terceiros · ${cont((l) => l.status === 'concluida')} concluída(s)`,
      `${cont((l) => l.prazo)} com prazo em data · ${cont((l) => l.prazo_texto)} com prazo em texto (ex.: "Não se aplica")`,
      'Se a planilha for importada de novo, as demandas já existentes são atualizadas (não duplicam).'],
    async executar(prog) {
      let n = 0;
      for (const l of lotes(linhas, 100)) {
        prog(`Gravando demandas… ${n}/${linhas.length}`);
        n += ok(await sb().from('tarefas').upsert(l, { onConflict: 'chave_import' }).select('id')).length;
      }
      return [`${n} ação(ões)/atividade(s) gravada(s) em "Ações e atividades"`];
    },
  };
}

// ---------- reconhecimento do tipo de planilha ----------
async function analisar(arquivo, ctx) {
  N = ctx.norm;
  if (!/\.xlsx$/i.test(arquivo.name)) throw new Error('Use arquivos do Excel no formato .xlsx');
  const wb = await lerPlanilha(arquivo);
  const nomes = wb.nomes.map(N);
  if (nomes.includes('matriz')) return planoMatriz(wb, ctx, arquivo.name);
  if (nomes.includes('pautas gerais')) return planoPautas(wb, ctx, arquivo.name);
  if (nomes.some((n) => n.startsWith('1 campo'))) return planoSobreaviso(wb, ctx, arquivo.name);
  if (nomes.includes('escala recesso') || nomes.some((n) => /^sobreaviso \d/.test(n))) return planoEscalaDiaria(wb, ctx, arquivo.name);
  if (nomes.some((n) => /^\d\d [a-z]/.test(n)) || nomes.some((n) => n.startsWith('historico'))) return planoAgenda(wb, ctx, arquivo.name);
  if (nomes.includes('cadastro') || nomes.includes('lista')) return planoRH(wb, ctx, arquivo.name);
  throw new Error('Não reconheci esta planilha. Abas encontradas: ' + wb.nomes.join(', '));
}

window.Importador = { analisar, lerPlanilha };
})();

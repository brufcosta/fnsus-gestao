// =====================================================================
// Gráficos simples (HTML + CSS, sem bibliotecas externas)
// Cada marca tem data-tip: ao passar o mouse aparece uma dica com o valor.
// =====================================================================
const G = (() => {
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');

  // Barras horizontais. itens: [{ rotulo, valor, meta?, href?, dica? }]
  function barras(itens, o = {}) {
    if (!itens.length) return `<p class="vazio">${e(o.vazio || 'Sem dados.')}</p>`;
    const max = Math.max(1, ...itens.map((i) => Math.max(i.valor || 0, i.meta || 0)));
    return `<div class="g-barras">${itens.map((i) => {
      const w = ((i.valor || 0) / max) * 100;
      const meta = i.meta != null ? `<span class="g-meta" style="left:${(i.meta / max) * 100}%"></span>` : '';
      const tag = i.href ? 'a' : 'div';
      return `<${tag} class="g-linha" ${i.href ? `href="${e(i.href)}"` : ''} data-tip="${e(i.dica || `${i.rotulo}: ${fmt(i.valor)}`)}">
        <span class="g-rot" title="${e(i.rotulo)}">${e(i.rotulo)}</span>
        <span class="g-trilho"><span class="g-barra ${i.classe || ''}" style="width:${w}%"></span>${meta}</span>
        <span class="g-val">${i.texto ?? fmt(i.valor)}</span></${tag}>`;
    }).join('')}</div>`;
  }

  // Barra empilhada única (composição). partes: [{ rotulo, valor, cor }]
  function composicao(partes, o = {}) {
    const tot = partes.reduce((a, p) => a + (p.valor || 0), 0);
    if (!tot) return `<p class="vazio">${e(o.vazio || 'Sem dados.')}</p>`;
    const vis = partes.filter((p) => p.valor);
    return `<div class="g-pilha">${vis.map((p) => `<span style="flex:${p.valor};background:${p.cor}" data-tip="${e(p.rotulo)}: ${fmt(p.valor)} (${Math.round((p.valor / tot) * 100)}%)"></span>`).join('')}</div>
      <div class="g-legenda">${vis.map((p) => `<span><i style="background:${p.cor}"></i>${e(p.rotulo)} <b>${fmt(p.valor)}</b></span>`).join('')}</div>`;
  }

  // Medidor de progresso (parte de um todo)
  function medidor(valor, total, o = {}) {
    const p = total ? Math.min(100, (valor / total) * 100) : 0;
    return `<div class="g-medidor ${o.classe || ''}" data-tip="${e(o.dica || `${fmt(valor)} de ${fmt(total)}`)}"><span style="width:${p}%"></span></div>`;
  }

  // Colunas por dia. dias: [{ rotulo, sub, valor, minimo?, destaque?, fds?, dica }]
  function colunas(dias, o = {}) {
    if (!dias.length) return `<p class="vazio">${e(o.vazio || 'Sem dados.')}</p>`;
    const topo = Math.max(1, ...dias.map((d) => Math.max(d.valor || 0, d.minimo || 0)));
    const max = topo * 1.15;
    const ticks = [0, Math.round(topo / 2), topo];
    return `<div class="g-colunas">
      <div class="g-eixo">${ticks.reverse().map((t) => `<span style="bottom:${(t / max) * 100}%">${fmt(t)}</span>`).join('')}</div>
      <div class="g-area">${dias.map((d) => `<div class="g-col ${d.fds ? 'fds' : ''}" data-tip="${e(d.dica)}">
        <div class="g-plot"><span class="g-c ${d.destaque ? 'baixo' : ''}" style="height:${((d.valor || 0) / max) * 100}%">${d.valor ? `<b>${fmt(d.valor)}</b>` : ''}</span>
        ${d.minimo ? `<i class="g-min" style="bottom:${(d.minimo / max) * 100}%"></i>` : ''}</div>
        <div class="g-x">${e(d.rotulo)}<small>${e(d.sub || '')}</small>${d.destaque ? '<em>!</em>' : ''}</div></div>`).join('')}</div></div>`;
  }

  // Linha do tempo (Gantt simples). linhas: [{ rotulo, sub, ini, fim, classe, dica, href }]; datas ISO
  function linhaTempo(linhas, ini, fim, o = {}) {
    if (!linhas.length) return `<p class="vazio">${e(o.vazio || 'Nada no período.')}</p>`;
    const t0 = Date.parse(ini), span = Date.parse(fim) - t0 + 864e5;
    const pos = (d) => Math.max(0, Math.min(100, ((Date.parse(d) - t0) / span) * 100));
    const marcas = [];
    for (let d = new Date(t0); d <= new Date(fim); d.setUTCDate(d.getUTCDate() + 7)) marcas.push(d.toISOString().slice(0, 10));
    return `<div class="g-tempo"><div class="g-t-cab"><span></span><div>${marcas.map((m) => `<small style="left:${pos(m)}%">${m.slice(8, 10)}/${m.slice(5, 7)}</small>`).join('')}</div></div>
      ${linhas.map((l) => {
        const a = pos(l.ini), b = pos(l.fim) + 100 / (span / 864e5);
        const tag = l.href ? 'a' : 'div';
        return `<${tag} class="g-t-linha" ${l.href ? `href="${e(l.href)}"` : ''} data-tip="${e(l.dica)}"><span class="g-rot" title="${e(l.rotulo)}">${e(l.rotulo)}<small>${e(l.sub || '')}</small></span>
          <div class="g-t-trilho"><span class="${l.classe || ''}" style="left:${a}%;width:${Math.max(1.5, Math.min(100, b) - a)}%"></span></div></${tag}>`;
      }).join('')}</div>`;
  }

  // Dica flutuante única para todos os gráficos
  function ligarDicas(raiz) {
    let dica = document.getElementById('g-dica');
    if (!dica) { dica = document.createElement('div'); dica.id = 'g-dica'; dica.setAttribute('role', 'tooltip'); document.body.appendChild(dica); }
    const mostrar = (ev) => {
      const alvo = ev.target.closest('[data-tip]');
      if (!alvo || !raiz.contains(alvo)) { dica.style.display = 'none'; return; }
      dica.textContent = alvo.dataset.tip;
      dica.style.display = 'block';
      const r = dica.getBoundingClientRect();
      let x = ev.clientX + 14, y = ev.clientY + 14;
      if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
      if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
      dica.style.left = x + 'px'; dica.style.top = y + 'px';
    };
    raiz.addEventListener('mousemove', mostrar);
    raiz.addEventListener('mouseleave', () => (dica.style.display = 'none'));
  }

  return { barras, composicao, medidor, colunas, linhaTempo, ligarDicas };
})();

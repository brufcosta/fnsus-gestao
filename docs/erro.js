// Mostra na tela qualquer erro que impeça o sistema de abrir (em vez de página em branco).
(() => {
  let mostrado = false;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.mostrarErroCarga = (det) => {
    const app = document.getElementById('app');
    if (mostrado || !app || app.querySelector('.layout, .login')) return;
    mostrado = true;
    app.innerHTML = `<div class="erro-carga"><h1>O sistema não abriu</h1>
      <p>Normalmente é o navegador usando uma cópia antiga dos arquivos. Clique em <b>Recarregar</b>.</p>
      <p><button type="button" id="erro-recarregar">Recarregar</button></p>
      <p class="sub">Se continuar, mande um print desta tela para o suporte. Detalhe técnico:</p><pre>${esc(det)}</pre></div>`;
    document.getElementById('erro-recarregar').onclick = () => { location.href = location.pathname + '?r=' + Date.now() + location.hash; };
  };
  const det = (e) => (e && (e.stack || e.message)) || String(e);
  window.addEventListener('error', (e) => window.mostrarErroCarga(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  window.addEventListener('unhandledrejection', (e) => window.mostrarErroCarga(det(e.reason)));
  setTimeout(() => { const app = document.getElementById('app'); if (app && !app.children.length) window.mostrarErroCarga('Nada foi exibido em 15 segundos (sem resposta do servidor ou arquivo ausente).'); }, 15000);
})();

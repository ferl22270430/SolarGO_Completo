// Non-blocking confirm modal helper
(function(){
  const css = `
  .sg-confirm-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:10000}
  .sg-confirm{background:#111827;color:#fff;padding:18px;border-radius:12px;max-width:480px;width:90%;box-shadow:0 12px 40px rgba(0,0,0,0.4);font-family:Segoe UI,Roboto,Arial,sans-serif}
  .sg-confirm h4{margin:0 0 8px;font-size:18px}
  .sg-confirm p{margin:0 0 12px;color:#d1d5db}
  .sg-confirm .actions{display:flex;gap:10px;justify-content:flex-end}
  .sg-confirm .btn{padding:8px 14px;border-radius:8px;border:0;cursor:pointer}
  .sg-confirm .btn.cancel{background:transparent;color:#d1d5db;border:1px solid rgba(255,255,255,0.06)}
  .sg-confirm .btn.ok{background:linear-gradient(90deg,#7c3aed,#a78bfa);color:white}
  `;
  const style = document.createElement('style'); style.appendChild(document.createTextNode(css)); document.head.appendChild(style);

  function showConfirm(message, title){
    return new Promise((resolve) => {
      const backdrop = document.createElement('div'); backdrop.className = 'sg-confirm-backdrop';
      const box = document.createElement('div'); box.className = 'sg-confirm';
      box.innerHTML = `<h4>${title||'Confirmar'}</h4><p>${message||''}</p>`;
      const actions = document.createElement('div'); actions.className = 'actions';
      const btnCancel = document.createElement('button'); btnCancel.className='btn cancel'; btnCancel.textContent='Cancelar';
      const btnOk = document.createElement('button'); btnOk.className='btn ok'; btnOk.textContent='Aceptar';
      actions.appendChild(btnCancel); actions.appendChild(btnOk); box.appendChild(actions); backdrop.appendChild(box); document.body.appendChild(backdrop);

      function cleanup(res){ try{ document.body.removeChild(backdrop); }catch(e){} resolve(res); }
      btnCancel.addEventListener('click', ()=>cleanup(false));
      btnOk.addEventListener('click', ()=>cleanup(true));
    });
  }

  window.showConfirm = showConfirm;
})();

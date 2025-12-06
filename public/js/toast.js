// Small toast helper used across views
(function(){
  const css = `
  .sg-toast-container{position:fixed;right:20px;bottom:20px;z-index:9999;display:flex;flex-direction:column;gap:8px}
  .sg-toast{min-width:200px;max-width:360px;padding:12px 16px;border-radius:10px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,0.12);font-family:Segoe UI,Roboto,Arial,sans-serif}
  .sg-toast.info{background:linear-gradient(90deg,#4b5563,#6b7280)}
  .sg-toast.success{background:linear-gradient(90deg,#16a34a,#4ade80);color:#052e16}
  .sg-toast.error{background:linear-gradient(90deg,#ef4444,#f97316)}
  `;
  const style = document.createElement('style'); style.appendChild(document.createTextNode(css)); document.head.appendChild(style);

  const container = document.createElement('div'); container.className = 'sg-toast-container'; document.body.appendChild(container);

  function showToast(message, type='info', ttl=3500){
    const t = document.createElement('div'); t.className = 'sg-toast ' + (type||'info'); t.textContent = message || '';
    container.appendChild(t);
    setTimeout(()=>{ t.style.opacity = '0'; t.style.transform='translateX(20px)'; }, ttl - 300);
    setTimeout(()=>{ try{ container.removeChild(t); }catch(e){} }, ttl);
  }

  window.showToast = showToast;
})();

/* ============================================================
   APP: SPINNER
   ============================================================ */
function buildSpinner(body){
  body.innerHTML=`
    <div style="display:flex;flex-direction:column;height:100%;gap:10px">
      <div class="wheel-wrap"><div class="wheel-pointer">🔻</div><canvas class="wheel" data-wheel></canvas></div>
      <div class="row" style="justify-content:center">
        <button class="btn primary" data-spin>Spin</button>
        <button class="btn sm" data-edit>Edit list</button>
      </div>
      <div data-result class="center-col" style="height:auto;min-height:0"></div>
      <div data-editor style="display:none">
        <textarea class="field" data-entries placeholder="Comma-separated, e.g. Red, Blue, Green"></textarea>
        <div class="row"><button class="btn primary sm" data-save>Save</button><span class="hint">Separate with commas</span></div>
      </div>
    </div>`;
  const cv=body.querySelector('[data-wheel]'), res=body.querySelector('[data-result]');
  const ed=body.querySelector('[data-editor]'), ta=body.querySelector('[data-entries]');
  function render(){drawWheel(cv,SPINNER);}
  ta.value=SPINNER.join(', '); render();
  body.querySelector('[data-edit]').onclick=()=>ed.style.display=ed.style.display==='none'?'block':'none';
  body.querySelector('[data-save]').onclick=()=>{SPINNER=parseCSV(ta.value);Store.set('spinner',SPINNER);render();ed.style.display='none';};
  body.querySelector('[data-spin]').onclick=()=>{res.innerHTML='';spinWheel(cv,SPINNER,w=>{res.innerHTML=`<div class="pill" style="font-size:18px">🎯 ${esc(w)}</div>`;tone('chime');});};
}

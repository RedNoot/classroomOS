/* The example to copy: 28 students with long names, in every colour set, in the friendly font, and in a small window. */
export default ({ computer, assert }) => ({
  async 'Name picker and Timer fit in every look, big or small'(){
    const students = [...Array.from({ length:27 }, (_, i) => 'Student ' + (i + 1)), 'Persephone-Rose X'], pc = await computer(null, { typed:{ students } }), p = pc.page; await p.emulateMedia({ reducedMotion:'reduce' }); await pc.open();
    for(const [w, h] of [[1536, 695], [820, 1180], [390, 844]]){
      await p.setViewportSize({ width:w, height:h });
      for(const look of [{ theme:'daylight' }, { theme:'dusk', dysFont:true, nameSize:1.3 }]) for(const id of ['names', 'timer']) for(const small of w > 700 ? [false, true] : [false]){
        const bad = await p.evaluate(async ({ look, id, small }) => {
          Object.assign(SETTINGS, { theme:'daylight', dysFont:false, nameSize:1 }, look); applyTheme(); await document.fonts.load('700 20px OpenDyslexic'); await document.fonts.ready;
          document.querySelectorAll('.win .win-btn.close').forEach(b => b.click()); openApp(id); const win = document.querySelector('.win'); if(small){ win.style.width = '300px'; win.style.height = '260px'; }
          await new Promise(r => setTimeout(r, 200)); const box = win.querySelector('.win-body').getBoundingClientRect();
          return [...win.querySelectorAll('.win-body button, .win-body b, .win-body canvas')].filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1); }).map(e => e.textContent || e.tagName);
        }, { look, id, small });
        assert.deepEqual(bad, [], `${id} ${w}x${h} ${look.theme}${small ? ' small' : ''}`);
      }
    }
    await pc.done();
  },
});

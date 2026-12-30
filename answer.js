/* A form, on a student's device. The link is after the # in the address, so it is never in a request or a log.
   Nothing they pick or type is kept on the device: only "this device has answered" for a no-names form. */
'use strict';
(() => {
  const page = document.getElementById('page'), link = () => location.hash.slice(1);
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const newId = () => [...crypto.getRandomValues(new Uint8Array(15))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 30);
  const flag = { get:r => { try{ return localStorage.getItem('answered') === r; }catch(x){ return false; } }, set:r => { try{ localStorage.setItem('answered', r); }catch(x){ /* private window */ } } };
  const DOWN = 'That didn’t send. Check the wifi, then tap Send again. Your answers are still here.';
  const WORDS = { 'slow-down':'Lots of people are sending at once. Wait a few seconds, then tap Send again.', full:'This form is full. Tell your teacher.', empty:'Answer at least one question first.', 'too-long':'One of your answers is too long. Make it a bit shorter.' };
  let form = null, from = '';

  async function call(what, body){
    let r, d;
    try{ r = await fetch('/api/f/' + what, { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(body), signal:AbortSignal.timeout?.(20e3) }); d = await r.json(); }
    catch(x){ return { err:'offline' }; }
    return r.ok || d.err ? d : { err:'failed' };
  }
  const show = html => { page.innerHTML = html; scrollTo(0, 0); };
  function end(title, words, button, then, tick){
    show(`<section class="an-card an-end">${tick ? '<div class="an-tick" aria-hidden="true">✓</div>' : ''}<h1>${e(title)}</h1>${words ? `<p>${e(words)}</p>` : ''}${button ? `<button class="an-btn" data-report="next">${e(button)}</button>` : ''}</section>`);
    if(button) page.querySelector('button').onclick = then;
  }
  const shut = () => end('This form is closed', 'Ask your teacher to show the code again.');

  async function open(){
    from = link(); if(!from) return end('Scan the code', 'Point the camera at the code on the board to open a form.');
    const now = from, d = await call('open', { link:now }); if(now !== from) return;
    if(d.err) return d.err === 'shut' ? shut() : end('Can’t get the questions', d.err === 'slow-down' ? 'Lots of people are opening it at once. Wait a few seconds.' : 'Check the wifi, then try again.', 'Try again', open);
    form = d; document.title = d.title;
    if(!d.named) return flag.get(d.round) ? done() : ask();
    who();
  }
  /* "Tap your name" */
  function who(){
    const names = [...form.names].sort((a, b) => a.name.localeCompare(b.name));
    if(!names.length) return end('No names yet', 'Your teacher’s class list is empty. Tell your teacher.');
    show(`<header class="an-card an-top"><h1>${e(form.title)}</h1><p>Tap your name to start.</p></header><section class="an-card an-names">${names.map((n, i) => `<button data-i="${i}" data-report="name">${e(n.name)}</button>`).join('')}</section>`);
    page.querySelector('.an-names').onclick = x => { const b = x.target.closest('[data-i]'); if(b) ask(names[b.dataset.i]); };
  }
  function box(q){
    const pick = (list, type, cls) => `<div class="an-opts ${cls}">${list.map((o, i) => `<label data-report="choice"><input type="${type}" name="${q.id}" value="${i}" data-report="choice">${e(o)}</label>`).join('')}</div>`;
    if(q.type === 'choice') return pick(q.options, 'radio', '');
    if(q.type === 'checkbox') return '<p class="an-hint">Pick as many as you like.</p>' + pick(q.options, 'checkbox', 'many');
    if(q.type === 'yesno') return pick(['Yes', 'No'], 'radio', 'two');
    if(q.type === 'scale') return `<p class="an-hint">1 is the lowest, ${q.max} is the highest.</p>` + pick(steps(q), 'radio', 'scale');
    return q.type === 'short' ? `<input class="an-text" maxlength="200" autocomplete="off" aria-labelledby="${q.id}" data-report="answer">` : `<textarea class="an-text" rows="4" maxlength="1000" autocomplete="off" aria-labelledby="${q.id}" data-report="answer"></textarea>`;
  }
  const steps = q => Array.from({ length:q.max }, (_, i) => String(i + 1));
  function read(q, el){
    const list = q.type === 'yesno' ? ['Yes', 'No'] : q.type === 'scale' ? steps(q) : q.options, on = [...el.querySelectorAll(':checked')].map(x => list[x.value]);
    return q.type === 'checkbox' ? on : q.type === 'short' || q.type === 'long' ? el.querySelector('.an-text').value.trim() : on[0] || '';
  }
  function ask(me){
    const sent = newId(); let asked = false;
    show(`<header class="an-card an-top"><h1>${e(form.title)}</h1>${me ? `<div class="an-who"><span>${e(me.name)}</span><button class="an-btn" data-back data-report="not me">Not me</button></div><p>Your teacher sees your name with your answers, and might show them to the class.</p>` : '<p>Your name isn’t asked for or sent. Answers might go up on the board.</p>'}</header>
      ${form.fields.map((q, i) => `<section class="an-card an-q" data-q="${q.id}" role="group" aria-labelledby="${q.id}"><h2 id="${q.id}"><i>${i + 1}</i><span>${e(q.label)}</span></h2>${box(q)}</section>`).join('')}
      <p class="an-say" role="alert" hidden></p><button class="an-btn an-go" data-report="send">Send</button>`);
    const say = page.querySelector('.an-say'), go = page.querySelector('.an-go'), tell = t => { say.textContent = t; say.hidden = false; say.scrollIntoView({ block:'center' }); };
    if(me) page.querySelector('[data-back]').onclick = who;
    page.oninput = x => x.target.closest('.an-q')?.classList.remove('miss');
    go.onclick = async () => {
      const answers = {}, missed = [];
      for(const q of form.fields){ const el = page.querySelector(`[data-q="${q.id}"]`), v = read(q, el); if(v.length) answers[q.id] = v; else missed.push(el); }
      if(!Object.keys(answers).length) return tell(WORDS.empty);
      if(missed.length && !asked){   // once: show what was missed. Sending again is fine, nobody has to answer everything
        asked = true; missed.forEach(m => m.classList.add('miss')); go.textContent = 'Send anyway';
        tell(missed.length === 1 ? 'You missed one. Go back to it, or send anyway.' : `You missed ${missed.length}. Go back to them, or send anyway.`); return;
      }
      go.disabled = true; go.textContent = 'Sending…'; say.hidden = true;
      const d = await call('send', { link:from, sent, student:me?.id, answers });
      if(!d.err){ if(!me) flag.set(form.round); return done(me); }
      if(d.err === 'shut') return shut();
      if(d.err === 'answered') return end('Already sent', `There’s already an answer from ${me.name}. If that wasn’t you, tell your teacher.`, 'Pick a different name', who);
      if(d.err === 'no-student') return open();   // the class list has changed
      go.disabled = false; go.textContent = 'Send'; tell(WORDS[d.err] || DOWN);
    };
  }
  /* The next person is usually holding the same iPad. */
  const done = me => me ? end('Sent!', `Thanks, ${me.name}.`, 'Next person', open, true) : end('Sent!', 'Thanks. You can close this now.', 'Someone else’s turn', open2, true);
  const open2 = async () => { flag.set(''); await open(); };

  addEventListener('hashchange', open);
  open();
})();

// House finder · which sites were checked today (shared by mail.js and build_uni.js; v1, 9 Dec 2026).
// Reads state/pi_run.json (morning) and state/pi_run2.json (slow checks during the day) when they are from `today`.
// Returns {ran, ok:[site], bad:[{site, why}], text} (text in Spanish, one sentence).
const fs = require('fs');
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
module.exports = function siteStatus(today) {
  const R1 = rd('state/pi_run.json', {}), R2 = rd('state/pi_run2.json', {});
  const S1 = R1.today === today ? R1.steps || {} : null, S2 = R2.today === today ? R2.steps || {} : {};
  if (!S1) return { ran: false, ok: [], bad: [], text: 'Hoy la actualización de las webs no llegó a hacerse: los datos son los de ayer.' };
  const ok = [], bad = [];
  for (const [site, nw, ck, rest] of [['Fotocasa', 'fc_new', 'fc_check', null], ['Idealista', 'idealista', 'id_check', 'id_rest'], ['yaencontre', 'yaencontre', 'ye_check', 'ye_rest'], ['Todopisos', 'todopisos', 'tp_check', 'tp_rest']]) {
    const n = S1[nw], c = S1[ck], r2 = rest && S2[rest], why = [];
    // Idealista (28 Dec): when it blocks the Pi, it is left alone for a day or more on purpose
    const pz = (n && n.paused) || (c && c.paused);
    if (pz) { bad.push({ site, why: `en pausa hasta el ${pz.split('-').reverse().join('/')}: bloqueó al Pi y se le deja descansar para que levante el bloqueo` }); continue; }
    if (!n || !n.ok) why.push('falló la búsqueda de anuncios nuevos'); else if (n.listed === 0) why.push('la búsqueda de nuevos no devolvió ningún anuncio');
    if (!c || !c.ok) why.push('falló la comprobación de los anuncios ya guardados');
    else if (c.seen7 != null) { if (c.seen7 < c.of) why.push(`comprobados en la última semana ${c.seen7} de ${c.of}: se revisa por turnos, una parte cada día, para que Idealista no bloquee al Pi`); }
    else { const left = r2 && r2.ok ? (r2.left || 0) : (c.rest || 0) + (c.fail || 0); if (left) why.push(`quedan ${left}${c.of ? ' de ' + c.of : ''} anuncios por comprobar${r2 ? '' : ', se siguen comprobando durante el día'}`); }
    if (why.length) bad.push({ site, why: why.join('; ') }); else ok.push(site);
  }
  const text = `Webs revisadas hoy: ${ok.length ? 'bien en ' + ok.join(', ') : 'ninguna sin problemas'}.${bad.length ? ' Con problemas: ' + bad.map(b => `${b.site} (${b.why})`).join('; ') + '.' : ''}`;
  return { ran: true, ok, bad, text };
};

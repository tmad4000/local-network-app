(() => {
  const family = document.getElementById('family-notes');
  if (!family || location.protocol !== 'file:') return;
  const gaps = family.parentElement.querySelector('.fh-gaps');
  gaps.before(family);
  const missing = gaps.querySelector('[data-missing-family]');
  missing.textContent = 'Family & relationships · See the owner’s local copy';
  document.addEventListener('my-network-private-family', event => {
    if (event.detail?.person_id !== family.dataset.person || !event.detail.rows?.length) return;
    const list = family.querySelector('ul');
    const brief = document.querySelector('#conversation-brief [data-brief-family]');
    let latest = '';
    for (const row of event.detail.rows) {
      const li = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = row.label;
      const link = document.createElement('a');
      const speaker = document.createElement('span');
      speaker.className = 'fh-speaker';
      speaker.textContent = row.speaker + ' · ';
      const citation = row.source + ' · ' + row.date;
      link.append(speaker, citation);
      link.setAttribute('aria-label', row.speaker + ' · ' + citation);
      link.href = family.dataset.history + '?record=' + encodeURIComponent(row.id);
      li.append(label);
      if (row.inference?.label) {
        const estimate = document.createElement('span');
        estimate.className = 'fh-estimate';
        estimate.textContent = row.inference.label;
        li.append(estimate);
      }
      li.append(link);
      list.append(li);
      if (brief && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && row.date > latest &&
          row.label && !row.label.startsWith('Open owner-only')) {
        latest = row.date;
        brief.replaceChildren(...Array.from(li.children, child => child.cloneNode(true)));
        brief.closest('.brief-personal').hidden = false;
      }
    }
    family.hidden = false;
    missing.remove();
    if (!gaps.querySelector('li')) gaps.hidden = true;
    if (location.hash === '#family-notes') family.closest('#profile-facts').open = true;
  }, {once:true});
  const script = document.createElement('script');
  script.src = new URL('family/' + encodeURIComponent(family.dataset.person) + '.js',family.dataset.history).href;
  document.currentScript.after(script);
})();

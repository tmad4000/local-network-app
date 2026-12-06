// Keep the layout preference with the reader, including navigation between local files.
(function installFactDensity() {
  const facts = document.getElementById('profile-facts');
  const field = 'my-network.professional-details.density';
  const parameter = 'factView';
  const localFile = location.protocol === 'file:';
  const url = new URL(location.href);
  const valid = value => ['compact', 'detailed', 'grouped'].includes(value);
  let mode = 'compact';
  let selected = false;
  let stored;
  try { stored = localStorage.getItem(field); } catch {}
  const initial = localFile && valid(url.searchParams.get(parameter))
    ? url.searchParams.get(parameter) : stored;

  function render(value) {
    mode = value;
    if (!facts) return;
    facts.dataset.density = value;
    const selector = facts.querySelector('.fh-mode select');
    if (selector) selector.value = value;
  }
  if (valid(initial)) selected = true;
  render(selected ? initial : mode);
  function openTargetedDetails() {
    if (facts && location.hash === '#profile-facts') facts.open = true;
  }
  openTargetedDetails();
  window.addEventListener('hashchange', openTargetedDetails);

  facts?.addEventListener('change', event => {
    if (!event.target.matches('.fh-mode select')) return;
    selected = true;
    render(event.target.value);
    try { localStorage.setItem(field, mode); } catch {}
    // Safari and other readers can partition or disable storage for file URLs.
    if (localFile) {
      const current = new URL(location.href);
      current.searchParams.set(parameter, mode);
      try { history.replaceState(history.state, '', current); } catch {}
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === field && valid(event.newValue)) {
      selected = true;
      render(event.newValue);
    }
  });

  const switcher = document.querySelector('#person-switcher[data-profiles]');
  if (!localFile || !switcher) return;
  const site = new URL('../', new URL(switcher.dataset.profiles, location.href));
  function carry(target) {
    if (selected && target.protocol === 'file:' && target.host === site.host &&
        target.pathname.startsWith(site.pathname) && /\.html$/i.test(target.pathname)) {
      target.searchParams.set(parameter, mode);
    }
    return target;
  }
  window.myNetworkFactLink = carry;
  function carryAnchor(event) {
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || anchor.hasAttribute('download')) return;
    const target = new URL(anchor.href, location.href);
    if (target.pathname !== location.pathname && target.protocol === 'file:') {
      const next = carry(target).href;
      if (next !== anchor.href) anchor.href = next;
    }
  }
  ['click', 'auxclick', 'contextmenu'].forEach(type => document.addEventListener(type, carryAnchor, true));
})();

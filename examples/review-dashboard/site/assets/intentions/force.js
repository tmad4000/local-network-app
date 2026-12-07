// Each claim has one node even when it belongs to several groups.
function forceMap(found, viewport, field) {
  const groups = new Map();
  const claims = new Map();
  const edges = [];
  const nodes = [];
  const palette = ['#428679', '#9370a6', '#5382ad', '#b07a44', '#85854a', '#aa7383'];
  const canvas = document.createElement('canvas').getContext('2d');
  const groupTitle = group => group.type === 'person' ? 'Person' : group.type === 'discussion' ? 'Discussion' : group.type === 'name' ? 'Person or discussion' : group.type;
  function makeNode(label, hub, color) {
    canvas.font = (hub ? '600 15px' : '13px') + ' system-ui';
    const lines = [''];
    for (const word of label.split(/\s+/)) {
      const i = lines.length - 1;
      const next = (lines[i] + ' ' + word).trim();
      if (lines[i] && canvas.measureText(next).width > 158) lines.push(word);
      else lines[i] = next;
    }
    const w = Math.ceil(Math.max(...lines.map(line => canvas.measureText(line).width))) + 24;
    const node = {label, lines, hub, color, w, h:lines.length * 17 + 12, vx:0, vy:0, neighbors:new Set()};
    nodes.push(node);
    return node;
  }
  function connect(a, b, relation) {
    a.neighbors.add(b);
    b.neighbors.add(a);
    edges.push({a, b, relation});
  }
  function membership(type, key, name, claim) {
    const id = type + '/' + key;
    if (!groups.has(id)) {
      const node = makeNode(name, true, palette[groups.size % palette.length]);
      groups.set(id, Object.assign(node, {type, members:[]}));
    }
    const group = groups.get(id);
    group.members.push(claim);
    connect(group, claim, '');
  }
  const tags = new Map();
  for (const r of found) for (const tag of new Set(r.tags)) tags.set(tag, (tags.get(tag) || 0) + 1);
  for (const r of found) {
    const claim = makeNode(r.label, false, '');
    claim.record = r;
    if ($('names').checked) {
      claim.byline = credit(r);
      canvas.font='11px system-ui';
      claim.w=Math.max(claim.w,Math.ceil(canvas.measureText(claim.byline).width)+20);
      claim.h+=16;
    }
    claims.set(r.id, claim);
    if (field === 'tags' || field === 'network') {
      for (const tag of new Set(r.tags)) {
        if (field === 'tags' || tags.get(tag) > 1) membership('tag', tag, tag, claim);
      }
    }
    if (field === 'name' || (field === 'network' && !claim.neighbors.size)) membership('topic', r.topic, r.topic, claim);
    else if (field !== 'network' && field !== 'tags') membership(field, r[field], r[field], claim);
  }
  for (const [id, a] of claims) {
    for (const [relation, target] of a.record.links) {
      if (claims.has(target) && id !== target) connect(a, claims.get(target), relation);
    }
  }

  // Deterministic seeds keep the mental map stable. Links then pull related
  // nodes together, while repulsion and label-box collisions separate them.
  width = Math.max(640, Math.sqrt(nodes.length) * 212);
  height = Math.max(420, width * .54);
  const hubs = [...groups.values()].sort((a,b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
  const cols = Math.max(1, Math.round(Math.sqrt(hubs.length * 1.45)));
  const rows = Math.ceil(hubs.length / cols);
  for (const [i, hub] of hubs.entries()) {
    const col = i % cols, row = Math.floor(i / cols);
    hub.x = width * ((col + .5) / Math.min(cols, hubs.length - row * cols));
    hub.y = height * ((row + .5) / rows);
    for (const [j, member] of hub.members.entries()) {
      if (Number.isFinite(member.x)) continue;
      const angle = 2 * Math.PI * j / hub.members.length + .35;
      member.x = hub.x + Math.cos(angle) * 140;
      member.y = hub.y + Math.sin(angle) * 95;
    }
  }
  for (const n of nodes) {
    n.x ??= width / 2;
    n.y ??= height / 2;
    n.homeX = n.x;
    n.homeY = n.y;
  }
  function bounded(n) {
    n.x = Math.max(n.w/2 + 10, Math.min(width - n.w/2 - 10, n.x));
    n.y = Math.max(n.h/2 + 10, Math.min(height - n.h/2 - 10, n.y));
  }
  function step(pinned) {
    for (const n of nodes) {
      n.vx = .65 * n.vx + (n.homeX - n.x) * .008;
      n.vy = .65 * n.vy + (n.homeY - n.y) * .008;
    }
    for (const {a,b} of edges) {
      const dx = b.x-a.x, dy = b.y-a.y, distance = Math.hypot(dx,dy) || 1;
      const pull = .019 * (distance - 84 - (a.w+b.w)/3) / distance;
      a.vx += dx*pull; a.vy += dy*pull;
      b.vx -= dx*pull; b.vy -= dy*pull;
    }
    for (const [i,a] of nodes.entries()) {
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j], dx = b.x-a.x || .1, dy = b.y-a.y || .1;
        const d = Math.hypot(dx,dy);
        const push = Math.min(12, 10500/(d*d))/d;
        a.vx -= dx*push; a.vy -= dy*push; b.vx += dx*push; b.vy += dy*push;
        const ox = (a.w+b.w)/2+14-Math.abs(dx), oy = (a.h+b.h)/2+12-Math.abs(dy);
        if (ox > 0 && oy > 0) {
          const axis = ox < oy ? 'x' : 'y';
          const shift = axis === 'x' ? Math.sign(dx)*ox : Math.sign(dy)*oy;
          if (a !== pinned) a[axis] -= shift*(b === pinned ? 1 : .5);
          if (b !== pinned) b[axis] += shift*(a === pinned ? 1 : .5);
        }
      }
    }
    for (const n of nodes) {
      if (n !== pinned) { n.x += n.vx; n.y += n.vy; }
      bounded(n);
    }
  }
  for (let i = 0; i < 100; i++) step(null);
  // Crop unused canvas space before fitting the overview.
  const left = Math.min(...nodes.map(n => n.x-n.w/2))-24;
  const top = Math.min(...nodes.map(n => n.y-n.h/2))-24;
  width = Math.max(...nodes.map(n => n.x+n.w/2))-left+24;
  height = Math.max(...nodes.map(n => n.y+n.h/2))-top+24;
  for (const n of nodes) {
    n.x -= left; n.y -= top;
    n.homeX = n.x; n.homeY = n.y;
  }

  const svg = svgEl('svg', {viewBox:'0 0 '+width+' '+height, 'aria-label':'Force-directed intentions graph'});
  viewport.append(svg);
  function attachEdge(edge) {
    edge.line = svgEl('line', {class:'edge'+(edge.relation ? ' semantic' : '')});
    if (edge.relation) edge.line.append(svgEl('title', {}, edge.a.label+' → '+edge.relation+' → '+edge.b.label));
    svg.insertBefore(edge.line,svg.querySelector('.node'));
  }
  edges.forEach(attachEdge);
  let active = claims.get(selected), dragNode;
  function highlight(focus) {
    for (const n of nodes) n.el.classList.toggle('dim', !!focus && n !== focus && !focus.neighbors.has(n));
    for (const n of nodes) n.el.classList.toggle('pinned',n===active);
    for (const e of edges) e.line.classList.toggle('dim', !!focus && e.a !== focus && e.b !== focus);
  }
  function select(n) {
    active = n;
    if (!n.hub) jump(n.record.id);
    else {
      jump('');
      active = n;
      const detail = $('detail');
      detail.replaceChildren(element('small', groupTitle(n).replace(/^./, c => c.toUpperCase())), element('h2', n.label));
      for (const member of n.members) {
        const b = element('button',member.label);
        b.className = 'member';
        b.onclick = () => select(member);
        detail.append(b);
      }
    }
    highlight(n);
  }
  function paint() {
    for (const n of nodes) n.el.setAttribute('transform', 'translate('+n.x+' '+n.y+')');
    for (const {a,b,line} of edges) {
      for (const [key,val] of [['x1',a.x],['y1',a.y],['x2',b.x],['y2',b.y]]) line.setAttribute(key,val);
    }
  }
  function attachNode(n) {
    const g = svgEl('g',{class:'node force-node'+(n.hub?' hub':''),role:'button',tabindex:0,'aria-label':n.label});
    n.el = g;
    if (!n.hub) { g.classList.toggle('by-owner',n.record.speaker_id==='self'); g.dataset.id = n.record.id; g.classList.toggle('selected', n === active); }
    g.append(svgEl('title',{},n.label+(n.hub?' · '+n.members.length+' records':' · '+n.record.name)),
      svgEl('rect',{x:-n.w/2,y:-n.h/2,width:n.w,height:n.h,rx:n.hub?13:7}));
    if (n.hub) g.style.setProperty('--hub',n.color);
    n.lines.forEach((line,i)=>g.append(svgEl('text',{'text-anchor':'middle',y:(i-(n.lines.length-1)/2)*17+5-(n.byline?8:0)},line)));
    if(n.byline)g.append(svgEl('text',{class:'byline','text-anchor':'middle',y:n.h/2-7},n.byline));
    function preview(){
      if(dragNode)return;
      highlight(n);
      if(!active && !n.hub)inspect(n.record.id);
    }
    function endPreview(){
      if(dragNode)return;
      highlight(active);
      if(!active)inspect('');
    }
    g.onpointerenter = e => { if(e.pointerType!=='touch')preview(); };
    g.onpointerleave = endPreview;
    g.onfocus = preview;
    g.onblur = endPreview;
    g.onkeydown = e => { if (e.key==='Enter'||e.key===' ') { e.preventDefault(); select(n); } };
    g.onclick = e => { if (!g.suppressClick) select(n); g.suppressClick = false; };
    g.onpointerdown = e => {
      if (e.button !== 0 || (e.pointerType==='touch' && active!==n)) return;
      g.suppressClick = false;
      dragNode = {n,id:e.pointerId,startX:e.clientX,startY:e.clientY,x:n.x,y:n.y};
      g.setPointerCapture(e.pointerId);
    };
    g.onpointermove = e => {
      if (!dragNode || dragNode.n !== n || e.pointerId !== dragNode.id) return;
      const dx = e.clientX-dragNode.startX, dy = e.clientY-dragNode.startY;
      if (!g.suppressClick && Math.hypot(dx,dy)<4) return;
      g.suppressClick = true;
      const unit = svg.getScreenCTM().a;
      n.x = dragNode.x+dx/unit; n.y = dragNode.y+dy/unit;
      bounded(n); n.homeX = n.x; n.homeY = n.y;
      step(n); paint();
    };
    g.onlostpointercapture = () => {
      if (dragNode?.n === n) {
        if (g.suppressClick) { for (let i=0;i<18;i++) step(n); paint(); }
        dragNode = null; highlight(active);
      }
    };
    svg.append(g);
  }
  nodes.forEach(attachNode);
  svg.onpointerover = e => { if (!dragNode && !e.target.closest('.node')) highlight(active); };
  // Detail links can select a second claim without rebuilding the graph.
  svg.addEventListener('claim-selected', e => { active=claims.get(e.detail); highlight(active); });
  // Keep the idea positions and camera fixed when changing context layers.
  const overlays = new Map();
  function overlayPosition(group) {
    const center = {
      x:group.members.reduce((v,n)=>v+n.x,0)/group.members.length,
      y:group.members.reduce((v,n)=>v+n.y,0)/group.members.length
    };
    let best, bestCost=Infinity;
    for (let i=0;i<220;i++) {
      const radius=32+16*Math.sqrt(i), angle=i*2.4;
      group.x=center.x+radius*Math.cos(angle); group.y=center.y+radius*Math.sin(angle);
      bounded(group);
      let cost=Math.hypot(group.x-center.x,group.y-center.y);
      for (const other of nodes) {
        if (other===group || !Number.isFinite(other.x)) continue;
        const overlapX=(group.w+other.w)/2+7-Math.abs(group.x-other.x);
        const overlapY=(group.h+other.h)/2+7-Math.abs(group.y-other.y);
        if(overlapX>0 && overlapY>0)cost+=100+overlapX*overlapY;
      }
      if(cost<bestCost){best=[group.x,group.y];bestCost=cost;}
    }
    [group.x,group.y]=best;group.homeX=group.x;group.homeY=group.y;
  }
  function updateLayers() {
    const desired=new Map();
    function add(type,key,label,claim,role) {
      if(!key)return;
      const id=type+'/'+key;
      if(!desired.has(id))desired.set(id,{type,label,members:new Map()});
      const members=desired.get(id).members;
      const previous=members.get(claim);
      members.set(claim,previous?previous+' · '+role:role);
    }
    for(const claim of claims.values()){
      const r=claim.record;
      if($('people-layer').checked){
        add('Person',r.person,r.name,claim,r.basis==='direct'?'Stated by':'Credited to');
        if(r.speaker_id!==r.person)add('Person',r.speaker_id,r.speaker_name,claim,'Reported by');
        if(r.owner_role && r.person!=='self' && r.speaker_id!=='self')add('Person','self',owner,claim,r.owner_role);
      }
      if($('chat-layer').checked)for(const chat of r.group_chats||[])add('Group chat',chat.id,chat.name,claim,'Discussed in');
    }
    for(const [id,n] of overlays){
      if(desired.has(id))continue;
      if(active===n)jump('');
      n.el.remove();nodes.splice(nodes.indexOf(n),1);
      for(const m of n.neighbors)m.neighbors.delete(n);
      for(let i=edges.length-1;i>=0;i--){
        if(edges[i].a===n){edges[i].line.remove();edges.splice(i,1);}
      }
      overlays.delete(id);
    }
    for(const [id,spec] of desired){
      if(overlays.has(id))continue;
      const n=makeNode(spec.label,true,spec.type==='Person'?'#638caa':'#97749d');
      n.type=spec.type;n.members=[...spec.members.keys()];n.layer=true;
      n.byline=spec.type;n.h+=16;
      overlayPosition(n); attachNode(n);
      n.el.dataset.layer=spec.type;
      for(const [member,role] of spec.members){
        connect(n,member,'');
        const edge=edges[edges.length-1];attachEdge(edge);
        edge.line.classList.add('context-edge');
        edge.line.append(svgEl('title',{},spec.label+' · '+role+' · '+member.label));
      }
      overlays.set(id,n);
    }
    paint();highlight(active);
    const chatCount=[...overlays.values()].filter(n=>n.type==='Group chat').length;
    $('layer-note').textContent=$('chat-layer').checked ? chatCount+' verified group chat'+(chatCount===1?'':'s')+' in this view' : '';
  }
  svg.addEventListener('layers-changed', updateLayers);
  updateLayers();

  const fit = Math.min(1.25, viewport.clientWidth/width, viewport.clientHeight/height);
  scale = viewport.clientWidth < 600 ? Math.max(.72, fit) : fit;
  resize();
}

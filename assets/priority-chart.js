// The task's mark stays at its data coordinate. A fine line connects a displaced label.
function priorityChart(items, openItem) {
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  const figure=make('figure',null,'priority-chart'), panel=make('div',null,'priority-panel');
  const plot=make('div',null,'priority-plot'), gutter=make('section',null,'priority-undated');
  figure.append(make('figcaption','Matters more ↑','priority-y'),panel);
  const pointButton=item=>{
    const b=make('button',null,'priority-point');b.type='button';b.dataset.kind=item.kind||'none';b.dataset.late=String(!!item.late);
    b.append(make('i'),make('span',item.label));b.title=item.caption||item.label;b.onclick=()=>openItem(item);return b;
  };
  const unscheduled=items.filter(x=>x.urgency==null).sort((a,b)=>b.importance-a.importance||a.label.localeCompare(b.label));
  if(unscheduled.length){gutter.append(make('h3','No date set'));
    for(const item of unscheduled)gutter.append(pointButton(item));panel.append(gutter);}
  plot.setAttribute('role','group');plot.setAttribute('aria-label','Priority matrix: importance increases upward, urgency increases to the right.');
  for(const [pos,label] of [['tl','Plan'],['tr','Do next'],['bl','Let wait'],['br','Fit in']])plot.append(make('span',label,'chart-corner '+pos));
  const vectors=document.createElementNS('http://www.w3.org/2000/svg','svg');vectors.setAttribute('aria-hidden','true');plot.append(vectors);
  const points=items.filter(x=>x.urgency!=null).sort((a,b)=>b.importance-a.importance||a.urgency-b.urgency||a.label.localeCompare(b.label))
    .map(item=>{const b=pointButton(item);plot.append(b);return {item,b};});
  if(!points.length)plot.append(make('p','Scheduled follow-ups appear here.','chart-empty'));
  const content=make('div',null,'priority-graph');content.append(plot);
  const axis=make('div',null,'priority-x');axis.append(make('span','Later'),make('span','Sooner →'));content.append(axis);panel.append(content);
  function layout(){
    const w=plot.clientWidth;if(!w)return;
    const minHeight=w<450?310:350;
    let h=minHeight,placed=[];
    for(let attempt=0;attempt<=points.length;attempt++){
      placed=[];let fits=true;
      for(const {item,b} of points){
        const bw=b.offsetWidth,bh=b.offsetHeight,x=14+(w-28)*item.urgency,y=44+(h-88)*(1-item.importance);
        const left=Math.max(6,Math.min(w-bw-6,x+9+bw>w?x-bw-8:x+8));
        const top=Math.max(30,Math.min(h-30-bh,y-bh/2));
        let target;
        for(let offset=0;offset<h;offset+=4){
          for(const test of offset?[top+offset,top-offset]:[top]){
            if(test<27||test+bh>h-27)continue;
            if(placed.every(p=>left>=p.left+p.bw+5||left+bw+5<=p.left||test>=p.top+p.bh+3||test+bh+3<=p.top)){
              target=test;break;
            }
          }
          if(target!==undefined)break;
        }
        if(target===undefined){fits=false;break;}
        placed.push({b,x,y,left,top:target,bw,bh,item});
      }
      if(fits)break;h+=Math.max(60,...points.map(({b})=>b.offsetHeight+8));
    }
    plot.style.height=h+'px';vectors.replaceChildren();
    function shape(tag,attrs){const n=document.createElementNS(vectors.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);vectors.append(n);}
    for(const p of placed){p.b.style.left=p.left+'px';p.b.style.top=p.top+'px';
      shape('line',{x1:p.x,y1:p.y,x2:Math.max(p.left,Math.min(p.x,p.left+p.bw)),y2:p.top+p.bh/2});
      shape('circle',{cx:p.x,cy:p.y,r:2.2});}
  }
  let lastWidth=-1;
  const observer=new ResizeObserver(()=>{if(!figure.isConnected){observer.disconnect();return;}
    if(plot.clientWidth!==lastWidth){lastWidth=plot.clientWidth;layout();}});
  // The plot is detached when the user changes views; let its observer retire then.
  observer.observe(plot);requestAnimationFrame(layout);return figure;
}

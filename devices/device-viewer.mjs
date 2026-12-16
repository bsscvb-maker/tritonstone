const ports = {
  'Surface Laptop Go 2':'surface-laptop-go-2-side.png',
  'Surface Laptop Go 3':'surface-laptop-go-3-side.png',
  'Surface Laptop Go':'3355bc58-92b6-992e-2125-73dab966f563.png',
  'Surface Laptop 4':'surface-laptop-4-port-callout.png'
};

export function deviceViewer(product, model, documentation) {
  const viewer=document.createElement('section');
  viewer.className='device-viewer';
  const stage=document.createElement('div'), photo=document.createElement('img');
  stage.className='device-stage';
  photo.draggable=false;
  stage.append(photo);
  viewer.append(stage);
  const angles=[['Front',product.image]];
  if(ports[product.name])angles.push(['Ports','https://support.microsoft.com/en-us/surface/media/'+ports[product.name]]);
  let current=0, start;
  function show(index){
    current=(index+angles.length)%angles.length;
    const [label,url]=angles[current];
    photo.src=url;
    photo.alt=model+' · '+label;
  }
  if(angles.length>1){
    stage.tabIndex=0;
    stage.classList.add('rotatable');
    stage.setAttribute('aria-label','Drag or use arrow keys to change view');
    const controls=document.createElement('div');
    controls.className='device-angles';
    angles.forEach(([name],index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.onclick=()=>show(index);
      controls.append(button);
    });
    stage.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      start=e.clientX;
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointerup=e=>{
      if(start!==undefined&&Math.abs(e.clientX-start)>24)show(current+1);
      start=undefined;
    };
    stage.onlostpointercapture=()=>{start=undefined};
    stage.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      show(current+(e.key==='ArrowRight'?1:-1));
    };
    viewer.append(controls);
    const hint=document.createElement('p');
    hint.textContent='Drag to change view';
    viewer.append(hint);
  }
  const specs=document.createElement('a');
  specs.href=documentation||product.source;
  specs.target='_blank';
  specs.rel='noopener noreferrer';
  specs.textContent='Product specs & support';
  viewer.append(specs);
  show(0);
  return viewer;
}

export const deviceViewerStyles=`
.device-viewer{padding:12px;margin-bottom:16px}
.device-stage{max-width:400px;height:clamp(160px,32vw,250px);background:#acc8ec;border-radius:10px;overflow:hidden;isolation:isolate}
.device-stage img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply;user-select:none;pointer-events:none}
.device-stage.rotatable{cursor:grab;touch-action:pan-y}
.device-stage.rotatable:active{cursor:grabbing}
.device-angles{display:flex;gap:8px;margin:8px 0}
`;

const sides = [
  ['Front', 0], ['Right', -90], ['Back', -180], ['Left', -270]
];

function cuboid(width, height, depth, front = '') {
  const part = document.createElement('div');
  part.className = 'device-part';
  for (const [w, h, transform, type] of [
    [width, height, `translateZ(${depth / 2}px)`, front],
    [width, height, `rotateY(180deg) translateZ(${depth / 2}px)`, 'back'],
    [depth, height, `rotateY(90deg) translateZ(${width / 2}px)`, 'edge'],
    [depth, height, `rotateY(-90deg) translateZ(${width / 2}px)`, 'edge'],
    [width, depth, `rotateX(90deg) translateZ(${height / 2}px)`, 'top'],
    [width, depth, `rotateX(-90deg) translateZ(${height / 2}px)`, 'edge']
  ]) {
    const face = document.createElement('div');
    face.className = 'device-face ' + type;
    Object.assign(face.style, {
      width: w + 'px', height: h + 'px',
      left: -w / 2 + 'px', top: -h / 2 + 'px', transform
    });
    part.append(face);
  }
  return part;
}

export function deviceViewer(category, model, documentation) {
  const viewer = document.createElement('section');
  viewer.className = 'device-viewer';
  viewer.setAttribute('aria-label', model + ' device preview');
  viewer.innerHTML = `
    <div class="device-stage" role="group" tabindex="0"
         aria-label="Rotate device. Use arrow keys or drag.">
      <div class="device-object" aria-hidden="true"></div>
    </div>
    <div class="device-angles" role="group" aria-label="Device angles"></div>
    <p class="device-caption">Drag to rotate · 3D illustration</p>`;
  const stage = viewer.querySelector('.device-stage');
  const object = viewer.querySelector('.device-object');
  const controls = viewer.querySelector('.device-angles');
  if (category === 'Laptops') {
    const screen = cuboid(168, 102, 5, 'screen');
    screen.style.transform = 'translate3d(0,-15px,-38px) rotateX(-12deg)';
    const base = cuboid(170, 8, 110);
    base.style.transform = 'translateY(42px)';
    base.querySelector('.top').classList.add('keyboard');
    object.append(screen, base);
  } else if (category === 'Tablets') {
    object.append(cuboid(142, 104, 8, 'screen'));
  } else {
    object.append(cuboid(110, 104, 84));
  }

  let yaw = -28;
  let pitch = -12;
  let drag;
  function paint() {
    object.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
  }
  for (const [side, angle] of sides) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = side;
    button.onclick = () => {
      yaw = angle;
      pitch = 0;
      paint();
    };
    controls.append(button);
  }
  stage.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
  };
  stage.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    yaw = (yaw + (event.clientX - drag.x) * 1.2) % 360;
    pitch = Math.max(-80, Math.min(80, pitch - (event.clientY - drag.y) * 0.7));
    drag.x = event.clientX;
    drag.y = event.clientY;
    paint();
  };
  stage.onlostpointercapture = event => {
    if (drag?.id === event.pointerId) drag = undefined;
  };
  stage.onkeydown = event => {
    const change = {ArrowLeft: [15, 0], ArrowRight: [-15, 0],
      ArrowUp: [0, -15], ArrowDown: [0, 15]}[event.key];
    if (!change) return;
    event.preventDefault();
    yaw = (yaw + change[0]) % 360;
    pitch = Math.max(-80, Math.min(80, pitch + change[1]));
    paint();
  };
  if (documentation) {
    const link = document.createElement('a');
    link.href = documentation;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Model documentation & ports';
    viewer.append(link);
  }
  paint();
  return viewer;
}

export const deviceViewerStyles = `
.device-viewer{background:#132844;color:#f4f8ff;padding:12px;border-radius:12px;margin-bottom:16px;text-align:center}
.device-stage{height:180px;position:relative;perspective:590px;overflow:hidden;touch-action:none;
  cursor:grab;border-radius:8px;background:radial-gradient(ellipse,#38577a,#1b3453)}
.device-stage:active{cursor:grabbing}
.device-stage:focus-visible{outline:2px solid #61dbff;outline-offset:2px}
.device-object,.device-part{position:absolute;left:50%;top:50%;transform-style:preserve-3d;pointer-events:none}
.device-face{position:absolute;background:#a5b1c0;border:1px solid #5b6776;box-sizing:border-box;backface-visibility:hidden}
.device-face.back{background:linear-gradient(140deg,#b9c4cf,#667587)}
.device-face.edge{background:#667382}
.device-face.screen{border:6px solid #252e3b;background:linear-gradient(155deg,#396686,#152a45 70%)}
.device-face.keyboard::before{content:'';position:absolute;inset:13% 11% 37%;
  background:repeating-linear-gradient(90deg,transparent 0 8px,#a5b1c0 8px 10px),
    repeating-linear-gradient(0deg,#303d4b 0 6px,#a5b1c0 6px 8px)}
.device-face.keyboard::after{content:'';position:absolute;inset:69% 34% 8%;border:1px solid #667382;border-radius:3px}
.device-angles{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:8px}
.mdl-roster .device-angles button{margin:0;padding:6px 12px;min-height:36px;background:#284b72;color:#fff}
.mdl-roster .device-caption{margin:8px 0 4px;color:#c4d6ee}
.mdl-roster .device-viewer a{color:#a9e6ff;text-decoration:underline}
`;

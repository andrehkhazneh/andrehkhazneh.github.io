// Window centers in a 120 × 120 normalized view of each original sprite.
const windowCenters = {
  house1:[[63,60],[98,45]], house2:[[69,65],[105,48]], house3:[[43,38],[62,39],[98,37]],
  house4:[[33,38],[67,40],[96,38]], house5:[[32,49],[67,51],[98,49]],
  flat1:[[31,47],[82,46],[30,85],[83,85]], flat2:[[29,38],[81,37],[29,63],[81,62]],
  flat3:[[30,38],[80,37],[30,55],[80,55]], shop1:[[50,37],[57,37]], shop2:[[75,45],[70,46]],
  shop3:[[29,42],[53,39],[79,35]], hotel1:[[41,32],[70,30],[42,56],[70,56]],
  hotel2:[[35,24],[55,22],[75,20],[34,44],[56,42]], hotel3:[[28,45],[56,40],[93,33],[94,51]],
  'police-1':[[27,71],[78,69]], 'police-2':[[20,48],[40,47],[80,49],[92,49]],
  'police-3':[[49,38],[63,38],[28,60],[81,60]], 'fire-1':[[41,47],[92,66]],
  'fire-2':[[27,51],[75,52]], 'fire-3':[[33,63],[65,63],[90,35]],
  'hospital-1':[[28,74],[48,71],[83,76]], 'hospital-2':[[35,46],[64,40],[79,40]],
  'hospital-3':[[35,50],[59,36],[76,36],[97,54]], 'town-hall':[[20,64],[39,60],[58,60],[90,63]]
};
function buildingSprite(image, built) {
  const frame=document.createElement('span');
  frame.className='building';
  frame.append(image);
  if (!built) return frame;
  const key=image.getAttribute('src').split('/').pop().split('.')[0];
  const centers=windowCenters[key];
  if (!centers) return frame;
  const lamps=new Image();
  lamps.alt=''; lamps.className='window-lights';
  function alignLights() {
    if (!image.naturalWidth) return;
    const panes=centers.map(([x,y])=>`<rect x="${x-1.4}" y="${y-3}" width="2.8" height="6" rx=".8"/>`).join('');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${image.naturalWidth}" height="${image.naturalHeight}" viewBox="0 0 120 120" preserveAspectRatio="none" fill="#ffdb83">${panes}</svg>`;
    lamps.src='data:image/svg+xml,'+encodeURIComponent(svg);
  }
  image.addEventListener('load',alignLights,{once:true});
  if(image.complete) alignLights();
  frame.append(lamps);
  return frame;
}
function applyCityLight(hour) {
  const clamp=n=>Math.max(0,Math.min(1,n));
  const dark=hour<12 ? clamp((7.5-hour)/2.75) : clamp((hour-17)/3.75);
  const root=document.documentElement;
  root.style.setProperty('--night',dark);
  root.style.setProperty('--night-pct',(100*dark)+'%');
  // Pick legible ink from the luminance of the interpolated surfaces.
  root.dataset.darkInk=String(dark<0.60);
}

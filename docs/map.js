const $=id=>document.getElementById(id);
const map=L.map('map',{zoomControl:false,maxZoom:22});
L.control.zoom({position:'topright'}).addTo(map);
L.control.scale({imperial:true,metric:false}).addTo(map);
const bounds=L.latLngBounds(audit.points.map(p=>[p.lat,p.lng]));
const fit=()=>map.fitBounds(bounds,{padding:[25,25]});
fit();
const home=L.control({position:'topright'});
home.onAdd=()=>{
  const div=L.DomUtil.create('div','leaflet-bar');
  const btn=L.DomUtil.create('button','',div);
  btn.title='Zoom to all points'; btn.textContent='⌖'; btn.onclick=fit;
  L.DomEvent.disableClickPropagation(div); return div;
};
home.addTo(map);
function check(parent,name,color,on,change){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox'; input.checked=on; input.onchange=change;
  label.append(input);
  if(color){
    const dot=document.createElement('i');dot.style.background=color;label.append(dot);
  }
  label.append(name);
  const count=document.createElement('span');label.append(count);
  $(parent).append(label);
  return {input,count};
}
function overlay(name,layer,on=false){
  if(on) layer.addTo(map);
  check('layers',name,null,on,e=>e.target.checked?layer.addTo(map):map.removeLayer(layer));
}
function lines(data,style){
  return L.geoJSON(data,{style,onEachFeature:(f,l)=>{
    if(f.properties.name)l.bindTooltip(f.properties.name);
  }});
}
map.createPane('streets').style.zIndex=350;
overlay('County streets',L.geoJSON(audit.roads,{pane:'streets',style:{color:'#fff',weight:7},
  onEachFeature:(f,l)=>l.bindTooltip(f.properties.name||'Street')}),true);
overlay('BDA service areas',lines(audit.areas,{color:'#227565',weight:2,fillOpacity:.06,dashArray:'6 5'}),true);
overlay('Audit sections',lines(audit.sections,{color:'#3664b1',weight:4}));
overlay('Provisional loop route',lines(audit.loop,{color:'#9c436c',weight:4,dashArray:'8 4'}));
if(location.protocol==='file:'){
  const hint=document.createElement('p');
  hint.textContent='For OpenStreetMap, double-click Open Sidewalk Map.command in BDA Maps.';
  $('layers').append(hint);
}else overlay('OpenStreetMap (online)',L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxNativeZoom:19,maxZoom:22,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}),true);
map.createPane('audit').style.zIndex=450;
const group=L.layerGroup().addTo(map);
const types=new Map(Object.entries(audit.colors).map(([name,color])=>[name,check('types',name,color,true,render)]));
for(const name of [...new Set(audit.points.map(p=>p.section))].sort()) $('section').add(new Option(name,name));
$('srtsCount').textContent=audit.points.filter(p=>p.srts).length;
let visible=[];
function popup(p, nearby){
  const box=document.createElement('div'),title=document.createElement('strong');
  title.textContent=p.defect;
  box.append(title,document.createElement('br'),p.section);
  if(p.photo){
    const a=document.createElement('a'),img=document.createElement('img');
    a.href=p.photo;a.target='_blank';a.rel='noopener';a.title='Open full photograph';
    img.alt='Inspection photograph';img.src=p.photo;
    img.onerror=()=>a.textContent='Photo unavailable';
    a.append(img);box.append(a);
  }else box.append(document.createElement('br'),'No photo available',document.createElement('br'));
  box.append('SRTS: '+(p.srts?'Yes':'Unflagged')+' · City repairs: '+(p.repaired?'Yes':'No'));
  const near=nearby || visible.filter(q=>map.latLngToLayerPoint(q).distanceTo(map.latLngToLayerPoint(p))<10);
  if(near.length>1){
    const next=document.createElement('button');
    next.textContent='Next nearby point ('+(near.indexOf(p)+1)+' of '+near.length+')';
    next.onclick=()=>{
      const q=near[(near.indexOf(p)+1)%near.length];
      L.popup({minWidth:225,maxWidth:245}).setLatLng(q).setContent(popup(q,near)).openOn(map);
    };
    box.append(next);
  }
  return box;
}
for(const p of audit.points){
  p.marker=L.circleMarker([p.lat,p.lng],{pane:'audit',radius:6,weight:1.3,color:'white',fillColor:audit.colors[p.defect],fillOpacity:.97})
    .bindTooltip(p.defect).bindPopup(()=>popup(p),{minWidth:225,maxWidth:245});
}
function render(){
  map.closePopup();
  group.clearLayers();
  const matches=audit.points.filter(p=>(!$('srts').checked||p.srts)&&
    (!$('repair').value||$('repair').value===(p.repaired?'Yes':'No'))&&
    (!$('section').value||$('section').value===p.section));
  visible=matches.filter(p=>types.get(p.defect).input.checked);
  for(const [name,t] of types)t.count.textContent=matches.filter(p=>p.defect===name).length;
  for(const p of visible)group.addLayer(p.marker);
  $('total').innerHTML='<b>'+visible.length+'</b> of '+audit.points.length+' selected';
  $('progress').style.width=100*visible.length/audit.points.length+'%';
  $('empty').hidden=!!visible.length;
  $('all').textContent=[...types.values()].every(t=>t.input.checked)?'Clear all':'Select all';
}
for(const id of ['section','repair','srts'])$(id).onchange=render;
$('all').onclick=()=>{
  for(const t of types.values())t.input.checked=$('all').textContent==='Select all';
  render();
};
$('reset').onclick=()=>{
  $('srts').checked=false;$('repair').value=$('section').value='';
  for(const t of types.values())t.input.checked=true;
  render();fit();
};
$('toggle').onclick=()=>{
  const open=document.querySelector('aside').classList.toggle('open');
  $('toggle').setAttribute('aria-expanded',open);
  $('toggle').textContent=open?'Done':'Filters';
};
render();

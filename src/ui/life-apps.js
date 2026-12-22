import {careers,homes,furniture,levelFor} from '../game/nerd-profile';
import {districts,districtAt} from '../game/neighborhoods';
const apps=[
  ['Lagosta Maps','⌖','#ffc962'],['Empregos','▣','#a1dfab'],['PixBank','◆','#71daca'],
  ['ZapZap','☎','#96d877'],['ChicoTube','▶','#ff856c'],['Meu lar','⌂','#ffb874'],
  ['iFome','♨','#ff996d'],['NerdMatch','♥','#ff96b7'],['Instagrama','◎','#c098ff'],
  ['Mercado Livreiro','▥','#fee470'],['Câmera','◉','#86c9fb'],['Notícias','▤','#bccbe5'],
];
function add(parent,tag,text,click){
  const el=document.createElement(tag);
  el.textContent=text;
  if(click)el.onclick=click;
  parent.append(el);return el;
}
function map(root,life){
  const c=add(root,'canvas','Mapa de Itabuna City');
  c.width=780;c.height=600;
  const g=c.getContext('2d');
  g.scale(2,2);g.translate(195,155);
  for(const {x,z,w,d} of life.plan.buildings){
    g.fillStyle='#'+districts[districtAt(life.plan,x,z)][2].toString(16).padStart(6,'0');
    g.fillRect(x-w/2,z-d/2,w,d);
  }
  function dot([x,,z],color,r){
    g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fillStyle=color;g.fill();g.stroke();
  }
  for(const v of life.venues.locations)dot(v.at,'white',2.5);
  if(life.target)dot(life.target,'#ff6538',6);
  dot(life.venues.current?.at||life.player.pos.toArray(),'#36ffbd',5);
}
export function createApps(root,heading,change,report){
  const home=root.querySelector('[data-phone-panel=home]');
  const panel=root.querySelector('[data-phone-panel=apps]');
  const grid=document.createElement('div');
  grid.className='life-grid';
  home.prepend(grid);
  const banner=document.createElement('p');
  home.prepend(banner);
  banner.className='life-banner';
  let life,current;
  function refresh(){
    banner.hidden=grid.hidden=!life;
    if(life)banner.textContent=life.district()+'  /  '+life.wallet.balance+' fichas  /  '+life.profile.data.fans+' fãs';
  }
  function open(i,first=true){
    const {profile:p,wallet,venues:v,work}=life,d=p.data;
    current=i;
    if(first)change('apps');
    heading.textContent=apps[i][0];
    const scroll=panel.parentElement.scrollTop;
    panel.replaceChildren();
    const line=t=>add(panel,'p',t);
    const title=t=>add(panel,'h3',t);
    function button(label,fn,disabled=false){
      const b=add(panel,'button',label,()=>{
        const result=fn();
        if(typeof result!=='string')return;
        const index=[...panel.querySelectorAll('button')].indexOf(b);
        refresh();open(i,false);report(result);
        const next=panel.querySelectorAll('button')[index];
        (next&&!next.disabled?next:root.querySelector('#phone-back')).focus({preventScroll:true});
      });
      b.disabled=disabled;
    }
    function job(j){
      const [name,boss,gear]=careers[j],wins=d.jobs[j]||0;
      button(name+' • Nv. '+levelFor(wins)+'  /  '+wins+' turnos\n'+boss+' · '+gear+(wins%2?' · Desafio!':''),()=>life.accept(j),work.active>=0);
    }
    function gallery(){
      if(d.photo){
        const image=add(panel,'img','');image.src=d.photo;image.alt=d.caption;line(d.caption);
        button(d.shared?'Publicado':'Postar no Instagrama',life.publish,d.shared);
      }else line('Abra a câmera para registrar sua primeira foto.');
    }
    const active=v.locations.find(a=>a.tier===d.home);
    switch(i){
      case 0:
        map(panel,life);
        line('Verde • você   /   Branco • porta   /   Laranja • destino');
        line(d.visits.length+' de '+v.locations.length+' locais visitados');
        button('Limpar GPS',()=>life.guide());
        districts.forEach(([name,theme],j)=>{
          title(name+' / '+theme);
          for(const a of v.locations.filter(a=>a.district===j)){
            button((d.visits.includes(a.name)?'✓ ':'⌖ ')+a.name,()=>life.guide(a.name,a.at));
            if(d.visits.includes(a.name))button('Ônibus • 3 fichas',()=>life.ride(a));
          }
        }); break;
      case 1:
        if(work.active>=0)button('Cancelar • '+careers[work.active][0],()=>{work.cancel();return 'Turno cancelado';});
        line('Cartas e pizzas começam no balcão. Siga a seta e use F. Nos desafios, o prazo diminui e o bônus aumenta.');
        careers.forEach((_,j)=>job(j));break;
      case 2:
        title(wallet.balance+' fichas disponíveis');
        if(!wallet.ledger.length)line('Sem movimentações.');
        wallet.ledger.forEach(e=>line((e.amount>0?'+':'')+e.amount+'   /   '+e.label));break;
      case 3:
        button('☎ Ligar para Lia',()=>{p.message('Lia • Passa na oficina! Tem uma moto te esperando.');return life.guide('Oficina de Lia',v.locations.find(a=>a.kind==='workshop').at);});
        button('☎ Ligar para Nox',()=>{p.message('Nox • Consegue despistar os capangas e entregar a maleta?');return life.accept(9);});
        d.messages.forEach(line);break;
      case 4:
        title('ChicoNerd • '+d.fans+' fãs');
        line('Grave na rua e nas lajes. Cada melhoria em casa rende mais 3 fichas por vlog.');
        job(11);d.posts.filter(t=>t.startsWith('Vlog')).forEach(line);break;
      case 5:{
        title(active.name+' • '+districts[active.district][0]);
        button('Marcar endereço',()=>life.guide(active.name,active.at));
        const next=homes[d.home+1];
        if(next)button((d.home?'Comprar ':'Alugar ')+next[0]+' • '+next[1],()=>{const old=d.home;const result=p.upgrade();if(old!==d.home&&v.current?.kind==='home')v.exit();return result;});
        button('Trocar cor das paredes',()=>{d.paint=(d.paint+1)%4;p.save();if(v.current)v.furnish();return 'Cor aplicada';});
        line('A mobília acompanha você nas mudanças. Durma no balcão de casa para avançar até a manhã.');
        d.items.forEach(j=>line('✓ '+furniture[j][0]));
        title('Guarda-roupa');
        line('Vença o primeiro desafio de cada profissão para levar o uniforme.');
        button('Roupa do Chico',()=>{delete d.outfit;p.save();return 'Roupa original';});
        careers.forEach(([name],j)=>{if(d.jobs[j]>=2)button(name,()=>{d.outfit=j;p.save();return 'Uniforme vestido';});});
        break;
      }
      case 6:
        button('Pizza quente • 5 fichas',()=>life.eat(5));line('Recupera a vida e dá impulso por 25 segundos.');job(1);job(2);break;
      case 7:
        line('Encontros na praça do Centro • 18+');
        for(const name of ['Dani, 24','Alex, 27','Bia, 25'])button('♥ '+name+'  /  '+(d.friends[name]||0)+' encontros',()=>life.meet(name));
        break;
      case 8:
        gallery();title('Seu mural');d.posts.forEach(line);break;
      case 9:
        title('Entrega em casa • '+wallet.balance+' fichas');
        furniture.forEach(([name,price],j)=>button(name+' • '+(d.items.includes(j)?'Instalado':price+' fichas'),()=>{
          const result=p.buy(j);if(v.current)v.furnish();return result;
        },d.items.includes(j)));break;
      case 10:
        button('Fotografar',()=>life.capture(false));button('Selfie',()=>life.capture(true));gallery();break;
      case 11:
        title('Gazeta Grapiúna');d.news.forEach(line);break;
    }
    panel.parentElement.scrollTop=scroll;
    if(first)panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  apps.forEach(([name,icon,color],i)=>{
    const b=add(grid,'button',name,()=>open(i));
    const symbol=add(b,'span',icon);
    symbol.style.background=color;symbol.ariaHidden='true';b.prepend(symbol);
    b.dataset.phone='app'+i;
  });
  return {show(value){life=value;refresh();},get back(){return 'app'+current;}};
}

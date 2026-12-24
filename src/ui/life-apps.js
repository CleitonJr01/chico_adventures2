import {careers,homes,furniture,levelFor} from '../game/nerd-profile';
import {districts,districtAt} from '../game/neighborhoods';
import {matches} from '../game/dates';
const tips=[
  'Vá ao balcão e lance as cartas no aro verde.',
  'Retire o pedido no balcão. Acerte as varandas.',
  'Pegue a moto, freie no mercado e devolva na praça.',
  'Entre no táxi, pare nos dois pontos e confirme. O carro fica com você.',
  'Recolha papel e plástico. Fique no ponto até separar tudo.',
  'Enquadre a praça e a regata. Mantenha o foco até salvar.',
  'Suba pelas escadas. Confirme o sinal no centro do medidor.',
  'Prepare o resgate na laje e leve o morador ao hospital.',
  'Encontre e derrote o capanga marcado.',
  'Pegue a maleta e despiste os atiradores até a feira.',
  'Fisgue nos dois píeres quando o marcador chegar ao centro.',
  'Grave dois trechos e publique na lan house.',
];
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
  if(life.target){
    const [x,,z]=life.venues.current?.at||life.player.pos.toArray();
    g.save();g.strokeStyle='#ffe6a2';g.lineWidth=1.5;g.setLineDash([4,3]);
    g.beginPath();g.moveTo(x,z);g.lineTo(life.target[0],life.target[2]);g.stroke();g.restore();
    dot(life.target,'#ff6538',6);
  }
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
    const busy=work.active>=0||!!life.dates.active||!!life.delivery;
    const [x,,z]=v.current?.at||life.player.pos.toArray();
    const distance=at=>Math.round(Math.hypot(at[0]-x,at[2]-z))+' m';
    panel.style.setProperty('--app-color',apps[i][2]);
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
      button(name+' • Nv. '+levelFor(wins)+'  /  '+wins+' turnos\n'+boss+' · '+gear+(wins%2?' · Desafio!':'')+'\n'+tips[j],()=>life.accept(j),busy);
    }
    function gallery(){
      if(d.photo){
        const image=add(panel,'img','');image.src=d.photo;image.alt=d.caption;line(d.caption);
        button(d.shared?'Publicado':'Postar no Instagrama',life.publish,d.shared);
        if(d.album.length)title('Outras fotos');
        d.album.forEach((photo,j)=>button((photo.shared?'✓ ':'◎ ')+photo.caption,()=>life.swapPhoto(j)));
      }else line('Abra a câmera para registrar sua primeira foto.');
    }
    const active=v.locations.find(a=>a.tier===d.home);
    switch(i){
      case 0:
        map(panel,life);
        line('Verde • você   /   Branco • porta   /   Laranja • destino');
        line(d.visits.length+' de '+v.locations.length+' locais visitados');
        if(life.target)title('Destino a '+distance(life.target)+' em linha reta');
        button('Limpar GPS',()=>life.guide(),busy||!life.target);
        if(life.freerun){
          const key=a=>life.controls.code(a);
          title('Parkour e transporte');
          line(key('interact')+' para montar ou descer. '+key('trick')+' para saltar em movimento ou fazer manobras no ar. Saltar da moto de entrega encerra o turno.');
          line('Pule segurando '+key('interact')+' para agarrar a barra ou segurar uma beirada. Balance e pule para soltar. Segure o salto ao cair num toldo ou guarda-sol.');
          const closest=list=>list.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
          const {bars,facades,roofs}=life.freerun;
          for(const [name,point] of [...life.nearestRides(x,z),['Balanço e trampolim',closest(bars)],['Janela e placa',closest(facades)],['Telhado inclinado',closest(roofs)]]){
            const at=[point.x,point.high||.12,point.z];
            button('⌖ '+name+' • '+distance(at),()=>life.guide(name,at),busy);
          }
        }
        districts.forEach(([name,theme],j)=>{
          title(name+' / '+theme);
          for(const a of v.locations.filter(a=>a.district===j)){
            button((d.visits.includes(a.name)?'✓ ':'⌖ ')+a.name+' • '+distance(a.at),()=>life.guide(a.name,a.at),busy);
            if(d.visits.includes(a.name))button('Ônibus • 3 fichas',()=>life.ride(a),busy||wallet.balance<3);
          }
        }); break;
      case 1:
        if(work.active>=0){
          const status=work.status;
          title(careers[work.active][0]+' • '+status.step+'/'+status.total+' • '+status.seconds+' s');
          line(status.label+' • '+distance(life.target));
          line(tips[work.active]);
        }else if(busy)line('Termine a atividade atual antes de iniciar um turno.');
        if(work.active>=0)button('Cancelar • '+careers[work.active][0],()=>{work.cancel();return 'Turno cancelado';});
        line('Cartas e pizzas começam no balcão. Siga a seta e use F. Nos desafios, o prazo diminui e o bônus aumenta.');
        careers.forEach((_,j)=>job(j));break;
      case 2:
        title(wallet.balance+' fichas disponíveis');
        const income=wallet.ledger.reduce((n,e)=>n+Math.max(0,e.amount),0);
        const spent=wallet.ledger.reduce((n,e)=>n-Math.min(0,e.amount),0);
        line('Extrato recente • +'+income+' recebidas / −'+spent+' gastas');
        if(!wallet.ledger.length)line('Sem movimentações.');
        wallet.ledger.forEach(e=>line((e.amount>0?'+':'')+e.amount+'   /   '+e.label));break;
      case 3:
        button('Matos • chamar ou dispensar parceiro',life.inviteMatos,busy||!!v.current);
        line((d.victories||0)+' vitórias • Furacão com 3 e Cometa com 8');
        button('☎ Ligar para Matos',()=>{p.message('Matos • Passa na oficina! Tem uma moto te esperando.');return life.guide('Oficina de Matos',v.locations.find(a=>a.kind==='workshop').at);});
        button('☎ Ligar para Nox',()=>{p.message('Nox • Consegue despistar os capangas e entregar a maleta?');return life.accept(9);});
        button('☎ Seu Gil • ponto de táxi',()=>life.accept(3),busy);
        title('Mensagens recentes');d.messages.forEach(line);break;
      case 4:
        title('ChicoNerd • '+d.fans+' fãs');
        line('Grave na rua e nas lajes. Cada melhoria em casa rende mais 3 fichas por vlog.');
        line((d.jobs[11]||0)+' vlogs • bônus da casa +'+d.items.length*3+' fichas');
        job(11);d.posts.filter(t=>t.startsWith('Vlog')).forEach(line);break;
      case 5:{
        title(active.name+' • '+districts[active.district][0]);
        button('Marcar endereço',()=>life.guide(active.name,active.at));
        const next=homes[d.home+1];
        if(next)button((d.home?'Comprar ':'Alugar ')+next[0]+' • '+next[1],()=>{const old=d.home;const result=p.upgrade();if(old!==d.home&&v.current?.kind==='home')v.exit();return result;});
        line('Parede • '+['Petróleo','Rosa','Violeta','Verde'][d.paint]+' / '+d.items.length+' de '+furniture.length+' itens');
        button('Trocar cor das paredes',()=>{d.paint=(d.paint+1)%4;p.save();if(v.current)v.furnish();return 'Cor aplicada';});
        line('A mobília acompanha você nas mudanças. Durma na cama de casa para avançar até a manhã.');
        d.items.forEach(j=>line('✓ '+furniture[j][0]));
        title('Guarda-roupa');
        line('Vença o primeiro desafio de cada profissão para levar o uniforme.');
        button('Roupa do Chico',()=>{delete d.outfit;p.save();return 'Roupa original';});
        careers.forEach(([name],j)=>{if(d.jobs[j]>=2)button(name,()=>{d.outfit=j;p.save();return 'Uniforme vestido';});});
        break;
      }
      case 6:
        if(life.delivery)button('Cancelar pedido • '+life.delivery+' s',life.cancelOrder);
        else button('Pizza quente • 5 fichas',life.eat,busy||wallet.balance<5);
        line('Entrega em 6 s de jogo. Fique a pé na rua para receber. Recupera a vida e dá impulso por 25 s.');
        for(const a of v.locations.filter(a=>['pizza','market','cafe'].includes(a.kind)))
          button('Retirar em '+a.name+' • '+distance(a.at),()=>life.guide(a.name,a.at),busy);
        title('Trabalhe nas entregas');job(1);job(2);break;
      case 7:
        line('Encontros na praça do Centro • 18+');
        if(life.dates.active){
          title(life.dates.active+' • '+distance(life.target));
          line('Conversem e escolham o círculo rosa para dançar ou azul para posar. Acerte o ritmo para guardar uma selfie.');
          button('Cancelar encontro',()=>{life.dates.cancel();return 'Encontro cancelado';});
        }else for(const {name,bio} of matches)
          button('♥ '+name+'  /  '+(d.friends[name]||0)+' encontros\n'+bio,()=>life.meet(name),busy);
        break;
      case 8:
        gallery();title('Seu mural');d.posts.forEach(line);break;
      case 9:
        title('Entrega em casa • '+wallet.balance+' fichas');
        furniture.forEach(([name,price],j)=>button(name+' • '+(d.items.includes(j)?'Instalado':price+' fichas'),()=>{
          const result=p.buy(j);if(v.current)v.furnish();return result;
        },d.items.includes(j)||wallet.balance<price));break;
      case 10:
        button('Fotografar',()=>life.capture(false));button('Selfie',()=>life.capture(true));gallery();break;
      case 11:
        title('Gazeta Grapiúna');line(d.visits.length+' locais visitados • '+Object.values(d.jobs).reduce((a,b)=>a+b,0)+' turnos concluídos');
        if(work.active>=0)line('Em serviço • '+careers[work.active][0]);d.news.forEach(line);break;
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

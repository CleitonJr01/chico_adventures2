export const homes = [
  ['Casa de Matos',0], ['Kitnet',45], ['Apartamento',120],
  ['Estúdio profissional',225], ['Cobertura',360], ['Mansão',620],
];
export const furniture = [
  ['Sofá de veludo',18],['PC de edição',40],['Console',32],['Luzes RGB',20],['Câmera de estúdio',50],
];
export const careers = [
  ['Cartas','Dona Cida','Bolsa postal',0x1fb3ce],
  ['Pizzas','Chef Naldo','Caixa térmica',0xff6946],
  ['Motoboy','Beto Grau','Moto de entrega',0x67ba68],
  ['Taxista','Seu Gil','Táxi amarelo',0xffc82e],
  ['Coleta','Rita Verde','Coletor',0x31ac8a],
  ['Fotografia','Jô Luz','Câmera',0xb490e2],
  ['Internet','Téo Fibra','Kit de cabos',0x3d85e9],
  ['Bombeiro','Capitã Rosa','Kit de resgate',0xed413b],
  ['Recompensas','Dora Lastro','Rastreador',0x5677a3],
  ['Clandestino','Nox Faísca','Maleta',0x734c92],
  ['Pescaria','Zé da Ponte','Vara de pesca',0x72d6d8],
  ['Criador','Matos','Microfone',0xf54e75],
];
export const levelFor = wins => Math.min(5,1+Math.floor(wins/2));
const profileKey = 'chico.itabuna.vida.v1';
export function createProfile(wallet,storage) {
  const data={home:0,items:[],jobs:{},fans:0,posts:[],friends:{},visits:[],saved:0,paint:0,
    news:['A Rádio Cacau voltou ao ar. Há vagas na Rua da Rádio.'],messages:['Matos • Chico, pode ficar lá em casa. Me encontra no Centro!']};
  try {
    const saved=JSON.parse(storage.getItem(profileKey));
    if(saved && Array.isArray(saved.items) && saved.jobs && homes[saved.home]) Object.assign(data,saved);
    // Locations used to be saved by their display names.
    const rename=text=>text.replaceAll('Sofá da Lia',homes[0][0]).replaceAll('Oficina de Lia','Oficina de Matos')
      .replaceAll('Lia Válvula','Matos').replace(/^Lia •/,'Matos •');
    data.visits=[...new Set(data.visits.map(rename))];
    data.messages=data.messages.map(rename);
    data.news=data.news.map(rename);
  } catch { /* session only */ }
  function save() {
    try {storage.setItem(profileKey,JSON.stringify(data));} catch {return false;}
    return true;
  }
  function announce(text) {
    data.news=[text,...data.news].slice(0,12);
    save();
  }
  function message(text) {
    data.messages=[text,...data.messages].slice(0,12);
    save();
  }
  function settle(id,base,complete) {
    const [name,boss]=careers[id];
    const wins=data.jobs[id]||0;
    const level=levelFor(wins);
    const bonus=complete && wins%2===1 ? 10*level : 0;
    const coins=base?Math.round(base*(1+(level-1)*.15))+bonus:0;
    if(coins) wallet.pay(coins,name);
    if(complete) {
      data.jobs[id]=wins+1;
      data.fans+=level*3;
      message(boss+' • '+(bonus?'Desafio vencido! Bônus de '+bonus+' fichas.':'Bom turno! Agora tenta superar meu desafio.'));
      announce(name+' • Chico concluiu o turno e recebeu '+coins+' fichas.');
    }
    return coins;
  }
  function upgrade() {
    const next=homes[data.home+1];
    if(!next || !wallet.spend(next[1],next[0])) return 'Fichas insuficientes.';
    data.home++;
    announce('Mudança de endereço • '+next[0]+' liberado.');
    return 'Nova moradia! Veja o endereço em Meu lar.';
  }
  function buy(i) {
    const [name,price]=furniture[i];
    if(data.items.includes(i)) return 'Já instalado.';
    if(!wallet.spend(price,name)) return 'Fichas insuficientes.';
    data.items.push(i);
    save();
    return name+' instalado em casa.';
  }
  return {data,save,settle,upgrade,buy,message,announce};
}

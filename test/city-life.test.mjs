import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {createServer} from 'vite';
import {createProfile,careers,homes,furniture,levelFor} from '../src/game/nerd-profile.js';

let vite,layout,destinations,workRoutes,districts,districtAt,deliveryRoutes;
before(async()=>{
  vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
  const load=name=>vite.ssrLoadModule('/src/game/'+name);
  layout=(await load('planned-city.ts')).createPlannedCity();
  ({destinations}=await load('venues.js'));
  ({workRoutes}=await load('city-work.js'));
  ({districts,districtAt}=await load('neighborhoods.ts'));
  ({deliveryRoutes}=await load('deliveries.js'));
});
after(()=>vite?.close());

test('dez bairros com entradas únicas e seis endereços residenciais',()=>{
  const plan=layout.cityPlan, sites=destinations(plan);
  assert.equal(new Set(sites.map(v=>v.district)).size,10);
  assert.equal(districts.length,10);
  assert.equal(sites.length,22);
  assert.deepEqual(sites.filter(v=>v.kind==='home').map(v=>v.name),homes.map(h=>h[0]));
  for(const v of sites){
    const [x,,z]=v.at;
    assert.equal(districtAt(plan,x,z),v.district,v.name);
    for(const u of sites)if(u!==v)assert.ok(Math.hypot(x-u.at[0],z-u.at[2])>3,v.name);
    for(const r of deliveryRoutes(plan))assert.ok(Math.hypot(x-r.start[0],z-r.start[2])>3.5,v.name);
  }
});

test('as doze profissões têm destinos dentro do mapa e acesso pelas escadas nas lajes',()=>{
  const p=layout.cityPlan,b=p.bounds, routes=workRoutes(layout.climbs);
  assert.equal(careers.length,12);
  assert.equal(deliveryRoutes(p).length+routes.filter(r=>r.length).length,12);
  for(const route of routes)for(const [name,at] of route){
    const [x,y,z]=at;
    assert.ok(x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ,name);
    if(y>1)assert.ok(layout.climbs.some(c=>c.exit===at));
  }
});

test('persistência de compras, carreira, desafio e proteção contra cobrança duplicada',()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  let cash=0;
  const wallet={pay(n){cash+=n;},spend(n){if(cash<n)return false;cash-=n;return true;}};
  const a=createProfile(wallet,storage);
  a.upgrade();
  assert.equal(a.data.home,0);
  assert.equal(a.settle(3,50,true),50);
  assert.equal(a.settle(3,50,true),60);
  a.buy(0);a.buy(0);a.upgrade();
  const b=createProfile(wallet,storage);
  assert.equal(b.data.home,1);
  assert.deepEqual(b.data.items,[0]);
  assert.equal(cash,110-furniture[0][1]-homes[1][1]);
  assert.equal(levelFor(b.data.jobs[3]),2);
  assert.equal(levelFor(200),5);
  b.settle(3,0,false);
  assert.equal(b.data.jobs[3],2);
});

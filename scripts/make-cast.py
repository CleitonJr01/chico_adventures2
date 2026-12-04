"""Build the original low-poly cast. No packages or source meshes required."""
from math import sin, cos, pi, sqrt
from pathlib import Path
import json
import struct

OUT = Path(__file__).resolve().parents[1] / 'src/assets/elenco.glb'
BONES = [
    ('hips', None, (0,.36,.012)), ('torso','hips',(0,.42,.012)), ('head','torso',(0,.65,.012)),
    ('sL','torso',(.155,.595,.012)), ('eL','sL',(.177,.50,.012)), ('sR','torso',(-.155,.595,.012)),
    ('eR','sR',(-.177,.50,.012)), ('hpL','hips',(.09,.33,.012)), ('knL','hpL',(.105,.19,.012)),
    ('hpR','hips',(-.09,.33,.012)), ('knR','hpR',(-.105,.19,.012)),
    ('hL','eL',(.20,.425,.012)), ('hR','eR',(-.20,.425,.012)),
]
NAMES = {b[0]: i for i,b in enumerate(BONES)}
GOLD='#f4b05a'; INK='#172633'; WHITE='#eddfbd'; DARK='#26343b'

def color(hexcode, light=1):
    return tuple(max(0,min(255,round((int(hexcode[i:i+2],16)/255)**2.2*light*255))) for i in (1,3,5))

def cross(a,b):
    return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])

def subtract(a,b):
    return tuple(x-y for x,y in zip(a,b))

class Mesh:
    def __init__(self):
        self.positions=[]; self.normals=[]; self.colors=[]; self.joints=[]

    def triangle(self,a,b,c,joint,tint,shade=1):
        n=cross(subtract(b,a),subtract(c,a))
        length=sqrt(sum(x*x for x in n))
        if length<1e-8: return
        rgb=color(tint,shade)
        for p in (a,b,c):
            self.positions.extend(p); self.normals.extend(x/length for x in n)
            self.colors.extend((*rgb,255)); self.joints.extend([NAMES[joint],0,0,0])

    def quad(self,a,b,c,d,joint,tint,shade=1):
        self.triangle(a,b,c,joint,tint,shade); self.triangle(a,c,d,joint,tint,shade)

    def loft(self,joint,rings,tint,sides=10,flare=.10):
        """A stack of tailored elliptical cross-sections (height, x, z, rx, rz)."""
        rows=[]
        for y,x,z,rx,rz in rings:
            rows.append([(x+sin(i*2*pi/sides)*rx,y,z+cos(i*2*pi/sides)*rz) for i in range(sides)])
        for j in range(len(rows)-1):
            for k in range(sides):
                q=(k+1)%sides
                shade=1+flare*((k%4)-1.5)/1.5
                self.quad(rows[j][k],rows[j][q],rows[j+1][q],rows[j+1][k],joint,tint,shade)
        for k in range(sides):
            q=(k+1)%sides
            y,x,z,*_=rings[0]; self.triangle((x,y,z),rows[0][q],rows[0][k],joint,tint,.73)
            y,x,z,*_=rings[-1]; self.triangle((x,y,z),rows[-1][k],rows[-1][q],joint,tint,1.12)

    def panel(self,joint,x,y,z,w,h,tint,slant=0):
        # Cut corners break up flat patches, pockets, gauges and insignias.
        outline=[(-.50,-.32),(-.34,-.50),(.35,-.50),(.50,-.28),(.50,.34),(.32,.50),(-.32,.50),(-.50,.32)]
        pts=[(x+u*w+v*slant,y+v*h,z) for u,v in outline]
        for i in range(len(pts)): self.triangle((x,y,z),pts[i],pts[(i+1)%len(pts)],joint,tint,1.08)

    def bead(self,joint,x,y,z,rx,ry,rz,tint,sides=7):
        self.loft(joint,[(y-ry,x,z,rx*.12,rz*.12),(y-ry*.5,x,z,rx*.82,rz*.86),
            (y+ry*.17,x,z,rx,rz),(y+ry*.73,x,z,rx*.65,rz*.66),(y+ry,x,z,rx*.1,rz*.1)],tint,sides)

def pants(m, main, knee, shoe, accent, bulk=1):
    m.loft('hips',[(.304,0,0,.095*bulk,.064),(.33,0,0,.134*bulk,.084),(.375,0,0,.13*bulk,.082)],main)
    for sign,side in [(1,'L'),(-1,'R')]:
        x=sign*.10; top='hp'+side; bend='kn'+side
        m.loft(top,[(.177,x,.009,.058*bulk,.058),(.205,x,.005,.063*bulk,.067),(.265,x,-.014,.074*bulk,.075),(.34,x,0,.067*bulk,.07)],main)
        m.loft(bend,[(.05,x,-.004,.047*bulk,.055),(.11,x,-.018,.065*bulk,.06),(.158,x,-.018,.059*bulk,.048),(.215,x,.008,.055*bulk,.056)],main)
        m.panel(bend,x,.159,.047,.077*bulk,.066,knee,sign*.013)
        m.panel(top,x+sign*.022,.26,.061,.055,.063,knee,sign*.01)
        m.loft(bend,[(.002,x,.028,.071,.104),(.024,x,.031,.071,.11),(.036,x,.027,.063,.101)],WHITE,8)
        m.loft(bend,[(.025,x,.028,.067,.105),(.052,x,.024,.066,.094),(.091,x,-.009,.05,.063)],shoe,8)
        m.panel(bend,x,.055,.123,.074,.026,accent)

def body(m,jacket,shirt,trim,bulk=1,job='runner'):
    m.loft('torso',[(.344,0,0,.129*bulk,.082),(.399,0,-.006,.142*bulk,.094),(.48,0,0,.156*bulk,.109),
        (.575,0,-.009,.165*bulk,.100),(.621,0,-.004,.115*bulk,.078)],jacket)
    m.panel('torso',0,.478,.106,.13,.24,shirt,.009)
    m.panel('torso',.008,.477,.11,.022,.242,trim,.04)
    m.panel('torso',-.102,.497,.081,.056,.055,trim,.017)
    m.panel('torso',.101,.44,.076,.055,.062,INK,-.014)
    m.loft('torso',[(.36,0,0,.133*bulk,.085),(.374,0,0,.133*bulk,.088)],trim,10)
    m.loft('torso',[(.591,0,0,.072,.068),(.630,0,.004,.068,.068),(.651,0,.009,.054,.055)],shirt,8)
    for sign,side in [(1,'L'),(-1,'R')]:
        sh='s'+side; el='e'+side; hand='h'+side
        x=sign*.18; hx=sign*.203
        m.loft(sh,[(.484,x,-.007,.043,.042),(.525,x,-.009,.051,.051),(.573,x,-.007,.068*bulk,.063),(.62,sign*.149,.001,.055*bulk,.051),(.637,sign*.134,.004,.037,.035)],jacket,8)
        m.loft(el,[(.407,hx,-.003,.035,.038),(.431,hx,-.006,.042,.044),(.466,x,-.007,.049,.049),(.514,sign*.178,-.006,.044,.042)],jacket,8)
        m.loft(el,[(.405,hx,0,.038,.041),(.43,hx,-.002,.041,.041)],trim,8)
        m.panel(sh,x,.564,.054,.053,.032,trim,sign*.015)
        m.bead(hand,hx,.389,.007,.039,.041,.046,'#ad805f' if job=='runner' else INK,8)
        m.panel(hand,hx,.389,.051,.042,.033,shirt)

def face(m,skin,hair,cap=None,mask=None):
    m.loft('head',[(.62,0,.014,.049,.06),(.666,0,.021,.091,.077),(.735,0,.02,.108,.091),
        (.803,0,.016,.107,.09),(.847,0,.014,.07,.058)],skin,12)
    if mask:
        m.loft('head',[(.656,0,.025,.085,.085),(.696,0,.032,.103,.093),(.735,0,.027,.111,.095)],mask,12)
    for sign in (-1,1):
        m.bead('head',sign*.106,.733,.008,.022,.035,.026,skin)
        x=sign*.041
        m.panel('head',x,.757,.111,.052,.020,WHITE,sign*.007)
        m.panel('head',x+sign*.004,.757,.113,.018,.021,INK)
        m.panel('head',x,.78,.11,.055,.011,hair,sign*.014)
    m.bead('head',0,.724,.107,.019,.027,.026,skin,6)
    m.panel('head',0,.693,.109,.040,.008,'#784c4f')
    if cap:
        m.loft('head',[(.787,0,.013,.114,.104),(.826,0,-.004,.129,.099),(.867,0,-.008,.093,.076),
            (.883,0,-.01,.06,.049)],cap)
        m.loft('head',[(.802,0,.081,.086,.076),(.813,0,.081,.102,.095),(.822,0,.065,.091,.083)],INK,8)
    else:
        m.loft('head',[(.736,0,-.041,.095,.076),(.78,0,-.02,.123,.11),(.834,0,.005,.126,.115),
            (.876,0,.01,.101,.094),(.91,0,.01,.076,.067)],hair,12)
        for x,y,z,w in [(-.08,.846,.052,.06),(.07,.854,.055,.066),(0,.895,.036,.065),(.085,.815,-.039,.055),(-.074,.881,-.031,.06)]:
            m.bead('head',x,y,z,w,.055,.055,hair,6)

def runner(kind):
    m=Mesh()
    combinations={
      'chico':('#d39a51','#32575c','#ad5872','#354957','#586467','#294852','#c8936c','#312638',None,None),
      'lia':('#489eac','#d6ac70','#ce745e','#394c61','#576779','#34424a','#a96d51','#302e45','#357e96',None),
      'nox':('#746187','#46555f','#e487a9','#354255','#80799c','#392e51','#bd8a75','#252536',None,'#555466'),
      'dora':('#495d71','#e1ca9a','#98b8af','#3d4c57','#6b8383','#293d4c','#986349','#4c3650','#7a5550',None),
    }
    j,s,t,p,k,b,sk,h,cap,mask=combinations[kind]
    pants(m,p,k,b,t); body(m,j,s,t); face(m,sk,h,cap,mask)
    if kind=='chico':
        # Uma alça transversal, rádio portátil e fones de dois tons.
        m.panel('torso',.017,.502,.113,.023,.213,INK,.145)
        m.loft('hips',[(.313,-.123,.065,.033,.032),(.334,-.125,.073,.044,.037),(.388,-.123,.077,.042,.036),
             (.402,-.126,.069,.032,.029)],'#2b4c57',7)
        m.panel('hips',-.126,.37,.115,.052,.029,'#8ee2c5')
        for sign in (-1,1):
            m.bead('head',sign*.116,.737,.005,.025,.052,.045,INK,8)
            m.bead('head',sign*.135,.737,.005,.012,.04,.035,'#d88091',8)
            m.bead('head',sign*.140,.735,.005,.006,.018,.019,GOLD,6)
        m.bead('head',-.045,.827,.089,.07,.036,.026,'#4b3248',6)
    elif kind=='lia':
        m.panel('torso',-.03,.431,.111,.19,.112,'#63838b',-.04)
        m.loft('torso',[(.376,.095,-.102,.071,.040),(.458,.095,-.11,.085,.041),(.514,.093,-.096,.057,.038)],'#9b6a4c',8)
        m.bead('head',.091,.691,-.03,.032,.078,.048,h,7)
    elif kind=='dora':
        m.panel('torso',0,.554,.108,.151,.022,'#dca66f')
        for x in [-.047,0,.048]: m.panel('torso',x,.525,.11,.017,.026,GOLD)
        m.bead('head',0,.821,.129,.048,.026,.021,'#e6da9c')
    else:
        m.loft('torso',[(.389,0,-.105,.109,.033),(.469,0,-.13,.124,.044),(.562,0,-.116,.101,.041)],'#533f67')
        m.bead('head',.087,.862,-.016,.043,.051,.052,'#5d405d',6)
        m.panel('torso',0,.553,.104,.078,.03,'#ef96b8')
    return m

PALETTES={
 'pursuer':('#7e4652','#e96958','#2b3b42',.96),'guard':('#625448','#eab56b','#39434a',1.16),
 'gunner':('#4b5c76','#79c5eb','#303c54',.96),'brute':('#795441','#ee9260','#463839',1.45),
 'assassin':('#514479','#b390ee','#30344a',.81),'elite':('#435f5b','#a6d7a0','#2b4144',1.10),
 'operator':('#694861','#ec9db4','#4e3d54',1.19),'mole':('#765348','#f0aa58','#57413a',1.55),
 'regent':('#665478','#f091d5','#4d385e',1.04),'warden':('#4c627d','#79deea','#3f465f',1.42),
}

def machine(kind):
    m=Mesh(); shell,key,legs,bulk=PALETTES[kind]
    pants(m,legs,shell,INK,key,bulk); body(m,shell,DARK,key,bulk,'machine')
    variant={'warden':(.147,.09),'mole':(.125,.068),'brute':(.134,.082),'regent':(.096,.14),'assassin':(.097,.09)}
    width,depth=variant.get(kind,(.106,.091))
    m.loft('head',[(.649,0,.01,width*.67,depth*.75),(.684,0,.01,width,depth),
        (.749,0,.005,width*1.13,depth*1.09),(.803,0,-.008,width*.95,depth),
        (.841,0,-.014,width*.74,depth*.78)],shell,8)
    m.loft('head',[(.716,0,.041,width*.9,depth*.93),(.738,0,.041,width*1.05,depth*1.03),
        (.762,0,.039,width,.97*depth)],INK,8)
    for i in (-1,0,1):
        m.panel('head',i*.036,.743,.044+depth*1.04,.029,.018 if i else .023,key,i*.006)
    m.panel('head',0,.693,.026+depth,.076,.020,legs)
    m.panel('torso',0,.52,.112,.120,.068,key,.028)
    if kind in ('guard','warden','brute'):
        for sign,side in [(1,'L'),(-1,'R')]:
            x=sign*.193
            m.loft('s'+side,[(.53,x,-.006,.072,.06),(.551,x,-.009,.097*bulk,.083),(.61,x,-.015,.090*bulk,.088),
                 (.664,x,-.018,.07*bulk,.055),(.675,x,-.019,.048,.048)],shell,7)
            m.panel('s'+side,x,.604,.072,.101,.045,key,sign*.036)
    if kind=='guard':
        m.loft('eL',[(.34,.213,.086,.069,.038),(.38,.227,.107,.109,.058),(.50,.226,.112,.119,.063),
            (.566,.211,.102,.084,.039),(.59,.197,.096,.048,.026)],'#736a5a',8)
        m.panel('eL',.23,.474,.176,.081,.148,key,.024)
        m.panel('eL',.23,.474,.179,.042,.089,INK)
    elif kind in ('gunner','elite'):
        m.loft('torso',[(.384,0,-.123,.094,.05),(.431,0,-.135,.125,.067),(.572,0,-.13,.117,.065),
            (.62,0,-.113,.086,.047)],shell,7)
        m.loft('eR',[(.343,-.212,.049,.036,.07),(.378,-.215,.071,.056,.137),(.432,-.202,.084,.061,.112),
            (.485,-.186,.012,.043,.046)],INK,6)
        m.panel('eR',-.211,.406,.19,.071,.043,key)
        m.bead('head',.091,.819,-.075,.025,.09,.023,key,6)
    elif kind in ('assassin','regent'):
        m.loft('head',[(.679,0,-.035,.085,.09),(.742,0,-.029,.128,.12),(.824,0,-.024,.13,.11),
            (.882,0,-.035,.082,.085),(.931,0,-.043,.018,.04)],shell,9)
        for sign,side in [(1,'L'),(-1,'R')]:
            x=sign*.222
            m.loft('e'+side,[(.307,x,.019,.004,.008),(.351,x,.022,.035,.030),(.422,x,.021,.052,.038),
               (.469,x,.003,.029,.036)],key,5)
        if kind=='regent':
            m.loft('torso',[(.305,0,-.054,.155,.131),(.398,0,-.079,.164,.102),(.558,0,-.065,.161,.079)],shell,12)
            for sign in (-1,1):
                m.loft('head',[(.779,sign*.112,-.023,.042,.054),(.869,sign*.142,-.038,.057,.029),
                    (.966,sign*.199,-.054,.009,.013)],key,5)
    elif kind in ('operator','mole','warden','brute'):
        for sign,side in [(1,'L'),(-1,'R')]:
            x=sign*.227
            m.loft('e'+side,[(.331,x,.048,.049*bulk,.068),(.376,x,.061,.065*bulk,.091),(.464,x,.036,.063*bulk,.078),
                (.502,sign*.18,.002,.046,.04)],shell,8)
            m.panel('e'+side,x,.423,.112,.075*bulk,.048,key,sign*.03)
            if kind=='mole':
                m.loft('h'+side,[(.293,x,.061,.013,.02),(.352,x,.068,.071,.051),(.421,x,.058,.083,.069),
                    (.457,x,.043,.065,.054)],key,7)
        if kind=='operator':
            for sign in (-1,1):
                m.loft('torso',[(.435,sign*.12,-.095,.043,.040),(.638,sign*.124,-.102,.044,.042),
                    (.781,sign*.132,-.105,.019,.022),(.846,sign*.164,-.105,.012,.016)],key,7)
        if kind=='mole':
            m.loft('head',[(.625,0,.083,.075,.085),(.675,0,.098,.139,.087),(.717,0,.079,.129,.092),
                (.743,0,.027,.105,.069)],key,7)
            for i in [-2,-1,0,1,2]: m.panel('head',i*.041,.681,.164,.024,.035,INK,i*.006)
        if kind=='warden':
            m.loft('torso',[(.317,0,-.018,.167,.127),(.39,0,-.043,.192,.139),(.56,0,-.063,.167,.104),
                (.64,0,-.052,.13,.079)],shell,8)
            m.bead('torso',0,.512,.132,.077,.078,.039,key,6)
            m.bead('torso',0,.512,.162,.041,.04,.016,WHITE,6)
            for sign in (-1,1): m.panel('torso',sign*.102,.449,.1,.041,.11,key,sign*-.06)
            m.loft('head',[(.802,0,.003,.164,.106),(.824,0,.002,.154,.103),(.87,0,-.003,.092,.063)],key,8)
    else:
        for sign in (-1,1): m.bead('head',sign*.11,.825,-.017,.036,.069,.031,key,6)
    return m

def save():
    root={'asset':{'version':'2.0','generator':'Distrito do Sinal / offline cast generator'},
          'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'skins':[],'bufferViews':[],
          'accessors':[],'materials':[{'name':'Paleta BIT facetada','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.96},'doubleSided':False}]}
    bin=bytearray()

    def accessor(values, encoding, fmt, count, shape, normalized=False, bounds=None):
        while len(bin)%4: bin.append(0)
        data=struct.pack('<'+str(len(values))+fmt,*values)
        view=len(root['bufferViews'])
        root['bufferViews'].append(dict(buffer=0,byteOffset=len(bin),byteLength=len(data)))
        bin.extend(data)
        value=dict(bufferView=view,componentType=encoding,count=count,type=shape)
        if normalized: value['normalized']=True
        if bounds: value['min'],value['max']=bounds
        root['accessors'].append(value)
        return len(root['accessors'])-1

    for kind in ('chico','lia','dora','nox',*PALETTES):
        model=runner(kind) if kind in ('chico','lia','dora','nox') else machine(kind)
        vertices=len(model.positions)//3
        mins=[min(model.positions[i::3]) for i in range(3)]
        maxs=[max(model.positions[i::3]) for i in range(3)]
        primitive=dict(mode=4,material=0,attributes={
            'POSITION':accessor(model.positions,5126,'f',vertices,'VEC3',bounds=(mins,maxs)),
            'NORMAL':accessor(model.normals,5126,'f',vertices,'VEC3'),
            'COLOR_0':accessor(model.colors,5121,'B',vertices,'VEC4',normalized=True),
            'JOINTS_0':accessor(model.joints,5121,'B',vertices,'VEC4'),
            'WEIGHTS_0':accessor([255,0,0,0]*vertices,5121,'B',vertices,'VEC4',normalized=True),
        })
        model_index=len(root['nodes'])
        root['scenes'][0]['nodes'].append(model_index)
        root['nodes'].append(dict(name=kind,children=[model_index+1,model_index+2]))
        root['nodes'].append(dict(name=kind+'_mesh',mesh=len(root['meshes']),skin=len(root['skins'])))
        joints={name:model_index+2+j for j,(name,_,_) in enumerate(BONES)}
        matrix=[]
        for name,parent,rest in BONES:
            parent_pos=BONES[NAMES[parent]][2] if parent else (0,0,0)
            node=dict(name=name,translation=subtract(rest,parent_pos))
            children=[joints[child] for child,par,_ in BONES if par==name]
            if children: node['children']=children
            root['nodes'].append(node)
            x,y,z=rest
            matrix.extend([1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1])
        root['meshes'].append(dict(name=kind,primitives=[primitive]))
        root['skins'].append(dict(joints=list(joints.values()),skeleton=joints['hips'],
            inverseBindMatrices=accessor(matrix,5126,'f',len(BONES),'MAT4')))
    root['buffers']=[dict(byteLength=len(bin))]
    packed=json.dumps(root,separators=(',',':')).encode()
    packed+=b' '*((-len(packed))%4)
    bin+=b'\0'*((-len(bin))%4)
    blob=struct.pack('<4sII',b'glTF',2,28+len(packed)+len(bin))+struct.pack('<I4s',len(packed),b'JSON')+packed+struct.pack('<I4s',len(bin),b'BIN\0')+bin
    OUT.write_bytes(blob)
    print(f'{len(root["meshes"])} personagens articulados, {len(blob):,} bytes')

if __name__=='__main__': save()

"""Build the original low-poly cast. No packages or source meshes required."""
from math import sin, cos, pi, sqrt
from pathlib import Path
import json
import struct
import sys

OUT = Path(__file__).resolve().parents[1] / 'src/assets/elenco.glb'
CIVILIANS_OUT = OUT.with_name('civis.glb')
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

def chiconerd():
    m = Mesh()
    gold, ink, ivory, red, violet = '#ffc42a', '#19121e', '#fff1ff', '#eb2540', '#9264b7'
    pants(m, ink, '#342638', '#2b1e30', '#e0a72f', .91)
    m.loft('torso', [(.345,0,0,.117,.076),(.46,0,0,.138,.091),(.57,0,0,.158,.105),
                     (.625,0,0,.096,.077)], ivory, 8)
    m.loft('torso', [(.61,0,.005,.066,.065),(.668,0,.005,.068,.061)], gold, 8)
    for sign, side in ((1,'L'),(-1,'R')):
        shoulder, elbow, hand = 's'+side, 'e'+side, 'h'+side
        m.loft(shoulder, [(.50,sign*.174,0,.054,.053),(.58,sign*.158,0,.063,.062),
                          (.626,sign*.144,0,.043,.043)], ivory, 8)
        m.loft(elbow, [(.417,sign*.199,.007,.035,.037),(.491,sign*.174,0,.045,.045),
                       (.516,sign*.176,0,.046,.043)], gold, 8)
        m.bead(hand, sign*.20,.403,.012,.045,.039,.044, gold, 8)
        x = sign*.095
        m.panel('torso',x,.495,.101,.036,.226,ink,sign*.035)
        m.panel('torso',x,.43,.104,.042,.028,'#514561')
        # As alças também atravessam os ombros e ficam visíveis na câmera de costas.
        m.quad((x+.019,.378,-.076),(x-.019,.378,-.076),
               (x-.028,.585,-.096),(x+.010,.585,-.096),'torso',ink)
        m.loft('torso', [(.573,x,0,.022,.096),(.607,x,0,.022,.079),
                          (.63,x,0,.016,.024)],ink,8)
        m.panel('torso',sign*.041,.587,.111,.072,.066,red,-sign*.024)
    m.bead('torso',0,.59,.118,.025,.026,.016,'#bd152b',8)
    m.loft('head', [(.645,0,.006,.068,.065),(.687,0,.012,.136,.115),(.77,0,.012,.166,.126),
                    (.911,0,.008,.153,.122),(.970,0,.004,.095,.081),(.993,0,.004,.043,.040)],gold,8,.14)
    for sign in (-1,1):
        x = sign*.079
        m.loft('head', [(.775,sign*.137,-.008,.024,.103),(.817,sign*.139,-.009,.025,.103)],ink,8)
        m.panel('head',x,.814,.145,.135,.103,ink,-sign*.01)
        m.panel('head',x,.814,.147,.105,.074,'#fff0ff',-sign*.01)
        m.panel('head',x,.884,.119,.078,.024,ink,sign*.012)
        coords = [(-.029,.016),(-.017,.028),(.016,.028),(.033,.014),(.033,-.013),
                  (.013,-.025),(-.010,-.025),(-.019,-.012),(-.015,.006),(.006,.009),(.012,-.003),(.003,-.010)]
        for (ax,ay),(bx,by) in zip(coords,coords[1:]):
            length = sqrt((bx-ax)**2+(by-ay)**2)
            dx,dy = -(by-ay)*.005/length,(bx-ax)*.005/length
            a,b = x+ax,.814+ay
            c,d = x+bx,.814+by
            m.quad((a+dx,b+dy,.150),(a-dx,b-dy,.150),
                   (c-dx,d-dy,.150),(c+dx,d+dy,.150),'head',violet)
        for i in range(3):
            m.panel('head', sign*(.098+i*.013), .744+(i%2)*.012,.116-i*.004,.013,.013,'#aa4e18')
        m.panel('head',sign*.018,.708,.116,.031,.031,ivory)
    m.panel('head',0,.815,.148,.037,.025,ink)
    return m

def runner(kind):
    if kind == 'chico':
        return chiconerd()
    m=Mesh()
    combinations={
      'lia':('#489eac','#d6ac70','#ce745e','#394c61','#576779','#34424a','#a96d51','#302e45','#357e96',None),
      'nox':('#746187','#46555f','#e487a9','#354255','#80799c','#392e51','#bd8a75','#252536',None,'#555466'),
      'dora':('#495d71','#e1ca9a','#98b8af','#3d4c57','#6b8383','#293d4c','#986349','#4c3650','#7a5550',None),
    }
    j,s,t,p,k,b,sk,h,cap,mask=combinations[kind]
    pants(m,p,k,b,t); body(m,j,s,t); face(m,sk,h,cap,mask)
    if kind=='lia':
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

class CivilianMesh(Mesh):
    """Paint regions survive changes to lighting, skin tones and triangulation."""
    def __init__(self, regions):
        super().__init__()
        self.regions = regions
        self.fabric = []

    def triangle(self, a, b, c, joint, tint, shade=1):
        start = len(self.colors)
        super().triangle(a, b, c, joint, tint, shade)
        self.fabric.extend([self.regions.get(tint, 0)] * ((len(self.colors)-start)//4))

    def loft(self, joint, rings, tint, sides=10, flare=.10):
        super().loft(joint, rings, tint, sides*2, flare*.38)


def civilian(kind):
    profiles = {
        'menino': ('#d82724', '#2852a2', '#4d240e', '#ffb554', '#cc272a', 'shorts'),
        'menina': ('#ed51ad', '#c91f69', '#562611', '#ffc078', '#dd409b', 'skirt'),
        'adulto': ('#247352', '#a48b67', '#2a2118', '#ffb759', '#242633', 'pants'),
        'adulta': ('#7a4fa7', '#423446', '#662e19', '#ffc16b', '#30232a', 'skirt'),
        'idoso': ('#59412e', '#534536', '#918786', '#ffb965', '#33261f', 'pants'),
        'idosa': ('#a53c47', '#bca071', '#9d9690', '#ffc274', '#4e3527', 'skirt'),
    }
    shirt, bottom, hair, skin, shoes, clothes = profiles[kind]
    young = kind in ('menino', 'menina')
    older = kind in ('idoso', 'idosa')
    elder_man = kind == 'idoso'
    # 0 keeps the original colour. 1–5 are shirt, trousers/skirt, skin, hair and bun.
    m = CivilianMesh({shirt:1, bottom:2, skin:3, hair:4, '#b8afa7':5, '#803245':5})
    ivory, eye = '#f1e3ce', '#201626'
    shoulders = .129 if young else .145
    # Shared seam positions with pedestrian-models.js. Overlap the waistband
    # and roll the hem inward so the torso stays closed during a stride.
    m.loft('torso', [(.332,0,0,.101,.073),(.363,0,0,.115,.084),
                    (.395,0,0,.112,.085),(.436,0,0,.116,.09),
                    (.494,0,0,shoulders-.009,.091),(.54,0,0,shoulders,.085),
                    (.579,0,0,shoulders-.013,.077),(.605,0,0,.087,.063),
                    (.612,0,0,.063,.055)], shirt, 10)
    m.loft('torso', [(.58,0,.009,.055,.055),(.644,0,.009,.057,.052)], skin, 8)
    m.loft('torso', [(.596,0,.004,.089,.066),(.61,0,.004,.076,.064),
                     (.614,0,.004,.059,.059)], ivory, 10)
    m.loft('torso', [(.365,0,0,.117,.086),(.378,0,0,.116,.087)], shirt, 10)
    m.loft('hips', [(.292,0,0,.098,.067),(.323,0,0,.12,.08),(.367,0,0,.117,.082)], bottom, 10)
    if clothes == 'skirt':
        m.loft('hips', [(.203,0,0,.171,.128),(.219,0,0,.169,.126),(.273,0,0,.151,.11),
                       (.337,0,0,.125,.088),(.367,0,0,.12,.085)], bottom, 12)
        m.loft('hips', [(.205,0,0,.172,.129),(.212,0,0,.171,.128)], ivory, 12)

    for sign, side in ((1,'L'),(-1,'R')):
        shoulder, elbow, hand = 's'+side, 'e'+side, 'h'+side
        hip, knee = 'hp'+side, 'kn'+side
        sleeve = '#b5a28c' if elder_man else shirt
        sleeve_end = .48 if older else .513
        m.loft(shoulder, [(sleeve_end,sign*.17,0,.054,.053),(.546,sign*.158,0,.061,.06),
                          (.578,sign*.143,0,.063,.057),(.599,sign*.134,0,.047,.043),
                          (.606,sign*.124,0,.029,.025)], sleeve, 8)
        m.loft(shoulder, [(sleeve_end,sign*.17,0,.056,.055),
                          (sleeve_end+.012,sign*.168,0,.057,.056)], ivory, 8)
        m.loft(elbow, [(.391,sign*.207,.008,.037,.044),(.467,sign*.18,0,.045,.047),
                       (sleeve_end+.017,sign*.166,0,.047,.047)], skin, 7)
        m.bead(hand, sign*.207, .392, .015, .048, .042, .043, skin, 6)
        lower = bottom if clothes == 'pants' else skin
        if clothes == 'skirt':
            m.loft(hip, [(.17,sign*.085,0,.051,.049),(.204,sign*.084,0,.053,.052),
                         (.25,sign*.077,0,.045,.044),(.33,sign*.07,0,.041,.043)], skin, 7)
        else:
            m.loft(hip, [(.17,sign*.085,0,.054,.049),(.253,sign*.085,0,.067,.06),
                         (.343,sign*.072,0,.068,.071)], bottom, 7)
        if clothes == 'shorts':
            m.loft(hip, [(.196,sign*.086,.003,.061,.058),(.267,sign*.078,0,.067,.066)], bottom, 7)
        m.loft(knee, [(.043,sign*.101,0,.04,.048),(.135,sign*.101,0,.055,.052),
                      (.199,sign*.095,0,.056,.059)], lower, 7)
        if young:
            m.loft(knee, [(.032,sign*.103,0,.046,.046),(.079,sign*.103,0,.047,.05)], ivory, 7)
        m.loft(knee, [(0,sign*.105,.03,.069,.089),(.022,sign*.105,.033,.073,.095),
                      (.041,sign*.105,.02,.065,.086)], ivory if young else shoes, 8)
        m.loft(knee, [(.035,sign*.105,.036,.071,.092),(.065,sign*.105,.033,.065,.083),
                      (.079,sign*.102,.023,.058,.075),(.092,sign*.101,.009,.046,.056)], shoes, 8)

    # Angular face with room for ears, hairlines and the tall eyes from the civilian sheet.
    head_width = .166 if young else .158
    m.loft('head', [(.604,0,.018,.066,.07),(.657,0,.025,.138,.099),
                    (.686,0,.022,head_width-.005,.115),(.722,0,.02,head_width,.127),
                    (.781,0,.02,head_width+.004,.128),(.838,0,.017,head_width,.121),
                    (.908,0,.005,.112,.095),(.931,0,0,.078,.062)], skin, 8, .045)
    for sign in (-1, 1):
        m.bead('head', sign*.148, .728, -.005, .035, .032, .037, skin, 6)
        if kind != 'menino':
            x = sign*.054
            m.panel('head', x, .778, .15, .024, .061, eye)
            m.panel('head', x, .827, .148, .039, .012, hair, sign*.012)
    if kind != 'menino' and not elder_man:
        m.panel('head', 0, .692, .134, .037, .009, '#b56b49')

    long_hair = kind in ('menina', 'adulta', 'idosa')
    m.loft('head', [(.682 if long_hair else .74,0,-.059,.095,.071),
                    (.793,0,-.038,.156,.096),(.88,0,-.017,.173,.13),
                    (.95,0,-.01,.142,.108),(.98,0,-.02,.068,.067)], hair, 7, .07)
    # Join the fringe to a continuous crown and curve it around the temples.
    m.loft('head', [(.864,0,.011,.173,.136),(.90,0,.008,.162,.136),
                    (.946,0,.003,.137,.108),(.977,0,0,.076,.069)], hair, 10)
    for x, y in [(-.138,.795),(-.08,.842),(-.016,.822),(.055,.845),(.125,.799)]:
        z = .147 * sqrt(1-(x/.18)**2)
        m.loft('head', [(y,x-.009,z,.003,.004),(y+.033,x,z-.005,.022,.013),
                        (.874,x+.005,z-.017,.044,.028),(.919,x*.85,z-.043,.039,.03)], hair, 5)
    if kind == 'menina':
        m.bead('head', -.153, .878, -.096, .041, .037, .038, '#f756bd', 6)
        m.loft('head', [(.646,-.20,-.08,.021,.039),(.719,-.216,-.103,.054,.048),
                        (.844,-.176,-.094,.067,.062),(.894,-.153,-.078,.041,.041)], hair, 6)
    elif kind == 'adulta':
        for sign in (-1, 1):
            m.loft('head', [(.64,sign*.13,-.027,.068,.074),(.723,sign*.142,-.019,.044,.088),
                            (.861,sign*.127,0,.049,.091)], hair, 6)
    elif kind == 'idosa':
        m.bead('head', .012, .975, -.081, .087, .068, .073, '#b8afa7', 7)
        m.loft('head',[(.91,.012,-.084,.079,.065),(.93,.012,-.084,.078,.064)], '#803245', 7)
    elif elder_man:
        for sign in (-1, 1):
            m.bead('head', sign*.029, .698, .132, .044, .025, .032, '#9a8e83', 6)
            m.bead('head', sign*.142, .824, -.003, .034, .066, .074, hair, 6)
    return m


def save(models=None, output=OUT, bones=BONES):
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

    if models is None:
        people = ('chico','lia','dora','nox')
        models = [(kind, runner(kind) if kind in people else machine(kind))
                  for kind in (*people, *PALETTES)]
    for kind, model in models:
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
        if isinstance(model, CivilianMesh):
            primitive['attributes']['_FABRIC'] = accessor(model.fabric,5121,'B',vertices,'SCALAR')
        model_index=len(root['nodes'])
        root['scenes'][0]['nodes'].append(model_index)
        root['nodes'].append(dict(name=kind,children=[model_index+1,model_index+2]))
        root['nodes'].append(dict(name=kind+'_mesh',mesh=len(root['meshes']),skin=len(root['skins'])))
        joints={name:model_index+2+j for j,(name,_,_) in enumerate(bones)}
        matrix=[]
        for name,parent,rest in bones:
            parent_pos=bones[NAMES[parent]][2] if parent else (0,0,0)
            node=dict(name=name,translation=subtract(rest,parent_pos))
            children=[joints[child] for child,par,_ in bones if par==name]
            if children: node['children']=children
            root['nodes'].append(node)
            x,y,z=rest
            matrix.extend([1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1])
        root['meshes'].append(dict(name=kind,primitives=[primitive]))
        root['skins'].append(dict(joints=list(joints.values()),skeleton=joints['hips'],
            inverseBindMatrices=accessor(matrix,5126,'f',len(bones),'MAT4')))
    root['buffers']=[dict(byteLength=len(bin))]
    packed=json.dumps(root,separators=(',',':')).encode()
    packed+=b' '*((-len(packed))%4)
    bin+=b'\0'*((-len(bin))%4)
    blob=struct.pack('<4sII',b'glTF',2,28+len(packed)+len(bin))+struct.pack('<I4s',len(packed),b'JSON')+packed+struct.pack('<I4s',len(bin),b'BIN\0')+bin
    output.write_bytes(blob)
    print(f'{len(root["meshes"])} personagens articulados, {len(blob):,} bytes')

if __name__=='__main__':
    if sys.argv[1:] == ['civilians']:
        save([(kind, civilian(kind)) for kind in ('menino', 'menina', 'adulto', 'adulta', 'idoso', 'idosa')],
             CIVILIANS_OUT)
    else:
        save()

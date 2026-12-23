"""Model the marker-drawn ChicoNerd as a lightweight, skinned GLB."""
from math import cos, pi, sin
from pathlib import Path
from runpy import run_path

cast = run_path(str(Path(__file__).with_name('make-cast.py')))
Mesh, save = cast['Mesh'], cast['save']
output = cast['OUT'].with_name('chiconerd-low-poly.glb')

INK = '#1e1237'
GOLD = '#ffca27'
SHIRT = '#eee4ff'
CLOTH = '#352451'
BOOT = '#3c2b5b'
TRIM = '#9989b5'
RED = '#ec263e'
LENS = '#f3eaff'
SPIRAL = '#895cc2'

# A slightly irregular bevelled octagon is the profile of the marker-drawn shapes.
CUT = [(-.74, 1), (.71, 1), (1, .65), (1, -.70),
       (.68, -1), (-.73, -1), (-1, -.65), (-1, .76)]


def block(mesh, bone, color, rings, cut=CUT, ink=.0042, grain=.085, bands=None):
    """Loft the colored surface and an inverted hull with shared skeletal weights."""
    def surface(expand, reverse):
        rows = []
        for y, x, z, w, d in rings:
            dy = (-expand if y == rings[0][0] else expand if y == rings[-1][0] else 0)
            if y == 0:
                dy = 0
            rows.append([(x + a * (w + expand), y + dy, z + b * (d + expand)) for a, b in cut])

        def triangle(a, b, c, shade=1, fill=color):
            mesh.triangle(a, c if reverse else b, b if reverse else c, bone,
                          INK if reverse else fill, .86 if reverse else shade)

        for i, (low, high) in enumerate(zip(rows, rows[1:])):
            fill = bands.get(i, color) if bands else color
            for j in range(len(cut)):
                k = (j + 1) % len(cut)
                value = 1 + grain * (((j * 7 + i * 3) % 9) - 4) / 4
                triangle(low[j], low[k], high[k], value, fill)
                triangle(low[j], high[k], high[j], value - grain * .23, fill)
        for row, bottom in ((rows[0], True), (rows[-1], False)):
            for j in range(1, len(cut) - 1):
                triangle(row[0], row[j + 1] if bottom else row[j],
                         row[j] if bottom else row[j + 1], .92 if bottom else 1.04)

    surface(0, False)
    if ink:
        surface(ink, True)


def box(mesh, bone, color, x, y, z, w, h, d, ink=.0025):
    block(mesh, bone, color, [(y - h / 2, x, z, w*.48, d*.48),
        (y - h*.36, x, z, w/2, d/2), (y + h*.38, x, z, w*.497, d*.497),
        (y + h/2, x, z, w*.46, d*.46)], ink=ink)


def patch(mesh, bone, theme, points, z):
    a = (*points[0], z)
    for i in range(1, len(points)-1):
        b, c = (*points[i], z), (*points[i+1], z)
        if (b[0]-a[0])*(c[1]-a[1]) < (b[1]-a[1])*(c[0]-a[0]):
            b, c = c, b
        mesh.triangle(a, b, c, bone, theme)


def spiral(mesh, x, y, z, phase):
    edges = []
    for i in range(47):
        f = i / 46
        angle = phase + f * 5.2 * pi + sin(i*1.39)*.021
        radius = .004 + f * .039
        weight = .0034 + sin(i*.70)*.0007
        cx, cy = cos(angle), sin(angle)
        edges.append([(x+(radius+a*weight)*cx, y+(radius+a*weight)*cy*.96) for a in (-1,1)])
    for [a, b], [c, d] in zip(edges, edges[1:]):
        patch(mesh, 'head', SPIRAL, [a,b,d,c], z)


def portrait(mesh):
    block(mesh, 'head', GOLD, [
        (.643,.003,.003,.084,.092), (.666,.002,.012,.157,.108),
        (.708,-.005,.008,.202,.147), (.798,0,.001,.218,.159),
        (.895,.004,-.005,.187,.142), (.971,-.008,-.011,.111,.103),
        (.991,-.004,-.015,.060,.061),
    ], [(-.53,1),(.57,1),(1,.48),(1,-.48),(.53,-1),(-.55,-1),(-1,-.56),(-1,.52)], .009, .14)
    for index, sign in enumerate((-1,1)):
        x, y = sign*.102, .812 + index*.008
        box(mesh, 'head', INK, sign*.198, y-.010, .040, .065,.055,.223,0)
        box(mesh, 'head', CLOTH, sign*.203, y-.013, .092, .055,.046,.050, .002)
        box(mesh, 'head', INK, x, y, .161, .183,.169,.070,.003)
        box(mesh, 'head', LENS, x, y+.001, .196, .145,.132,.013,0)
        spiral(mesh, x+.001*sign, y-.002, .204, 1.2 + index*.12)
        patch(mesh,'head','#c78063',[(sign*.154-.012,.712),(sign*.154+.002,.707),
            (sign*.154+.017,.714),(sign*.154+.016,.729),(sign*.154,.734),(sign*.154-.012,.725)],.153)
    box(mesh, 'head', INK, 0,.813,.164,.057,.038,.043,0)
    box(mesh, 'head', INK, .004,.675,.120,.108,.064,.066,0)
    for sign in (-1,1):
        box(mesh, 'head', LENS, .004+sign*.024,.673+(sign+1)*.001,.154,.043,.051,.014,0)


def figure():
    mesh = Mesh()
    portrait(mesh)
    box(mesh,'torso',GOLD,0,.630,0,.145,.070,.122)
    block(mesh,'torso',SHIRT,[(.343,0,.002,.120,.082),(.408,.002,.002,.138,.092),
        (.54,0,-.003,.156,.103),(.594,-.004,-.004,.136,.082),(.621,0,0,.072,.061)], ink=.007)
    box(mesh,'torso',CLOTH,0,.476,-.115,.238,.264,.135,.008)
    box(mesh,'torso','#43305d',0,.483,-.186,.188,.186,.024,.004)
    box(mesh,'torso',INK,0,.508,-.201,.096,.026,.014,0)
    box(mesh,'torso',TRIM,.037,.502,-.209,.017,.013,.006,0)
    box(mesh,'torso',CLOTH,0,.616,-.113,.075,.025,.031,.003)
    for sign, side in ((-1,'R'),(1,'L')):
        x = sign*.094
        box(mesh,'torso',CLOTH,x,.480,.087,.051,.251,.040,.002)
        box(mesh,'torso',TRIM,x,.398,.112,.056,.050,.016,.002)
        # Opposing irregular wings give the bow tie its hand-cut silhouette.
        points = [(sign*.019,.567),(sign*.077,.548),(sign*.083,.612),(sign*.068,.619),(sign*.014,.593)]
        patch(mesh,'torso',INK,points,.108)
        inset = [(sign*.043+(px-sign*.043)*.86,.580+(py-.580)*.80) for px,py in points]
        patch(mesh,'torso',RED,inset,.11)
        block(mesh,'s'+side,SHIRT,[(.458,sign*.192,-.001,.067,.066),(.501,sign*.170,.001,.066,.073),
            (.557,sign*.142,-.003,.058,.059),(.572,sign*.133,-.004,.042,.048)], ink=.0058)
        block(mesh,'e'+side,GOLD,[(.356,sign*.228,.01,.034,.037),(.417,sign*.200,.0,.037,.043),
            (.485,sign*.171,.0,.045,.041)], ink=.0045)
        block(mesh,'h'+side,GOLD,[(.257,sign*.249,.016,.044,.042),(.28,sign*.250,.017,.066,.054),
            (.341,sign*.232,.020,.059,.052),(.376,sign*.219,.014,.041,.042)], ink=.0055)
        box(mesh,'h'+side,GOLD,sign*.195,.310,.037,.041,.066,.054,.003)
        for offset in (.008,.032):
            sx = sign*(.242+offset)
            patch(mesh, "h"+side, "#875d42", [(sx-.002,.269), (sx+.003,.269), (sx+.005,.286), (sx,.288)], .070)
        block(mesh,'hp'+side,CLOTH,[(.167,sign*.105,-.002,.081,.077),(.274,sign*.091,-.006,.074,.084),
            (.371,sign*.083,-.007,.080,.083)], ink=.005)
        block(mesh,'kn'+side,CLOTH,[(.067,sign*.110,.0,.079,.077),(.090,sign*.108,-.001,.084,.081),
            (.195,sign*.102,.003,.077,.076)], ink=.005)
        block(mesh,'kn'+side,BOOT,[(.003,sign*.115,.037,.102,.116),(.013,sign*.115,.039,.104,.123),
            (.031,sign*.114,.041,.106,.126),(.069,sign*.115,.049,.102,.119),
            (.106,sign*.104,-.006,.081,.082)], ink=.006,bands={1:TRIM})
    box(mesh,'torso',RED,.001,.580,.119,.040,.047,.019,.003)
    block(mesh,'hips',CLOTH,[(.306,0,-.001,.126,.076),(.371,.002,-.003,.149,.085),
        (.399,-.003,-.004,.138,.082)],ink=.005)
    return mesh


if __name__ == '__main__':
    rests = {'sL': (.148,.543,0), 'sR': (-.148,.543,0),
             'eL': (.185,.469,0), 'eR': (-.185,.469,0),
             'hL': (.226,.368,.013), 'hR': (-.226,.368,.013)}
    bones = [(name, parent, rests.get(name, rest)) for name, parent, rest in cast['BONES']]
    save([('chico', figure())], output, bones)

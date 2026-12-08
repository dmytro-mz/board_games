import geo, json
geo.SEEDS.update({'lindon': (108, 222), 'arnor': (278, 209), 'rhovanion': (642, 143), 'enedwaith': (405, 368), 'rohan': (640, 329), 'gondor': (470, 560), 'mordor': (794, 549)})
CELLS = {k: [(round(x,1), round(y,1)) for x,y in geo.cell(k)] for k in geo.SEEDS}
if __name__ == "__main__":
    cols = dict(lindon="#6cb",arnor="#9ab",rhovanion="#6a6",enedwaith="#ba6",rohan="#dc6",gondor="#ccd",mordor="#c66")
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 680" width="1000" height="680"><rect width="1000" height="680" fill="#4a7a96"/>'
    for k,p in CELLS.items():
        svg += f'<path d="M{" L".join(f"{x} {y}" for x,y in p)}Z" fill="{cols[k]}" stroke="#222"/><circle cx="{geo.SEEDS[k][0]}" cy="{geo.SEEDS[k][1]}" r="5"/><text x="{geo.SEEDS[k][0]+8}" y="{geo.SEEDS[k][1]}" font-size="16">{k}</text>'
    open("cells.svg","w").write(svg+"</svg>")

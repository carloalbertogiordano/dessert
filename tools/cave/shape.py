def cavity(p,o):
    ax=torch.stack([p[:,0].abs(),p[:,1],p[:,2]],1); top=158.; bot=top-6-150*o; mid,h=(top+bot)/2,(top-bot)/2
    q=torch.stack([ax[:,0]-34*1.0,(p[:,1]-mid-6*torch.cos(p[:,0]*.045)).abs()-max(h-24*o,1.),(p[:,2]-110).abs()-150],1)
    r=6+22*o; return q.clamp_min(0).norm(dim=1)+q.max(1).values.clamp_max(0)-r
def sdf(p,o):
    a=torch.stack([p[:,0].abs(),p[:,1],p[:,2]],1); jaw=(1-o)*128
    d=ell(p,(0,218,-10),(122,96,125))
    d=su(d,ell(a,(84,150,0),(62,92,92)),40)                                 # cheeks
    rr=torch.sqrt((p[:,0]*1.05)**2+(p[:,2]+190)**2+900); hill=290*torch.exp(-rr/165)-12                # a dune, concave like the others
    d=su(d,(p[:,1]-hill)*.5,46)
    d=su(d,cap(p,(0,262,56),(0,216,160),50,40),24)                           # bridge of the nose
    d=su(d,ell(a,(42,182,138),(54,43,66)),16)                                # whisker pads
    d=su(d,cap(a,(20,240,122),(112,282,48),21,25),12)                         # brows, low towards the nose
    d=su(d,cap(a,(84,204,92),(118,236,30),20,20),22)                         # cheekbones
    d=ss(d,ell(rotz(a,(60,231,118),.42),(0,0,0),(43,18,36)),6)               # sockets
    ear=su(ell(rotz(a,(106,294,-24),-.5),(0,0,0),(38,40,18)),cap(a,(84,256,-20),(104,286,-24),34,24),18); ear=ss(ear,ell(rotz(a,(107,298,-5),-.5),(0,0,0),(25,27,15)),6)
    d=su(d,ear,14)
    chin=su(ell(p,(0,jaw-26,118),(64,46,100)),ell(p,(0,jaw-20,40),(86,60,100)),20)
    d=su(d,chin,16)
    for s in ((-1,1),): pass
    ruff=cap(a,(112,214,-18),(170,150,-34),30,5); ruff=su(ruff,cap(a,(112,170,-6),(172,96,-20),30,5),8); ruff=su(ruff,cap(a,(106,120,4),(158,40,-4),30,6),8); d=su(d,ruff,14)
    d=ss(d,cavity(p,o),8)
    d=su(d,nose_(p),5)
    d=torch.minimum(d,teeth(a,o,jaw))
    d=torch.minimum(d,eyes(a))
    return d*.92+1.6*noise(p,.05)*step(-p[:,2],-60,60)
def nose_(p): return su(ell(p,(0,216,196),(36,14,16)),cap(p,(0,212,198),(0,196,200),17,5),7)
def eyes(a): return ell(rotz(a,(62,230,100),.42),(0,0,0),(37,12.5,20))
def teeth(a,o,jaw):
    k=.35+.65*o; d=cap(a,(46,156,168),(44,156-72*k,178),14,1.5)
    d=torch.minimum(d,cap(a,(10,160,200),(10,160-20*k,203),7,3)); d=torch.minimum(d,cap(a,(25,158,194),(25,158-22*k,197),7,3)); d=torch.minimum(d,cap(a,(50,154,140),(48,154-28*k,140),9,2)); d=torch.minimum(d,cap(a,(52,154,108),(50,154-24*k,108),9,2))
    d=torch.minimum(d,cap(a,(42,jaw+4,168),(42,jaw-6+62*o,176),12,1.5)); d=torch.minimum(d,cap(a,(48,jaw-6,136),(47,jaw-6+34*o,136),9,2)); return d
def mat(p,n,o):
    a=torch.stack([p[:,0].abs(),p[:,1],p[:,2]],1); jaw=(1-o)*128
    tooth=(teeth(a,o,jaw)<1.6).float(); eye=(eyes(a)<2.2).float(); w=noise(p,.03)
    # stripes: across the cheeks, and fanning up from the brow
    f1=torch.sin((p[:,1]*.9+a[:,0]*.25-p[:,2]*.25+16*w)*.17); s1=step(f1,.35,.75)*step(-p[:,2],-70,-20)*step(-p[:,2]*-1,-150,-60)*step(p[:,1],40,90)*(1-step(p[:,1],225,250))
    f2=torch.cos((a[:,0]+7*w)*.17); s2=step(f2,.45,.8)*step(p[:,1],262,280)*step(p[:,2],-90,-30)
    rip=step(torch.sin(p[:,1]*.5+2.4*noise(p,.014)+p[:,0]*.02),.1,.9)*step(-p[:,2],60,170); alb=1-.62*torch.maximum(s1,s2)-.13*rip; nose=(nose_(p)<2.5).float(); alb=alb*(1-.75*nose)
    cav=(cavity(p,o)<3.5).float()*(1-tooth)*(p[:,2]<205); fire=cav*step(-p[:,2],-190,40)*(.55+.45*step(-p[:,1],-120,0))
    core=(1-(rotz(a,(62,230,100),.42)[:,0:2]/V(34,11)).norm(dim=1)).clamp(0,1); fire=torch.maximum(fire,eye*(.42+.6*core))
    return dict(alb=alb*(1-.4*cav),fire=fire,tooth=tooth,cut=torch.full_like(fire,6.))

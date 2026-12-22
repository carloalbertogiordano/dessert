import torch, math, sys, numpy as np
from PIL import Image
torch.set_num_threads(16); torch.set_grad_enabled(False)
V=lambda *a: torch.tensor(a,dtype=torch.float32)
def ell(p,c,r):
    q=p-V(*c); k0=(q/V(*r)).norm(dim=1); k1=(q/V(*r)**2).norm(dim=1); return k0*(k0-1)/k1.clamp_min(1e-6)
def cap(p,a,b,ra,rb=None):
    a,b=V(*a),V(*b); rb=ra if rb is None else rb; ab=b-a; t=(((p-a)@ab)/(ab@ab)).clamp(0,1); return (p-a-t[:,None]*ab).norm(dim=1)-(ra+(rb-ra)*t)
def su(a,b,k): h=(0.5+0.5*(b-a)/k).clamp(0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)        # a minus b
def rotz(p,c,a):
    q=p-V(*c); s,co=math.sin(a),math.cos(a); return torch.stack([q[:,0]*co+q[:,1]*s,-q[:,0]*s+q[:,1]*co,q[:,2]],1)
def step(x,a,b): t=((x-a)/(b-a)).clamp(0,1); return t*t*(3-2*t)
def noise(p,f):
    q=p*f; return (torch.sin(q[:,0]+1.7*torch.sin(q[:,1]*0.8+0.4))+torch.sin(q[:,1]*1.1+1.3*torch.sin(q[:,2]))+torch.sin(q[:,2]*0.9+1.5*torch.sin(q[:,0]*1.2)))/3
exec(open("shape.py").read())
def render(open_,yaw,S=1.0,box=(-330,430,0,350)):
    x0,x1,y0,y1=box; W,H=int((x1-x0)*S),int((y1-y0)*S)
    sx=x0+(torch.arange(W)+.5)/S; sy=y1-(torch.arange(H)+.5)/S; Y,X=torch.meshgrid(sy,sx,indexing="ij"); X,Y=X.reshape(-1),Y.reshape(-1)
    c,s=math.cos(yaw),math.sin(yaw)          # local x -> screen right, local z (snout) -> screen left and towards the viewer
    def loc(X,Y,D): return torch.stack([X*c+D*s,Y,-X*s+D*c],1)
    dirv=V(-s,0,-c)
    P=loc(X,Y,torch.full_like(X,520.)); t=torch.zeros_like(X); act=torch.arange(len(X)); hit=torch.zeros(len(X),dtype=torch.bool)
    for i in range(170):
        d=sdf(P[act]+t[act,None]*dirv,open_); h=d<0.25; hit[act[h]]=True; t[act]+=d*0.8*(~h); act=act[(~h)&(t[act]<1300)]
        if not len(act): break
    I=hit.nonzero()[:,0]; p=P[I]+t[I,None]*dirv
    def nor(p,e=1.0):
        E=torch.eye(3)*e; return torch.nn.functional.normalize(torch.stack([sdf(p+E[i],open_)-sdf(p-E[i],open_) for i in range(3)],1),dim=1)
    n=nor(p); m=mat(p,n,open_)
    Ls=V(-.42,.66,.62); Ls=Ls/Ls.norm(); L=torch.stack([Ls[0]*c+Ls[2]*s,Ls[1],-Ls[0]*s+Ls[2]*c])      # light from the upper left, a little to the front
    dif=(n@L).clamp(0,1); sh=torch.ones(len(p)); u=torch.full((len(p),),6.)
    for i in range(36): d=sdf(p+n*2+u[:,None]*L,open_); sh=torch.minimum(sh,(9*d/u).clamp(0,1)); u+=d.clamp(4,30)
    ao=torch.zeros(len(p))
    for j,h in enumerate((8,20,42)): ao+=(h-sdf(p+n*h,open_)).clamp(0)/h/3
    out=torch.zeros(len(X),6)
    out[I,0]=dif*sh; out[I,1]=((1-ao*0.95).clamp(0,1))*m["alb"]; out[I,2]=m["fire"]; out[I,3]=1; out[I,4]=(p[:,0]>m["cut"]).float(); out[I,5]=m["tooth"]
    return out.reshape(H,W,6).numpy()
def shade(o,sand=(198,124,62),dark=(74,38,36),sky=(170,110,100)):
    l=o[...,0:1]; a=o[...,1:2]; f=o[...,2:3]; sand,dark,sky=(np.array(v,float) for v in (sand,dark,sky))
    lit=np.clip(l*1.25,0,1)**.8; c=(dark*(1-lit)+(sand*1.12+18)*lit)*(0.35+0.65*a); too=np.array([240,222,190.])*(0.35+.65*lit)*(0.5+.5*a); c=c*(1-o[...,5:])+too*o[...,5:]
    fc=np.stack([np.interp(f[...,0],[0,.3,.6,1],v) for v in ([40,150,240,255],[8,20,80,215],[8,12,26,120])],-1); c=c*(1-np.clip(f*2.2,0,1))+fc*np.clip(f*2.2,0,1)
    return np.clip(c*o[...,3:4]+sky*(1-o[...,3:4]),0,255).astype(np.uint8)
Y0=math.radians(33); BOX=(-330,430,0,350); SUB=(-190,70,0,210)
def small(o,S):      # area average to 1 px per unit
    x=torch.from_numpy(o).permute(2,0,1)[None]; return torch.nn.functional.interpolate(x,size=(round(o.shape[0]/S),round(o.shape[1]/S)),mode="area")[0].permute(1,2,0).numpy()
if __name__=="__main__":
    S=float(sys.argv[1]); ops=[float(v) for v in sys.argv[2].split(",")]
    full=render(1.,Y0,S,BOX); out=[]
    for op in ops:
        o=full.copy()
        if op<1: q=render(op,Y0,S,SUB); x=int((SUB[0]-BOX[0])*S); y=full.shape[0]-q.shape[0]; o[y:,x:x+q.shape[1]]=q
        out.append(small(o,S))
    np.save("f.npy",np.stack(out).astype(np.float16)); g=np.concatenate([shade(out[i]) for i in (0,len(out)//2,-1)],1); Image.fromarray(g).save("t.png")

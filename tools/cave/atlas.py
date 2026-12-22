import numpy as np; from PIL import Image
f=np.load("f.npy").astype(np.float32); f=np.pad(f,((0,0),(0,350-f.shape[1]),(0,760-f.shape[2]),(0,0)),mode="edge"); n=len(f)-1; g=np.zeros((700+n*210,2280),np.float32)
for m in range(6): g[(m//3)*350:(m//3+1)*350,(m%3)*760:(m%3+1)*760]=f[n][...,m]
for i in range(n):
    for m in range(6): g[700+i*210:910+i*210,m*260:(m+1)*260]=f[i][140:350,140:400,m]
Image.fromarray((g.clip(0,1)*255).round().astype(np.uint8)).save("cave.png")

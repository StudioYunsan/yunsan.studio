import sys, subprocess, numpy as np, json
src=sys.argv[1]; FPS=30; SR=22050
pcm=subprocess.run(['ffmpeg','-v','error','-i',src,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(pcm,dtype=np.float32)
dur=len(x)/SR; n=int(round(dur*FPS)); hop=SR/FPS; N=2048
win=np.hanning(N); freqs=np.fft.rfftfreq(N,1/SR)
bands={'bass':(30,160),'mid':(160,2500),'high':(2500,10000)}
E={k:np.zeros(n) for k in bands}; prev=None; flux=np.zeros(n)
xp=np.concatenate([np.zeros(N//2),x,np.zeros(N)])
for i in range(n):
    s=int(i*hop); seg=xp[s:s+N]*win; sp=np.abs(np.fft.rfft(seg))
    for k,(a,b) in bands.items(): E[k][i]=np.sqrt(np.mean(sp[(freqs>=a)&(freqs<b)]**2))
    lb=np.log1p(sp[(freqs>=30)&(freqs<200)]*10)
    if prev is not None: flux[i]=np.sum(np.maximum(0,lb-prev))
    prev=lb
def norm(v,lo=5,hi=99):
    v=20*np.log10(v+1e-6); a,b=np.percentile(v,lo),np.percentile(v,hi); return np.clip((v-a)/(b-a+1e-9),0,1)
out={k:norm(E[k],10,99) for k in E}
# kicks: peak-pick flux above local mean
f=flux/ (np.percentile(flux,99)+1e-9); kick=np.zeros(n)
for i in range(2,n-2):
    loc=np.mean(f[max(0,i-15):i+15])
    if f[i]>=f[i-1] and f[i]>=f[i+1] and f[i]>loc*1.6 and f[i]>0.42 and not kick[max(0,i-6):i].any(): kick[i]=min(1,f[i])
# beat phase at 124 bpm
per=60/124*FPS; best=(0,0)
for ph in np.linspace(0,per,64,endpoint=False):
    idx=np.arange(ph,n,per).round().astype(int); idx=idx[idx<n]; sc=f[idx].sum()
    if sc>best[1]: best=(ph,sc)
per_s=60/124; b0=best[0]/FPS
for i in np.nonzero(kick)[0]:
    ph=((i/FPS-b0)/per_s)%1; d=min(ph,1-ph)*per_s
    kick[i]=min(1,kick[i]*(1.0 if d<0.07 else 0.5))
A='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
enc=lambda v:''.join(A[int(round(c*63))] for c in v)
res={'fps':FPS,'dur':round(dur,3),'beat0':round(best[0]/FPS,3),'bass':enc(out['bass']),'mid':enc(out['mid']),'high':enc(out['high']),'kick':enc(kick)}
print(json.dumps(res))
sys.stderr.write('frames %d kicks %d beat0 %.3f kicks/s %.2f\n'%(n,int((kick>0).sum()),best[0]/FPS,(kick>0).sum()/dur))

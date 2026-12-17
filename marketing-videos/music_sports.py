# Original score for the sports academy ad (procedural, royalty-free), mixed and ducked under the VO. 32 s.
import numpy as np, json, subprocess, wave
SR=48000; DUR=32.0; N=int(SR*DUR); rng=np.random.default_rng(11)
def note(m): return 440*2**((m-69)/12)
def place(b,s,t):
    i=int(t*SR); j=min(len(b),i+len(s))
    if 0<=i<len(b): b[i:j]+=s[:j-i]
def lp(x,c):
    a=np.exp(-2*np.pi*c/SR); y=np.empty_like(x); s=0.0
    for i in range(len(x)): s=(1-a)*x[i]+a*s; y[i]=s
    return y
def kick(g=0.5):
    n=int(0.35*SR); tt=np.arange(n)/SR; f=46+130*np.exp(-tt*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*8)*g
def hat(g=0.04):
    n=int(0.05*SR); x=rng.standard_normal(n); x=np.diff(np.concatenate([[0],x]))*np.exp(-np.arange(n)/SR*90); return x*g
def clap(g=0.12):
    n=int(0.2*SR); x=lp(rng.standard_normal(n),3500)*np.exp(-np.arange(n)/SR*18); return x*g
def pluck(m,g=0.08,d=0.6):
    n=int(d*SR); tt=np.arange(n)/SR; f=note(m); return (np.sin(2*np.pi*f*tt)+0.35*np.sin(4*np.pi*f*tt)+0.12*np.sin(6*np.pi*f*tt))*np.exp(-tt*6)*g
def pad(ch,d,g=0.012,bright=1.0):
    n=int(d*SR); tt=np.arange(n)/SR; x=np.zeros(n)
    for m in ch:
        for det in (-0.07,0.07): x+=np.sin(2*np.pi*note(m+det)*tt)+0.3*bright*np.sin(2*np.pi*note(m+12+det)*tt)
    e=np.minimum(1,tt/0.3)*np.minimum(1,(d-tt)/0.4); return x*e*g
def whoosh(d=0.25,g=0.12):
    n=int(d*SR); tt=np.arange(n)/SR; return lp(rng.standard_normal(n),2500)*np.sin(np.pi*tt/d)**2*g
def boom(g=0.8):
    n=int(2.2*SR); tt=np.arange(n)/SR; f=36+70*np.exp(-tt*7); return (np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*2)+lp(rng.standard_normal(n),2000)*np.exp(-tt*5)*0.2)*g
def bass(m,d,g=0.09):
    n=int(d*SR); tt=np.arange(n)/SR; f=note(m); x=np.sin(2*np.pi*f*tt)+0.4*np.sin(4*np.pi*f*tt); return x*np.minimum(1,tt/0.01)*np.exp(-tt*3)*g
L=np.zeros(N); R=np.zeros(N)
def both(s,t,pan=0.5): place(L,s*(1-pan)*2*0.5+s*0.5*(pan<0.5),t); place(R,s*pan*2*0.5+s*0.5*(pan>=0.5),t)
def st(s,t,d=0.008): place(L,s,t); place(R,s,t+d)
# --- 0-1.4 court flash: hit + whoosh per cut
for i in range(6): st(whoosh(0.2,0.1),i*0.23); st(kick(0.35),i*0.23); st(hat(0.06),i*0.23+0.115)
st(boom(0.9),1.38)
# --- 1.4-6.55 tension: clock ticks (8ths @120), heartbeat kicks, low drone
BPM=120; b=60/BPM
st(pad([45,52,57],5.3,0.010,0.4),1.4)
t=1.5
while t<6.5:
    st(hat(0.05 if int((t-1.5)/(b/2))%2==0 else 0.03),t); t+=b/2
t=1.5
while t<6.4:
    st(kick(0.32),t); st(kick(0.22),t+0.22); t+=b*2
# riser into "Here's how"
rd=1.2; n=int(rd*SR); tt=np.arange(n)/SR
rs=lp(rng.standard_normal(n),5000)*(tt/rd)**2*0.25+np.sin(2*np.pi*np.cumsum(220+1100*(tt/rd)**3)/SR)*(tt/rd)**2*0.04
st(rs,6.55-rd)
st(boom(0.7),6.55); st(pad([48,55,60,64,67],3.0,0.016,1.6),6.6)
for i,m in enumerate([72,76,79]): st(pluck(m,0.06,0.9),6.65+i*0.12)
# --- 9.45-23.7 driving section: four-on-the-floor, hats, claps, bass, rising stinger per step
steps=[9.45,12.3,14.35,16.5,18.8,21.4]
prog=[[45,52,57,60],[41,48,53,57],[48,55,60,64],[43,50,55,59]]
roots=[33,29,36,31]
bar=b*4; t0=9.45; i=0
while t0+i*bar<23.7:
    ts=t0+i*bar; ch=prog[i%4]
    st(pad(ch,bar+0.3,0.010,1.2),ts)
    for k in range(4):
        st(kick(0.42),ts+k*b); st(bass(roots[i%4],b*0.9),ts+k*b+b/2)
        if k%2==1: st(clap(0.12),ts+k*b)
        for h in range(2): st(hat(0.035 if h else 0.022),ts+k*b+h*b/2+b/4)
    i+=1
scale=[69,71,72,74,76,79]
for j,s in enumerate(steps):
    st(whoosh(0.22,0.08),s-0.22); st(pluck(scale[j]+12,0.08,0.8),s); st(pluck(scale[j]+19,0.04,0.8),s+0.004)
# --- 23.72 before: drop to sparse, filtered; 25.87 after: lift
st(boom(0.5),23.72); st(pad([45,48,52],2.2,0.012,0.3),23.75)
t=23.8
while t<25.8: st(hat(0.03),t); t+=b
st(whoosh(0.4,0.12),25.47); st(pad([48,55,60,64,67],1.8,0.018,1.6),25.87)
for k in range(3): st(kick(0.4),25.87+k*b)
for i,m in enumerate([72,76,79,84]): st(pluck(m,0.06,0.8),25.9+i*0.1)
# --- 27.45 CTA: resolve
st(boom(0.45),27.45); st(pad([48,52,55,59,62,67],4.6,0.018,1.8),27.45)
t=27.45
while t<31.2: st(kick(0.3),t); st(hat(0.03),t+b/2); t+=b
for i,m in enumerate([84,88,91]): st(pluck(m,0.05,1.2),29.62+i*0.12)
# reverb + fade
irn=int(1.3*SR); ir=rng.standard_normal(irn)*np.exp(-np.arange(irn)/SR*3.5); ir/=np.abs(ir).sum()/5
def conv(x): n=len(x)+irn-1; return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n)[:len(x)]
L=L+0.22*conv(L); R=R+0.22*conv(R)
f=np.ones(N); fs=int(1.0*SR); f[-fs:]=np.linspace(1,0,fs); L*=f; R*=f
# --- VO + ducking
subprocess.run(["ffmpeg","-y","-loglevel","error","-i","public/sports_vof.mp3","-ac","1","-ar",str(SR),"-f","f32le","svo.raw"],check=True)
vo=np.fromfile("svo.raw",dtype=np.float32).astype(float); OFF=1.45
vo=np.concatenate([np.zeros(int(OFF*SR)),vo]); vo=np.pad(vo,(0,max(0,N-len(vo))))[:N]
words=json.load(open("sports_words_final.json"))
duck=np.ones(N)
for w,s,e in words: duck[int((s-0.08)*SR):int((e+0.12)*SR)]=0.5
k=int(0.08*SR); duck=np.convolve(duck,np.ones(k)/k,mode="same")
mL=L*duck; mR=R*duck; pk=max(np.abs(mL).max(),np.abs(mR).max()); mL/=pk/0.5; mR/=pk/0.5
voN=vo/np.abs(vo).max()*0.85
oL=np.tanh((mL+voN)*1.1); oR=np.tanh((mR+voN)*1.1)
out=np.stack([oL,oR],1); out=(out/np.abs(out).max()*0.95*32767).astype(np.int16)
with wave.open("public/sports_mix.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print("ok")

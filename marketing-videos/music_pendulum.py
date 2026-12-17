# Original score for the pendulum ad: whoosh on each swing, soft kick on each landing, a rising pluck on each "Done",
# a warm pad underneath, and a resolving chord on "Book a demo". 15 s, 48 kHz stereo.
import numpy as np, wave
SR=48000; DUR=15.0; N=int(SR*DUR); rng=np.random.default_rng(3)
BEAT=1.2; SWING=0.42; NSTATES=10
def note(m): return 440*2**((m-69)/12)
def place(b,s,t):
    i=int(t*SR); j=min(len(b),i+len(s));
    if i<len(b): b[i:j]+=s[:j-i]
def lp(x,c):
    a=np.exp(-2*np.pi*c/SR); y=np.empty_like(x); s=0.0
    for i in range(len(x)): s=(1-a)*x[i]+a*s; y[i]=s
    return y
L=np.zeros(N); R=np.zeros(N)
# pad: Am7 -> Fmaj7 -> C -> G (2 states each), then Cmaj9 at the CTA
chords=[[57,60,64,67],[53,57,60,64],[48,55,60,64],[55,59,62,67]]
for c in range(4):
    n=int(2*BEAT*SR+0.6*SR); tt=np.arange(n)/SR; x=np.zeros(n)
    for m in chords[c]:
        for d in (-0.06,0.06): x+=np.sin(2*np.pi*note(m-12+d)*tt)+0.3*np.sin(2*np.pi*note(m+d)*tt)
    e=np.minimum(1,tt/0.5)*np.minimum(1,(n/SR-tt)/0.6); x=x*e*0.012
    place(L,x,c*2*BEAT); place(R,x,c*2*BEAT+0.01)
n=int(4.4*SR); tt=np.arange(n)/SR; x=np.zeros(n)
for m in [48,55,59,62,64,67]: x+=np.sin(2*np.pi*note(m)*tt)+0.25*np.sin(2*np.pi*note(m+12)*tt)
x*=np.minimum(1,tt/0.08)*np.exp(-tt*0.45)*0.02; place(L,x,9*BEAT); place(R,x,9*BEAT+0.012)
for k in range(1,NSTATES):
    land=k*BEAT
    # whoosh across the swing
    n=int(SWING*SR); tt=np.arange(n)/SR; w=lp(rng.standard_normal(n),900+2500*np.sin(np.pi*tt/SWING)) if False else rng.standard_normal(n)
    w=lp(w,1800)*np.sin(np.pi*tt/SWING)**2*0.09
    pan=0.3+0.4*(k%2)
    place(L,w*(1-pan),land-SWING); place(R,w*pan,land-SWING)
    # soft kick on landing
    n=int(0.35*SR); tt=np.arange(n)/SR; f=48+90*np.exp(-tt*30); kk=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*9)*0.32
    place(L,kk,land); place(R,kk,land)
    # tick (the dot landing)
    n=int(0.04*SR); tk=np.diff(np.concatenate([[0],rng.standard_normal(n)]))*np.exp(-np.arange(n)/SR*150)*0.05
    place(L,tk,land); place(R,tk,land)
    if k%2==1:  # "Done": a pluck that rises each time
        m=[72,74,76,79,84][k//2]; n=int(0.9*SR); tt=np.arange(n)/SR; f=note(m)
        pl=(np.sin(2*np.pi*f*tt)+0.35*np.sin(4*np.pi*f*tt)+0.12*np.sin(6*np.pi*f*tt))*np.exp(-tt*5)*0.07
        place(L,pl,land+0.01); place(R,pl,land+0.02)
# reverb
irn=int(1.4*SR); ir=rng.standard_normal(irn)*np.exp(-np.arange(irn)/SR*3.5); ir/=np.abs(ir).sum()/5
def conv(x): n=len(x)+irn-1; return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n)[:len(x)]
L=L+0.3*conv(L); R=R+0.3*conv(R)
f=np.ones(N); fs=int(0.8*SR); f[-fs:]=np.linspace(1,0,fs); L*=f; R*=f
st=np.stack([L,R],1); st=np.tanh(st/np.abs(st).max()*1.2); st=(st/np.abs(st).max()*0.92*32767).astype(np.int16)
with wave.open("public/pendulum.wav","wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print("ok")

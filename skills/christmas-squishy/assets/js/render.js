/* ======================== RENDER: soft mesh -> height field -> glossy slime, wax and film ======================== */
const GRID = 41, CELLS = 13, SIZE = .93, ASPECT = 1.05; // SIZE: body half-width in world units
const A_ = ASPECT.toFixed(3);
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+3.7)*.3+noise(p*4.3+9.1)*.15;}`;
const HEAD = "#version 300 es\nprecision highp float;precision highp int;\n";
const MESH_VS = `${HEAD}in vec2 aUv;in vec3 aPos;out vec2 uv;out float lift;uniform vec3 uView;
void main(){uv=aUv;lift=aPos.z;vec2 p=aPos.xy*uView.z+uView.xy;gl_Position=vec4(p.x,-p.y/${A_},0,1);}`;
const MESH_FS = `${HEAD}in vec2 uv;in float lift;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
uniform sampler2D uRgb,uH;uniform highp sampler2D uCell;uniform vec3 uGoo,uView;uniform vec4 uMix;uniform float uWax,uDip,uLayers,uMush,uTime;${NOISE}
void main(){
  vec2 hc=texture(uH,uv).rg;if(hc.g<.02)discard;
  vec4 clay=texture(uRgb,uv);vec3 skin=pow(clay.rgb,vec3(2.2));float top=smoothstep(.35,.65,clay.a);
  float wax=max(uWax,uDip*smoothstep(.18,.3,uv.y));
  // which wax flake is this, and how broken is it
  mat2 turn=mat2(.8,.6,-.6,.8);vec2 q=uv*${CELLS}.+(vec2(noise(turn*uv*10.),noise(turn*uv*10.+7.))-.5)*.4,rel=vec2(0);ivec2 b=ivec2(floor(q));
  float d1=9.,d2=9.,ws=0.,wz=0.;vec4 cell=vec4(0);
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 c=b+ivec2(i,j);if(min(c.x,c.y)<0||max(c.x,c.y)>=${CELLS})continue;
    vec4 s=texelFetch(uCell,c,0);vec2 r=vec2(c)+s.xy-q;float d=length(r),wt=exp(-d*d*2.6);ws+=wt;wz+=wt*s.z;if(d<d1){d2=d1;d1=d;cell=s;rel=r;}else d2=min(d2,d);}
  float dm=cell.z*(1.-top)*step(.1,wax),live=step(.001,dm),worked=wz/max(ws,.001)*(1.-top)*step(.1,wax); // worked: the same damage without steps between flakes
  vec2 q2=turn*uv*${CELLS}.*1.75+(vec2(noise(turn*uv*17.+3.),noise(turn*uv*17.+11.))-.5)*.35,b2=floor(q2);float e1=9.,e2=9.,id=0.;
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 c=b2+vec2(i,j);float k=hash(c+3.1),d=length(c+vec2(k,hash(c+8.7))-q2);if(d<e1){e2=e1;e1=d;id=k;}else e2=min(e2,d);}
  // thin flakes float apart on stretchy goo, then shrink to confetti kneaded into it
  float late=smoothstep(.3,1.,worked),gap=(live*.035+dm*dm*.46)*mix(.3+1.5*noise(uv*9.+4.),1.,late); // hairlines here, open splits there
  float bank=d2-d1,flake=smoothstep(gap-.03,gap+.05,bank);
  flake*=mix(1.,step(id,1.05-late*.55)*smoothstep(late*.44-.05,late*.44+.05,e2-e1),step(.01,late));
  float shell=mix(1.,flake*(1.-.9*smoothstep(.86,1.,worked)*step(.35,id)),live),goo=1.-shell;
  float brk=live*shell*smoothstep(gap+.17,gap+.03,bank)*(1.-late*.6); // the pale broken edge of a wax plate
  float swirl=fbm(turn*uv*6.+3.2*vec2(noise(turn*uv*4.+uMush),noise(turn*uv*4.+9.)));
  vec3 jam=uGoo*(.92+.16*swirl);jam=mix(jam,mix(uGoo,skin,.6),smoothstep(.52,.72,swirl)*(.2+.5*uMush)*late);
  vec3 col=mix(jam,mix(skin,mix(skin,vec3(1.),.55),brk*.8),shell);float gloss=mix(mix(.12,.34,wax),1.,goo); // dry satin wax over wet goo
  float h=hc.r*(1.+.03*uLayers*wax);
  h+=(fbm(uv*mat2(.8,.6,-.6,.8)*20.)-.5)*.007*(1.-top)+(noise(uv*170.)-.5)*.0022*(1.-goo); // skin of hand-poured wax, with pores
  h+=live*(shell*(.017+.006*uLayers+dot(rel,vec2(cos(cell.w*6.28),sin(cell.w*6.28)))*.034*dm*(1.-late))+goo*(.014*smoothstep(0.,.9,1.-abs(bank/max(gap,.01)-.45))-.012));
  // kneading: soft lobes with creases between them
  vec2 k=turn*uv*5.+2.4*vec2(noise(turn*uv*4.+1.),noise(turn*uv*4.+4.));float f1=abs(noise(k)*2.-1.),f2=abs(noise(k*1.9+5.)*2.-1.);
  h+=(1.-top)*uMush*late*(smoothstep(0.,.5,f1)*.12+smoothstep(0.,.45,f2)*.05-.09);
  // things stirred into the wax
  float coat=wax*mix(shell,.35,live*late);
  for(int i=0;i<3;i++){ // glitter: three sizes of tiny flat flakes, each catching the light in its own time
    float n=62.+float(i)*47.;vec2 g=turn*uv*n+float(i)*7.3,gi=floor(g),o=vec2(hash(gi+4.),hash(gi+6.))-.5;float gr=hash(gi+float(i)),a=gr*40.;
    vec2 q=abs(mat2(cos(a),-sin(a),sin(a),cos(a))*(fract(g)-.5-.55*o));float twk=pow(.5+.5*sin(uTime*1.4+gr*90.+uv.x*24.-uv.y*17.),5.);
    col=mix(col,mix(vec3(.95,.62,.16),vec3(1.7,1.5,1.05),twk),smoothstep(.27,.17,max(q.x,q.y*1.3))*step(.8,gr)*coat*uMix.x);
  }
  float pile=noise(uv*150.)*.6+noise(uv*vec2(260.,90.))*.4;h+=(pile-.4)*.03*coat*uMix.y;col=mix(col,col*(.72+.62*pile)+.05*pile,coat*uMix.y*.9);gloss*=1.-.93*coat*uMix.y;
  vec3 sheen=.5+.5*cos(6.28*(hc.r*1.3+uv.x*.8+vec3(0.,.33,.67)));col=mix(col,col*.86+.16+.13*sheen,coat*uMix.z*(1.-top)*(.35+.65*smoothstep(.1,.9,noise(turn*uv*5.+hc.r*2.))));
  float drift=smoothstep(.52,.66,fbm(uv*16.)+.12*(.5-uv.y));col=mix(col,vec3(.93,.96,1.),drift*coat*uMix.w);h+=drift*coat*uMix.w*(.014+.012*noise(uv*130.));gloss*=1.-.75*drift*coat*uMix.w;
  h=max(.004,h*(1.+lift))*uView.z;
  A=vec4(col,h);B=vec4(gloss*(1.-top*.25),hc.g,top,goo);
}`;
const VIEW_VS = `${HEAD}in vec2 aUv;out vec2 p;void main(){p=vec2(aUv.x*2.-1.,(1.-aUv.y*2.)*${A_});gl_Position=vec4(aUv*2.-1.,0,1);}`;
const VIEW_FS = `${HEAD}in vec2 p;out vec4 O;uniform sampler2D uA,uB;uniform float uTime,uBag,uGrip,uPot,uGlow,uSplash,uStir;uniform vec2 uPx;uniform vec3 uView,uBroth;uniform vec4 uMix;${NOISE}
vec2 at(vec2 w){return vec2(w.x*.5+.5,.5-w.y*.5/${A_});}
float H(vec2 w){return texture(uA,at(w)).a*texture(uB,at(w)).g;}
float ell(vec2 q,vec2 r){return (length(q/r)-1.)*min(r.x,r.y);}
float ridge(float n,float k){return pow(1.-abs(2.*n-1.),k);}
float film(vec2 q){float r=length(q),a=atan(q.y,q.x);vec2 w=q+.05*uGrip*vec2(sin(q.y*7.+uGrip*3.),cos(q.x*8.));
  return .6*ridge(noise(vec2(a*2.6+w.x,r*1.2+uGrip*.6)),5.)*smoothstep(.45,1.1,r)+.45*ridge(noise(w*mat2(.8,.6,-.6,.8)*vec2(1.1,3.1)+2.),6.)+.3*ridge(noise(w*mat2(.5,-.86,.86,.5)*vec2(1.3,3.6)+7.+uGrip*.3),7.);}
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
const vec3 L=normalize(vec3(-.42,-.6,.72));
// a round ornament, out of focus
void pal(inout vec3 c,vec2 q,vec2 r,vec3 col,float s){float d=ell(q,r);float m=smoothstep(s,-s,d);vec3 k=col*(1.15-.45*smoothstep(-r.y,r.y,q.y));k=mix(k,col*1.25+.1,smoothstep(-.09-s,-.02,d));c=mix(c,k,m);}
vec3 scene(vec2 q){
  float y=q.y/${A_}*.5+.5,w=fbm(q*3.);vec3 c=mix(vec3(.004,.13,.17),vec3(.05,.46,.33),smoothstep(0.,.72,y+.12*w));
  c=mix(c,vec3(.35,.80,.50),.38*exp(-dot(q-vec2(.1,-.1),q-vec2(.1,-.1))*1.5));
  for(int i=0;i<7;i++){float f=float(i),k=hash(vec2(f,2.3)),d=length(q-vec2(-1.+f*.34,-.86+.12*sin(f*2.2)+.03*sin(uTime*.4+f)));vec3 h=i%3==0?vec3(1.,.2,.16):i%3==1?vec3(1.,.7,.25):vec3(1.,.9,.7);float r=.035+.03*k;c+=h*(.75+.25*sin(uTime*(.5+k)+f*2.))*(smoothstep(r,r-.02,d)*.42+exp(-d*d*30.)*.16);}
  for(int i=0;i<5;i++){float f=float(i),x=-1.05+f*.52;vec2 t=(q-vec2(x,.30+.12*sin(f*3.)))/vec2(.27,.62);float d=max(abs(t.x)-(.5+.5*t.y)*.9,abs(t.y)-1.);c=mix(c,vec3(.01,.20,.16),smoothstep(.12,-.12,d)*.7);}
  float hill=.60-.10*sin(q.x*2.2+.6)-.05*sin(q.x*5.),snow=smoothstep(-.03,.03,q.y-hill);c=mix(c,mix(vec3(.86,.93,.95),vec3(.42,.66,.72),smoothstep(hill,1.1,q.y)),snow);
  pal(c,q-vec2(-1.02,.86),vec2(.36,.34),vec3(.72,.03,.07),.035);pal(c,q-vec2(1.04,.95),vec2(.42,.36),vec3(.82,.86,.84),.045);pal(c,q-vec2(.93,.45),vec2(.15,.14),vec3(.86,.42,.05),.03);
  for(int i=0;i<16;i++){float f=float(i),k=hash(vec2(f,7.7)),s=.02+.05*k;vec2 o=vec2(fract(k*7.3+.03*sin(uTime*.3+f))*2.2-1.1,mod(f*.37+uTime*s*(1.+uGlow*2.),2.3)-1.15);c=mix(c,vec3(1.),smoothstep(.012+.014*k,.002,length(q-o))*(.35+.4*k));}
  return c*(.94+.12*w);
}
vec3 clay(vec2 q,vec4 A,vec4 B,float jig){
  float cov=B.g,h=A.a*cov,z=max(.3,uView.z);vec2 e=uPx*1.2,w=uPx*7.;
  vec2 gs=vec2(H(q+vec2(e.x,0))-H(q-vec2(e.x,0)),H(q+vec2(0,e.y))-H(q-vec2(0,e.y)))/(2.*e),gw=vec2(H(q+vec2(w.x,0))-H(q-vec2(w.x,0)),H(q+vec2(0,w.y))-H(q-vec2(0,w.y)))/(2.*w);
  vec3 n=normalize(vec3(-clamp(mix(gs,gw,.5),-3.,3.),1.)),N=normalize(vec3(-clamp(mix(gs,gw,.85),-3.,3.),1.));
  float occ=0.;for(int i=1;i<=14;i++){float t=(float(i)-1.+jig)*.034;occ=max(occ,(H(q+L.xy*t)-h-t*L.z*.95)/(.05+t*.5));}
  float sh=1.-clamp(occ,0.,1.)*.62,ao=0.;for(int i=0;i<8;i++){float a=float(i)*.785+jig;ao+=max(0.,H(q+vec2(cos(a),sin(a))*.1)-h-.02);}ao=1./(1.+ao*.75);
  float g=B.r,df=dot(n,L),wrap=clamp((df+.45)/1.45,0.,1.),rel=(q.y-uView.y)/z;
  vec3 a=A.rgb,c=a*(vec3(1.28,1.2,1.08)*mix(.35,1.,wrap)*sh+vec3(.24,.28,.33)*ao);
  c=mix(c,a*a*1.05+a*.12,.34*smoothstep(-.1,.85,rel));                                   // deeper colour low in the body
  c+=a*vec3(.9,.45,.4)*pow(1.-abs(df-.15),3.)*.28*ao;                                     // light bleeding through
  float rim=smoothstep(.3,.09,h/z)*smoothstep(.0,.05,cov);c=mix(c,mix(a,vec3(1.),.3)*1.12*(.55+.45*ao),rim*.16); // a trace of light in the thin edge
  float hot=dot(N,normalize(L+vec3(0,0,1.))),spot=smoothstep(.984,.991,hot),halo=smoothstep(.955,.967,hot);
  c+=(mix(a,vec3(1.),.35)*.16*halo+vec3(1.)*spot*.34)*g*g*sh;
  float nh=max(0.,dot(n,normalize(L+vec3(0,0,1))));c+=vec3(1.,.97,.92)*(pow(nh,190.)*.5*g*g+pow(nh,14.)*.13*(1.-g)+pow(nh,30.)*.09*g)*sh;
  vec3 R=2.*n.z*n-vec3(0,0,1);c+=g*vec3(.9,1.,.97)*.07*smoothstep(.16,.05,abs(R.x-.62-R.y*.25))*smoothstep(.55,.25,abs(R.y-.1))*ao;
  return c;
}
void main(){
  float jig=hash(p*913.)*.5+.5;vec4 A=texture(uA,at(p)),B=texture(uB,at(p));
  float cov=smoothstep(.02,.6,B.g),drop=0.;for(int i=1;i<=9;i++){float t=(float(i)-1.+jig)*.05;drop=max(drop,(H(p+L.xy*t)-t*L.z)/(.08+t));}
  vec3 bg=scene(p);bg*=1.-.55*clamp(drop,0.,1.)*(1.-uPot*.8);
  float py=.46+(1.-uPot)*1.5,ry=.135,rx=.70;vec2 s=p-vec2(0,py);float inPot=0.;
  if(uPot>.002){
    // string, pot, molten wax: the body hangs between the back and the front of the pot
    float str=smoothstep(.009,.004,abs(p.x-uView.x))*step(p.y,uView.y-.42*uView.z);bg=mix(bg,vec3(.93,.84,.66)*(.7+.3*sin(p.y*160.+p.x*90.)),str*uPot);
    float side=1.-.10*smoothstep(0.,.7,s.y),wall=max(abs(p.x)-rx*1.06*side,-s.y);float arc=1.06*rx*side;
    float hd=abs(ell(p-vec2(sign(p.x)*rx*1.1,py+.2),vec2(.13,.1)))-.028;bg=mix(bg,mix(vec3(.50,.02,.05),vec3(.95,.3,.3),smoothstep(.0,-.028,hd)*.5),smoothstep(.006,-.006,hd));
    float back=ell(s,vec2(rx*1.06,ry*1.16)),pool=ell(s,vec2(rx,ry));
    bg=mix(bg,mix(vec3(.98,.9,.78),vec3(.72,.55,.42),smoothstep(-.1,.1,s.y)),smoothstep(.005,-.005,back));
    float rp=length(s*vec2(1.,3.6)-vec2(uView.x,0)),wave=sin(rp*34.-uTime*7.)*exp(-rp*2.6)*uSplash;
    vec3 br=uBroth*(.95+.28*fbm(s*vec2(5.,16.)+vec2(uTime*.15+uStir,uTime*.1)))+uBroth*.12;br=mix(br,br*1.3+.10,smoothstep(.55,.75,noise(s*vec2(3.,14.)+uStir)));br+=wave*.12;
    for(int i=0;i<6;i++){float f=float(i),t=fract(uTime*.22+hash(vec2(f,3.))),r=.028*t;vec2 o=vec2((hash(vec2(f,5.+floor(uTime*.22+hash(vec2(f,3.)))))-.5)*1.05,(hash(vec2(f,9.))-.5)*.13);float d=length((s-o)*vec2(1.,2.));br+=.35*smoothstep(.006,0.,abs(d-r))*(1.-t);}
    vec2 gg=s*vec2(60.,150.)+vec2(uTime*.5+uStir*4.,0);float gh=hash(floor(gg));br=mix(br,vec3(1.6,1.35,.8)*(.75+.25*sin(uTime*3.+gh*40.)),step(.90,gh)*smoothstep(.45,.2,length(fract(gg)-.5))*uMix.x);
    br=mix(br,br*.8+.25*(.5+.5*cos(6.28*(s.x*1.6+s.y*3.+vec3(0,.33,.67)))),uMix.z*.7);br=mix(br,vec3(.95,.97,1.),smoothstep(.55,.62,noise(s*vec2(34.,90.)))*uMix.w*.8);br=mix(br,br*(.8+.5*noise(s*vec2(90.,220.))),uMix.y);
    br+=vec3(1.)*.5*smoothstep(.008,-.004,ell(s+vec2(.38,.045),vec2(.15,.016)));
    bg=mix(bg,br,smoothstep(.004,-.004,pool));inPot=smoothstep(.004,-.004,pool);
    cov*=1.-step(py+.004+.012*sin(p.x*26.+uTime*5.)*uSplash,p.y)*step(abs(p.x),rx);
    bg+=uBroth*.5*smoothstep(.06,.0,abs(length((p-vec2(uView.x,py))/vec2(.46*uView.z/.6,.10))-1.))*uSplash*inPot;
  }
  vec3 col=mix(bg,clay(p,A,B,jig),cov);
  if(uPot>.002){
    float side=1.-.10*smoothstep(0.,.7,s.y),front=step(0.,ell(s,vec2(rx*1.06,ry*1.16)))*step(0.,s.y)*smoothstep(.006,-.006,abs(p.x)-rx*1.06*side),x=p.x/(rx*1.06);
    vec3 en=mix(vec3(.62,.025,.06),vec3(.22,.0,.025),smoothstep(-.2,1.,x*.8+s.y*.6));en=mix(en,vec3(1.,.42,.42),.5*smoothstep(.09,.02,abs(x+.70)));en=mix(en,vec3(1.),smoothstep(.01,-.01,ell(p-vec2(-.52,py+.25),vec2(.032,.06))));
    float lip=ell(s,vec2(rx*1.06,ry*1.16));en=mix(en,vec3(1.,.93,.82),smoothstep(.05,.042,lip));
    float drip=.055+.12*pow(noise(vec2(p.x*7.,3.)),2.)*(.5+.5*noise(vec2(p.x*3.,8.)))*2.;en=mix(en,uBroth*1.05+.05,smoothstep(.008,-.004,lip-drip)*smoothstep(.62,.68,noise(vec2(p.x*3.4,1.))+.12));
    col=mix(col,en,front);
  }
  if(uBag>.001){
    vec2 q=p-vec2(0,(1.-uBag)*-2.3);float d=box(q,vec2(.95,1.02),.04);
    if(d<0.){vec2 k=vec2(.006,0);float f0=film(q);vec2 fg=vec2(film(q+k.xy)-f0,film(q+k.yx)-f0)/.006;
      vec3 fn=normalize(vec3(-fg*.22,1.));float s1=pow(max(0.,dot(fn,normalize(vec3(-.42,-.5,.95)))),46.),s2=pow(max(0.,dot(fn,normalize(vec3(.5,.35,.9)))),40.);
      col=col*.97+.012+vec3(1.,.98,.94)*((s1*.3+s2*.12)*(.3+.7*f0)+f0*f0*.09);
      float seal=smoothstep(-.056,-.052,d);col+=seal*(.05+.03*noise(q*90.));col+=.12*smoothstep(.005,.001,abs(d+.054))+.35*smoothstep(.007,.001,abs(d+.004));
    }else col*=1.-.3*exp(-d*22.);
  }
  col+=vec3(1.,.72,.38)*uGlow*.13*exp(-dot(p,p)*1.1);
  col=col/(1.+col*.16);col=pow(max(col,0.),vec3(1./2.2));O=vec4(col+(hash(p*731.)-.5)*.014,1.);
}`;

function makeRenderer() {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const UNIT = { uRgb: 0, uH: 1, uCell: 2, uA: 3, uB: 4 };
  const program = (vs, fs) => {
    const p = gl.createProgram(), loc = {};
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); }
    gl.bindAttribLocation(p, 0, "aUv"); gl.bindAttribLocation(p, 1, "aPos"); gl.linkProgram(p);
    return (set) => { gl.useProgram(p); for (const [k, v] of Object.entries({ ...set, ...UNIT })) { loc[k] ??= gl.getUniformLocation(p, k); if (k in UNIT) gl.uniform1i(loc[k], v); else if (Array.isArray(v)) gl[`uniform${v.length}fv`](loc[k], v); else gl.uniform1f(loc[k], v); } };
  };
  const texture = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of ["MIN_FILTER", "MAG_FILTER"]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], filter); for (const k of ["WRAP_S", "WRAP_T"]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl.CLAMP_TO_EDGE); return t; };
  const tex = [gl.LINEAR, gl.LINEAR, gl.NEAREST, gl.LINEAR, gl.LINEAR].map((f, i) => texture(i, f));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const put = (unit, inner, w, h, fmt, type, data) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); };
  const mesh = program(MESH_VS, MESH_FS), view = program(VIEW_VS, VIEW_FS);
  const buffer = (target, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); return b; };
  const uv = new Float32Array(GRID * GRID * 2), index = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const i = y * GRID + x; uv.set([x / (GRID - 1), y / (GRID - 1)], i * 2); if (x < GRID - 1 && y < GRID - 1) index.push(i, i + 1, i + GRID, i + 1, i + GRID + 1, i + GRID); }
  const meshVao = gl.createVertexArray(); gl.bindVertexArray(meshVao);
  buffer(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const posBuffer = buffer(gl.ARRAY_BUFFER, GRID * GRID * 12, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao);
  buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fbo = gl.createFramebuffer(), heights = new Float32Array(N * N * 2); let W = 0, Ht = 0;
  const resize = () => {
    const w = Math.min(1040, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))) || 2, h = Math.round(w * ASPECT);
    if (w === W) return; W = canvas.width = w; Ht = canvas.height = h;
    put(3, gl.RGBA16F, w, h, gl.RGBA, gl.HALF_FLOAT, null); put(4, gl.RGBA8, w, h, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); [3, 4].forEach((u, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, tex[u], 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  };
  const bindTargets = (on) => { for (const u of [3, 4]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, on ? tex[u] : null); } };
  return {
    maps(m) { for (let i = 0; i < N * N; i++) { heights[i * 2] = m.h[i]; heights[i * 2 + 1] = m.cover[i]; } put(0, gl.RGBA8, N, N, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.rgbt.buffer)); put(1, gl.RG16F, N, N, gl.RG, gl.FLOAT, heights); },
    cells(a) { put(2, gl.RGBA32F, CELLS, CELLS, gl.RGBA, gl.FLOAT, a); },
    /** body and room: plain objects of uniform values */
    draw(pos, body, room) {
      resize(); gl.viewport(0, 0, W, Ht); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); bindTargets(false); // never read a texture while drawing into it
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindVertexArray(meshVao); gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      mesh(body); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); bindTargets(true); gl.bindVertexArray(quadVao);
      view({ ...room, uPx: [2 / W, 2 * ASPECT / Ht] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

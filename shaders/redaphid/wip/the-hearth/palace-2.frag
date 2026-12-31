// @fullscreen: true
// @mobile: true
// @name: hearth palace 2
// @tags: hearth, mosaic, palace, fire
uniform vec4 h_view;   // hearth-mosaic: centre x, centre y, width, height of what this phone shows
uniform vec2 h_scene;  // hearth-mosaic: half width of the whole picture, 1 when this phone is one tile
uniform float h_heat, h_tension, h_swell, h_beat, h_air; // hearth-ears
uniform float hp_clock; // hearth-palace

// ---- shared by every palace-N.frag: tile, music, fire, dancer, arch, girih ----
#define TAU 6.2831853
// Always 0, but the compiler cannot know: it keeps loops as loops, and the page starts several times faster.
#define ZERO min(0,int(iTime))
float gHit, gSpark, gSlow, gSwell, gPx;
float gTense; // 0..1 while a build holds the bass back
float gFlame; // height of a fire: drawn down by the build, thrown up by the drop

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=ZERO;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float fill(float d){ return smoothstep(gPx,-gPx,d); }
float line(float d,float w){ return smoothstep(gPx,-gPx,abs(d)-w); }

vec3 fireRamp(float t){
  t=clamp(t,0.,1.);
  vec3 c=mix(vec3(0),vec3(.36,.045,.008),smoothstep(0.,.25,t));
  c=mix(c,vec3(.95,.33,.05),smoothstep(.2,.5,t));
  c=mix(c,vec3(1.,.70,.22),smoothstep(.45,.75,t));
  return mix(c,vec3(1.,.90,.62),smoothstep(.75,1.,t));
}

// Light snow, three depths. Near flakes are larger and fall faster.
float snow(vec2 p,float T){
  float s=0.;
  for(int i=ZERO;i<3;i++){
    float k=float(i),z=9.-2.6*k;
    vec2 u=vec2(p.x*z+.45*sin(T*.23+p.y*2.+k*2.)+k*3.7,p.y*z+T*(.42+.10*k)); vec2 c=floor(u); float h=hash(c+k*19.);
    vec2 at=vec2(.2+.6*fract(h*37.),.2+.6*fract(h*91.));
    s+=smoothstep(.055+.035*fract(h*53.),.01,length(fract(u)-at))*step(.42,h)*(.45+.25*k);
  }
  return s;
}

float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }

// A dancer in a long full skirt. Feet at y=0, top of the head near y=.95. x = distance to the body, y = distance to the skirt.
vec2 dancer(vec2 q,float ph){
  float s=sin(ph);
  vec2 hip=vec2(.055*s,.50),waist=vec2(.02*s,.62),chest=vec2(-.03*s,.72),neck=vec2(-.03*s,.80),head=vec2(-.015*s+.025*cos(ph*.5),.895);
  float d=seg(q,hip,waist,.066,.040);
  d=smin(d,seg(q,waist,chest,.040,.058),.03);
  d=smin(d,seg(q,chest,neck,.045,.020),.03);
  d=smin(d,length((q-head)*vec2(1.12,.92))-.047,.012);
  vec2 back=vec2(-.10*cos(ph-.9),-.17);
  d=smin(d,seg(q,head+vec2(0,.012),head+back,.040,.008),.02);
  for(int i=ZERO;i<2;i++){
    float m=i==0?1.:-1.;
    float A=.22+.50*sin(ph*.5+(i==0?0.:2.3)),B=A+.62+.40*sin(ph*.5+(i==0?.9:3.2));
    vec2 sh=chest+vec2(.052*m,.040),el=sh+.16*vec2(m*cos(A),sin(A)),ha=el+.17*vec2(m*cos(B),sin(B));
    d=smin(d,seg(q,sh,el,.023,.016),.016);
    d=smin(d,seg(q,el,ha,.016,.006),.010);
  }
  float t=clamp((.53-q.y)/.50,0.,1.);
  float cx=mix(hip.x,.10*sin(ph-1.1),t*t);
  float w=.066+.22*pow(t,1.35)+.018*t*sin(q.y*14.+ph*2.);
  float k=max((abs(q.x-cx)-w)*.80,max(q.y-.53,.022+.014*sin((q.x-cx)*26.+ph*1.5)-q.y));
  return vec2(d,k);
}
float whole(vec2 d){ return smin(d.x,d.y,.02); }

// Pointed arch: half width w, straight sides up to y=h, apex at h+1.55*w.
float arch(vec2 p,float w,float h){ p.x=abs(p.x); float c=.7*w; return p.y<h?p.x-w:length(vec2(p.x+c,p.y-h))-(w+c); }

// Twelve-fold girih (polygons in contact on the 3.12.12 tiling). th = contact angle.
// x: distance to the strap line, y: >0 inside a star, z: 1 in the big polygon, w: distance from the star centre.
vec4 girih(vec2 p,float th,float off){
  const vec2 S=vec2(1.,1.7320508);
  vec2 a=mod(p,S)-S*.5,b=mod(p-S*.5,S)-S*.5;
  vec2 g=dot(a,a)<dot(b,b)?a:b;
  float r0=length(g),n=12.,r=.5,big=1.;
  float an=atan(g.y,g.x),sec=TAU/12.;
  float af=abs(mod(an+sec*.5,sec)-sec*.5);
  vec2 f=r0*vec2(cos(af),sin(af));
  if(f.x>.5){
    big=0.; r=.0773503;
    float ta=floor(an/(TAU/6.))*(TAU/6.)+TAU/12.;
    vec2 o=g-.5773503*vec2(cos(ta),sin(ta));
    float a3=atan(o.y,o.x)-ta-3.14159265; sec=TAU/3.;
    a3=abs(mod(a3+sec*.5,sec)-sec*.5);
    r0=length(o); f=r0*vec2(cos(a3),sin(a3));
  }
  float ct=cos(th),st=sin(th);
  float e=(f.x-r)*ct;
  float l1=e+(f.y-off)*st,l2=e+(f.y+off)*st;
  return vec4(min(abs(l1),abs(l2)),-l1,big,r0);
}

vec3 picture(vec2 p,float T);

void mainImage(out vec4 fragColor,in vec2 fragCoord){
  bool alone=h_scene.y<.5;
  vec2 view=h_view.w>0.?h_view.zw:vec2(.9,2.),px=view/iResolution.xy;
  float unit=alone?max(px.x,px.y):min(px.x,px.y);
  // On a wall the mic only drives detail inside a phone: it fades to nothing at the edge, so tiles always join.
  vec2 e=min(fragCoord,iResolution.xy-fragCoord)/iResolution.x;
  float inside=alone?1.:smoothstep(0.,.22,min(e.x,e.y));
  gHit=h_beat*inside; gSpark=h_air*inside; gSwell=alone?h_swell:0.; gTense=alone?h_tension:0.;
  gSlow=alone?h_heat*(1.-.55*gTense):.45; gFlame=1.-.42*gTense+.22*gSwell;
  gPx=.7*unit;
  vec3 c=picture(h_view.xy+(fragCoord-.5*iResolution.xy)*unit,h_view.w>0.?hp_clock:iTime);
  c=1.-exp(-c*1.55);
  c+=(hash(fragCoord+fract(iTime))-.5)/255.;
  fragColor=vec4(clamp(c,0.,.97),1.);
}

// The Hearth, palace 2: a wall of arches at night, a lamp and a figure in each, and the great fire in the middle.
#define CW .300
#define CH .400
uniform float hp_dim, hp_front; // hearth-palace: how dark the build got, how far the returning light has come
// 1 when lit. r is the order of going out, d the distance the returning light has to travel.
float stillLit(float r,float d){ return 1.-smoothstep(r*.72,r*.72+.13,hp_dim)*(1.-smoothstep(d,d+.45,hp_front)); }

vec3 costume(float k){ return k<.25?vec3(.02,.30,.34):k<.5?vec3(.05,.10,.42):k<.75?vec3(.62,.16,.035):vec3(.66,.42,.10); }

// A lit figure in a long dress; light comes from L (unit vector).
vec4 figure(vec2 q,float ph,vec3 cloth,vec2 L){
  vec2 d=vec2(1.); float side=0.;
  for(int i=ZERO;i<2;i++){ vec2 e=dancer(q+(i==0?L*.030:vec2(0)),ph); if(i==0) side=whole(e); else d=e; }
  float w=whole(d);
  if(w>.03) return vec4(0);
  float px=gPx*4.5, a=smoothstep(px,-px,w);
  float rim=smoothstep(-.012,.030,side);
  float t=clamp((.53-q.y)/.5,0.,1.);
  float fold=.5+.5*sin((q.x-.10*sin(ph-1.1)*t*t)/(.07+.20*t)*13.+2.*sin(ph));
  bool skirt=d.y<d.x;
  vec3 c=skirt?cloth*(.35+.55*fold):mix(mix(cloth*.8,vec3(.42,.20,.09),smoothstep(.050,.075,abs(q.x))*smoothstep(.58,.62,q.y)),vec3(.05,.022,.012),smoothstep(.775,.825,q.y)*smoothstep(.17,.10,abs(q.x)));
  if(skirt) c=mix(c,vec3(1.,.66,.22),.75*smoothstep(.012,.0,abs(q.y-.055-.014*sin(q.x*26.+ph*1.5))-.006));
  c+=vec3(1.,.60,.22)*rim*.75;
  return vec4(c,a);
}

vec3 niche(vec2 p,float T,float wave){
  float row=floor(p.y/CH), odd=mod(row,2.);
  float cx=floor(p.x/CW+.5*odd+.5); vec2 id=vec2(cx,row);
  vec2 q=vec2(p.x-(cx-.5*odd)*CW,p.y-(row+.5)*CH);
  float r1=hash(id+3.1),r2=hash(id+8.7);
  // In a build the lamps go out one by one; on the drop the light runs back outward from the fire
  float away=max(0.,length(vec2((cx-.5*odd)*CW,(row+.5)*CH+.2))-.25);
  float on=stillLit(hash(id+5.3),away), crest=smoothstep(0.,.3,hp_front)*exp(-pow((hp_front-away-.45)/.40,2.));
  float lamp=(.62+.55*wave+.10*sin(T*(.9+r1)+r2*40.)+.35*gHit+.2*gSlow)*mix(.07,1.,on)+.75*crest;
  float A=arch(q-vec2(0.,-.005),.096,.0);
  float ins=max(A,-.158-q.y);

  // Wall: lapis and teal girih with gold straps, washed by moonlight from above and fire from below
  float fire=1./(1.+5.*dot(p,p));
  vec4 g=girih(p*15.+vec2(.5,.866),radians(66.+10.*wave),.05);
  vec3 wall=mix(vec3(.012,.040,.120),vec3(.012,.120,.135),smoothstep(-.02,.02,g.y));
  wall=mix(wall,vec3(.34,.10,.02),g.z*smoothstep(.19,.17,g.w));
  wall=mix(wall,vec3(.85,.52,.17)*.75,smoothstep(gPx*15.+.02,.02,g.x));
  wall*=(.38+.25*wave)*(.45+.55*on)+1.1*fire+.35*crest;
  wall+=vec3(.02,.05,.09)*smoothstep(-.6,1.,p.y);
  vec3 stone=vec3(.17,.105,.060)*(.45+1.5*fire+.3*wave)+vec3(.015,.035,.06);
  float panel=max(abs(q.x)-.137,abs(q.y-.004)-.176);
  vec3 col=mix(stone,wall,fill(panel));
  col=mix(col,vec3(.95,.60,.20)*(.25+.8*fire+.35*wave),line(panel-.004,.0022));
  // Frieze between the floors: a running row of small arches
  vec2 z=vec2(mod(p.x,.030)-.015,abs(q.y)-.188);
  col=mix(col,vec3(.03,.10,.13)+vec3(.35,.16,.04)*wave,fill(max(arch(z,.009,-.001),-z.y-.008)));

  // Inside the arch
  float depth=clamp(-A/.09,0.,1.);
  vec2 lp=q-vec2(0.,.072); float ld=length(lp);
  vec3 in0=mix(vec3(.020,.022,.060),vec3(.62,.23,.045)*lamp,exp(-ld*9.5))+vec3(.12,.040,.010)*lamp;
  float lat=0.;
  if(r1>.80){ vec2 k=abs(fract(mat2(.7071,.7071,-.7071,.7071)*q*42.)-.5); lat=smoothstep(.10,.16,min(k.x,k.y)); in0=mix(in0*1.1,vec3(.030,.018,.012),1.-lat); }
  in0*=.45+.55*smoothstep(0.,.35,depth);
  // steps of the reveal, so that the arch reads as deep
  in0=mix(in0,vec3(.42,.21,.075)*(.35+.65*lamp),line(A+.012,.0035)*.8);
  in0=mix(in0,vec3(.10,.045,.02),line(A+.019,.0025)*.8);
  if(r1<=.80){
    vec4 f=figure((q-vec2(.012*sin(T*.5+r2*9.),-.156))/.205,T*(.95+.25*r2)+r1*31.+p.x*0.,costume(r2),normalize(vec2(.05-q.x*3.,1.)));
    in0=mix(in0,f.rgb*(.35+.9*lamp),f.a);
    in0+=vec3(1.,.5,.14)*.10*smoothstep(.05,0.,abs(q.y+.158))*lamp;
  }
  float chain=max(abs(q.x)-.0009,abs(q.y-.115)-.035);
  in0=mix(in0,vec3(.35,.2,.08),fill(chain));
  float body=length(lp*vec2(1.25,1.))-.0125;
  in0=mix(in0,mix(vec3(.12,.07,.04),vec3(1.,.80,.42)*(.9+.4*lamp),on),fill(body));
  in0+=vec3(1.,.52,.14)*.55*lamp*exp(-ld*42.);
  col=mix(col,in0,fill(ins));
  col=mix(col,vec3(1.,.66,.24)*(.35+.65*lamp),line(max(A,-.166-q.y)-.004,.0032));
  col=mix(col,vec3(.26,.14,.06)*(.6+.8*lamp),fill(max(abs(q.x)-.115,abs(q.y+.164)-.007)));
  return col;
}

float hearthFire(vec2 q,float T){
  float h=.47+.05*sin(T*.8)+.03*sin(T*1.7+1.)+.07*gSwell, y=clamp(q.y/h,0.,1.3);
  float x=q.x+.045*(vnoise(vec2(q.x*4.+3.,q.y*4.-T*1.3))-.5)*(.4+2.*y);
  float n=fbm(vec2(x*15.,q.y*5.5-T*2.1)),m=vnoise(vec2(x*44.,q.y*10.-T*3.6));
  float tongues=.5+.5*sin(x*46.+2.2*sin(T*.7+q.y*6.)+T*.35);
  float w=.150*(1.-.55*y)*(1.+.12*sin(q.y*20.-T*2.4));
  float t=1.02-pow(abs(x)/w,2.2)*.75-y*(.62+.55*tongues)+(n-.47)*(1.0+1.3*y)+(m-.5)*.22;
  return clamp(t,0.,1.)*.88*smoothstep(-.01,.02,q.y)*smoothstep(1.28,.95,q.y/h);
}

vec3 picture(vec2 p,float T){
  float r=length(p-vec2(0.,-.1));
  float wave=.5+.5*sin(r*6.5-T*.85); wave*=wave;
  vec2 h=p-vec2(0.,-.02);
  float G=arch(h,.235,.02), gate=max(G,-.42-h.y);
  if(gate>.062) return niche(p,T,wave);

  float glow=.8+.2*sin(T*.7)+.3*gSlow+.5*gSwell;
  vec3 col;
  if(gate>0.){
    // Portal: gold, lapis and gold bands around the hearth
    col=vec3(.012,.050,.135);
    vec4 g=girih(p*26.+vec2(.5,.866),radians(70.),.06);
    col=mix(col,vec3(.02,.20,.21),smoothstep(-.02,.02,g.y));
    col=mix(col,vec3(1.,.62,.2)*.75,smoothstep(gPx*26.+.03,.03,g.x))*(.7+.6*glow*exp(-gate*12.));
    col=mix(col,vec3(1.,.66,.24)*(.6+.35*glow),max(line(gate-.007,.0065),line(gate-.055,.006)));
    col=mix(col,vec3(.10,.04,.015),line(gate-.0155,.0018));
  } else {
    // A vault that steps back behind the fire
    float z=clamp(-G/.235,0.,1.);
    float rib=.5+.5*cos(-G*170.);
    col=mix(vec3(.40,.15,.035),vec3(.10,.026,.010),z)*(.55+.45*rib)*glow;
    vec2 a=h-vec2(0.,.02); float an=atan(a.x,a.y+.10);
    col*=1.-.25*smoothstep(.3,-.3,cos(an*22.))*smoothstep(0.,.10,a.y);
    col+=vec3(.75,.26,.05)*glow*exp(-dot(h+vec2(0.,.22),h+vec2(0.,.22))*16.);
    vec2 f=h-vec2(0.,-.335);
    float heat=hearthFire(f/vec2(1.,gFlame),T);
    vec3 fc=fireRamp(heat*(1.+.12*gHit));
    col=mix(col,fc*1.15,smoothstep(.05,.45,heat))+fc*.2;
    // Two figures in front of the fire, dark against it
    for(int i=ZERO;i<2;i++){
      float m=i==0?-1.:1.;
      vec4 d=figure((h-vec2(m*(.142+.010*sin(T*.45)),-.405))/.30,T*1.05+m*1.3,vec3(.035,.06,.13),vec2(-m*.95,.3));
      col=mix(col,d.rgb*vec3(.85,.72,.6),d.a);
    }
    vec2 b=h-vec2(0.,-.352);
    col=mix(col,vec3(.09,.035,.015)+vec3(.9,.45,.12)*line(b.y-.014,.003),fill(max(length(b*vec2(.42,1.))-.055,b.y-.018)));
    col=mix(col,vec3(.10,.04,.018)+vec3(.25,.10,.02)*exp(-abs(h.x)*8.),smoothstep(-.400,-.402,h.y));
    for(int i=ZERO;i<2;i++){
      float k=float(i); vec2 s=vec2(h.x*26.+k*3.3+.5*sin(h.y*16.+T),h.y*15.-T*(1.3+.5*k)); vec2 id=floor(s); float q=hash(id+k*9.);
      col+=vec3(1.,.55,.16)*smoothstep(.11,0.,length((fract(s)-vec2(.15+.7*fract(q*37.),.25+.5*fract(q*91.)))*vec2(1.,.7)))*step(.74,q)*(.8+2.*gHit)*smoothstep(.17,.05,abs(h.x));
    }
  }
  return col;
}

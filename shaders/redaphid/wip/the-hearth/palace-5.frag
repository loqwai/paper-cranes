// @fullscreen: true
// @mobile: true
// @name: hearth palace 5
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

// The Hearth, palace 5: a coloured glass window, the fire behind it, and its light thrown across the hall.
#define BAY .98
#define SILL (-.235)
#define GS 7.4
uniform float hp_dim, hp_front; // hearth-palace: how dark the build got, how far the returning light has come
// 1 when lit. r is the order of going out, d the distance the returning light has to travel.
float stillLit(float r,float d){ return 1.-smoothstep(r*.72,r*.72+.13,hp_dim)*(1.-smoothstep(d,d+.45,hp_front)); }
// The three windows differ: 0 mixed glass under a fan, 1 warm glass under a rose, 2 cool glass in tall sashes
float kind(float b){ return mod(b,3.); }
vec2 fireAt(float b,float T){ return vec2(.11*sin(T*.43+b*2.),.02+.05*sin(T*.31+b)); }
// The light behind the glass sinks through a build. It returns at the middle window and runs outward
// It never sinks below keep: on a small projector the hall must not look like a dead screen
float windowLight(float d,float keep){ return 1.-(1.-keep)*smoothstep(.05,.80,hp_dim)*(1.-smoothstep(d,d+.55,hp_front)); }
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


// Colour of the glass at a point of the window. Lead lines are dark.
vec3 glass(vec2 q,float blur,float T,float win){
  vec4 g=girih(q*GS+vec2(.5,.866),radians(63.+5.*sin(T*.17)),.055);
  vec2 u=q*GS+vec2(.5,.866);
  const vec2 LT=vec2(1.,1.7320508); vec2 a=mod(u,LT)-LT*.5,b=mod(u-LT*.5,LT)-LT*.5; vec2 loc=dot(a,a)<dot(b,b)?a:b,ctr=u-loc;
  float k=kind(win), pick=hash(floor(ctr*4.+.5)+5.+win*13.);
  pick=k<.5?pick:k<1.5?pick*.62:.30+.70*pick;
  vec3 star=pick<.36?vec3(1.,.30,.04):pick<.68?vec3(.03,.62,.66):vec3(.03,.17,.85);
  vec3 field=mix(vec3(1.,.66,.16),vec3(.05,.42,.50),smoothstep(.35,.65,pick));
  vec3 c=mix(field,star,smoothstep(-.02-blur,.02+blur,g.y));
  c=mix(c,vec3(1.,.84,.46),g.z*smoothstep(.12+blur*.5,.10-blur*.5,g.w));
  c=mix(c,vec3(1.,.62,.15),(1.-g.z)*.6*(1.-smoothstep(.1,.4,blur)));
  return c*mix(1.,smoothstep(.007,.015+blur*.6,g.x),1.-.35*smoothstep(0.,.5,blur));
}
float windowShape(vec2 q){ return max(arch(q-vec2(0.,.26),.345,.10),SILL+.045-q.y); }

vec3 picture(vec2 p,float T){
  float bay=round(p.x/BAY), side=p.x<bay*BAY?-1.:1.; vec2 q=vec2(p.x-bay*BAY,p.y);
  float glow=.82+.16*sin(T*.55+p.x/BAY)+.30*gSlow+.55*gSwell;
  float W=windowShape(q);
  bool wall=p.y>SILL;
  float dep=max(SILL-p.y,0.), z=dep*2.+.02, persp=1./(1.+1.15*z);
  float blur=wall?gPx*GS:.03+.22*z, soft=wall?.026:.05;
  vec3 gl=vec3(0), thrown=vec3(0); float sh=0.;
  // The floor takes light from its own window and from the nearer neighbour, so the pools overlap
  for(int i=ZERO;i<(wall?1:2);i++){
    float b=bay+(i==0?0.:side), k=kind(b), x=p.x-b*BAY;
    vec2 L=fireAt(b,T);
    vec2 hit=wall?q:vec2(L.x+(x*persp*1.16-L.x)*mix(1.,.90,z),SILL+.06+.86*z*(.88+.6*L.y));
    float in5=windowShape(hit);
    if(in5>.08) continue;
    gl=glass(hit,blur,T,b); sh=0.;
    // Shadows of the dancers between the fire and the glass, soft because they stand off it
    float m=k>.5&&k<1.5?0.:hit.x-L.x*.35<0.?-1.:1.; vec2 sq=(hit-vec2(m*.175+L.x*.35,SILL+.03))/(m==0.?.60:.47);
    if(sq.y<1.35) sh=smoothstep(soft,-soft,whole(dancer(sq,T*1.02+m*1.4+b*2.3)));
    if(!wall){
      float mull=abs(mod(hit.x+.069,.138)-.069);
      thrown+=gl*smoothstep(.02+.05*z,-.03-.03*z,in5)*smoothstep(.002,.012+.018*z,mull)*(1.-.80*sh)*windowLight(.45*abs(b)+.25+.75*z,.34);
    }
  }
  float back=windowLight(.45*abs(p.x)/BAY,wall?mix(.80,.34,smoothstep(SILL,.22,p.y)):.45);
  vec3 col;
  if(wall){
    if(W<.0){
      vec2 f=(q-vec2(fireAt(bay,T).x*.8,-.10))*vec2(1.5,.86);
      float n=fbm(vec2(q.x*5.+bay*7.,q.y*3.-T*1.3));
      float fire=exp(-dot(f,f)*(6.2-2.4*n)), light=(.15+1.35*fire*(.70+.6*n)*glow)*back;
      light*=1.-.86*sh;
      col=gl*light*1.25+vec3(1.,.50,.12)*.16*fire*glow*back*(1.-sh);
      col+=gl*gHit*.22*back*step(.7,hash(floor(q*GS)));
      float k=kind(bay), bars=abs(mod(q.x+.069,.138)-.069), top=q.y-.255, mull=min(bars,abs(top));
      if(q.y>.255&&k<.5) mull=min(abs(top),abs(mod(atan(q.x,top)+.2618,.5236)-.2618)*length(vec2(q.x,top)));
      else if(q.y>.255&&k<1.5){ vec2 o=q-vec2(0.,.415); float l=length(o); mull=min(min(abs(top),abs(l-.125)),l<.125?max(abs(mod(atan(o.x,o.y)+.5236,1.0472)-.5236)*l,.03-l):1.); }
      else if(k>1.5) mull=min(mull,abs(q.y-.02));
      col=mix(col,vec3(.045,.018,.008)+vec3(.22,.08,.02)*fire*glow*back,fill(mull-.0052));
    } else {
      float lit=glow*back*exp(-W*6.);
      vec4 g=girih(p*13.+vec2(.5,.866),radians(66.),.05);
      col=mix(vec3(.020,.028,.062),vec3(.014,.058,.078),smoothstep(-.02,.02,g.y));
      col=mix(col,vec3(.60,.33,.10)*.8,smoothstep(gPx*13.+.018,.018,g.x)*.8);
      col*=.40+1.2*lit;
      col=mix(col,vec3(1.,.60,.21)*(.22+.65*lit),line(W-.012,.0085)+line(W-.040,.0028));
      col=mix(col,vec3(.06,.022,.010),line(W-.027,.0055));
    }
  } else {
    vec2 fl=vec2(p.x*persp*9.,z*7.); vec2 ft=abs(fract(fl)-.5);
    float joint=smoothstep(.49,.47,max(ft.x,ft.y));
    vec3 marble=vec3(.030,.034,.055)*(.8+.5*fbm(fl*1.7))*(.75+.25*joint);
    // The drop floods the floor with colour
    col=marble+thrown*glow*(1.+1.5*gSwell)*(.92*exp(-z*.30))*(.72+.28*joint)*(.8+.35*vnoise(fl*2.));
    col+=vec3(.9,.42,.10)*.10*exp(-dep*7.)*glow*back;
    col=mix(col,vec3(1.,.60,.20)*.55*glow*(.3+.7*back),line(dep-.004,.0035));
  }
  // Shafts of coloured light in the dusty air, from the same two windows
  vec3 ray=vec3(0); float j=hash(p*913.)*.12;
  for(int i=ZERO;i<10;i++){
    float n=float(i), near=step(n,4.5), b=bay+(near>.5?0.:side), k=(mod(n,5.)+.5)/5.+j-.06;
    vec2 L=fireAt(b,T), o=vec2(L.x,.16+L.y), w=vec2(p.x-b*BAY,p.y), sP=mix(w,o+(w-o)*.45,k); sP.y=max(sP.y,mix(sP.y,SILL+.10,.6*step(sP.y,SILL)));
    float inn=smoothstep(.02,-.05,windowShape(sP)); if(inn>0.) ray+=mix(vec3(1.,.62,.24),vec3(.12,.46,.62),smoothstep(.35,.65,vnoise(sP*5.+b*3.)))*inn*(1.-.6*k);
  }
  float dust=.6+.6*fbm(vec2(p.x*3.+T*.03,p.y*3.-T*.02));
  col+=ray/5.*.24*glow*back*(1.+.8*gSwell)*dust*smoothstep(-.02,.12,p.y>SILL?max(W,0.)+.03:.12);

  // One dancer in each window's light, each in another colour
  vec2 L=fireAt(bay,T), at=vec2(.05*sin(T*.37+bay*2.),-.735);
  vec2 dq=(q-at)/.50;
  bool below=dq.y<.035; vec2 s2=vec2(dq.x/(1.+.5*max(-dq.y,0.))-L.x*dq.y*1.5,(.035-dq.y)*1.7+.035);
  if(abs(dq.x)<.62&&dq.y<1.35){
    float k=kind(bay); vec3 dress=k<.5?vec3(.10,.05,.17):k<1.5?vec3(.02,.17,.19):vec3(.30,.075,.02);
    vec4 f=figure(below?s2:dq,T*1.02+2.+bay*2.6,dress,normalize(vec2(L.x*2.-at.x,.6)));
    vec3 tint=mix(vec3(1.,.55,.18),vec3(.10,.50,.62),smoothstep(.3,.7,vnoise(vec2(q.x*6.+T*.2,q.y*4.))));
    col=below?col*(1.-.75*f.a*smoothstep(1.2,.2,s2.y)):mix(col,f.rgb*(.55+.6*tint)*(.75+.3*glow)*(.80+.20*back),f.a);
  }
  for(int i=ZERO;i<2;i++){ float k=float(i); vec2 s=p*(17.+9.*k)+vec2(T*.10,sin(T*.2+k)*.6-T*.05); float r=hash(floor(s)+k*7.);
    col+=vec3(1.,.72,.36)*.45*step(.80,r)*smoothstep(.07,.0,length(fract(s)-vec2(.2+.6*fract(r*31.),.2+.6*fract(r*83.))))*(.6+.4*sin(T*.7+r*90.)+1.2*gSpark); }
  return col;
}

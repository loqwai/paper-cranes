// @fullscreen: true
// @mobile: true
// @name: hearth palace 6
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

// The Hearth, palace 6: a winter night. Snow and moonlight outside the arches, the fire and its warmth inside.
#define BAY .98
#define SILL (-.40)
#define FLOOR (-.50)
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
  vec3 c=skirt?cloth*(.35+.55*fold):mix(mix(cloth*.8,cloth*1.05,smoothstep(.050,.075,abs(q.x))*smoothstep(.58,.62,q.y)),vec3(.05,.022,.012),smoothstep(.775,.825,q.y)*smoothstep(.17,.10,abs(q.x)));
  if(skirt) c=mix(c,vec3(1.,.66,.22),.75*smoothstep(.012,.0,abs(q.y-.055-.014*sin(q.x*26.+ph*1.5))-.006));
  c+=vec3(1.,.60,.22)*rim*.75;
  return vec4(c,a);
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



// Outside, in one shape: a domed pavilion and a saguaro, turn about, standing in the snow
float yard(vec2 p){
  float c=floor(p.x/.5); bool home=abs(c+.5)<1.; float hs=home?.5:hash(vec2(c,6.)); vec2 q=vec2(p.x-(c+.5)*.5-(home?0.:.10*(hs-.5)),p.y+.15); float d, sc=home?1.:.78+.5*hs; q/=sc;
  if(home?c>-.5:hash(vec2(c,3.))<.55){
    q.x*=home||hs>.5?1.:-1.;
    d=seg(q,vec2(0.,-.1),vec2(0.,.30),.034,.031);
    d=min(d,min(seg(q,vec2(0.,.10),vec2(-.085,.115),.020,.021),seg(q,vec2(-.085,.115),vec2(-.088,.215),.021,.019)));
    d=min(d,min(seg(q,vec2(0.,.05),vec2(.080,.06),.019,.020),seg(q,vec2(.080,.06),vec2(.083,.150),.020,.018)));
  } else {
    float R=.098, y=(q.y-.13)/R, w=y<.6?1.+.16*sin(clamp(y,0.,.6)*5.2):pow(max(0.,1.-(y-.6)/1.0),.48);
    d=max(abs(q.x)-.125,q.y-.095);
    d=min(d,max(abs(q.x)-.088,q.y-.135));
    d=min(d,max(max((abs(q.x)-R*w)*.7,.13-q.y),y-1.6));
    d=min(d,max(abs(abs(q.x)-.172)-.017,q.y-.20)); d=min(d,length((vec2(abs(q.x)-.172,q.y-.20))*vec2(1.,.75))-.021);
  }
  return d*sc;
}

vec3 outside(vec2 p,float T){
  vec3 col=mix(vec3(.070,.230,.330),vec3(.010,.030,.115),smoothstep(-.15,.80,p.y));
  vec2 mp=p-vec2(0.,.300); float md=length(mp);
  col+=vec3(.16,.28,.36)*exp(-md*3.2);
  col=mix(col,vec3(.93,.97,.96)*(.62+.50*smoothstep(.3,.7,fbm(mp*8.+3.))),fill(md-.185));
  float ridge=p.y+.045-.13*fbm(vec2(p.x*2.1+4.,1.))-.035*vnoise(vec2(p.x*13.,3.));
  float cap=smoothstep(-.10,.0,ridge+.05*(vnoise(p*vec2(30.,18.))-.5));
  col=mix(col,mix(vec3(.050,.110,.200),vec3(.36,.50,.64),cap),fill(ridge));
  float d=0.,top=0.;
  for(int i=ZERO;i<2;i++){ float e=yard(p+vec2(0.,i==0?0.:.016)); if(i==0) d=e; else top=e; }
  col=mix(col,vec3(.014,.040,.082),fill(d));
  col=mix(col,vec3(.72,.84,.94),fill(d)*smoothstep(-.003,.004,top));
  float gnd=p.y+.155-.022*sin(p.x*5.+1.)-.012*sin(p.x*13.);
  vec3 sn=mix(vec3(.50,.66,.82),vec3(.17,.29,.46),smoothstep(0.,-.26,gnd))*(.86+.25*fbm(p*vec2(5.,14.)));
  sn+=vec3(.9,.42,.12)*.42*exp(-dot(p-vec2(0.,-.42),p-vec2(0.,-.42))*9.);
  col=mix(col,sn,fill(gnd));
  return col+vec3(.80,.90,1.)*snow(p,T)*.95;
}

vec3 picture(vec2 p,float T){
  float bay=round(p.x/BAY); vec2 q=vec2(p.x-bay*BAY,p.y);
  float glow=.70+.12*sin(T*.45)+.75*gSlow+.95*gSwell;
  float fr=length((p-vec2(0.,-.30))*vec2(.80,1.)), warm=glow/(1.+4.5*fr*fr);
  float A=max(arch(q-vec2(0.,.20),.405,.0),SILL-q.y);
  vec3 col;
  if(A<0.){
    col=outside(p,T);
    // Frost grows in from the frame, and melts back as the room gets louder
    float edge=-A, reach=.150+.02*sin(T*.21+bay)-.09*gSlow-.03*gSwell+.15*gTense;
    float fern=1.-abs(2.*fbm(q*vec2(17.,17.)+3.*vec2(vnoise(q*7.),vnoise(q*7.+9.)))-.94)*2.2;
    float frost=smoothstep(reach,.0,edge+.085*(vnoise(q*9.+bay*5.)-.5));
    col=mix(col,vec3(.66,.82,.92)*(.45+.55*fern),frost*(.35+.5*clamp(fern,0.,1.)));
    col+=vec3(.9,.97,1.)*step(.955,hash(floor(q*105.)))*smoothstep(.42,.05,length(fract(q*105.)-.5))*frost*(.35+.8*gSpark);
    // A girih screen in the head of the arch
    if(q.y>.52){ vec4 g=girih(q*9.+vec2(.5,.866),radians(66.),.05); float bar=smoothstep(gPx*9.+.034,.034,g.x);
      col=mix(col,vec3(.020,.018,.030)+vec3(.50,.20,.05)*warm*.8,bar); }
    col=mix(col,vec3(.03,.018,.018),line(q.y-.52,.008));
  } else {
    // The room: dark, and gold where the fire reaches
    vec4 g=girih(p*7.+vec2(.5,.866),radians(66.+7.*sin(T*.2-fr*3.)),.05);
    col=mix(vec3(.022,.030,.075),vec3(.020,.085,.100),smoothstep(-.015,.015,g.y));
    col=mix(col,vec3(.36,.10,.02),g.z*smoothstep(.17,.15,g.w));
    col=mix(col,vec3(.95,.55,.17),smoothstep(gPx*7.+.017,.017,g.x)*.85);
    col*=.10+1.15*warm*smoothstep(1.15,.0,A*2.2+max(p.y-.2,0.));
    col=mix(col,vec3(1.,.64,.23)*(.22+1.0*warm),line(A-.020,.012)+line(A-.047,.004));
  }
  if(p.y<SILL&&p.y>FLOOR) col=mix(vec3(.060,.030,.022),vec3(.75,.36,.10),line(abs(mod(p.x,.07)-.035)-.016,.0035)+line(p.y-SILL+.012,.006))*(.25+1.3*warm);
  if(p.y<=FLOOR){
    // A great round carpet in front of the fire
    float dep=FLOOR-p.y; vec2 f=vec2(p.x*(1.-.25*dep),-dep*2.3); 
    float r=length(f), wave=.5+.5*sin(r*7.-T*.55);
    vec4 g=girih(f*4.2+vec2(.5,.866),radians(58.+20.*wave),.04+.03*wave);
    col=mix(vec3(.24,.045,.014),vec3(.020,.060,.210),smoothstep(-.015,.015,g.y));
    col=mix(col,vec3(1.,.60,.20)*.85,smoothstep(gPx*10.+.026,.026,g.x));
    col=mix(col,vec3(.95,.50,.13),g.z*smoothstep(.13,.11,g.w));
    col*=(.05+1.30*glow*exp(-r*1.75))*(.75+.4*wave);
    col+=vec3(.9,.36,.07)*.22*glow*exp(-length(p-vec2(0.,FLOOR))*5.);
  }
  // The fire
  vec2 b=(p-vec2(0.,-.545))/vec2(1.36,1.72*gFlame*gFlame);
  col+=vec3(.95,.34,.06)*glow*.42*exp(-dot((p-vec2(0.,-.28))*vec2(1.25,1.),(p-vec2(0.,-.28))*vec2(1.25,1.))*9.);
  if(abs(b.x)<.30&&b.y>-.02&&b.y<.70){
    float heat=hearthFire(b,T*.80)*(.88+.26*gSlow+.10*gHit);
    vec3 fc=fireRamp(heat); col=mix(col,fc*1.35,smoothstep(.05,.40,heat))+fc*.2;
  }
  vec2 o=p-vec2(0.,-.560); float bowl=max(length(o*vec2(.36,1.))-.090,o.y-.022);
  bowl=min(bowl,max(abs(o.x)-.12-.25*abs(o.y+.12),max(o.y,-.135-o.y)));
  col=mix(col,vec3(.050,.020,.010)+vec3(1.,.55,.16)*(line(o.y-.014,.007)+.5*line(o.y+.128,.005)),fill(bowl));
  for(int i=ZERO;i<2;i++){ float k=float(i); vec2 s=vec2(p.x*13.+k*3.3+.8*sin(p.y*6.+T*.6),p.y*8.-T*(.75+.35*k)); float h=hash(floor(s)+k*9.);
    col+=vec3(1.,.58,.18)*smoothstep(.12,0.,length((fract(s)-vec2(.15+.7*fract(h*37.),.25+.5*fract(h*91.)))*vec2(1.,.7)))*step(.70,h)*(1.+2.*gHit)*smoothstep(.34,.06,abs(p.x))*smoothstep(.75,.0,p.y)*step(FLOOR,p.y); }

  // Lanterns in the side arches
  if(bay!=0.){
    vec2 l=q-vec2(0.,.36+.004*sin(T*.5+bay)); float ld=length(l), lamp=.8+.15*sin(T*.6+bay*2.)+.35*gSlow+.3*gHit;
    col=mix(col,vec3(.10,.05,.02),fill(max(abs(l.x)-.0025,abs(l.y-.20)-.16)));
    float body=max(abs(l.x)-.040+.35*abs(l.y),abs(l.y)-.062);
    col+=vec3(1.,.50,.13)*.55*lamp*exp(-ld*9.);
    col=mix(col,mix(vec3(1.,.74,.32)*lamp,vec3(.10,.045,.015),step(.36,abs(fract(l.x*38.+.5)-.5))),fill(body));
  }
  // People by the fire: two at the hearth, one in every other arch
  float m=q.x<0.?-1.:1.; bool near=bay==0.;
  vec2 at=near?vec2(m*(.312+.010*sin(T*.4+m)),-.735):vec2(.05*sin(T*.3+bay)+(bay<0.?.05:-.09),bay<0.?-.735:-.70); float h=near?.52:bay<0.?.66:.61;
  vec2 dq=(q-at)/h;
  col*=1.-.55*smoothstep(1.,.2,length((q-at)*vec2(1.,3.6)/.24));
  if(abs(dq.x)<.62&&dq.y<1.3&&dq.y>-.03){
    vec3 cloth=near?(m<0.?vec3(.045,.20,.26):vec3(.42,.085,.02)):bay>1.5||bay<-1.5?vec3(.50,.27,.06):bay<0.?vec3(.06,.12,.44):vec3(.52,.29,.07);
    vec4 f=figure(dq,T*.78+(near?m*1.5:bay*2.1),cloth,normalize(vec2(-p.x+at.x*0.,.12)));
    float lit=near?1.15*glow:.35+1.1*warm;
    col=mix(col,f.rgb*lit,f.a);
  }
  return col;
}

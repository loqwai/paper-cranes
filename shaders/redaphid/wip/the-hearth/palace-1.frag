// @fullscreen: true
// @mobile: true
// @name: hearth palace 1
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

// The Hearth, palace 1: the flames are dancers.
#define FLOOR (-.60)
#define BAY 1.06

// Heat of one dancer made of fire, standing at the origin, height h.
// Pose 0 is the figure. Poses 1 and 2 are where it just was, lifted and torn into tongues.
// The sway n and the tongues climb slowly: at twice the speed they flicker red 3 times a second over a tenth of a phone.
float flameDancer(vec2 q,float ph,float T){
  float up=smoothstep(.0,1.3,q.y);
  vec2 n=vec2(vnoise(vec2(q.x*5.+ph,q.y*4.-T*.9)),vnoise(vec2(q.x*11.-ph,q.y*8.-T*1.5)))-.5;
  float lick=fbm(vec2(q.x*7.+ph,q.y*3.2-T*2.3)), heat=0.;
  for(int j=ZERO;j<3;j++){
    float k=float(j);
    vec2 w=q+vec2(n.x*(.075+.13*k)+n.y*(.05+.025*k),-k*(.115+.08*n.y))*(.30+.55*up+.17*k);
    float d=whole(dancer(w,ph-.38*k))+.0115*smoothstep(.055,.115,abs(w.x))*smoothstep(.50,.62,w.y); // slimmer arms
    if(j==0){
      // Long strands that rise through the body, so that the figure is flame and not a cut-out
      float strand=vnoise(vec2((w.x+.06*sin(q.y*6.-T*1.3))*26.,q.y*3.-T*2.1))*.6+vnoise(vec2(w.x*55.,q.y*5.-T*3.1))*.4;
      float core=smoothstep(.0,-.11,d);
      heat=smoothstep(.012,-.022,d)*(.40+.30*core+.36*(strand-.42)+.14*smoothstep(.5,.0,q.y)*core);
      heat=max(heat,.50*exp(-max(d,0.)*44.)*(.45+.8*lick));
    } else {
      float tear=fbm(vec2(w.x*(16.-3.*k)-ph,q.y*(5.4-.9*k)-T*(1.6-.2*k)+k*4.));
      heat=max(heat,(.72-.12*k)*smoothstep(.05+.02*k,-.05,d)*smoothstep(.42,.74,tear)*smoothstep(1.14,.78,q.y));
    }
  }
  return heat*smoothstep(.75,.62,abs(q.x))*smoothstep(-.03,.04,q.y);
}

vec3 above(vec2 p,float T){
  float bay=round(p.x/BAY); vec2 q=vec2(p.x-bay*BAY,p.y);
  float breath=.5+.5*sin(T*.55+bay*1.1);
  float glow=.75+.25*breath+.35*gSlow+.55*gSwell;

  // Sky, moon and the far palace
  vec3 col=mix(vec3(.018,.060,.120),vec3(.006,.012,.050),smoothstep(-.4,.9,p.y));
  float cl=fbm(vec2(p.x*2.2+T*.012,p.y*4.6));
  vec2 mp=p-vec2(0.,.545); float md=length(mp);
  float moon=fill(md-.185);
  col+=vec3(.10,.17,.25)*exp(-md*3.4)*(.6+.8*cl);
  col=mix(col,vec3(.74,.80,.80)*(.50+.62*fbm(mp*9.+3.))*(1.-.35*smoothstep(.09,.185,md)),moon*(1.-.45*smoothstep(.5,.75,cl)));
  vec2 sg=floor(p*46.); float st=hash(sg);
  col+=(1.-moon)*step(.972,st)*smoothstep(.45,.0,length(fract(p*46.)-.5))*vec3(.6,.7,.8)*(.45+.4*sin(T*.9+st*400.)+.8*gSpark)*smoothstep(-.25,.2,p.y);
  // Snowy hills and a far town, no two roofs alike
  float hill=p.y+.30-.10*fbm(vec2(p.x*1.9+5.,2.))-.03*sin(p.x*3.1);
  col=mix(col,mix(vec3(.16,.27,.42),vec3(.42,.55,.70),smoothstep(-.10,.0,hill))*(.8+.3*fbm(p*vec2(6.,18.))),fill(hill));
  for(int i=ZERO;i<2;i++){
    float ci=floor(p.x/.22+.5*float(i)),h1=hash(vec2(ci,4.+float(i)*9.)),h2=hash(vec2(ci,14.+float(i)*9.));
    vec2 fq=vec2(p.x-(ci+.5-.5*float(i))*.22,p.y+.43-.05*float(i)); float w=.035+.030*h1,hh=.05+.13*h2,f;
    if(h1<.45) f=min(max(abs(fq.x)-w,fq.y-hh),max(arch(fq-vec2(0.,hh),w*.86,.0),hh-fq.y));
    else if(h1<.75) f=max(abs(fq.x)-w*.45,fq.y-hh*1.7);
    else f=max(abs(fq.x)-w*1.3,fq.y-hh*.7);
    float roof=h1<.45?hh+w*.75:h1<.75?hh*1.7-.014:hh*.7-.014;
    vec3 fc=mix(vec3(.020,.045,.090),vec3(.70,.82,.93),smoothstep(roof-.004,roof+.004,fq.y));
    fc+=vec3(1.,.55,.15)*.8*fill(max(abs(fq.x)-.007,abs(fq.y-hh*.45)-.012))*step(.4,h2);
    col=mix(col,fc,fill(f)*step(.18,h2));
  }
  col+=vec3(.80,.90,1.)*snow(p,T*.8)*.75;

  // Firelight in the air
  vec2 hq=(q-vec2(0.,-.22))*vec2(1.25,.9);
  col+=vec3(.52,.15,.025)*glow*exp(-dot(hq,hq)*5.5);

  // Wall around the arch
  // The middle arch is the tallest; the others are lower, with a frosted roundel above
  bool mid=bay==0.;
  float A=arch(q,.435,mid?.18:-.10);
  vec2 rq=q-vec2(0.,.835); float rd=mid?1.:length(rq)-.118; bool ro=rd<A; A=min(A,rd);
  if(A<0.){
    float fern=1.-abs(2.*fbm(q*17.+3.*vec2(vnoise(q*7.),vnoise(q*7.+9.)))-.94)*2.2;
    float frost=ro?1.:smoothstep(.115-.05*gSlow+.12*gTense,.0,-A+.07*(vnoise(q*9.+bay*5.)-.5))*smoothstep(-.35,.15,q.y);
    col=mix(col,vec3(.62,.80,.92)*(.40+.55*fern),frost*(.30+.5*clamp(fern,0.,1.)));
    if(ro){ vec4 rg=girih(rq*8.+vec2(.5,.866),radians(66.),.05); col=mix(col,vec3(.10,.045,.02),smoothstep(gPx*8.+.03,.03,rg.x)); }
  }
  float wall=smoothstep(-gPx,gPx,A);
  if(wall>0.){
    float th=radians(68.+9.*sin(T*.21-length(p)*3.));
    vec4 g=girih(p*5.2+vec2(.5,.866),th,.045);
    float lit=glow*(.18+.95*exp(-A*5.5)*smoothstep(1.35,-.3,p.y))+.10;
    vec3 tile=mix(vec3(.010,.045,.125),vec3(.010,.115,.130),smoothstep(-.01,.01,g.y));
    tile=mix(tile,vec3(.30,.085,.018),step(.5,g.z)*smoothstep(.17,.155,g.w));
    tile=tile*(.55+1.3*lit);
    float gold=smoothstep(gPx*5.2+.012,.012,g.x);
    tile=mix(tile,vec3(.98,.60,.19)*(.10+.62*lit)*(1.+.7*gHit),gold);
    col=mix(col,tile,wall);
    col=mix(col,vec3(1.,.63,.22)*(.25+.75*lit),line(A-.020,.0075)+line(A-.046,.0035));
    col=mix(col,vec3(.006,.022,.055),line(A-.034,.0065)*.8);
  }
  // The dancers in the fire
  // Each hearth holds a different group: three, a tall one with a child-sized one, a pair, one alone
  float ph=T*1.15+bay*1.9, heat=0., wide=mid?1.:abs(bay)>1.5?.55:.80;
  for(int i=ZERO;i<2;i++){
    bool hero=i==0; float sd=q.x<0.?-1.:1., h,x0,y0=FLOOR+(hero?.06:.03),k=hero?0.:1.7;
    if(mid){ h=hero?.92:.50; x0=hero?0.:sd*.285; k+=hero?0.:sd*.9; }
    else if(bay<-1.5||bay>1.5){ h=hero?.62:0.; x0=0.; }
    else if(bay<0.){ h=hero?.72:.40; x0=hero?-.07:.20; }
    else { h=hero?.60:.56; x0=hero?.155:-.155; k+=hero?0.:1.4; }
    if(h<=0.) continue;
    h*=mix(1.,gFlame,.4); vec2 at=vec2(q.x-x0,q.y-y0); if(bay>0.||(mid&&!hero&&sd>0.)) at.x=-at.x;
    if(abs(at.x)<.75*h&&at.y>-.1*h&&at.y<1.7*h) heat=max(heat,flameDancer(at/h,ph+k,hero?T:T*1.1+sd*3.)*(hero?1.:.92));
  }
  float bed=fbm(vec2(q.x*9.,(q.y-FLOOR)*5.-T*2.));
  heat=max(heat,smoothstep(.17,.0,q.y-FLOOR-.02+.35*q.x*q.x)*bed*1.25*smoothstep(.40,.30,abs(q.x)/wide));
  heat*=1.+.10*gHit+.18*gSwell;
  vec3 f=fireRamp(heat)*1.2;
  col=mix(col,f,smoothstep(.04,.42,heat))+f*.25;

  // Sparks
  for(int i=ZERO;i<2;i++){
    float k=float(i); vec2 sp=vec2(q.x*13.+k*5.3+.6*sin(p.y*7.+T*.8+k),q.y*8.-T*(1.1+.5*k)); vec2 id=floor(sp);
    float r=hash(id+k*17.+bay*3.);
    float s=smoothstep(.11,.0,length((fract(sp)-vec2(.15+.7*fract(r*37.),.25+.5*fract(r*91.)))*vec2(1.,.7)))*step(.76,r);
    col+=vec3(1.,.55,.16)*s*(1.1+2.2*gHit+gSwell)*smoothstep(.42,.1,abs(q.x))*smoothstep(.85,.0,q.y)*smoothstep(FLOOR,FLOOR+.2,q.y);
  }
  // The brazier
  float bowl=max(length((q-vec2(0.,FLOOR+.055))*vec2(.235/wide,1.))-.082,q.y-FLOOR-.050);
  col=mix(col,vec3(.05,.022,.012)+vec3(.85,.38,.09)*(line(q.y-FLOOR-.040,.006)+.45*line(q.y-FLOOR-.010,.004)*step(.4,fract(q.x*22.))),fill(bowl));
  return col;
}

vec3 picture(vec2 p,float T){
  float dep=FLOOR-p.y; bool pool=dep>0.;
  vec2 r=pool?vec2(p.x+(.006+.045*dep)*sin(dep*95./(1.+2.*dep)-T*1.6+2.*sin(p.x*7.+T*.3)),FLOOR+dep*1.12+.006*sin(p.x*40.+T)):p;
  vec3 c=above(r,T);
  if(pool) c=c*vec3(.34,.36,.46)*exp(-dep*1.1)+vec3(.006,.020,.034)+vec3(.95,.55,.18)*line(dep-.008,.004)*.7;
  return c;
}

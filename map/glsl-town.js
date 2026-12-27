// What only fronts and things need: rooms behind windows, road paint, number plates, lacquer. From src/city_shaders.h.
export const windows = `
uniform sampler2DArray tArt;
float at_home(uint seed, bool shop) {
    float r = rnd(seed+101u), h = HOUR < 12. ? HOUR+24. : HOUR;
    if (shop) return mix(.42,1.,LAMPS)*(rnd(seed+7u) < .1 ? .25 : 1.);
    float on = smoothstep(.25+.7*r,.35+.7*r,LAMPS)*step(.34,rnd(seed+5u)), bed = 21.+4.5*rnd(seed+9u);
    return on*(1.-smoothstep(bed,bed+.3,h));
}
vec3 stuff_colour(float r) {                 // tins, spines, cloth: the inks of the time, never a rainbow
    const vec3 ink[8] = vec3[8](vec3(.62,.55,.40),vec3(.36,.08,.06),vec3(.42,.27,.07),vec3(.07,.15,.10),vec3(.06,.09,.19),vec3(.23,.13,.07),vec3(.50,.47,.42),vec3(.11,.11,.12));
    return ink[int(r*7.99)]*(.7+.6*fract(r*37.));
}
// A window from afar: a dark pane, a blind, a lamp behind it.
vec3 dim_room(vec2 at, uint seed, bool shop, float lit_) {
    float r1 = rnd(seed+17u), r2 = rnd(seed+31u);
    vec3 warm = shop ? mix(vec3(1.,.86,.62),vec3(.92,1.,.95),step(.6,r1)) : mix(vec3(1.,.70,.36),vec3(.86,.93,1.),step(.86,r2));
    vec3 day = shop ? mix(stuff_colour(rnd(seed+uint(at.x*9.)*7u+uint(at.y*4.)*31u))*.16,vec3(.10,.09,.075),.4) : vec3(.030,.030,.032)+.10*step(.86-.3*r1,at.y)*step(.6,r2);
    return day*(1.-NIGHT)+warm*lit_*(shop ? .42+.35*at.y : .30+.32*at.y+.25*r1);
}
#if Q > 0
const int kTrades[64] = int[64](1,2,7,6,19,4,2,4,5,5,1,3,2,11,10,2,8,9,5,10,11,1,20,5,17,12,2,14,20,24,13,2,0,7,21,5,19,16,2,15,5,22,4,5,14,5,15,15,4,4,5,16,18,0,2,0,15,3,10,11,10,5,25,20);
int trade_of(uint seed) { return kTrades[hash(seed)%64u]; }      // the seed its sign has
const int kBehind[26] = int[26](10,4,8,0,15,12,45,1,7,49,51,14,10,5,11,50,4,2,46,3,6,47,44,-1,13,48);
const int kDisplay[26] = int[26](9,4,-1,0,13,-1,37,1,7,41,43,12,9,5,10,42,15,2,38,3,6,39,36,-1,11,40);
bool photographed(int kind) { return textureSize(tArt,0).z > 60 && kind >= 0 && kind < 26 && kBehind[kind] >= 0; }
vec3 photo_room(vec2 at, vec2 size, vec3 d, uint seed, int kind, float lit_) {
    const float sill = 178., deep = 2700.;
    vec3 p = vec3(at*size,0.);
    d.z = min(d.z,-.02);
    vec3 inv = 1./d;
    float r1 = rnd(seed+17u), r2 = rnd(seed+31u);
    vec3 t = max(vec3(d.x > 0. ? (size.x-p.x)*inv.x : -p.x*inv.x, d.y > 0. ? (size.y-p.y)*inv.y : -p.y*inv.y, -deep*inv.z),vec3(0.));
    vec3 q = p+d*min(t.x,min(t.y,t.z));
    float in_ = clamp(-q.z/deep,0.,1.);
    vec2 u = .5+(q.xy/size-.5)/(1.+in_);
    if (r2 > .5) u.x = 1.-u.x;
    vec3 c = texture(tArt,vec3(u.x,1.-u.y,float(kBehind[kind]))).rgb;
    float day = (1.-NIGHT)*(.10+.75*exp(-in_*2.2));
    vec3 lamp = mix(vec3(1.10,.96,.76),vec3(1.,1.,.97),step(.7,r1))*lit_*mix(1.75,1.42,NIGHT);
    c = c*(day*vec3(.86,.95,1.05)+lamp);
    float hang = size.y-p.y;
    int show = textureSize(tArt,0).z > 60 ? kDisplay[kind] : -1;
    float tz = -250.*inv.z;
    vec3 w = p+d*tz;
    if (show >= 0 && w.x > 40. && w.x < size.x-40.) {
        float wide = size.x-80., tall = min(size.y*.56,760.), n = max(1.,floor(wide/(tall*1.9)+.5));
        float x = (w.x-40.)/wide*n, y = (w.y-sill)/(wide/n/1.78);
        bool turn = (int(x)+int(r1*7.))%2 == 1;
        vec4 g = textureGrad(tArt,vec3(turn ? 1.-fract(x) : fract(x),1.-clamp(y,0.,1.),16.+float(show)),
                             vec2(dFdx(w.x),0.)*n/wide,vec2(0.,dFdy(w.y))*n*1.78/wide);
        if (y < 0. || y > 1.) g = vec4(0.);
        if (y < 0. && w.y > 0.) g = vec4(mix(vec3(.16,.095,.05),vec3(.24,.23,.20),step(.6,r2))*(y > -.045 ? 1.1 : .55),1.);      // the board they stand on
        float near = (1.-NIGHT)*.75;
        c = mix(c,g.rgb*(near*vec3(.90,.97,1.04)+lamp*1.15*(.75+.4*clamp(y,0.,1.))),g.a);
    }
    return c;
}
// And the rooms people live in, over the shops: twelve of them, any of them either way round.
vec3 photo_home(vec2 at, vec2 size, vec3 d, uint seed, float lit_, vec3 tv) {
    const float deep = 1500.;
    vec3 p = vec3(at*size,0.);
    d.z = min(d.z,-.02);
    vec3 inv = 1./d;
    vec2 more = vec2(max(0.,1250.-size.x),max(0.,1150.-size.y))*.5;      // a room is wider than its window
    vec2 whole = size+2.*more;
    p.xy += more;
    vec3 t = max(vec3(d.x > 0. ? (whole.x-p.x)*inv.x : -p.x*inv.x, d.y > 0. ? (whole.y-p.y)*inv.y : -p.y*inv.y, -deep*inv.z),vec3(0.));
    vec3 q = p+d*min(t.x,min(t.y,t.z));
    float in_ = clamp(-q.z/deep,0.,1.), r = rnd(seed+71u);
    vec2 u = .5+(q.xy/whole-.5)/(1.+in_);
    if (rnd(seed+73u) > .5) u.x = 1.-u.x;
    vec3 c = texture(tArt,vec3(u.x,1.-u.y,32.+floor(r*11.99))).rgb;
    float day = (1.-NIGHT)*(.10+.60*exp(-in_*2.4));
    return c*(day*vec3(.84,.95,1.08)+mix(vec3(1.12,.95,.74),vec3(1.),step(.8,rnd(seed+79u)))*lit_*1.9+tv*1.3);
}
float bar_(float x, float c, float w) { return step(abs(x-c),w); }
vec3 trade(vec2 w, float wide, uint seed, int kind, bool back) {    // a wall of a shop, by trade
    vec3 paper = mix(vec3(.50,.45,.36),vec3(.42,.46,.42),rnd(seed+3u)), c = paper*(.9+.1*step(.09,w.y));
    if (kind == 0) {
        float y = w.y*6., col = w.x*wide/90.;
        uint id = uint(col)*31u+uint(y)*977u+seed;
        float r = rnd(id), tall = .45+.42*rnd(id/7u+5u);
        c = vec3(.10,.075,.05);
        if (w.y < .88 && fract(y) > .10 && fract(y) < tall) c = stuff_colour(r)*(.75+.25*step(.12,fract(col)));
        if (fract(y) < .10) c = vec3(.26,.18,.11);
    } else if (kind == 1) {
        float col = w.x*wide/46.;
        uint id = uint(col)*131u+seed;
        if (w.y > .14 && w.y < .58 && rnd(uint(w.x*4.)+seed) > .2) c = stuff_colour(rnd(id))*(.6+.4*abs(sin(fract(col)*3.14)));
        if (abs(w.y-.60) < .008) c = vec3(.55);
        if (w.x > .42 && w.x < .56 && w.y > .1 && w.y < .8 && back) c = vec3(.34,.38,.40)+.12*w.y;
    } else if (kind == 2) {
        c = w.y < .38 ? vec3(.20,.10,.055)*(.8+.3*step(.08,fract(w.x*wide/210.))) : vec3(.55,.47,.32);
        vec2 f = vec2(fract(w.x*wide/620.)-.5,w.y-.62)/vec2(.24,.11);
        if (max(abs(f.x),abs(f.y)) < 1.) c = max(abs(f.x),abs(f.y)) > .86 ? vec3(.10,.07,.04) : stuff_colour(rnd(uint(w.x*wide/620.)+seed))*1.2;
        if (back && w.y < .46 && w.x > .3) c = w.y > .43 ? vec3(.44,.40,.34) : vec3(.26,.13,.07);
        if (back && bar_(w.x,.62,.035)*step(.46,w.y)*step(w.y,.62) > 0.) c = vec3(.58,.58,.56);
    } else if (kind == 3) {
        float y = w.y*7., col = w.x*wide/17.;
        uint id = uint(col)*61u+uint(y)*733u+seed;
        c = vec3(.17,.11,.065);
        if (w.y < .9 && fract(y) > .12 && fract(y) < .72+.2*rnd(id)) c = stuff_colour(rnd(id+3u))*(.7+.3*step(.2,fract(col)));
    }
    return c;
}
vec4 dummy(vec2 q, uint id) {                                       // a shop dummy in a coat or a dress
    vec3 top = stuff_colour(rnd(id+11u)), low = stuff_colour(rnd(id+13u)), skin = vec3(.62,.50,.40);
    float x = abs(q.x), a = rnd(id+19u);
    vec2 h = (q-vec2(0.,722.))/vec2(43.,56.);
    if (dot(h,h) < 1.) return vec4(skin*(.55+.6*sqrt(1.-dot(h,h))),1.);
    if (q.y > 640. && q.y < 690. && x < 19.) return vec4(skin*.8,1.);
    bool dress = a < .42;
    float hem = dress ? 290. : 385., w = 0.;
    if (q.y <= 645. && q.y > hem) w = q.y > 600. ? mix(96.,34.,(q.y-600.)/45.) : (q.y > 470. ? mix(60.,96.,smoothstep(470.,600.,q.y)) : mix(dress?120.:84.,60.,smoothstep(hem,470.,q.y)));
    if (q.y <= hem && q.y > 26. && abs(x-34.) < mix(20.,30.,q.y/hem)) return vec4((dress ? skin : low)*(.55+.45*cos((x-34.)/30.*1.5)),1.);
    if (q.y <= 26. && x < 95.) return vec4(vec3(.16),1.);
    if (w <= 0. || x > w) return vec4(0.);
    return vec4(top*(.45+.65*sqrt(max(1.-x*x/(w*w),0.))),1.);
}
// The room behind the glass is a box the eye looks into; nothing of it is geometry.
vec3 room(vec2 at, vec2 size, vec3 d, uint seed, bool shop, float lit_) {
    float deep = shop ? 2900. : 1300.;
    vec3 p = vec3(at*size,0.);
    d.z = min(d.z,-.02);
    vec3 inv = 1./d;
    float r0 = rnd(seed), r1 = rnd(seed+17u), r2 = rnd(seed+31u), r3 = rnd(seed+47u);
    int kind = v_kind == 1u ? int(r0*4.99) : trade_of(seed);
    if (shop && photographed(kind)) return photo_room(at,size,d,seed,kind,lit_);
    if (!shop && textureSize(tArt,0).z > 60) return photo_home(at,size,d,seed,lit_,vec3(0.));
    vec3 warm = shop ? mix(vec3(1.,.86,.62),vec3(.92,1.,.95),step(.6,r1)) : mix(vec3(1.,.70,.36),vec3(.86,.93,1.),step(.86,r2));
    vec3 t = max(vec3(d.x>0.?(size.x-p.x)*inv.x:-p.x*inv.x, d.y>0.?(size.y*.96-p.y)*inv.y:-(p.y-size.y*.04)*inv.y, -(deep+p.z)*inv.z),vec3(0.));
    float k = min(t.x,min(t.y,t.z));
    vec3 q = p+d*k, c = vec3(.2);
    bool front = false;
    if (shop) {                                                     // the display stands just behind the glass
        float tz = -330.*inv.z;
        vec3 w = p+d*tz;
        if (tz > 0. && tz < k && w.x > 60. && w.x < size.x-60.) {
            float pitch = kind==1 ? 360. : 150., cell_ = w.x/pitch;
            uint id = uint(cell_)*271u+seed;
            bool hit = false;
            if (kind == 1) { vec4 m = dummy(vec2((fract(cell_)-.5)*pitch,w.y),id); hit = m.a > .5 && rnd(id/3u) > .28; c = m.rgb; }
            else {
                float tall = 215.+150.*rnd(id), x = fract(cell_)-.5, y = w.y-150.;
                hit = y > 0. && y < tall-150. && abs(x) < .42 && rnd(id+4u) > .18;
                c = stuff_colour(rnd(id+7u))*(.8+.35*step(.5,fract(y/70.)));
                if (w.y > 118. && w.y <= 150.) { hit = true; c = vec3(.30,.21,.13); }
            }
            if (hit) { q = w; front = true; }
        }
    }
    float fall = exp(q.z/(shop?2400.:900.));
    if (!front) {
        vec3 paper = mix(vec3(.62,.55,.42),mix(vec3(.38,.46,.44),vec3(.58,.40,.34),r1),r0)*(.65+.5*r2);
        if (k == t.y) c = d.y>0. ? vec3(.66,.64,.60) : (shop ? mix(vec3(.26,.24,.21),vec3(.19,.12,.075),step(.4,r2))*(.82+.3*step(.5,fract(q.x/300.+floor(q.z/300.)*.5)))
                                                             : mix(vec3(.23,.14,.08),vec3(.30,.27,.24),step(.5,r3))*(.8+.3*step(.5,fract(q.x/140.))));
        else {
            bool back = k == t.z;
            vec2 w = back ? vec2(q.x/size.x,q.y/size.y) : vec2(-q.z/deep,q.y/size.y);
            if (shop) c = trade(w,back?size.x:deep,seed+(back?0u:(d.x>0.?5u:9u)),kind,back);
            else {
                c = paper;
                vec2 f = (w-vec2(.3+.4*r2,.58))/vec2(.10+.08*r3,.10);
                if (max(abs(f.x),abs(f.y)) < 1.) c = mix(vec3(.12,.08,.05),stuff_colour(r3)*1.3,step(max(abs(f.x),abs(f.y)),.82));
                if (w.y < .12) c *= .6;
                if (w.x > .62+.2*r1 && w.x < .8+.2*r1 && w.y < .52+.2*r3) c = vec3(.19,.12,.07)*(1.+.4*step(.1,fract(w.y*9.)));
            }
        }
        vec2 e = min(q.xy/size,1.-q.xy/size);
        c *= .55+.45*smoothstep(0.,.16,min(min(e.x,e.y),1.+q.z/deep));
    }
    float spots = shop ? .62+.55*pow(abs(sin(q.x/size.x*9.42+r1*3.)),4.)*smoothstep(.1,.9,q.y/size.y) : 1.;
    c *= (1.-NIGHT)*(.05+.34*fall)*vec3(.85,.94,1.05)+warm*lit_*(shop?1.05:.95)*(.5+.6*smoothstep(0.,1.,q.y/size.y))*spots;
    if (k == t.y && d.y > 0. && !front) {
        vec2 g = shop ? vec2(fract(q.x/size.x*3.)-.5,(fract(-q.z/deep*3.)-.5)*1.6) : vec2(q.x/size.x-.5,(-q.z/deep)-.45);
        c += warm*lit_*(shop?1.3:2.5)*exp(-(shop?26.:90.)*dot(g,g));
    }
    if (!shop) {                                                    // curtains, blinds and nets just inside
        float draw = r1<.18 ? .5 : (r1<.55 ? .10+.16*r3 : 0.), x = abs(at.x-.5)*2., cloth = 0.;
        if (draw > 0. && x > (1.-draw*2.)*.62) cloth = 1.;
        if (r2 > .72 && at.y > .85-.45*r3) cloth = 2.;
        if (r2 < .16) cloth = 3.;
        vec3 weave = cloth > 1.5 ? vec3(.78,.75,.68) : mix(vec3(.50,.16,.13),mix(vec3(.20,.28,.40),vec3(.66,.58,.40),r3),r0);
        vec3 l2 = weave*(cloth > 1.5 ? 1. : .78+.22*sin(at.x*size.x*.055))*((1.-NIGHT)*.42+warm*lit_*.62);
        if (cloth > 2.5) c = mix(c,l2*1.2,.55); else if (cloth > .5) c = l2;
    }
    return c;
}
#endif
void glass(vec2 at, vec2 size, vec3 rel, uint seed, bool shop, vec3 tint, bool near, inout Surf s) {
    vec3 v = normalize(rel), inside;
    float lit_ = at_home(seed,shop);
    bool office = tint.x < 0.;
    at = clamp(at,0.,1.);
#if Q > 0
    if (near && !office) inside = room(at,size,to_local(v),seed,shop,lit_); else
#endif
    inside = dim_room(at,seed,shop,lit_);
    // Old glass is never flat: neighbouring panes catch different bits of sky.
    vec2 wob = vec2(rnd(seed+uint(at.x*7.)*13u+uint(at.y*5.)*29u),rnd(seed+uint(at.x*7.)*31u+uint(at.y*5.)*7u))-.5;
    vec3 n = normalize(to_world(vec3(wob*.035,1.))), r = reflect(v,n);
    float f = .045+.955*pow(1.-clamp(dot(-v,n),0.,1.),5.);
    f = shop ? f*.8 : min(1.,f*1.25+.05);
    if (office) {                                                   // coated glass mirrors the weather; blinds and strip lights behind
        float strip_ = step(.80,at.y)*step(.12,fract(at.x*2.+.06));
        float blind = step(1.-.75*rnd(seed+61u)*step(.55,rnd(seed+67u)),at.y);
        inside = mix(vec3(.030,.036,.040),vec3(.20,.21,.20),blind)*(1.-NIGHT);
        inside += lit_*vec3(.92,.96,.86)*(.10+.24*at.y+.75*strip_)*(1.-.6*blind);
        f = min(1.,f*1.5+.24);
        tint = -tint*2.2+.35;
    }
    vec3 street = mix(vec3(.10,.095,.09),vec3(.012,.012,.015),NIGHT);
    float roofline = .16+.14*noise(vec2(atan(r.x,r.z)*9.,3.))+.18*(1.-openness(CAM+rel+n*2000.));
    vec3 mirror = mix(street,heavens(r),smoothstep(roofline-.05,roofline+.05,r.y));
    s.emit = inside*tint*(1.-f)+mirror*f*(office ? tint : vec3(1.));
    s.c = vec3(0.); s.n = n; s.rough = .06; s.metal = 0.; s.mirror = f;
}
`;
export const paint = `
#define LINE(c,w) (1.-smoothstep(w-px,w+px,abs(c)))
void marks(vec2 uv, vec3 tex, inout Surf s) {                       // x: blocks from the middle, y: what kind of road
    int kind = int(floor(abs(uv.y)+.5));
    if (kind == 0) return;
    float run = (uv.y < 0. ? tex.x : tex.z)/S, x = uv.x, a = abs(x), px = max(fwidth(x),.0005), k = 0., yellow = 0.;
    float half_ = kind==1 ? 2. : (kind==2 ? 3. : 4.);
    if (kind <= 3) {
        yellow = max(LINE(a-(half_-.13),.017),LINE(a-(half_-.21),.017));
        if (kind == 1) k = LINE(x,.022)*step(fract(run/2.6),.55);
        if (kind == 2) k = max(LINE(a-.05,.02),LINE(a-1.5,.02)*step(fract(run/3.8),.45));
        if (kind == 3) k = max(LINE(a-.10,.024),max(LINE(a-1.38,.02),LINE(a-2.66,.02))*step(fract(run/3.8),.45));
    } else if (kind == 5) {
        float q = fract(run/2.)*2.;
        k = step(fract((x+20.)*1.25),.5)*step(.18,q)*step(q,1.82);
    } else {
        float q = fract(run);
        bool mine = kind==6 ? x*(uv.y<0.?-1.:1.) < 0. : x*(uv.y<0.?-1.:1.) > 0.;
        if (mine) k = LINE(kind==6 ? q-.2 : q-.8,.07);
    }
    float worn = .55+.45*smoothstep(.28,.62,noise(tex.xz*.011)+.25*noise(tex.xz*.09));
    s.c = mix(s.c,mix(vec3(.72,.71,.67),vec3(.72,.46,.06),step(k,yellow)),max(k,yellow)*worn*.9);
}
#if Q > 0
const uint GLYPH[36] = uint[36](18400814u,4329614u,17172543u,17252879u,10812680u,16269870u,1558062u,8523842u,18302510u,18825478u,
    11075121u,18335279u,1082926u,18400815u,1541183u,1541153u,2016814u,18859569u,4329614u,17318446u,5346609u,1082431u,22726193u,20637489u,
    18400814u,18318369u,18404662u,18322737u,1524239u,4329604u,18400814u,18164036u,18536305u,10627633u,10621060u,8521791u);
const uint GLYPT[36] = uint[36](465u,134u,465u,496u,268u,993u,386u,1008u,465u,465u,138u,497u,465u,497u,993u,993u,465u,561u,
    452u,528u,553u,33u,571u,563u,465u,497u,465u,497u,961u,996u,561u,561u,561u,561u,561u,1008u);
const uvec3 WORD[8] = uvec3[8](uvec3(206132761u,1073741774u,4095u),uvec3(1061819037u,1073741823u,4095u),uvec3(360232330u,1060685258u,4095u),
    uvec3(1060746383u,1073741823u,4095u),uvec3(494137601u,392243018u,4095u),uvec3(175747015u,238364450u,4095u),uvec3(308015234u,456775447u,4095u),uvec3(355201091u,251507597u,855u));
const int USED[20] = int[20](1,2,3,4,5,6,7,9,10,11,12,13,15,17,18,19,20,21,23,24);
const int YEAR[15] = int[15](0,1,2,3,4,5,6,7,9,10,11,12,13,15,17);
float dots(uint g, vec2 p) {
    vec2 q = p-.5, f = fract(q);
    ivec2 i = ivec2(floor(q));
    float v[4];
    for (int k=0;k<4;++k) {
        ivec2 c = i+ivec2(k&1,k>>1);
        bool in_ = c.x >= 0 && c.x < 5 && c.y >= 0 && c.y < 7;
        uint bits = !in_ ? 0u : (c.y < 5 ? GLYPH[g]>>uint(c.y*5+c.x) : GLYPT[g]>>uint(c.y*5+c.x-25));
        v[k] = float(bits&1u);
    }
    return mix(mix(v[0],v[1],f.x),mix(v[2],v[3],f.x),f.y);
}
// Text on a plate: q in dots from the lower left. The number starts with a nought, which was never issued: nobody's plate is here.
float text(int code, int age, vec2 q) {
    int k;
    if (code > 3) {
        k = int(floor(q.x/6.));
        if (k < 0 || k > 11) return 0.;
        uint g = (WORD[code == 8 ? int(4u+hash(v_seed)%4u) : code-4][k/5]>>uint(6*(k%5)))&63u;
        return g > 35u ? 0. : dots(g,vec2(q.x-6.*float(k),q.y));
    }
    int from = 0;
    if (code == 2) { if (q.y < 9.) { from = 4; q.x -= 3.; } else q.y -= 10.; }
    else if (q.x > 26.5) { from = 4; q.x -= 27.; }
    k = int(floor(q.x/6.));
    if (q.x < 0. || k > (from == 0 ? 3 : 2)) return 0.;
    q.x -= 6.*float(k);
    k += from;
    float r = rnd(v_seed+uint(k)*7919u);
    uint g = k == 0 ? uint(10+YEAR[clamp(age*5+int(r*5.),0,14)]) : (k == 1 ? 0u : (k < 4 ? uint(r*9.99) : uint(10+USED[int(r*19.99)])));
    return dots(g,q);
}
void plate(inout Surf s) {
    int code = clamp(int(floor(v_uv.y+4.)),0,8), age = int(floor(v_uv.x*.5));
    const float LONG[9] = float[9](47.,47.,25.,0.,35.,23.,53.,23.,70.);
    vec2 q = vec2(code < 4 ? v_uv.x-2.*float(age) : v_uv.x,fract(v_uv.y));
    q = q*vec2(LONG[code],code == 2 ? 18.6 : (code < 4 ? 10. : 9.))-(code < 4 ? vec2(1.5) : vec2(0.,1.));
    float w = clamp(fwidth(q.x)*.7,.12,.5), t = smoothstep(.47-w,.47+w,text(code,age,q));
    vec3 back = vec3(.02), ink = vec3(.70);
    if (code == 0) { back = vec3(.72); ink = vec3(.012); }
    else if (code < 4) { back = vec3(.74,.47,.03); ink = vec3(.012); }
    else if (code == 4) { back = vec3(.70); ink = vec3(.01,.02,.12); }
    else if (code == 5) { back = vec3(.80,.42,.05); ink = vec3(.012); }
    else if (code == 6) { back = vec3(.70); ink = vec3(.005,.10,.045); }
    else if (code == 7) back = vec3(.36,.010,.010);
    else ink = vec3(.80,.72,.32);
    s.c = mix(back,ink,t); s.rough = .3;
    if (code == 5 || code == 8) s.emit = s.c*LAMPS*(code == 5 ? 1.3 : .9);
}
#endif
void lens(uint code, inout Surf s) {                                // lamp glasses: 0 clear, 1 red, 2 amber, 3 white, 4 blue
    vec3 c = vec3(.62,.64,.66);
    if (code == 1u) c = vec3(.40,.008,.010);
    if (code == 2u) c = vec3(.80,.23,.012);
    if (code == 4u) c = vec3(.02,.07,.55);
    s.ao = 1.; s.rough = .10; s.mirror = -1.; s.c = c;
    if (code == 0u) {
        float r = length(vec2(v_uv.x*2.5,v_uv.y*2.-1.)*vec2(1.,.8));
        s.c = vec3(.80,.82,.84)*(mix(.95,.16,smoothstep(.10,1.05,r))+.2)*(1.-.75*smoothstep(.16,.10,r));
        s.metal = .35; s.rough = .14; s.mirror = -1.5;
    }
    s.emit = c*.02*(1.-NIGHT);
}
void lacquer(vec3 rel, uint top, inout Surf s) {                    // the tint's top byte: how clean, how plain
    float dirt = 1.-float(top&15u)/15., flake = 1.-float(top>>4)/15.;
    float face = max(0.,dot(normalize(-rel),to_world(s.n)));
    s.c *= mix(1.,.45+1.05*face*face,flake);
    s.rough = .12; s.mirror = -1.6;
    float dust = .16+.22*noise(v_tex.zy*.045+v_tex.x*.031+float(v_seed%97u));
    float grime = dirt*clamp(smoothstep(420.,60.,v_tex.y)*.9+dust*(.4+.6*max(s.n.y,0.)),0.,1.);
    s.c = mix(s.c,vec3(.115,.095,.072),grime*.75);
    s.rough = mix(s.rough,.75,min(1.,grime*1.5+dirt*.12));
}
`;

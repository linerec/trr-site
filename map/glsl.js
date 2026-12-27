// Pieces of the town's shaders for WebGL2: src/city_shaders.h brought to a browser. Q is how much is done:
// 0 plain windows and one lamp map; 1 rooms behind near windows; 2 rooms, lamps and relief everywhere, soft shadows.
export const head = q => `#version 300 es
#define Q ${q}
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
precision highp sampler2DArray;
precision highp sampler3D;
precision highp sampler2DArrayShadow;
uniform vec4 uF[13];
uniform mat4 uView;
#define CAM uF[0].xyz
#define TIME uF[0].w
#define SUN uF[1].xyz
#define DAY uF[1].w
#define NIGHT uF[2].x
#define AMBER uF[2].y
#define LAMPS uF[2].z
#define HOUR uF[2].w
#define MIST uF[3]
#define CLEAR uF[4].x
#define REACH uF[4].y
#define NEAR uF[4].z
#define NOW uF[5].x
#define PAST uF[5].y
#define PIC uF[5].z
#define LIGHT(i) uF[6+(i)]
#define CASC(i) uF[9+(i)]
#define PORT uF[12]
const float S = 1024.;
uint hash(uint x) { x ^= x>>16; x *= 0x7feb352du; x ^= x>>15; x *= 0x846ca68bu; return x ^ (x>>16); }
float rnd(uint x) { return float(hash(x) & 0xFFFFFFu)/16777216.; }
vec3 lin(vec3 v) { return v*v*(v*.305306011+.682171111)+v*.012522878; }
vec3 rgb8(uint c) { return lin(vec3(c & 255u,(c>>8)&255u,(c>>16)&255u)/255.); }
uint paint565(uint t) { return ((t>>11)*255u/31u) | (((t>>5)&63u)*255u/63u)<<8 | ((t&31u)*255u/31u)<<16; }
vec4 clip_pos(vec3 rel) { return uView*vec4(rel,1.); }
`;
export const facade = `
uniform usampler2D tFronts;
struct Facade { vec3 o; vec2 a; vec2 cell; uvec2 dim; uint grid, mats, wall, trim, paint, frame, seed; };
Facade facade(uint i) {
    ivec2 c = ivec2(int(i & 255u)*4,int(i>>8));
    uvec4 a = texelFetch(tFronts,c,0), b = texelFetch(tFronts,c+ivec2(1,0),0), d = texelFetch(tFronts,c+ivec2(2,0),0), e = texelFetch(tFronts,c+ivec2(3,0),0);
    return Facade(uintBitsToFloat(a.xyz),vec2(uintBitsToFloat(a.w),uintBitsToFloat(b.x)),uintBitsToFloat(b.yz),uvec2(b.w & 0xFFFFu,b.w>>16),d.x,d.y,d.z,d.w,e.x,e.y,e.z);
}
vec3 along(Facade f) { return vec3(f.a.x,0.,f.a.y); }
vec3 outward(Facade f) { return vec3(f.a.y,0.,-f.a.x); }
`;
export const vary = io => `
${io} vec3 v_rel;           // from the camera
${io} vec3 v_tex;           // where the material's picture is measured
${io} vec3 v_n;             // in the frame of tex
${io} vec2 v_uv;
${io} float v_ao;
${io} float v_new;          // just built, in the years' play
flat ${io} vec4 v_axis;     // x and z of that frame
flat ${io} uvec4 v_id;      // material, tint, seed, kind: 0 chunk, 1 thing, 2 module, 3 far front
flat ${io} vec4 v_room;     // cell size, column, row; for things: flags, own paint; for chunks: year
#define v_mat v_id.x
#define v_tint v_id.y
#define v_seed v_id.z
#ifdef KIND
#define v_kind KIND             // one program for each kind: shorter, sooner compiled
#else
#define v_kind v_id.w
#endif
`;
export const cast = `
uniform vec4 uCast;         // a shadow view: centre, radius
uniform float uCastZ;       // one over its depth
vec4 cast_pos(vec3 rel) {
    vec3 q = rel-uCast.xyz;
    return vec4(dot(q,LIGHT(0).xyz)/uCast.w,dot(q,LIGHT(1).xyz)/uCast.w,clamp(-dot(q,LIGHT(2).xyz)*uCastZ,-1.,1.),1.);
}
`;
export const common = `
uniform sampler2DArray tColour;
uniform sampler2DArray tShape;
uniform sampler3D tSky;
uniform sampler2DArrayShadow tShadow;
uniform sampler2D tGlow;            // the lamps' light on the ground, and how high they stand
uniform sampler2D tMats;
uniform usampler2D tYears;
uniform sampler2D tNoise;
#if Q > 1
uniform sampler2D tLamps;
uniform usampler2D tLit;
#endif
layout(location=0) out vec4 oColour;
struct Mat { vec4 a, b; };          // layer, tiles per unit, roughness, metal; colour, flags
Mat material(uint i) { return Mat(texelFetch(tMats,ivec2(0,int(i)),0),texelFetch(tMats,ivec2(1,int(i)),0)); }
float noise(vec2 p) {                // smooth noise: a picture of chance, read between its dots
    vec2 i = floor(p), f = p-i;
    return textureLod(tNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
vec3 heavens(vec3 d) {
    float up = max(d.y,0.);
    vec3 day = mix(vec3(.62,.72,.84),vec3(.13,.29,.60),pow(up,.55));
    vec3 low = vec3(.95,.42,.13)*exp(-up*6.)*(.45+.9*max(0.,dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(SUN.x,0.,SUN.z)))));
    day = day*(1.-.35*AMBER)+low*AMBER;
    vec3 night = mix(vec3(.030,.040,.070),vec3(.006,.010,.024),pow(up,.5));
    return mix(day,night,NIGHT);
}
float beyond(vec2 p) { vec2 d = max(-p,p-512.*S); return clamp(max(d.x,d.y)/(6.*S)+.5,0.,1.); }          // 1 out in the country
float openness(vec3 p) {
    float out_ = beyond(p.xz);
    if (out_ >= 1.) return 1.;
    const float L[8] = float[8](0.,512.,1536.,3072.,6144.,10240.,16384.,26624.);
    float y = max(p.y,0.), k = 0.;
    for (int i=1;i<8;++i) if (y >= L[i-1]) k = float(i-1)+clamp((y-L[i-1])/(L[i]-L[i-1]),0.,1.);
    float s = texture(tSky,vec3(p.xz/(512.*S),(k+.5)/8.)).r;
    return mix(PAST > 0. ? mix(s,1.,.5) : s,1.,out_);
}
float sunlight(vec3 rel, vec3 n) {
    for (int i=0;i<3;++i) {
        vec4 c = CASC(i);
        if (c.w <= 0.) continue;
        vec3 q = rel+n*(i==0?26.:(i==1?70.:210.))-c.xyz;
        vec2 u = vec2(dot(q,LIGHT(0).xyz),dot(q,LIGHT(1).xyz))/c.w;
        if (max(abs(u.x),abs(u.y)) > .97) continue;
        float z = -dot(q,LIGHT(2).xyz)*LIGHT(i).w*.5+.5-(i==0?.00012:(i==1?.00025:.00022));
#if Q == 0
        return texture(tShadow,vec4(u*.5+.5,float(i),z));
#else
        float r = 0., a = 6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        mat2 m = mat2(cos(a),sin(a),-sin(a),cos(a))*PORT.w*(i==0?2.1:1.4);
        const vec2 P[8] = vec2[8](vec2(-.33,-.94),vec2(.94,.33),vec2(-.77,.42),vec2(.35,-.35),vec2(-.12,.2),vec2(.52,.82),vec2(-.88,-.3),vec2(.1,-.55));
        const int taps = Q > 1 ? 8 : 4;
        for (int k=0;k<taps;++k) r += texture(tShadow,vec4(u*.5+.5+m*P[k],float(i),z));
        return r/float(taps);
#endif
    }
    return 1.;
}
vec3 lamps_at(vec3 p, vec3 n, vec3 v, float rough, float far, out vec3 shine) {
    shine = vec3(0.);
    if (LAMPS <= 0. || beyond(p.xz) >= .5) return vec3(0.);
    vec4 g = texture(tGlow,(p.xz+n.xz*500.)/(512.*S));
    float h = p.y-g.a*16384.;
    vec3 sum = min(g.rgb*g.rgb*3.*(h > 0. ? mix(1.,.62,step(n.y,.6))/(1.+h*h/4.4e6) : 1.),vec3(.34));
#if Q > 1
    float near = 1.-smoothstep(34.,48.,far/S);
    if (near > 0.) {
        vec3 own = vec3(0.);
        ivec2 c = clamp(ivec2(p.xz/(8.*S)),ivec2(0),ivec2(63));
        for (int i=0;i<8;++i) {
            uint id = texelFetch(tLit,ivec2(c.x*8+i,c.y),0).r;
            if (id == 0xFFFFu) break;
            vec4 a = texelFetch(tLamps,ivec2(0,int(id)),0), k = texelFetch(tLamps,ivec2(1,int(id)),0);
            vec3 d = a.xyz-p;
            float l2 = dot(d,d), w = max(0.,1.-l2/(a.w*a.w));
            if (w <= 0.) continue;
            vec3 l = d*inversesqrt(l2+1.);
            float cone = smoothstep(-.25,.45,l.y);
            float e = k.a < 0. ? -w*w*k.a : w*w*cone*k.a/(1.+l2/(1900.*1900.));      // below 0: a floodlight
            own += k.rgb*e*max(dot(n,l),0.);
            float s = exp2(10.*(1.-rough)+1.);
            if (k.a > 0.) shine += k.rgb*e*pow(max(dot(n,normalize(l+v)),0.),s)*(s*.04+.05);
        }
        sum = mix(sum,own,near);
        shine *= near;
    }
#endif
    shine *= LAMPS;
    return sum*LAMPS*2.6;
}
vec4 finish(vec3 c, vec3 rel, float fresh) {
    float d = length(rel);
    c = mix(c,vec3(1.5,.86,.22)*(.35+dot(c,vec3(.5))),fresh*.72);
    float fade = exp(-d/CLEAR)*(1.-smoothstep(.80*REACH,.99*REACH,d));
    c = mix(MIST.rgb,c,mix(1.,fade,MIST.a));
    c *= 1.+.55*NIGHT;                                              // the eye opens at night
    c = max(vec3(0.),mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.05));
    c = c*(1.+c*.16)/(1.+c*.62)*1.30;
    c = clamp(mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c)),0.,1.);
    return vec4(mix(c,c*c*(3.-2.*c),.42*(1.-.6*NIGHT)),1.);
}
// Fields, hedges and copses: the ground before anybody built, and all of it beyond the town.
vec3 country(vec2 p, vec3 rel, float slope) {
    vec2 q = p/S, w = q+vec2(noise(q*.021+3.),noise(q*.021+40.))*26.;
    float a = .35+.5*floor(noise(q*.004+9.)*4.);
    w = mat2(cos(a),sin(a),-sin(a),cos(a))*w;
    vec2 cell = vec2(62.,41.);
    w.x += 31.*mod(floor(w.y/cell.y),2.);
    vec2 i = floor(w/cell), f = w-i*cell;
    float r = rnd(uint(int(i.x)+4096)*7919u^uint(int(i.y)+4096)*104729u), r2 = fract(r*57.);
    vec3 c = r < .5 ? mix(vec3(.105,.165,.045),vec3(.15,.20,.06),r2) : (r < .72 ? mix(vec3(.30,.27,.11),vec3(.36,.30,.13),r2) : (r < .86 ? vec3(.125,.10,.065) : vec3(.09,.15,.05)));
    float fine = exp(-length(rel)/90000.);
    c *= .82+.36*noise(q*.35)+fine*.35*(noise(p*.012)-.5);
    float e = min(min(f.x,cell.x-f.x),min(f.y,cell.y-f.y)), px = max(fwidth(q.x)+fwidth(q.y),.02);
    float hedge = (1.-smoothstep(.55,.9+px,e))*clamp(1.6/px,0.,1.)*step(.12,rnd(uint(int(i.x)+99)));
    c = mix(c,vec3(.035,.060,.022),hedge*.9);
    float wood = smoothstep(.60,.66,noise(q*.017+70.)+.12*noise(q*.13)+slope*.4);
    return mix(c,vec3(.030,.055,.020)*(.6+.9*noise(q*.9)),wood);
}
float year_here(vec2 p) { return float(texelFetch(tYears,clamp(ivec2(p/512.),ivec2(0),ivec2(1023)),0).r); }
`;
export const materials = `
struct Surf { vec3 c; vec3 n; float rough, metal, ao; vec3 emit; float mirror; };
vec3 to_world(vec3 n) { return vec3(v_axis.x*n.x+v_axis.z*n.z, n.y, v_axis.y*n.x+v_axis.w*n.z); }
vec3 to_local(vec3 d) { return vec3(v_axis.x*d.x+v_axis.y*d.z, d.y, v_axis.z*d.x+v_axis.w*d.z); }
void pick(uint m, vec3 tex, vec3 n, vec3 tint, inout Surf s) {
    Mat a = material(m);
    vec3 w = abs(n), T, B;
    vec2 uv;
    if (w.y > w.x && w.y > w.z) { uv=tex.xz; T=vec3(1.,0.,0.); B=vec3(0.,0.,1.); }
    else if (w.x > w.z) { uv=vec2(tex.z,-tex.y); T=vec3(0.,0.,1.); B=vec3(0.,-1.,0.); }
    else { uv=vec2(tex.x,-tex.y); T=vec3(1.,0.,0.); B=vec3(0.,-1.,0.); }
    if (v_kind == 0u && (m == 25u || m == 26u) && n.y > .15 && n.y < .999) {
        T = normalize(vec3(n.z,0.,-n.x)); B = cross(T,n);           // down the true pitch, rows along the eaves
        uv = vec2(dot(T,tex),dot(B,tex));
    }
    uv *= a.a.y;
    // The photographed walls and grounds (src/city_shaders.h, laid): a negative roughness holds the shape of a repeat, the metal's
    // place how deep the joints are, or for a pair how large the second picture lies.
    uint kind_ = uint(a.b.a);
    bool art = (kind_&14680064u) != 0u;
    if (art) uv.y *= abs(a.a.z);
    s.c = a.b.rgb; s.rough = min(1.,abs(a.a.z)); s.metal = art ? 0. : clamp(a.a.w,0.,1.); s.n = n;
    if (a.a.x >= 0.) {
        vec4 c = texture(tColour,vec3(uv,a.a.x));
#if Q > 0
        if ((kind_&2097152u) != 0u) {
            float k = a.a.w < 0. ? -a.a.w : 1.;
            c = mix(c,texture(tColour,vec3(uv*k+.37,a.a.x+1.)),smoothstep(.28,.72,noise(uv*.57+vec2(5.,9.))));
        }
#endif
        s.c = c.rgb*a.b.rgb;
        tint = mix(vec3(1.),tint,c.a);                              // bare metal and white stripes keep their colour
#if Q > 1
        if (PIC > 1.5) {
            vec3 h = texture(tShape,vec3(uv,a.a.x)).xyz;
            vec2 q = h.xy*2.-1.;
            s.n = normalize(n*sqrt(max(0.,1.-dot(q,q)))+T*q.x+B*q.y);
            s.rough = clamp(h.z*(a.a.z < 0. ? 1. : a.a.z),.04,1.);
        }
#endif
        s.c *= .86+.28*noise(tex.xy*.00037+tex.zz*.00051+7.);       // slow stains break the repeat
        if (art && v_kind == 0u) {
            if (m == 29u || m == 30u) s.c *= .8+.4*noise(tex.xz*.0017);
            if (m == 31u) s.c *= vec3(.87,.90,.93);
            if (m == 26u) s.c *= vec3(.74,.79,.82);
            if (m == 35u) {                                         // clover, moss and what was trodden and went to straw
                float wide = noise(tex.xz*.00031+3.), near = noise(tex.xz*.0019+9.), straw = smoothstep(.52,.86,.6*wide+.4*near), clover = smoothstep(.55,.8,noise(tex.zx*.00088+21.));
                s.c *= mix(mix(vec3(.80,.80,.60),vec3(1.10,.92,.62),.7*straw),vec3(.60,.72,.55),.55*clover*(1.-straw));
            }
        }
    } else if (s.metal < .5) {
#if Q > 0
        s.c *= .90+.14*noise(tex.xy*.004+tex.zz*.006);
        s.rough = clamp(s.rough+.18*(noise(tex.xy*.013+tex.zx*.011)-.5),.05,1.);
#endif
    }
    s.c *= tint;
}
`;
export const surface = materials + `
vec3 light(Surf s, vec3 rel, vec3 flat_n) {
    float far = length(rel);
    vec3 p = CAM+rel, v = -rel/far;
    float open_ = openness(p+flat_n*1700.), ndl = dot(s.n,SUN);
    float sh = ndl > 0. && DAY > .01 ? sunlight(rel,flat_n)*DAY : 0.;
    vec3 warm = mix(vec3(2.15,1.86,1.42),vec3(2.7,1.30,.56),AMBER);
    vec3 sky = mix(vec3(.30,.37,.49),vec3(.030,.040,.068),NIGHT), ground = mix(vec3(.15,.14,.125),vec3(.010,.011,.015),NIGHT);
    vec3 amb = mix(ground,sky,.5+.5*s.n.y)*(.22+.86*open_*s.ao)*mix(.6,1.,s.ao);
    amb += ground*.9*(1.-open_)*s.ao*(1.-NIGHT);                    // walls light each other
    vec3 shine, lamps = lamps_at(p,s.n,v,s.rough,far,shine);
    vec3 c = s.c*(1.-s.metal)*(amb+warm*max(ndl,0.)*sh+lamps), f0 = mix(vec3(.04),s.c,s.metal), spec = f0;
#if Q > 0
    float g = exp2(10.*(1.-s.rough)+1.), fr = pow(1.-max(dot(v,s.n),0.),5.);
    spec = f0+(1.-f0)*fr*(1.-s.rough);
    c += spec*warm*sh*max(ndl,0.)*pow(max(dot(s.n,normalize(v+SUN)),0.),g)*(g*.125+.1);
    c += shine*spec*3.;
#endif
    vec3 r = reflect(-v,s.n);
    vec3 env = mix(ground*1.6,heavens(r),smoothstep(-.1,.35,r.y))*(.25+.75*open_);
#if Q > 0
    if (s.mirror < 0.) {                                            // polish mirrors sky over roofs, dark fronts, pale ground
        float roofs = .03+.13*noise(r.xz*3.+40.)+.5*(1.-open_);
        vec3 front = mix(vec3(.085,.08,.075),vec3(.010,.010,.013),NIGHT);
        vec3 gr = mix(mix(vec3(.23,.22,.20),vec3(.012,.012,.016),NIGHT),front,smoothstep(-.30,-.03,r.y));
        env = mix(gr,heavens(r),smoothstep(roofs-.03,roofs+.03,r.y))*(-s.mirror);
    }
#endif
    return c+env*spec*mix(1.,.25,s.rough)*s.ao+s.emit;
}
`;
export const water = `
#define SWELL(u) (noise(u+vec2(t,t*.4))+.5*noise(u*2.7-vec2(t*1.3,t))+.22*noise(u*6.1+vec2(-t*2.,t*1.7)))
void water(vec3 rel, vec3 p, inout Surf s) {
    vec2 q = p.xz*.0016, e = vec2(.35,0.);
    float t = TIME*.35, d = length(rel), fade = 1./(1.+d/30000.), h = SWELL(q);
    s.n = normalize(vec3((h-SWELL(q+e.xy))*.42*fade,1.,(h-SWELL(q+e.yx))*.42*fade));
    vec3 v = rel/d, r = reflect(v,s.n);
    r.y = abs(r.y);
    float f = .02+.98*pow(1.-clamp(dot(-v,s.n),0.,1.),5.), wide = noise(p.xz*.00006+t*.02);
    vec3 m = heavens(r)*mix(.35,1.,openness(p+vec3(r.x,0.,r.z)*9000.));
    float gust = noise(p.xz*vec2(.000021,.00005)+t*.05+20.);        // wind draws paler lanes on it
    vec3 deep = mix(vec3(.016,.060,.076),vec3(.026,.082,.096),wide*.5+gust*.5)*(1.-.93*NIGHT)*(1.-.35*AMBER);
    s.emit = mix(deep,m,f)+vec3(1.,.86,.62)*pow(max(dot(r,SUN),0.),420.)*DAY*5.;
    vec4 g = texture(tGlow,(p.xz+r.xz*2600.)/(512.*S))*(1.-step(.5,beyond(p.xz)));             // lamps lie long on it
    s.emit += g.rgb*g.rgb*LAMPS*(.16+.9*f)*3.;
    s.c = vec3(0.); s.rough = .08; s.metal = 0.; s.ao = 1.; s.mirror = f;
}
`;

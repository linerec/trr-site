// The programs: fronts made of modules, things and ground in one, far fronts as pictures, land, sea, sky, lamps from afar.
import {head, facade, vary, cast, common, surface, water} from './glsl.js?3e8b182d';
import {windows, paint} from './glsl-town.js?3e8b182d';
export {head};

export const meshVs = `
#ifdef SHADOW
${cast}
#endif
${facade}
uniform usampler2D tThings;
uniform vec4 uMesh;         // its scale, kind, flags
uniform vec4 uSpan;         // a module's nominal size; a chunk's middle and the number of road paint
uniform vec4 uKeys;         // numbers of materials: fabric, leaves, gloss, car glass
layout(location=0) in vec3 aPos;
layout(location=1) in uvec2 aMat;
layout(location=2) in vec3 aNor;
layout(location=3) in uint aYear;
layout(location=4) in uvec2 aUV;
layout(location=5) in uvec2 aId;
${vary('out')}
float fresh(float year) { return PAST > 0. && year > .5 ? smoothstep(9.,0.,NOW-year)*PAST : 0.; }
void main() {
    vec3 n = aNor/127., p;
    uint mat = aMat.x, mflags = uint(uMesh.z);
#ifdef KIND
    const uint kind = KIND;
#else
    uint kind = uint(uMesh.y);
#endif
    v_ao = float(aMat.y)/255.;
    v_uv = vec2(aUV)*(16./65535.)-8.;
    v_room = vec4(0.);
    bool gone = false;
    if (kind == 2u) {
        Facade f = facade(aId.y);
        uint k = aId.x-f.grid;
        vec2 at = vec2(k%f.dim.x,k/f.dim.x), fit = f.cell/uSpan.xy;
        vec3 q = aPos*uMesh.x;
        q.xy *= fit;
        n = normalize(vec3(n.xy/fit,n.z));
        vec3 l = vec3((at.x+.5)*f.cell.x+q.x, at.y*f.cell.y+q.y, q.z);
        p = f.o+along(f)*l.x+vec3(0.,l.y,0.)+outward(f)*l.z;
        v_axis = vec4(f.a,f.a.y,-f.a.x);
        v_tex = vec3(l.x,p.y,l.z);
        v_room = vec4(f.cell,at);
        uint tint = 0xFFFFFFFFu;
        if (mat < 4u) {
            tint = mat==0u ? f.wall : (mat==1u ? f.trim : (mat==2u ? f.paint : f.frame));
            mat = mat==0u ? f.mats & 255u : (mat==1u ? (f.mats>>8) & 255u : (f.mats>>16) & 255u);
        } else if (mat == uint(uKeys.x) || mat == 6u) tint = f.paint;                               // awnings, signs
        else if (mat == 4u && (f.mats & 255u) == 19u) tint = f.paint & 0xFFFFFFu;                   // coated glass: no alpha
        v_id = uvec4(mat,tint,f.seed ^ (k*2654435u),2u);
        v_new = fresh(float(f.mats>>24));
    } else if (kind == 0u) {
        p = uSpan.xyz+aPos*2.;
        v_axis = vec4(1.,0.,0.,1.);
        v_tex = p;
        bool own = aUV.y != 0u && (mat == 29u || mat == 31u || mat == 34u);      // a pattern, no paint (city_shore_ground.inl)
        v_id = uvec4(mat,own ? 0xFFFFFFFFu : paint565(aUV.x),0u,0u);
        v_room.x = float(aYear);
        gone = v_room.x > NOW;
        if (PAST > 0. && NOW < 182.) {                              // before 1903 no tar and no white lines
            if (mat == uint(uSpan.w)) gone = true;
            if (mat == uint(uMesh.w) || mat == uint(uMesh.w)+1u) v_room.y = 1.;
        }
        v_new = fresh(v_room.x);
    } else {
        ivec2 c = ivec2(int(aId.x & 511u)*2,int(aId.x>>9));
        uvec4 a = texelFetch(tThings,c,0), b = texelFetch(tThings,c+ivec2(1,0),0);
        vec3 o = uintBitsToFloat(a.xyz), q = aPos*uMesh.x;
        float s = float(a.w>>16)/4096., w = float(a.w & 0xFFFFu)*(6.28318531/65536.);
        v_axis = vec4(cos(w),sin(w),sin(w),-cos(w));
        v_tex = q;
        uint seed = b.y, tint = b.x;
        if ((mflags & 4u) != 0u) {                                  // stands on a slope: its rise ahead and to the side
            vec2 k = vec2(ivec2(uvec2(seed<<8,seed))>>24)/256.;
            vec3 z = normalize(vec3(0.,k.x,1.)), y = normalize(cross(z,vec3(1.,k.y,0.)));
            mat3 lean = mat3(cross(y,z),y,z);
            q = lean*q; n = lean*n;
            seed &= 0xFFFFu;
        }
        vec3 g = q*s;
        if (mat == uint(uKeys.y)) {                                 // leaves move
            float t = TIME*1.1+o.x*.0007+q.x*.004;
            g.xz += vec2(sin(t),cos(t*.83))*(3.+q.y*.0045);
        }
        if (b.w != 0u) {                                            // afloat (1) or turning (2): rows of BOBS, landmarks.py
            float ph = float(b.w>>24)*.0246;
            if ((b.w & 255u) == 1u) {
                float t = TIME*6.2831853/max(2.,float((b.w>>16) & 255u)*.25), r = float((b.w>>8) & 255u);
                g.y += sin(t+ph)*r+g.x*.012*sin(t*.8+ph*2.)+g.z*.004*sin(t*.63+ph);
            } else {
                float r = TIME*.0698;
                g.xy = vec2(cos(r)*g.x-sin(r)*g.y,sin(r)*g.x+cos(r)*g.y);
                n.xy = vec2(cos(r)*n.x-sin(r)*n.y,sin(r)*n.x+cos(r)*n.y);
            }
        }
        p = o+vec3(v_axis.x*g.x+v_axis.z*g.z, g.y, v_axis.y*g.x+v_axis.w*g.z);
        if (mat == 0u || mat == 1u || mat == 3u) tint = 0xFFE4ECF0u;
        if (mat < 4u) mat = uint(uKeys.z);
        v_room.x = float(b.z & 0x3FFFu);
        if (aUV.y == 0u) { tint = paint565(aUV.x); v_room.y = 1.; }     // a face with paint of its own (kit.py)
        v_id = uvec4(mat,tint,seed,1u);
        v_new = fresh(float(b.z>>16));
    }
    v_n = n;
    v_rel = p-CAM;
    bool pane = v_mat == uint(uKeys.w) && v_kind == 1u;             // car windows let light and looks through
#ifdef PANES
    if (!pane || v_uv.x < -6.) gone = true;
    if (v_uv.y > 3.) v_rel *= 1.-14./length(v_rel);                 // the dark under a car lies on the road
#elif Q > 0
    if (pane && v_uv.x > -6.) gone = true;
#endif
#ifdef SHADOW
    gl_Position = cast_pos(v_rel);
    if (pane) gone = true;
#else
    gl_Position = clip_pos(v_rel);
    if (v_kind == 0u && v_mat == uint(uSpan.w)) gl_Position.z -= 1.2e-5*gl_Position.w;     // paint lies on the road
#endif
    if (gone) gl_Position = vec4(2.,2.,2.,1.);
}
`;
export const frontVs = `
#ifdef SHADOW
${cast}
#endif
${facade}
uniform int uBase;
${vary('out')}
void main() {
    uint id = uint(uBase+gl_InstanceID);
    Facade f = facade(id);
    int i = gl_VertexID;                                            // 0 1 2 2 1 3
    i = i < 3 ? i : (i == 3 ? 2 : (i == 4 ? 1 : 3));
    vec2 q = vec2(i&1,i>>1)*vec2(f.dim)*f.cell;
    vec3 p = f.o+along(f)*q.x+vec3(0.,q.y,0.);
    v_rel = p-CAM;
    v_axis = vec4(f.a,f.a.y,-f.a.x);
    v_tex = vec3(q.x,p.y,0.);
    v_n = vec3(0.,0.,1.);
    v_uv = q/f.cell;
    v_ao = 1.;
    v_id = uvec4(f.mats & 255u,f.wall,id,3u);
    v_room = vec4(f.cell,vec2(f.dim));
    float year = float(f.mats>>24);
    v_new = PAST > 0. ? smoothstep(9.,0.,NOW-year)*PAST : 0.;
#ifdef SHADOW
    gl_Position = cast_pos(v_rel);
    if (year > NOW) gl_Position = vec4(2.,2.,2.,1.);
#else
    gl_Position = clip_pos(v_rel);
    if (year > NOW || dot(outward(f),CAM-f.o) < 0.) gl_Position = vec4(2.,2.,2.,1.);
#endif
}
`;
export const shadowFs = `
${vary('in')}
uniform sampler2DArray tColour;
uniform vec4 uKeys;
uniform vec2 uKeys2;        // the leaves' picture, the first net
out vec4 oColour;
void main() {
    oColour = vec4(1.);
    if (v_kind == 1u) {
        if (v_mat == uint(uKeys.y) && (PIC > .5 ? texture(tColour,vec3(v_uv.x,1.-v_uv.y,uKeys2.x)).a < .5 : dot(v_uv-.5,v_uv-.5) > .2)) discard;
        uint net = uint(uKeys2.y);                                  // nets, church windows and glass roofs let the sun in
        if ((v_mat >= net && v_mat <= net+2u) || (v_mat == 4u && v_uv.x < -6.)) discard;
    }
}
`;
export const meshFs = common + vary('in') + `
uniform sampler2D tSigns;
uniform sampler2D tPosters;
` + surface + water + windows + paint + `
void main() {
    vec3 rel = v_rel, n = normalize(v_n), flat_n = to_world(n);
    float dist = length(rel);
    Surf s = Surf(vec3(.5),n,.8,0.,v_ao,vec3(0.),0.);
#ifdef PANES
    if (v_uv.y > 3.) { oColour = vec4(0.,0.,0.,v_uv.y-4.); return; }
    vec3 v = rel/dist, r = reflect(v,flat_n);
    float f = .06+.94*pow(1.-clamp(dot(-v,flat_n),0.,1.),5.), open_ = openness(CAM+rel+flat_n*1700.);
    float roofs = .03+.13*noise(r.xz*3.+40.)+.5*(1.-open_), a_ = f+(1.-f)*.34;
    vec3 front = mix(vec3(.085,.08,.075),vec3(.010,.010,.013),NIGHT);
    vec3 gr = mix(mix(vec3(.23,.22,.20),vec3(.012,.012,.016),NIGHT),front,smoothstep(-.30,-.03,r.y));
    vec3 c = mix(gr,heavens(r),smoothstep(roofs-.03,roofs+.03,r.y))*f+vec3(1.,.9,.72)*pow(max(dot(r,SUN),0.),2600.)*DAY*3.;
    oColour = vec4(finish(c/a_,rel,0.).rgb*a_,a_);
#else
    vec3 tint = rgb8(v_tint);
    uint m = v_mat;
    Mat a = material(m);
    uint flags = uint(a.b.a);
    bool world = false;                                             // s.n is turned already
    float fresh = v_new;
#if !defined(KIND) || KIND == 0u
    if (v_kind == 0u && PAST > 0. && v_room.x < .5 && (flags & 8u) == 0u && year_here(CAM.xz+rel.xz) > NOW) {
        s.c = CAM.y+rel.y < -300. ? vec3(.13,.11,.07) : country(CAM.xz+rel.xz,rel,0.);
        s.rough = .95; s.ao = 1.; fresh = 0.;
    } else
#endif
#if !defined(KIND) || KIND == 0u
    if ((flags & 32768u) != 0u && v_kind == 0u) {                   // what is painted on the road or lies on a counter: a picture of its own
        vec4 c = texture(tColour,vec3(v_uv.x,1.-v_uv.y,a.a.x));
        if (PIC < .5 || c.a < .33 || dist > 60000.) discard;
        s.c = c.rgb; s.rough = .8;
    } else
#endif
#if !defined(KIND) || KIND == 1u
    if ((flags & 32768u) != 0u && v_kind == 1u) {
        vec4 c = PIC > .5 ? texture(tColour,vec3(v_uv.x,1.-v_uv.y,a.a.x)) : vec4(.2,.17,.12,1.);
        if (c.a < (dist > 60000. ? .3 : .5)) discard;
        s.c = c.rgb; s.rough = .7;
    } else if ((flags & 1u) != 0u && v_kind == 1u) {                // leaves and flowers are cut out of a picture
        vec4 c = PIC > .5 ? texture(tColour,vec3(v_uv.x,1.-v_uv.y,a.a.x)) : vec4(.05,.09,.025,step(dot(v_uv-.5,v_uv-.5),.2));
        if (c.a < (dist > 60000. ? .3 : .5)) discard;
        s.c = c.rgb*a.b.rgb*tint*(.72+.5*rnd(v_seed+uint(max(v_uv.x,0.)*3.)));
        s.rough = .7;
        s.emit = s.c*vec3(.55,.75,.18)*max(0.,-dot(flat_n,SUN))*.35*DAY*v_ao;
    } else
#endif
#if !defined(KIND) || KIND > 0u
    if (m == 4u || m == 5u) {
        if (v_kind == 1u && v_uv.x < -6.) {                         // roofs and doors of clear glass
            vec3 v = rel/dist, r = reflect(v,flat_n);
            float f = .05+.95*pow(1.-abs(dot(v,flat_n)),5.);
            s.emit = mix(vec3(.05,.06,.06)*(1.-.8*NIGHT),heavens(vec3(r.x,abs(r.y),r.z)),f+.1); s.c = vec3(0.); s.rough = .1; s.n = flat_n;
        } else {                                                    // on things whole numbers tell which room it is
            vec2 w = v_kind == 1u ? floor(v_uv) : vec2(0.);
            uint seed = v_kind == 1u ? v_seed^(uint(w.x+8.)*7919u+uint(w.y+8.)*104729u) : v_seed;
            vec3 pane = v_kind == 2u && (v_tint>>24) == 0u ? -tint-.01 : vec3(1.);
            glass(v_uv-w,v_kind == 1u ? vec2(1300.,1200.) : v_room.xy,rel,seed,m==5u,pane,dist < 46.*S,s);
        }
        world = true;
        flat_n = s.n;
    } else
#endif
    {
        // Paint only what takes paint; brick on a prop stays brick.
        bool takes = v_kind != 1u || (flags & 2u) != 0u || v_tint == 0xFFE4ECF0u || v_room.y > .5;
        pick(m,v_tex,n,takes?tint:vec3(1.),s);
#if !defined(KIND) || KIND == 0u
        if ((flags & 4u) != 0u && v_kind == 0u) marks(v_uv,v_tex,s);
        if (v_kind == 0u && m == 31u && v_uv.y > -7.1) {            // blister slabs before a crossing
            vec2 at = vec2(v_uv.x,mod(v_uv.y+7.,2.)-1.), e = abs(fract(at+.5)-.5), f = fract(at*6.)-.5;
            float d = length(f), sharp = clamp(1.4-2.2*fwidth(at.x*6.),0.,1.);
            s.c = (v_uv.y > -1. ? vec3(.285,.118,.084) : vec3(.42,.345,.235))*(.82+.2*noise(v_tex.xz*.21));
            s.c *= (1.+sharp*(.19*(1.-smoothstep(.19,.27,d))-.34*smoothstep(.19,.25,d)*(1.-smoothstep(.29,.42,d))))*(1.-.62*(1.-smoothstep(.006,.022,min(e.x,e.y))));
            s.rough = .85;
        }
        if (v_kind == 0u && m == 35u && CAM.z+rel.z < 0.) {         // the country by the house: no two meadows of one green, and at its rim the fields beyond
            vec2 q = (CAM.xz+rel.xz)/S, e = min(q-vec2(64.,-576.),vec2(1e4,1e4));
            s.c *= mix(vec3(.86,.94,.84),vec3(1.34,1.20,1.02),noise(q*.045+11.)*.6+noise(q*.21)*.4);
            s.c = mix(country(CAM.xz+rel.xz,rel,0.),s.c,smoothstep(2.,58.,min(e.x,e.y)+22.*(noise(q*.05)-.5)));
        }
        if (v_kind == 0u && v_room.y > .5) s.c = s.c*vec3(1.7,1.35,1.)+vec3(.075,.055,.032)*(.7+.6*noise(v_tex.xz*.004));    // trodden earth
        if ((flags & 8u) != 0u) { water(rel,CAM+rel,s); oColour = finish(s.emit,rel,0.); return; }
#endif
#if !defined(KIND) || KIND == 1u
        if ((flags & 128u) != 0u) {                                 // a colour of its own, packed into the corner
            s.c = rgb8(paint565(uint((v_uv.x+8.)*(65535./16.)+.5)));
            if (v_uv.y >= 3.) s.c = mix(s.c,tint*.55,smoothstep(1500.,6000.,dist));     // shut lines
            s.metal = v_uv.y > 1. && v_uv.y < 2. ? .85 : 0.; s.rough = fract(v_uv.y);
        }
        bool shiny = (flags & 128u) != 0u && s.rough < .2;
        if ((flags & 64u) != 0u || shiny && s.metal == 0.) lacquer(rel,shiny ? v_tint>>24|0xF0u : v_tint>>24,s);
        if (shiny) s.mirror = -1.;
        if ((flags & 512u) != 0u) lens(uint(v_uv.x+.5),s);
#if Q > 0
        if ((flags & 1024u) != 0u) plate(s);
#endif
        if ((flags & 256u) != 0u) { s.c = vec3(.012,.014,.014); s.rough = .08; s.mirror = -1.2; if (v_uv.y > 3.) discard; }
        if ((flags & 16u) != 0u && v_uv.y < -.001) {
            vec2 q = vec2(v_uv.x+7.,-v_uv.y);
            float layer = 60.+floor(q.x)+14.*floor(q.y);
            s.c = layer < float(textureSize(tArt,0).z-2) ? texture(tArt,vec3(fract(q),layer)).rgb : vec3(.65,.58,.43);
            s.rough = .72;
        } else if ((flags & 16u) != 0u) {                                  // posters
            uint k = hash(v_seed+uint(max(v_uv.x,0.)))%32u;
            s.c = textureGrad(tPosters,(vec2(k%8u,k/8u)+clamp(vec2(fract(v_uv.x),1.-v_uv.y),.01,.99))/vec2(8.,4.),dFdx(v_uv)/vec2(8.,4.),dFdy(v_uv)/vec2(8.,4.)).rgb;
            s.emit = s.c*LAMPS*.5;
        }
        if ((flags & 2048u) != 0u) {                                // church glass: 0 its outside, 1 its inside, 2 a floor it shines on
            if (v_uv.x > 1.5) {
                vec2 t = v_tex.xz/300., g = fract(vec2(t.x+t.y,t.x-t.y)*.7071), e = min(g,1.-g), id = floor(vec2(t.x+t.y,t.x-t.y)*.7071);
                s.c = mix(vec3(.10,.095,.09),vec3(.40,.37,.31),mod(id.x+id.y,2.))*(.6+.4*smoothstep(0.,.02,min(e.x,e.y)));
                s.rough = .38;
            } else if (v_uv.x > .5) { s.emit = s.c*(vec3(.85,.95,1.1)*(1.-NIGHT)*1.1+vec3(1.3,1.1,.8)*max(-dot(flat_n,SUN),0.)*2.2*DAY+.01); s.c = vec3(.01); }
            else { s.emit = s.c*vec3(1.,.72,.42)*LAMPS*.55; s.c = s.c*.12+.015; s.rough = .22; }
        }
        if ((flags & 4096u) != 0u) {                                // sooty roof glass: bright from below, a dull mirror from above
            float grime = .75+.5*noise(v_tex.xz*.003+v_tex.y*.002);
            if (v_uv.x > .5 || flat_n.y < -.12) { s.emit = heavens(vec3(0.,1.,0.))*vec3(1.25,1.15,.95)*grime*.75+vec3(1.,.9,.7)*DAY*.16*grime; s.c = vec3(.05); }
            else { s.c = vec3(.10,.11,.11)*grime; s.emit = vec3(1.,.70,.36)*LAMPS*.16*grime; s.rough = .16; }
        }
#endif
#if !defined(KIND) || KIND > 0u
        if (m == 6u) {
            uint k = hash(v_seed)%64u;
            vec4 t = textureGrad(tSigns,(vec2(k%4u,k/4u)+clamp(vec2(v_uv.x,1.-v_uv.y),.01,.99))/vec2(4.,16.),dFdx(v_uv)/vec2(4.,16.),dFdy(v_uv)/vec2(4.,16.));
            if (t.a < .35) { if (v_kind == 2u) discard; s.c = tint*.6; } else s.c = t.rgb;
            s.emit = t.rgb*step(.35,t.a)*LAMPS*.8;
            s.rough = .45;
        }
        if ((flags & 32u) != 0u) {                                  // lamps: pale by day, bright when the town lights up
            vec3 glow = vec3(1.,.72,.38);
            int l = int(v_uv.x+.5);
            float on = LAMPS*2.6;
            if (v_kind == 1u && l >= 1 && l <= 3) {
                float t = mod(TIME+(v_room.x > 1.5 ? 15. : 0.),30.);
                int show = t < 12. ? 3 : (t < 14.5 ? 2 : 1);
                on = l == show ? 2.4 : .03;
                glow = l==1 ? vec3(1.,.06,.03) : (l==2 ? vec3(1.,.45,.03) : vec3(.05,1.,.42));
                s.c = glow*.12;
            } else if (v_kind == 1u && v_room.y > .5) { glow = tint*1.7+.04; s.c = tint*.6; on = .12+LAMPS*1.7; }     // neon
            else if (l == 5) { glow = vec3(1.,.94,.78); s.c = vec3(.8,.78,.7); on = LAMPS*.8; }
            else s.c = vec3(.72,.70,.64);
            s.emit = glow*on;
            s.rough = .3;
        }
#endif
    }
    if (textureSize(tArt,0).z > 60 && dist < 70000. && (v_kind == 2u && m > 6u || v_kind == 0u && abs(n.y) > .8)) {
        vec2 uv = v_kind == 0u ? (CAM+rel).xz/6100. : vec2(v_tex.x/2300.,-v_tex.y/4600.);
        vec4 grime = texture(tArt,vec3(uv,float(textureSize(tArt,0).z-(v_kind == 0u ? 1 : 2))));
        s.c *= 1.-(.23*grime.r+.12*grime.b)*(1.-smoothstep(40000.,70000.,dist));
    }
    if (!world) s.n = normalize(to_world(s.n));
    oColour = finish(light(s,rel,flat_n),rel,fresh);
#endif
}
`;
export const frontFs = common + vary('in') + facade + `
uniform usampler2D tCells;
uniform sampler2DArray tModule;     // photographed modules: colour, glass
uniform sampler2DArray tModuleN;    // normal, shade
uniform sampler2DArray tModuleW;    // wall, trim, paint, frame
uniform float uShops;               // the first module of a shop
` + surface + windows + `
void main() {
    Facade f = facade(v_seed);
    uvec2 c = min(uvec2(max(v_uv,vec2(0.))),f.dim-1u);
    uint k = c.y*f.dim.x+c.x, id = f.grid+k, module = texelFetch(tCells,ivec2(int(id & 1023u),int(id>>10)),0).r;
    vec3 rel = v_rel, n = vec3(0.,0.,1.), flat_n = to_world(n);
    float dist = length(rel);
    Surf s = Surf(vec3(.5),n,.8,0.,1.,vec3(0.),0.);
    if (module != 255u) {
        vec3 mid = f.o+along(f)*((float(c.x)+.5)*f.cell.x)+vec3(0.,(float(c.y)+.5)*f.cell.y,0.)-CAM;
        if (length(mid) < NEAR) discard;                            // the real thing stands here
    }
    pick(v_mat,v_tex,n,rgb8(f.wall),s);
    if (module != 255u) {
        vec2 q = v_uv-vec2(c), dx = dFdx(v_uv), dy = dFdy(v_uv);
        vec3 at = vec3(q,float(module));
        vec4 a = textureGrad(tModule,at,dx,dy), b = textureGrad(tModuleN,at,dx,dy), w = textureGrad(tModuleW,at,dx,dy);
        float own = clamp(dot(w,vec4(1.)),0.,1.);
        Mat t = material((f.mats>>8)&255u);
        vec3 trim = t.a.x >= 0. ? textureLod(tColour,vec3(v_tex.xy*t.a.y,t.a.x),6.).rgb*t.b.rgb : t.b.rgb;
        s.c = s.c*w.x+trim*rgb8(f.trim)*w.y+(rgb8(f.paint)*w.z+rgb8(f.frame)*w.w)*.8+a.rgb*a.rgb*max(0.,1.-own);
        s.n = normalize(vec3(b.xy*2.-1.,max(b.z,.2))+vec3(s.n.xy*w.x,0.));
        s.ao = b.w;
        if (a.a > .02) {
            bool shop = a.a > .3 && a.a < .75 && float(module) >= uShops;
            Surf z = s;
            glass(q,f.cell,rel,f.seed ^ (k*2654435u),shop,!shop && v_mat==19u ? -rgb8(f.paint)-.01 : vec3(1.),Q > 1 && dist < 110.*S,z);
            float share = clamp(shop ? a.a*2. : a.a,0.,1.);
            s.emit = z.emit*share;
            s.c *= 1.-share;
            s.rough = mix(s.rough,.1,share);
        }
    }
    s.n = normalize(to_world(s.n));
    oColour = finish(light(s,rel,flat_n),rel,v_new);
}
`;
// A module's portrait, looking straight at it: what the walls beyond the modules' reach are painted with.
export const bakeVs = `
uniform vec4 uMesh;
uniform vec4 uSpan;
layout(location=0) in vec3 aPos;
layout(location=1) in uvec2 aMat;
layout(location=2) in vec3 aNor;
out vec3 vN;
out vec3 vP;
out float vAO;
flat out uint vMat;
void main() {
    vec3 q = aPos*uMesh.x;
    vN = aNor/127.; vP = q; vAO = float(aMat.y)/255.; vMat = aMat.x;
    gl_Position = vec4(q.x/uSpan.x*2.,q.y/uSpan.y*2.-1.,-q.z/2000.,1.);
}
`;
export const bakeFs = `
uniform sampler2DArray tColour;
uniform sampler2D tMats;
in vec3 vN;
in vec3 vP;
in float vAO;
flat in uint vMat;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
layout(location=2) out vec4 o2;
void main() {
    vec3 n = normalize(vN);
    o0 = vec4(0.);
    o2 = vec4(0.);
    o1 = vec4(n.xy*.5+.5,max(n.z,0.),vAO);
    if (vMat == 0u) o2.x = 1.; else if (vMat == 1u) o2.y = 1.; else if (vMat == 2u || vMat == 6u) o2.z = 1.; else if (vMat == 3u) o2.w = 1.;
    else if (vMat == 4u) o0.a = 1.;
    else if (vMat == 5u) o0.a = .5;
    else {
        vec4 a = texelFetch(tMats,ivec2(0,int(vMat)),0), b = texelFetch(tMats,ivec2(1,int(vMat)),0);
        vec3 c = b.rgb;
        if (a.x >= 0.) c *= textureLod(tColour,vec3(vP.xy*a.y,a.x),1.).rgb;
        o0.rgb = sqrt(c);
    }
}
`;
// The country beyond the plan.
export const landVs = `
uniform vec4 uGrid;         // first corner, step (units), corners a side
uniform sampler2D tHigh;
out vec3 v_rel;
out vec3 v_nor;
out vec2 v_shore;           // blocks to the coast, to the river's middle
void main() {
    int side = int(uGrid.w);
    ivec2 i = ivec2(gl_VertexID/side,gl_VertexID%side), m = ivec2(side-1);
    #define H(d) texelFetch(tHigh,clamp(i+d,ivec2(0),m).yx,0).r
    vec3 p = vec3(uGrid.x+float(i.x)*uGrid.z,H(ivec2(0)),uGrid.y+float(i.y)*uGrid.z);
    v_nor = normalize(vec3(H(ivec2(-1,0))-H(ivec2(1,0)),2.*uGrid.z,H(ivec2(0,-1))-H(ivec2(0,1))));
    v_shore = texelFetch(tHigh,i.yx,0).gb/32.;
    v_rel = p-CAM;
    gl_Position = clip_pos(v_rel);
}
`;
export const landFs = common + `
in vec3 v_rel;
in vec3 v_nor;
in vec2 v_shore;
void main() {
#ifdef MEADOW
    if (year_here(CAM.xz+v_rel.xz) > 254.5) discard;                // no grass on the river
#else
    float dry = min(v_shore.x,abs(v_shore.y)-8.6);
    if (dry < 0.) discard;                                          // the sea lies under it
#endif
    vec3 p = CAM+v_rel, n = normalize(v_nor), c = country(p.xz,v_rel,clamp((1.-n.y)*18.,0.,.5));
#ifndef MEADOW
    c = mix(vec3(.34,.29,.19),c,smoothstep(1.2,3.4,dry+noise(p.xz*.0011)*1.6));
#endif
    vec3 warm = mix(vec3(2.15,1.86,1.42),vec3(2.7,1.30,.56),AMBER), sky = mix(vec3(.30,.37,.49),vec3(.030,.040,.068),NIGHT);
    float sh = DAY > .01 ? sunlight(v_rel,n)*DAY : 0.;
    oColour = finish(c*(sky*1.02+warm*max(dot(n,SUN),0.)*sh),v_rel,0.);
}
`;
export const seaVs = `
out vec3 v_rel;
void main() {
    int i = gl_VertexID;
    i = i < 3 ? i : (i == 3 ? 2 : (i == 4 ? 1 : 3));
    vec2 q = (vec2(i&1,i>>1)*2.-1.)*REACH;
    v_rel = vec3(q.x,-2560.-CAM.y,q.y);
    gl_Position = clip_pos(v_rel);
}
`;
export const seaFs = common + `
in vec3 v_rel;
struct Surf { vec3 c; vec3 n; float rough, metal, ao; vec3 emit; float mirror; };
` + water + `
void main() {
    Surf s = Surf(vec3(0.),vec3(0.,1.,0.),.1,0.,1.,vec3(0.),0.);
    water(v_rel,CAM+v_rel,s);
    oColour = finish(s.emit,v_rel,0.);
}
`;
export const skyVs = `
uniform mat4 uBack;
out vec3 v_ray;
void main() {
    vec2 q = vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;
    vec4 a = uBack*vec4(q,1.,1.);
    v_ray = a.xyz/a.w;
    gl_Position = vec4(q,1.,1.);
}
`;
export const skyFs = common + `
in vec3 v_ray;
void main() {
    vec3 d = normalize(v_ray), c = mix(MIST.rgb,heavens(d),smoothstep(-.01,.30,d.y));
    vec2 q = d.xz/max(d.y,.015)*1.1+TIME*.004+CAM.xz*1.2e-6;
#if Q > 0
    float k = noise(q)*.5+noise(q*2.3+5.)*.27+noise(q*5.1+9.)*.15+noise(q*11.+2.)*.08;
#else
    float k = noise(q)*.6+noise(q*2.9+5.)*.34;
#endif
    float s = dot(d,SUN), cloud = smoothstep(.50,.80,k)*smoothstep(.02,.22,d.y), lit_ = .5+.5*max(0.,s);
    vec3 cc = mix(mix(vec3(.78,.82,.88),vec3(1.1,1.06,1.),lit_),vec3(1.15,.58,.34)*(.5+lit_*.7),AMBER)*(1.-NIGHT)+vec3(.022,.028,.045)*NIGHT;
    c = mix(c,cc,cloud*.72);
    c += vec3(1.6,1.25,.8)*(pow(max(s,0.),900.)*3.+pow(max(s,0.),24.)*.12)*DAY*(1.-.8*cloud);
    if (NIGHT > .3) {
        vec2 g = vec2(atan(d.x,d.z)*90.,asin(d.y)*110.), i = floor(g);
        uint h = hash(uint(int(i.x)+2048)*7919u^uint(int(i.y)+2048)*104729u);
        float r = length((g-i-.5-(vec2(h&255u,(h>>8)&255u)/255.-.5)*.8)*vec2(max(.15,sqrt(1.-d.y*d.y)),1.)), b = float((h>>16)&255u)/255.;
        c += step(.86,rnd(h))*(.15+1.1*b*b*b)*smoothstep(.075,.0,r)*(NIGHT-.3)*(1.-cloud)*smoothstep(.02,.3,d.y);
        float a = dot(d,normalize(vec3(.45,.42,.55)));              // a moon
        c += vec3(.9,.88,.78)*NIGHT*smoothstep(.99985,.99988,a)+vec3(.10,.11,.13)*pow(max(a,0.),500.)*NIGHT;
    }
    oColour = finish(c,d,0.);
}
`;
// The lamps themselves as points of light, so a far street still sparkles.
export const glowVs = `
layout(location=0) in vec4 aLamp;
layout(location=1) in vec4 aTone;
out vec3 v_tone;
out vec2 v_q;
void main() {
    vec3 rel = aLamp.xyz-CAM;
    float d = length(rel), size = max(300./d*PORT.z,1.5);
    gl_Position = clip_pos(rel*(1.-min(.02,300./d)));
    v_q = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
    gl_Position.xy += v_q*size*2.8/PORT.xy*2.*gl_Position.w;
    v_tone = aTone.rgb*exp(-d/CLEAR)*min(1.3,.35+d/110000.)*smoothstep(2500.,12000.,d)*LAMPS*(1.-smoothstep(.8*REACH,REACH,d));
    if (LAMPS <= 0. || aTone.a < 0.) gl_Position = vec4(2.,2.,2.,1.);
}
`;
export const glowFs = `
in vec3 v_tone;
in vec2 v_q;
out vec4 oColour;
void main() {
    float r = dot(v_q,v_q), k = max(0.,1.-r);
    oColour = vec4(v_tone*(k*k*.5+smoothstep(.12,.02,r)*.7),0.);
}
`;

shader_type spatial;
render_mode cull_disabled, diffuse_burley;
uniform int finish = 0;
uniform float stop_light = 0.0;
varying vec3 local_pos;
void vertex() {
    local_pos=VERTEX;
}
void fragment(){
    vec3 n=normalize(NORMAL);
    if (!FRONT_FACING) n=-n;
    vec3 reflected=mat3(INV_VIEW_MATRIX)*reflect(-VIEW,n);
    float rim=pow(1.-clamp(dot(n,VIEW),0.,1.),3.);
    float sky=smoothstep(-.13,.52,reflected.y);
    vec3 light=mix(vec3(.063,.075,.10),vec3(.38,.60,.82),sky);
    float horizon=exp(-18.*abs(reflected.y-.23));
    if (finish==1) {
        ALBEDO=COLOR.rgb*(.57+.43*smoothstep(.20,.97,local_pos.y));
        ROUGHNESS=.25;
        METALLIC=.22;
        SPECULAR=.48;
        EMISSION=light*(.035+.23*rim)+vec3(.12)*horizon;
    } else if (finish==2) {
        ALBEDO=vec3(.027,.054,.078);
        ROUGHNESS=.29;
        SPECULAR=.29;
        float gradient=smoothstep(.85,1.45,local_pos.y);
        float lines=1.-smoothstep(.0,.10,abs(fract(local_pos.y*23.)-.5));
        EMISSION=light*(.08+.19*gradient+.35*rim)+vec3(.046)*horizon+vec3(.016)*lines;
    } else {
        ALBEDO=vec3(.51,.015,.006);
        ROUGHNESS=.3;
        EMISSION=vec3(.55,.025,.008)+vec3(1.,.19,.055)*stop_light;
    }
    NORMAL=n;
}

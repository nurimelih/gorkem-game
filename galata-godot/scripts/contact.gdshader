shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
void fragment() {
    vec2 edge=abs(UV*2.0-1.0);
    float d=length(max(edge-vec2(.45,.63),vec2(0.0))*vec2(1.8,2.7));
    ALBEDO=vec3(.022,.026,.032);
    ALPHA=.58*(1.-smoothstep(.08,1.,d));
}

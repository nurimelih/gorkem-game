shader_type spatial;
render_mode world_vertex_coords, cull_disabled, diffuse_lambert;
#include "res://scripts/warp.gdshaderinc"
uniform sampler2D surface : source_color, filter_linear_mipmap, repeat_disable;
varying float fade;

void vertex() {
    VERTEX=bend_street(VERTEX);
    fade=smoothstep(25.,40.,distance(VERTEX,CAMERA_POSITION_WORLD));
}
void fragment() {
    if(fade>.999) discard;
    vec4 leaf=texture(surface,UV);
    if (leaf.a<.38+fade*.62) discard;
    ALBEDO=COLOR.rgb*leaf.rgb;
    EMISSION=ALBEDO*.23;
    NORMAL=normalize(NORMAL*(FRONT_FACING ? .5 : -.5)+VIEW_MATRIX[1].xyz);
    ROUGHNESS=.92;
}

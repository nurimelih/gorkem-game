shader_type spatial;
render_mode world_vertex_coords, cull_back, diffuse_lambert;
#include "res://scripts/warp.gdshaderinc"
uniform sampler2D surface : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform bool canvas_uv=false;
uniform bool textured = false;
uniform bool moving = false;
void vertex(){
    if (canvas_uv) UV.y=1.0-UV.y;
    if (!moving) {
        VERTEX=bend_street(VERTEX);
    }
}
void fragment(){
    ALBEDO=COLOR.rgb;
    if (textured) ALBEDO*=texture(surface,UV).rgb;
    ROUGHNESS=moving ? .46 : .88;
}

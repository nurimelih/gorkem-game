vec3 bend_street(vec3 p) {
    float x=p.x, z=p.z;
    float shore=smoothstep(74.,122.,abs(mod(x+106.,432.)-216.));
    return p + vec3(8.*sin(z*.044)+3.*sin(z*.076),
      shore*(4.4*sin(z*.038)+3.6*sin(x*.041)),8.*sin(x*.042));
}

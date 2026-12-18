// Positions are in the unbent street grid, like vehicle collision tests.
export function danger(point, vehicles) {
  let nearest = null;
  for (const {g,speed} of vehicles) {
    const x = point.x-g.position.x, z = point.z-g.position.z;
    if (x*x+z*z > 300) continue;
    const yaw = g.rotation.y, sign = speed < 0 ? -1 : 1;
    const dx = Math.cos(yaw), dz = -Math.sin(yaw);
    const side = dx*x+dz*z, along = sign*(dz*x-dx*z);
    if (Math.abs(side)>1.62 || along < -2.25) continue;
    const contact = Math.abs(side)<1.19 && along<2.18;
    if (!contact && (Math.abs(speed)<.45 || along<0 || along>2.5+Math.abs(speed)*.7)) continue;
    const time = contact ? 0 : (along-2.18)/Math.abs(speed);
    if (!nearest || time<nearest.time) nearest = {time,contact,dx,dz,side};
  }
  return nearest;
}

export function react(p, dt, vehicles, clear) {
  const pos = p.g.position, threat = danger(pos,vehicles);
  p.down = Math.max(0,(p.down || 0)-dt);
  if (threat?.contact) p.down = .7;
  if (p.down) return 'down';
  if (!threat) return 'walk';
  const {dx,dz,side} = threat;
  const step = dt*(p.kind ? 6.8 : 4.9);
  for (const dir of side<0 ? [-1,1] : [1,-1]) {
    const span = dir*1.95-side;
    if (Math.abs(span) > 2.4 || !clear(pos.x+dx*span,pos.z+dz*span)) continue;
    const x=pos.x+dx*dir*step, z=pos.z+dz*dir*step;
    if (!clear(x,z)) continue;
    p.g.rotation.y = Math.atan2(-dx*dir,-dz*dir);
    pos.x=x; pos.z=z;
    return 'flee';
  }
  if (threat.time<.26) {
    p.down=.65;
    return 'down';
  }
  return 'wait';
}

import { east, south, district } from './streets.js';

// Weigh all nearby blocks, including neighbours across the street.
export function soundscape(x,z) {
  const i=east.index(x), j=south.index(z);
  let park=0, square=0, coast=0;
  for (let a=i-1;a<=i+1;a++) for (let b=j-1;b<=j+1;b++) {
    const dx=Math.max(0,east.at(a)+5-x,x-east.at(a+1)+5);
    const dz=Math.max(0,south.at(b)+5-z,z-south.at(b+1)+5);
    const distance=Math.hypot(dx,dz);
    const weight=Math.max(0,1-distance/24);
    switch (district(a,b)) {
      case 'sahil': coast=Math.max(coast,1-distance/32);break;
      case 'park': park=Math.max(park,weight);break;
      case 'meydan': square=Math.max(square,weight);break;
    }
  }
  if (Math.abs(x)<25 && z<-58 && z>-85) square=1;
  const urban=1-.8*Math.max(park,coast);
  return {street:.56*urban,crowd:(.36+.54*square)*urban,birds:.12+.78*park,harbor:.93*coast};
}

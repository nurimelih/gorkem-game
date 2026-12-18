// Godot-only art pass. Keeps the original street layout and animation pivots.
export function art(T, RoundedBoxGeometry) {
  const group=()=>new T.Group();
  const vec=(...p)=>new T.Vector3(...p);
  const material=(color,kind='')=>{
    const m=new T.MeshStandardMaterial({color});
    m.name=kind;
    return m;
  };
  function put(parent,shape,color,pos,scale=[1,1,1]){
    const m=new T.Mesh(shape,color.isMaterial?color:material(color));
    m.position.set(...pos);
    m.scale.set(...scale);
    parent.add(m);
    return m;
  }
  const cube=new T.BoxGeometry(), ball=new T.SphereGeometry(1,10,7);
  const box=(g,c,p,s)=>put(g,cube,c,p,s);
  const oval=(g,c,p,s)=>put(g,ball,c,p,s);
  function rod(g,c,from,to,r1,r2=r1,segments=8){
    const a=vec(...from),b=vec(...to);
    const m=put(g,new T.CylinderGeometry(r2,r1,a.distanceTo(b),segments),c,a.clone().lerp(b,.5).toArray());
    m.quaternion.setFromUnitVectors(vec(0,1,0),b.sub(a).normalize());
    return m;
  }
  function rng(x,z){
    let seed=(Math.floor(x*4711)^Math.floor(z*8573))>>>0;
    return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }
  const queue=[];
  const flush=g=>{for(const o of queue)g.add(o);queue.length=0;};
  const bark=0x684b39;
  function tree(x,z,base,fork,spread,tall,tone,phase){
    const g=group(), random=rng(x,z);
    g.position.set(x,base,z);queue.push(g);
    const h=fork-base-.3;
    const joint=[random()*.3-.15,h,.14];
    rod(g,bark,[0,.31,0],[0,.8,0],.245,.155);
    rod(g,bark,[0,.8,0],joint,.16,.128);
    const palette=tone?[0x31583a,0x497c47,0x79a750]:[0x395523,0x659138,0xa3bd4a];
    for(let i=0;i<8;i++){
      const a=phase+i*2.4;
      const reach=(tall?.69:1)*spread*Math.sqrt(i/6);
      const y=h+(tall?3.7:2.65)*(1-i/13)+random()*.57;
      const cx=Math.sin(a)*reach, cz=Math.cos(a)*reach;
      const mid=[cx*.6,(h+y)*.5,cz*.46];
      rod(g,bark,joint,mid,.092,.065,6);
      rod(g,bark,mid,[cx,y,cz],.067,.019,5);
      // Uneven masses plus small peripheral sprays avoid a faceted silhouette.
      const radius=.9+random()*.34;
      for(let k=0;k<5;k++){
        const angle=k*2.4;
        const dy=k/2.5-.8;
        const r=k ? .39+random()*.33 : 1;
        const offset=k ? radius*(.67+random()*.35):0;
        const geometry=new T.IcosahedronGeometry(1,k===0?1:0);
        const p=geometry.attributes.position;
        for(let n=0;n<p.count;n++){
          const v=vec().fromBufferAttribute(p,n);
          v.multiplyScalar(1+.16*Math.sin(v.x*7+v.y*13+v.z*3+a));
          p.setXYZ(n,v.x,v.y,v.z);
        }
        geometry.computeVertexNormals();
        const col=new T.Color(palette[k===0?1:dy<-.25?0:dy>.67?2:1]).multiplyScalar(.8+random()*.32);
        put(g,geometry,col,[cx+Math.sin(angle)*offset,y+(k?dy*.77:0),cz+Math.cos(angle)*offset],[r*radius,r*(tall?1.45:1.02),r*radius]);
      }
      for(let k=0;k<13;k++){
        const angle=k*2.4+i, dy=random()*2-1, horizontal=Math.sqrt(1-dy*dy);
        const reach=radius*(.72+random()*.4);
        const point=[cx+Math.sin(angle)*horizontal*reach,y+dy*reach,cz+Math.cos(angle)*horizontal*reach];
        const size=1.2+random()*.98;
        const leaves=material(palette[dy<-.45?0:dy>.45?2:1],'leaves');
        const card=put(g,new T.PlaneGeometry(size,size),leaves,point);
        card.rotation.set(.3+random()*1.25,angle,random()-.5,'YXZ');
      }
    }
  }
  function facade(x,z,w,d,h,shop){
    const g=group();g.position.set(x,0,z);queue.push(g);
    const rand=rng(x,z);
    const stone=[0xd8c4a4,0xe8dcc9,0xb6a188][Math.floor(rand()*3)];
    const iron=0x253539;
    const wood=[0x673f2c,0x265655,0x293e4e,0x703837][Math.floor(rand()*4)];
    const roof=rand()>.4?0x874639:0x534b48;
    box(g,stone,[0,h-.17,0],[w+.46,.14,d+.46]);
    box(g,roof,[0,h+.14,0],[w+.15,.25,d+.15]);
    box(g,stone,[0,.43,0],[w+.14,.36,d+.14]);
    for(const side of [0,1,2,3]){
      const f=group(), along=side%2===0;
      const span=along?w:d,depth=(along?d:w)/2;
      f.rotation.y=side*Math.PI/2;g.add(f);
      const place=(c,u,y,v,b,t,r)=>box(f,c,[u,y,depth+v],[b,t,r]);
      for(const s of [-1,1]){
        place(stone,s*(span/2-.18),h/2,.056,.31,h,.145);
        place(iron,s*(span/2-.4),h/2,.11,.075,h,.075);
      }
      // Plinth, dressed corners, cornices, glazed entrances and recessed shop bays.
      for(let y=5.5;y<h-.7;y+=2.45)place(stone,0,y,.065,span,.08,.18);
      const n=Math.floor(span/2.15);
      for(let k=0;k<n;k++){
        const u=(k-(n-1)*.5)*span/n;
        if (k%3===1){
          place(iron,u,3.39,1,1.72,.09,.09);
          for(const s of [-1,1])place(iron,u+.8*s,3.92,.51,.06,.052,.98);
          if (rand()>.28){
            place(0x995139,u,3.86,1.06,1.14,.18,.21);
            for(let j=0;j<5;j++){
              const q=u+(j-2)*.21;
              oval(f,0x446832,[q,4+.12*rand(),depth+1.09],[.15,.11,.13]);
              place(j%2?0xf67a60:0xf2c1ce,q,4.19,1.13,.105,.10,.11);
            }
          }
        }
        if (k%2===0)for(let y=4.3;y<h-1;y+=2.45){
          place(stone,u,y+.8,.1,1.37,.12,.24);
          place(stone,u,y+.91,.09,1.19,.10,.16);
        }
        if (side===shop && Math.abs(u)<3.45)continue;
        const door=k===Math.floor(n/2);
        const y=door?1.48:1.65;
        place(stone,u,y,.08,1.83,door?2.61:2.07,.18);
        place(wood,u,y,.18,1.61,door?2.52:1.89,.09);
        place(material(door?0xa2967d:0xa5b6c7,'paint1'),u,door?1.84:y,.238,1.37,1.56,.04);
        if(!door)place(wood,u,y,.292,1.39,.045,.056);
        place(wood,u,y,.28,.068,door?2.5:1.88,.07);
        place(wood,u,2.08,.28,1.54,.067,.07);
        place(stone,u,door?.31:.67,.21,1.88,.15,.44);
        if (door)place(0xc5a464,u+.13,1.21,.31,.048,.36,.07);
      }
      if(side===shop){
        for(let k=-6;k<=6;k++){
          const c=k%2?0xffe0af:wood;
          place(c,k*.405,2.41,.71,.407,.08,1.19).rotation.x=.15;
          place(c,k*.405,2.25,1.29,.407,.17,.045);
        }
      }
    }
  }
  return {tree,facade,flush,group,put,material,rod,box,oval,vec,round:(g,c,p,s,r=.04)=>put(g,new RoundedBoxGeometry(...s,2,r),c,p)};
}

// A series of rounded, tapered sections. Local Y is the long axis.
function loft(T,A,g,c,rows,n=16,exponent=1){
  const positions=[],uv=[],ix=[];
  const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),exponent);
  rows.forEach(([y,rx,rz,shift=0],j)=>{
    for(let k=0;k<n;k++){
      const angle=2*Math.PI*k/n;
      positions.push(rx*curve(Math.cos(angle)),y,shift+rz*curve(Math.sin(angle)));
      uv.push(k/n,j/(rows.length-1));
      const a=n*j+k,b=n*j+(k+1)%n;
      if(j>0)ix.push(a-n,a,b,b,b-n,a-n);
      if(k>0 && k<n-1 && j===0)ix.push(0,k,k+1);
      if(k>0 && k<n-1 && j===rows.length-1)ix.push(j*n,a+1,a);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();
  return A.put(g,geo,c,[0,0,0]);
}

export function vehicle(T,A,style,color,wheels,plate,sign){
  const {group,material,round,box,rod,oval}=A;
  const g=group(), taxi=style==='taxi', wagon=style==='wagon',sport=style==='player';
  const paint=material(color,'enamel'),rubber=0x181c24,chrome=0xc3c7cb;
  const glass=material(0x1e3649,'glass'), red=material(0xff221b,'lens');
  const roof=wagon?1.48:sport?1.32:1.41;
  const back=wagon?1.49:sport?.75:.92, bottom=wagon?1.72:1.44;
  const body=(m,rows)=>loft(T,A,g,m,rows,40,.33);
  body(rubber,[[.18,.817,1.72],[.25,.89,1.91],[.32,.92,1.94]]);
  body(paint,[[.24,.865,1.87],[.32,.93,1.95],[.46,.952,1.965],[.54,.921,1.909],[.7,.952,1.915],[.79,.929,1.88],[.85,.872,1.77],[.873,.756,1.64]]);
  const cab=(y,w,f,b)=>[y,w,(b-f)/2,(b+f)/2];
  body(rubber,[cab(.848,.848,-1.145,bottom+.04),cab(.899,.844,-1.096,bottom+.02)]);
  body(glass,[cab(.892,.832,-1.1,bottom),cab(roof-.124,.734,-.61,back+.126),cab(roof-.064,.702,-.514,back)]);
  body(paint,[cab(roof-.074,.712,-.536,back+.026),cab(roof-.025,.697,-.485,back),cab(roof,.604,-.39,back-.094)]);
  // Hood, sill trim, wheel openings, pillars, mirrors and shut lines.
  for(const s of [-1,1]){
    rod(g,paint,[s*.759,.863,-.99],[s*.651,roof-.065,-.43],.05,.036);
    rod(g,paint,[s*.778,.88,bottom-.14],[s*.657,roof-.056,back-.041],.095,.061);
    rod(g,rubber,[s*.833,.897,.13],[s*.708,roof-.055,.17],.045,.045);
    rod(g,chrome,[s*.833,.889,-.83],[s*.833,.889,bottom-.23],.013);
    rod(g,rubber,[s*.91,.81,-.035],[s*.945,.30,-.035],.009);
    box(g,chrome,[s*.926,.301,0],[.032,.043,1.67]);
    for(const z of [-.17,.73])round(g,chrome,[s*.942,.767,z],[.03,.041,.18],.014);
    round(g,paint,[s*.955,.974,-.628],[.228,.119,.19],.057);
    round(g,glass,[s*.959,.977,-.54],[.176,.084,.03],.015);
    rod(g,rubber,[s*.8,.888,-.68],[s*.914,.957,-.63],.033);
    for(const z of [-1.13,1.18]){
      const arch=new T.TorusGeometry(.36,.041,5,16,Math.PI);
      A.put(g,arch,rubber,[s*.936,.327,z]).rotation.y=Math.PI/2;
    }
    rod(g,paint,[s*.45,.878,-1.745],[s*.59,.878,-1.033],.014);
    if (wagon)rod(g,chrome,[s*.54,roof+.024,-.32],[s*.54,roof+.024,1.32],.025);
    // Rounded wraparound lamps and light guides.
    const panel=round(g,0x460e1a,[s*.598,.672,1.867],[.589,.172,.134],.055);
    panel.rotation.y=s*.195;
    for(const y of [.644,.714]){
      const strip=round(g,red,[s*.60,y,1.938],[.507,.025,.032],.011);
      strip.rotation.y=s*.195;
    }
    rod(g,red,[s*.835,.632,1.896],[s*.835,.72,1.896],.016);
    const head=round(g,0x223449,[s*.636,.686,-1.858],[.496,.153,.146],.056);
    head.rotation.y=-s*.22;
    for(const dx of [-.075,.073])oval(g,0xd6ecf7,[s*(.62+dx),.69,-1.928+dx*.21],[.054,.046,.025]);
    rod(g,0xffedc1,[s*.436,.647,-1.98],[s*.84,.65,-1.886],.014);
    round(g,rubber,[s*.698,.376,1.886],[.193,.047,.058],.02);
    rod(g,chrome,[s*.606,.243,1.81],[s*.606,.243,1.965],.066);
    rod(g,0x131921,[s*.606,.243,1.96],[s*.606,.243,1.97],.049);
  }
  round(g,rubber,[0,.622,-1.924],[.817,.25,.072],.035);
  for(let i=-4;i<=4;i++)box(g,chrome,[i*.078,.62,-1.963],[.011,.18,.013]);
  round(g,rubber,[0,.498,1.946],[.608,.18,.065],.025);
  box(g,plate,[0,.50,1.984],[.525,.129,.017]);
  box(g,plate,[0,.38,-1.969],[.487,.119,.017]);
  oval(g,chrome,[0,.722,1.93],[.063,.034,.02]);
  box(g,0x232a33,[0,.721,1.949],[.061,.018,.006]);
  round(g,paint,[0,.87,1.745],[1.55,.06,.167],.029);
  if (sport)round(g,rubber,[0,.904,1.779],[1.55,.027,.104],.01);
  if (taxi)box(g,sign,[0,roof+.094,.28],[.53,.186,.22]);
  if (!taxi)rod(g,rubber,[0,roof-.01,back-.26],[0,roof+.123,back-.17],.032,.007);
  for(const hub of wheels){
    hub.position.x=Math.sign(hub.position.x)*.867;
    g.add(hub);
  }
  return g;
}

export function citizen(T,A,index,jacket,skin){
  const {group,oval,rod,box}=A;
  const g=group(),limbs=[];
  const longHair=[2,4,6].includes(index);
  const pants=[0x27364c,0x434853,0x43302a,0x28323d][index%4];
  const hair=[0x382724,0x1d1919,0x683929,0x544840,0xc69352,0x392e29,0x251b17][index];
  const shoe=index%2?0x3b2a22:0x20202a;
  const coat=longHair?.186:.214;
  loft(T,A,g,pants,[[.79,.142,.107],[.9,.179,.118],[1.03,.151,.103]],12);
  loft(T,A,g,jacket,[[longHair?.715:.875,.194,.134],[1.02,.159,.117],[1.19,coat,.131],[1.337,coat+.016,.121],[1.405,.103,.093]],14);
  rod(g,skin,[0,1.37,0],[0,1.53,0],.073,.066);
  loft(T,A,g,skin,[[1.444,.06,.067,-.043],[1.508,.109,.115,-.02],[1.605,.128,.13],[1.686,.119,.129],[1.733,.068,.083]],14);
  oval(g,hair,[0,1.696,.019],[.138,.091,.139]);
  oval(g,hair,[0,1.618,.084],[.134,.127,.076]);
  oval(g,hair,[.058,1.687,-.079],[.091,.046,.078]).rotation.z=.27;
  if(longHair){
    oval(g,hair,[0,1.516,.114],[.143,.201,.073]);
    if(index===2)oval(g,hair,[0,1.77,.092],[.08,.074,.089]);
  }
  oval(g,skin,[0,1.559,-.133],[.019,.024,.022]);
  rod(g,0x944e40,[-.024,1.516,-.136],[.024,1.516,-.136],.005);
  for(const s of [-1,1]){
    oval(g,skin,[s*.126,1.565,0],[.021,.038,.025]);
    oval(g,0x302523,[s*.05,1.592,-.122],[.012,.009,.009]);
    rod(g,hair,[s*.027,1.618,-.131],[s*.072,1.617,-.115],.006);
    rod(g,0xece4cc,[s*.093,1.395,-.042],[0,1.288,-.136],.021);
  }
  rod(g,0x35353a,[0,1.288,-.133],[0,.918,-.133],.007);
  if(index%3===0){
    oval(g,0x393538,[0,1.127,.157],[.166,.238,.107]);
    for(const s of [-1,1])rod(g,0x393538,[s*.147,1.368,-.085],[s*.123,1.096,-.086],.025);
  }
  for(const arm of [false,true])for(const s of [-1,1]){
    const pivot=group();limbs.push(pivot);g.add(pivot);
    if(arm){
      pivot.position.set(s*(coat-.004),1.315,0);
      oval(pivot,jacket,[0,0,0],[.077,.084,.081]);
      rod(pivot,jacket,[0,0,0],[s*.046,-.256,.034],.076,.058);
      rod(pivot,jacket,[s*.046,-.256,.034],[s*.044,-.477,-.064],.061,.046);
      oval(pivot,skin,[s*.044,-.529,-.077],[.038,.073,.049]);
    }else{
      pivot.position.set(s*.093,.862,0);
      rod(pivot,pants,[0,0,0],[0,-.39,-.029],.091,.071);
      rod(pivot,pants,[0,-.39,-.029],[0,-.77,.009],.072,.053);
      oval(pivot,shoe,[0,-.796,-.044],[.067,.065,.136]);
      box(pivot,0xbcb4a2,[0,-.846,-.043],[.117,.026,.218]);
    }
  }
  return {g,limbs};
}

// Branch silhouettes baked to a small alpha mask, shared by every tree.
export function leafMask(canvas) {
  const c=canvas.getContext('2d');
  let state=582;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function stem(x,y,a,len,depth){
    const tx=x+Math.sin(a)*len, ty=y-Math.cos(a)*len;
    c.lineWidth=depth+.7;c.strokeStyle='#696348';
    c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();
    if (depth>0) {
      for(const d of [-1,0,1])stem(tx,ty,a+d*(.52+rand()*.49),len*(.52+rand()*.24),depth-1);
    } else for(let i=0;i<9;i++) {
      const u=a+rand()*5-2.5;
      const px=tx+Math.sin(u)*(5+rand()*19),py=ty-Math.cos(u)*(5+rand()*19);
      if(px<10||py<10||px>246||py>246)continue;
      c.fillStyle=['#dce7bc','#859663','#ffffff','#bdce91','#95af7f'][Math.floor(rand()*5)];
      c.beginPath(); c.ellipse(px,py,3+rand()*3,6+rand()*6,u,0,Math.PI*2); c.fill();
    }
  }
  for(const t of [-.86,0,.86])stem(128,212,t,52,3);
  return canvas.toBuffer('image/png');
}

export function companion(T,A,i) {
  const {group,oval,rod,put}=A;
  const cat=i%2===0, fur=[0xd98948,0x6a4734,0xab9c89,0xca985e][i], socks=0xfbe7cc, nose=0x242022;
  const g=group(),limbs=[];
  oval(g,fur,[0,.49,0],[.212,.202,.444]);
  oval(g,socks,[0,.46,-.284],[.164,.19,.16]);
  oval(g,fur,[0,.711,-.362],[.222,.223,.22]);
  oval(g,socks,[0,.66,-.55],[.126,.086,cat?.075:.163]);
  oval(g,nose,[0,.69,cat?-.62:-.705],[.045,.031,.034]);
  for(const side of [-1,1]){
    oval(g,nose,[side*.097,.754,-.558],[.025,.03,.019]);
    oval(g,0xffffff,[side*.09,.763,-.575],[.009,.009,.005]);
    if(cat)put(g,new T.ConeGeometry(.095,.189,6),fur,[side*.136,.92,-.37]).rotation.z=-side*.23;
    else oval(g,0x432e2a,[side*.198,.739,-.374],[.067,.16,.098]).rotation.z=side*.19;
    for(const z of [-.25,.25]){
      const limb=group();limbs.push(limb);g.add(limb);limb.position.set(side*.121,.441,z);
      rod(limb,fur,[0,0,0],[0,-.36,0],.079,.043,7);
      oval(limb,socks,[0,-.389,-.016],[.069,.059,.086]);
    }
  }
  rod(g,0xb32e29,[0,.58,-.267],[0,.64,-.306],.206,.20,12);
  const tail=group();g.add(tail);tail.position.set(0,.54,.327);
  rod(tail,fur,[0,0,0],[0,.214,.213],.058,.044);
  rod(tail,fur,[0,.214,.213],[0,.45,cat?.178:.4],.044,.035);
  oval(tail,socks,[0,.45,cat?.178:.4],[.045,.057,.046]);
  return {g,limbs,tail};
}

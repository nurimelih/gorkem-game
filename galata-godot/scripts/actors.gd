extends Node3D
const City=preload("res://scripts/city.gd")
const LINES=[
	["Vapur kaçta kalkıyor?","On dakikaya burada."],
	["Günaydın! Çay içer misin?","Olur, iki şekerli olsun."],
	["Simit aldın mı?","Aldım, sıcacık!"],
	["Sahile inelim mi?","Olur, biraz yürüyelim."],
	["Şu kediyi gördün mü?","Yine peşimize takıldı."]]
var game
var shadow=PlaneMesh.new()
var traffic=[]
var people=[]
var pets=[]
var locals={}
var chat=[]
var turn=0
var phrase=0
var next_talk=1.7
var speaker=null
var speech=""
var last_cell=Vector2i(50000,50000)
var slowed=0

func actor(key,p):
	var body=game.city.model(key,true)
	add_child(body)
	if key.begins_with("pet"):
		var factor=.55 if int(key.right(1))%2==0 else .8
		body.scale=Vector3.ONE*factor
	var lamps=null
	if key in ["player","wagon","sedan","taxi"]:
		var contact=MeshInstance3D.new()
		contact.mesh=shadow
		contact.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		contact.visibility_range_end=28
		contact.position.y=.018
		body.add_child(contact)
		for mesh in body.find_children("*","MeshInstance3D",true,false):
			for k in mesh.mesh.get_surface_count():
				if mesh.mesh.surface_get_material(k).resource_name=="lens":
					lamps=mesh.get_surface_override_material(k).duplicate()
					mesh.set_surface_override_material(k,lamps)
	var joints=[]
	for i in 5:
		var joint=body.find_child("joint"+str(i),true,false)
		if joint: joints.append(joint)
	return {"body":body,"lamps":lamps,"p":p,"heading":0.0,"speed":0.0,"joints":joints,"key":key,"down":0.0,"talk":0.0,"phase":0.0,"flee":false}

func car_at(c,dt):
	var p=c.p
	if c.lamps!=null:
		var lit=game.braking if c.body==game.player.body else c.speed>0 and c.speed<3
		if c.get("lit",false)!=lit:
			c.lit=lit
			c.lamps.set_shader_parameter("stop_light",1.0 if lit else 0.0)
	var dir=Vector2.from_angle(c.heading-PI/2)
	var pos=City.world(p,.235 if City.pavement(p) else .018)
	var f=(City.world(p+dir)-City.world(p-dir)).normalized()
	var right=(City.world(p+dir.orthogonal())-City.world(p-dir.orthogonal())).normalized()
	c.body.transform=Transform3D(Basis.looking_at(f,f.cross(right).normalized()),pos)
	for wheel in c.joints: wheel.rotate_x(-c.speed*dt/.32)

func path_between(a:Vector2,b:Vector2):
	var path=Curve2D.new()
	path.bake_interval=.4
	var points=[Vector2(a.x,b.y),a,Vector2(b.x,a.y),b]
	for i in 4:
		var v=points[i]
		var u=v.move_toward(points[(i+3)%4],3.4)
		var w=v.move_toward(points[(i+1)%4],3.4)
		path.add_point(u,Vector2.ZERO,(v-u)*.65)
		path.add_point(w,(v-w)*.65)
	path.add_point(points[0].move_toward(points[3],3.4))
	return path

func motorist(path,progress,k):
	var car=actor(["taxi","wagon","sedan","player"][k%4],path.sample_baked(progress))
	car.merge({"path":path,"progress":progress,"cruise":6.3+fmod(k*.57,2.7)})
	car.speed=5.0
	traffic.append(car)
	return car

func resident(a,b,k,pet=false):
	var r=actor("pet"+str(k%4) if pet else "person"+str(1+k%6),a)
	r.merge({"a":a,"b":b,"t":randf(),"sign":1,"pet":pet,"pace":randf_range(.8,1.3)})
	r.p=a.lerp(b,r.t)
	if pet: pets.append(r)
	else: people.append(r)
	return r

func _ready():
	shadow.size=Vector2(2.55,4.72)
	shadow.subdivide_depth=3
	shadow.material=ShaderMaterial.new()
	shadow.material.shader=preload("res://scripts/contact.gdshader")

func start(main):
	game=main
	var routes=[path_between(Vector2(-27.9,-21.9),Vector2(-2.1,53)),path_between(Vector2(2.1,-21.9),Vector2(27.9,53)),path_between(Vector2(-27.9,-50.9),Vector2(27.9,-26.1)),path_between(Vector2(-32,-55),Vector2(32,57))]
	for k in 14:
		var route=routes[k%4]
		motorist(route,fmod(.08+.1*(k%4)+floor(k/4.0)/(4 if k%4<2 else 3),1)*route.get_baked_length(),k)
	for s in game.city.data.sidewalks:
		if absf(s[0])>37: continue
		for side in [-.36,.36]:
			resident(Vector2(s[0]+side,s[1]),Vector2(s[2]+side,s[3]),people.size())
	for x in [-10.15,-8.7,-3.4,3.4,8.7,10.15]:
		resident(Vector2(x,-64 if absf(x)>8 else -62),Vector2(x,-78 if absf(x)>8 else -64.4),people.size())
	for k in 14: resident(Vector2.ZERO,Vector2.RIGHT,k,true)

func meet():
	for p in people:
		if absf(p.a.x-6.25)<.5 and maxf(p.a.y,p.b.y)>48 and maxf(p.a.y,p.b.y)<49:
			p.t=(46.7-p.a.y)/(p.b.y-p.a.y)
			p.p=p.a.lerp(p.b,p.t)
			p.talk=3.0
	chat=[]
	next_talk=1.5
	speaker=null

func populate(p):
	var id=City.cell(p)
	if id==last_cell: return
	last_cell=id
	for key in locals.keys():
		if game.city.lots.has(key): continue
		for a in locals[key]:
			if a.has("path"): traffic.erase(a)
			else: people.erase(a)
			a.body.queue_free()
		locals.erase(key)
	for key in game.city.lots:
		if locals.has(key) or (key.x>=0 and key.x<4 and key.y>=0 and key.y<5): continue
		var lot=game.city.lots[key]
		var area=lot.area
		var h=City.seed_at(key.x,key.y)
		var edge=posmod(key.x-4,12)
		if lot.type=="bay" and edge==1: continue
		var left=(edge==0 if lot.type=="bay" else h%2==0)
		var x=area.position.x+6.45 if left else area.end.x-6.45
		locals[key]=[resident(Vector2(x,area.position.y+7),Vector2(x,area.end.y-7),h)]
		if lot.type!="bay" and h%3==0:
			var route=path_between(area.position+Vector2(2,2),area.end-Vector2(2,2))
			locals[key].append(motorist(route,route.get_baked_length()*(h%101)/101,h))

func place_pet(r,k,p):
	if r.a!=Vector2.ZERO and r.p.distance_to(p)<68: return
	var id=City.cell(p)
	var origin=City.bounds(id+Vector2i(k%3-1,int(k/3.0)%3-1)).position
	if k==0: origin=City.bounds(id).position
	if k==1: origin=City.bounds(id).position-Vector2(0,6)
	if k>=9: origin=City.bounds(id).end-Vector2(0,8+(k-9)*3)
	var slot=City.cell(origin)
	if City.kind(slot)=="bay": origin.x=City.axis(slot.x-posmod(slot.x-4,12))
	if origin.x==0 and origin.y< -58 and origin.y> -85: origin.x=-30
	r.a=origin-Vector2(4.6,0)
	r.b=origin+Vector2(4.6,0)
	r.p=r.a.lerp(r.b,r.t)
	r.down=0.0

func evade(r,cars,dt):
	r.down=maxf(0,r.down-dt)
	var best=1.0
	var side=Vector2.ZERO
	var distance=0.0
	for c in cars:
		if r.p.distance_squared_to(c.p)>300: continue
		var f=Vector2.from_angle(c.heading-PI/2)
		var offset=r.p-c.p
		var lateral=f.orthogonal().dot(offset)
		var ahead=f.dot(offset)*(-1 if c.speed<0 else 1)
		if absf(lateral)>1.62 or ahead< -2.25: continue
		if absf(lateral)<1.19 and ahead<2.18:
			r.down=.7
			break
		if absf(c.speed)<.45 or ahead<0: continue
		var t=(ahead-2.18)/absf(c.speed)
		if t<best and t<.72:
			best=t
			side=f.orthogonal()
			distance=lateral
	if r.down>0: return true
	if best==1.0: return false
	for dir in ([1,-1] if distance>=0 else [-1,1]):
		var target=r.p+side*(1.95*dir-distance)
		if game.city.blocked(target,.23): continue
		var step=r.p.move_toward(target,dt*(6.8 if r.pet else 4.9))
		if game.city.blocked(step,.2): continue
		r.heading=(step-r.p).angle()+PI/2
		r.p=step
		if r.pet and not r.flee and r.p.distance_to(game.subject().p)<13:
			game.sound.effect("cat" if int(r.key.right(1))%2==0 else "dog")
		return true
	if best<.26: r.down=.65
	return true

func stride(r,amount,dt):
	r.phase+=amount*dt
	var swing=sin(r.phase)*(.62 if amount>12 else .38) if amount>0 else 0.0
	for i in mini(4,r.joints.size()): r.joints[i].rotation.x=swing if i==0 or i==3 else -swing
	if r.joints.size()>4: r.joints[4].rotation.z=.38*sin(r.phase)
	var dir=Vector2.from_angle(r.heading-PI/2)
	var pos=City.world(r.p,.24 if City.pavement(r.p) else .012)
	var front=City.world(r.p+dir)-City.world(r.p)
	r.body.rotation.y=atan2(-front.x,-front.z)
	r.body.rotation.x=lerpf(r.body.rotation.x,-PI/2 if r.down>0 and not r.pet else 0.0,minf(1,dt*20))
	if r.pet: r.body.scale.y=lerpf(r.body.scale.y,r.body.scale.x*(.23 if r.down>0 else 1.0),minf(1,dt*25))
	if not r.pet:
		r.body.rotation.z=.026*sin(r.phase) if amount>0 and r.down<=0 else 0.0
		pos.y-=.84*(1.0-cos(swing))
	pos.y+=absf(sin(r.body.rotation.x))*.16+absf(swing)*.048
	r.body.position=pos

func talk(dt,p):
	next_talk-=dt
	if chat.size() and (not is_instance_valid(chat[turn].body) or chat[turn].flee or chat[turn].p.distance_to(p)>23):
		chat=[]
		next_talk=3
		speaker=null
	if next_talk>0:return
	if chat.size() and turn==1:
		chat=[]
		speaker=null
		next_talk=6
		phrase=(phrase+1)%LINES.size()
		return
	if chat.is_empty():
		var nearby=[]
		for r in people:
			if r.p.distance_to(p)<19 and not r.flee and game.camera.is_position_in_frustum(r.body.position+Vector3.UP*2):
				for q in nearby:
					if q.p.distance_to(r.p)<3.7:
						chat=[q,r]
						break
				if chat.size():break
				nearby.append(r)
		if chat.is_empty():
			next_talk=.5
			return
		turn=0
		for i in 2:
			chat[i].talk=4.6
			chat[i].heading=(chat[1-i].p-chat[i].p).angle()+PI/2
	else: turn=1
	speaker=chat[turn].body
	speech=LINES[phrase][turn]
	game.sound.speak(speech,turn==1)
	next_talk=2.3

func tick(dt,p,running):
	populate(p)
	var cars=game.garage+traffic
	slowed=0
	for c in traffic:
		var length=c.path.get_baked_length()
		var ahead=c.path.sample_baked(fmod(c.progress+5.2,length))
		var close=c.path.sample_baked(fmod(c.progress+2.7,length))
		var speed=c.cruise
		for other in cars:
			if other.body==c.body or other.p.distance_squared_to(c.p)>64: continue
			if other.p.distance_squared_to(close)<2.6: speed=0.0
			elif other.p.distance_squared_to(ahead)<5: speed=minf(speed,2.5)
		if game.walking and game.walker.p.distance_to(close)<1.5: speed=0.0
		if speed<c.cruise: slowed+=1
		c.speed=lerpf(c.speed,speed,1-exp(-4.3*dt))
		c.progress=fmod(c.progress+c.speed*dt,length)
		c.p=c.path.sample_baked(c.progress)
		c.heading=(c.path.sample_baked(fmod(c.progress+.35,length))-c.p).angle()+PI/2
		c.body.visible=c.p.distance_to(p)<82
		if c.body.visible: car_at(c,dt)
	for k in pets.size(): place_pet(pets[k],k,p)
	for r in people+pets:
		r.body.visible=r.p.distance_to(p)<55
		if not r.body.visible:continue
		r.talk-=dt
		r.flee=evade(r,cars,dt)
		if not r.flee and r.talk<=0:
			var target=r.a.lerp(r.b,r.t)
			if r.p.distance_to(target)<.13:
				r.t+=r.sign*dt*r.pace/r.a.distance_to(r.b)
				if r.t>=1 or r.t<=0:
					r.sign*=-1
					r.t=clampf(r.t,0,1)
			target=r.a.lerp(r.b,r.t)
			r.heading=(target-r.p).angle()+PI/2
			r.p=r.p.move_toward(target,dt*2.4)
		stride(r,0 if r.down>0 or r.talk>0 else (19 if r.flee else 8.6),dt)
	if running: talk(dt,p)

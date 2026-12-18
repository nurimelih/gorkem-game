extends Node3D

const City=preload("res://scripts/city.gd")
const Actors=preload("res://scripts/actors.gd")
const Sound=preload("res://scripts/sound.gd")
const Hud=preload("res://scripts/hud.gd")
const HOMES=[Vector2(0,61),Vector2(-4.45,61.2),Vector2(4.45,3),Vector2(34.45,-37)]
const CARS=["player","taxi","wagon","sedan"]
const NAMES=["Görkem’in arabası","Sarı taksi","Mavi station wagon","Yeşil sedan"]
var city=City.new()
var actors=Actors.new()
var sound=Sound.new()
var hud=Hud.new()
var camera=Camera3D.new()
var marker=Node3D.new()
var diamond=MeshInstance3D.new()
var garage=[]
var player
var walker
var walking=false
var state="intro"
var lab=false
var elapsed=0.0
var checkpoint=0
var saved=HOMES[0]
var photos=[]
var notice=""
var until=0.0
var coast=false
var step_timer=0.0
var braking=false
var look=Vector3.ZERO
var targets=[]
var pointer={}
var test_mode=false

func _ready():
	Engine.max_fps=60
	seed(59)
	add_child(city)
	add_child(camera)
	camera.fov=55
	camera.near=.1
	camera.far=165
	camera.current=true
	adjust_resolution()
	get_viewport().size_changed.connect(adjust_resolution)
	var env=Environment.new()
	env.background_mode=Environment.BG_SKY
	var sky=Sky.new()
	var sky_mat=ProceduralSkyMaterial.new()
	sky_mat.sky_top_color=Color("367dd1")
	sky_mat.sky_horizon_color=Color("c9e7ff")
	sky_mat.ground_horizon_color=Color("c9e7ff")
	sky_mat.sky_curve=.34
	sky.sky_material=sky_mat
	env.sky=sky
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("d4e3ff")
	env.ambient_light_energy=.68
	env.fog_enabled=true
	env.fog_light_color=Color("c5e3f5")
	env.fog_mode=Environment.FOG_MODE_DEPTH
	env.fog_depth_begin=38
	env.fog_depth_end=90
	camera.environment=env
	var sun=DirectionalLight3D.new()
	add_child(sun)
	sun.rotation_degrees=Vector3(-61,-39,0)
	sun.light_color=Color("fff0d6")
	sun.light_energy=1.15
	sun.shadow_enabled=true
	sun.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance=37
	sun.shadow_bias=.08
	add_child(sound)
	add_child(actors)
	actors.game=self
	for k in 4:
		var c=actors.actor(CARS[k],HOMES[k])
		c.title=NAMES[k]
		garage.append(c)
	player=garage[0]
	walker=actors.actor("person0",Vector2.ZERO)
	walker.pet=false
	walker.body.visible=false
	actors.start(self)
	for goal in city.data.checkpoints: targets.append(Vector2(goal.x,goal.z))
	setup_marker()
	hud.game=self
	add_child(hud)
	city.stream(Vector2(0,-36))
	for car in garage: actors.car_at(car,0)
	intro_view()
	test_mode="--smoke" in OS.get_cmdline_user_args()
	if test_mode: smoke_test()

# Bound the cost of foliage overdraw on large and HiDPI displays. The UI
# stays at native resolution even when the 3D viewport is downsampled.
func adjust_resolution():
	var pixels=Vector2(get_window().size)
	get_viewport().scaling_3d_scale=clampf(sqrt(840000.0/(pixels.x*pixels.y)),.52,1.0)

func setup_marker():
	add_child(marker)
	var mat=StandardMaterial3D.new()
	mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color=Color("ffd477")
	var ring=MeshInstance3D.new()
	ring.mesh=TorusMesh.new()
	ring.mesh.inner_radius=2.54
	ring.mesh.outer_radius=2.7
	ring.mesh.material=mat
	marker.add_child(ring)
	diamond.mesh=BoxMesh.new()
	diamond.mesh.material=mat
	diamond.rotation_degrees=Vector3(45,45,35)
	marker.add_child(diamond)
	marker.visible=false

func subject(): return walker if walking else player

func message(text):
	notice=text
	until=elapsed+1.7

func action(cmd):
	match cmd:
		"mute": sound.silence(not sound.muted)
		"lab": lab=not lab
		"pause":
			if state=="run":
				state="paused"
				sound.pause(true)
				pointer.clear()
			elif state=="paused": action("start")
		"start":
			if state=="run":return
			if state!="paused":
				photos.clear()
				checkpoint=0
				saved=HOMES[0]
				walking=false
				walker.body.visible=false
				player=garage[0]
				for k in 4:
					var car=garage[k]
					car.p=HOMES[k]
					car.speed=0
					car.heading=0
					actors.car_at(car,0)
				city.stream(player.p)
				actors.meet()
				chase(1)
			state="run"
			sound.pause(false)
		"switch":
			if state=="run": toggle_car()
		"reset":
			if state!="run":return
			if walking:
				walking=false
				walker.body.visible=false
				message("Arabana döndün")
			else:
				for dz in [0,4.2,-4.2,8.4,-8.4]:
					var p=saved+Vector2(0,dz)
					if not car_blocked(p,3.8):
						player.p=p
						player.heading=0
						player.speed=0
						break
			city.stream(player.p)
			chase(1)
		"horn":
			if state=="run" and not walking:sound.effect("horn")

func _input(event):
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_ENTER,KEY_KP_ENTER:action("start")
			KEY_ESCAPE:action("pause")
			KEY_E:action("switch")
			KEY_R:action("reset")
			KEY_I:action("lab")
			KEY_H:action("horn")
			KEY_M:action("mute")
	elif event is InputEventScreenTouch or (event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT):
		var id=event.index if event is InputEventScreenTouch else -1
		if event.pressed:
			var key=hud.hit(event.position)
			pointer[id]=key
			action(key)
		else:pointer.erase(id)

func _notification(what):
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT and state=="run" and not test_mode:action("pause")

func car_blocked(p,r):
	for c in garage+actors.traffic:
		if c.body!=player.body and p.distance_to(c.p)<r:return true
	return false

func nearest():
	var best=player
	for car in garage:
		if walker.p.distance_to(car.p)<walker.p.distance_to(best.p):best=car
	return best

func clearance(c,p):
	var v=(p-c.p).rotated(-c.heading).abs()
	return maxf(v.x-1.15,v.y-2.04)

func walkable(p):
	if city.blocked(p,.27):return false
	for car in garage+actors.traffic:
		if clearance(car,p)<0:return false
	return true

func toggle_car():
	if walking:
		var near=nearest()
		if near.p.distance_to(walker.p)>3.25:
			message("Bir araca yaklaş")
			return
		player=near
		walking=false
		walker.body.visible=false
		message(player.title)
	else:
		if absf(player.speed)>.35:
			message("İnmek için dur")
			return
		for v in [Vector2(-1.6,0),Vector2(1.6,0),Vector2(0,2.65),Vector2(0,-2.65)]:
			var p=player.p+v.rotated(player.heading)
			if not walkable(p):continue
			walker.p=p
			walker.heading=player.heading
			player.speed=0
			walking=true
			walker.body.visible=true
			break
		if not walking:
			message("Daha açık bir yere park et")
			return
	sound.effect("door")

func held(a,b,key):
	return Input.is_key_pressed(a) or Input.is_key_pressed(b) or pointer.values().has(key)

func move_player(dt):
	var gas=int(held(KEY_W,KEY_UP,"up"))-int(held(KEY_S,KEY_DOWN,"down"))
	var steer=int(held(KEY_D,KEY_RIGHT,"right"))-int(held(KEY_A,KEY_LEFT,"left"))
	if walking:
		walker.heading+=steer*dt*2.2
		var q=walker.p+Vector2.from_angle(walker.heading-PI/2)*gas*dt*(3.8 if gas>0 else 2.1)
		var moved=gas!=0 and walkable(q)
		if moved:
			walker.p=q
			if elapsed>step_timer:
				sound.effect("step")
				step_timer=elapsed+.31
		actors.stride(walker,11 if moved else 0,dt)
		return
	var brake=Input.is_key_pressed(KEY_SPACE) or pointer.values().has("brake")
	if brake and not braking and absf(player.speed)>4:sound.effect("brake")
	braking=brake
	var v=player.speed
	var heading=player.heading
	if absf(v)>.3:heading+=steer*signf(v)*minf(absf(v)*.42,2.25 if brake else 1.62)*dt
	var dir=Vector2.from_angle(heading-PI/2)
	var forward=City.world(player.p+dir)-City.world(player.p)
	if not gas or brake:
		v*=exp(-dt*(4.7 if brake else 1.75))
		if absf(v)<.07:v=0
	else:
		v+=dt*(gas*(22 if gas*v<0 else (9.5 if gas>0 else 6.4))-8*forward.y)
		v=clampf(v,-7,7 if City.pavement(player.p) else 20)
	var p=player.p+dir*v*dt
	var hit=city.blocked(p+1.12*dir,.87) or city.blocked(p-1.12*dir,.87)
	for car in garage+actors.traffic:
		if car.body==player.body or p.distance_squared_to(car.p)>13: continue
		if clearance(car,p)<.68 and p.distance_squared_to(car.p)<player.p.distance_squared_to(car.p):hit=true
	if hit:
		if absf(v)>3: message("Dar alan · R ile yola dön")
		v=0
	else:
		var next=City.world(p+dir)-City.world(p)
		heading+=forward.signed_angle_to(next,Vector3.UP)
		player.p=p
	player.heading=heading
	player.speed=v
	actors.car_at(player,dt)
	if player.p.distance_to(targets[checkpoint])<3:
		saved=targets[checkpoint]
		checkpoint+=1
		sound.effect("finish" if checkpoint==3 else "snap")
		message("Fotoğraf çekildi!")
		take_photo()

func take_photo():
	hud.hide()
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		var image=get_viewport().get_texture().get_image()
		image.resize(384,240,Image.INTERPOLATE_BILINEAR)
		photos.append(ImageTexture.create_from_image(image))
	hud.show()
	if checkpoint==3:
		state="won"
		player.speed=0
		DisplayServer.tts_stop()

func intro_view():
	camera.position=City.world(Vector2(-1.7+sin(elapsed*.21)*1.35,-29),7.4)
	camera.look_at(City.world(Vector2(-15,-72),16.3))

func chase(dt):
	var s=subject()
	var dir=Vector2.from_angle(s.heading-PI/2)
	var f=absf(s.speed)/20
	var back=4.1 if walking else 6.7+f*1.8
	var target=s.p-dir*back
	for k in range(1,9):
		if city.blocked(s.p.lerp(target,k/8.0),.32):
			target=s.p.lerp(target,maxf(.12,(k-1)/8.0))
			break
	var desired=City.world(target,2.65 if walking else 3.75+f*.95)
	camera.position=camera.position.lerp(desired,1-exp(-8*dt))
	look=look.lerp(City.world(s.p+dir*(1.2 if walking else 2.8+f),1.1+f*.28),1-exp(-10*dt))
	camera.look_at(look)

func _physics_process(dt):
	if state in ["paused","won"]:return
	elapsed+=dt
	if state=="run" and checkpoint<3:move_player(dt)
	var p=Vector2(0,-36) if state=="intro" else subject().p
	city.stream(p)
	if state=="intro":intro_view()
	else:
		chase(dt)
		coast=sound.update(city,p,dt)
	actors.tick(dt,p,state=="run")
	marker.visible=state=="run" and not walking and checkpoint<3 and targets[checkpoint].distance_to(p)<88
	if marker.visible:
		marker.position=City.world(targets[checkpoint],.09)
		marker.basis=Basis.looking_at(City.world(targets[checkpoint]+Vector2.UP)-marker.position,Vector3.UP)
		diamond.position.y=2.5+sin(elapsed*2)*.24
		diamond.rotation.y=elapsed*1.7

func _process(_dt):
	hud.queue_redraw()

func smoke_test():
	await get_tree().process_frame
	action("start")
	print("START ",city.lots.size()," actors ",actors.people.size()," wheels ",player.joints.size())
	for i in 8:await get_tree().physics_frame
	action("switch")
	assert(walking)
	action("switch")
	assert(not walking)
	for p in [Vector2(57,47),Vector2(-30,24),Vector2(950,900),HOMES[0]]:
		player.p=p
		city.stream(p)
		chase(1)
		await get_tree().physics_frame
	action("pause")
	action("start")
	for p in targets:
		player.p=p
		for i in 3:await get_tree().process_frame
	assert(state=="won")
	print("GALATA_SMOKE_OK")
	get_tree().quit()

extends Node3D

const X = [-57,-30,0,30,57]
const Z = [-90,-53,-24,24,55,82]
const SHADER = preload("res://scripts/street.gdshader")
const VEHICLE = preload("res://scripts/vehicle.gdshader")
var data = JSON.parse_string(FileAccess.get_file_as_string("res://assets/city.json"))
var lots = {}
var models = {}
var warming = []
var materials = {}
var previous = Vector2.INF
var asphalt = MeshInstance3D.new()
var barriers = []
var center_obstacles = []

static func seed_at(i:int,j:int) -> int:
	var v = ((i * 73856093) ^ (j * 19349663) ^ 59) & 0xffffffff
	v = ((v ^ (v >> 16)) * 0x45d9f3b) & 0xffffffff
	return v ^ (v >> 16)

static func axis(i:int, south:bool=false) -> float:
	var values = Z if south else X
	if i>=0 and i<values.size(): return values[i]
	var edge = 0 if i<0 else values.size()-1
	return values[edge]+(i-edge)*36+seed_at(i,17 if south else 8)%11-5

static func index_of(value:float,south:bool=false) -> int:
	var i = floori((value-axis(0,south))/36)
	while axis(i,south)>value: i-=1
	while axis(i+1,south)<=value: i+=1
	return i

static func cell(p:Vector2) -> Vector2i:
	return Vector2i(index_of(p.x),index_of(p.y,true))

static func bounds(id:Vector2i) -> Rect2:
	var a=Vector2(axis(id.x),axis(id.y,true))
	var b=Vector2(axis(id.x+1),axis(id.y+1,true))
	return Rect2(a,b-a)

static func kind(id:Vector2i) -> String:
	var i=id.x
	var j=id.y
	if posmod(i-4,12)<3 and posmod(j,10)<5: return "bay"
	if (i==1 and j==4) or (i==0 and j==2): return "park"
	if i==3 and j==3: return "square"
	if i>=0 and i<4 and j>=0 and j<5: return "center"
	var h=seed_at(i,j)%13
	return "park" if h<3 else ("square" if h==3 else "city")

static func world(p:Vector2,h:float=0.0) -> Vector3:
	var shore=smoothstep(74.0,122.0,absf(fposmod(p.x+106,432)-216))
	return Vector3(p.x+8*sin(p.y*.044)+3*sin(p.y*.076),h+shore*(4.4*sin(p.y*.038)+3.6*sin(p.x*.041)),p.y+8*sin(p.x*.042))

static func pavement(p:Vector2) -> bool:
	if p.y < -58 and p.y > -85 and absf(p.x)<25: return false
	return bounds(cell(p)).grow(-5).has_point(p)

func material_for(key:String,moving:bool):
	var id=key+str(moving)
	if not materials.has(id):
		var m=ShaderMaterial.new()
		if key in ["glass","enamel","lens"]:
			m.shader=VEHICLE
			m.set_shader_parameter("finish",{"glass":2,"enamel":1,"lens":3}[key])
			materials[id]=m
			return m
		m.shader=SHADER
		if key=="leaves":
			m.shader=preload("res://scripts/leaves.gdshader")
			m.set_shader_parameter("surface",preload("res://assets/textures/leaves.png"))
			materials[id]=m
			return m
		elif moving:
			m.shader=SHADER.duplicate()
			m.shader.code=SHADER.code.replace("cull_back", "cull_disabled")
		m.set_shader_parameter("moving",moving)
		if key!="plain":
			var ext=".png" if key.begins_with("paint") else ".jpg"
			var tex=load("res://assets/textures/"+key+ext)
			m.set_shader_parameter("surface",tex)
			m.set_shader_parameter("textured",true)
		m.set_shader_parameter("canvas_uv",key.begins_with("paint"))
		materials[id]=m
	return materials[id]

func model(key:String,moving=false):
	if not models.has(key):
		var prefab=load("res://assets/models/"+key+".glb")
		var source=prefab.instantiate()
		for m in source.find_children("*","MeshInstance3D",true,false):
			m.extra_cull_margin=0.6 if moving else 14.0
			m.lod_bias=0.5 if moving else 0.6
			for k in m.mesh.get_surface_count():
				var mat=m.mesh.surface_get_material(k)
				m.set_surface_override_material(k,material_for(mat.resource_name,moving))
		models[key]=source
	return models[key].duplicate(0)

func _process(_dt):
	if warming.size():
		var key=warming.pop_back()
		if not models.has(key): model(key).free()
	else: set_process(false)

func _exit_tree():
	for node in models.values(): node.free()

func _ready():
	for key in data.catalog:
		if key.begins_with("bay") or key.begins_with("block"): warming.append(key)
	var road=PlaneMesh.new()
	road.size=Vector2(224,224)
	road.subdivide_width=145
	road.subdivide_depth=145
	var mat=material_for("asphalt_02",false).duplicate()
	var asphalt_shader=SHADER.duplicate()
	asphalt_shader.code=SHADER.code.replace("surface,UV","surface,UV*28.").replace("ALBEDO=COLOR.rgb;","ALBEDO=vec3(.51,.53,.58);")
	mat.shader=asphalt_shader
	mat.set_shader_parameter("surface",preload("res://assets/textures/asphalt_02.jpg"))
	mat.set_shader_parameter("textured",true)
	road.material=mat
	asphalt.mesh=road
	asphalt.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(asphalt)
	add_child(model("tower"))
	for b in data.catalog.tower: center_obstacles.append(obstacle(b,Vector2.ZERO,Vector2.ONE))

func obstacle(b,origin,stretch):
	var e=Vector2(b[2],b[3])*stretch
	return Rect2(origin+Vector2(b[0],b[1])*stretch-e,e*2)

func spawn_lot(id:Vector2i):
	var center=id.x>=0 and id.x<4 and id.y>=0 and id.y<5
	var key="lot_%d_%d"%[id.x,id.y]
	var origin=Vector2.ZERO
	var stretch=Vector2.ONE
	var area=bounds(id)
	var obstacles=[]
	var type=kind(id)
	if not center:
		origin=area.get_center()
		stretch=(area.size-Vector2(10,10))/26
		key="block%d"%(seed_at(id.x,id.y)%10)
		if type=="park": key="block10"
		if type=="square": key="block11"
		if type=="bay":
			var u=posmod(id.x-4,12)
			var v=posmod(id.y,10)
			key="bay%d%d"%[u,0 if v==0 else (2 if v==4 else 1)]
			# Adjacent water lots meet at their centres' shared boundary.
			var lo=area.position+Vector2(5 if u==0 else 0,5 if v==0 else 0)
			var hi=area.end-Vector2(5 if u==2 else 0,5 if v==4 else 0)
			var local_min=Vector2(-13 if u==0 else -18,-13 if v==0 else -18)
			var local_max=Vector2(13 if u==2 else 18,13 if v==4 else 18)
			stretch=(hi-lo)/(local_max-local_min)
			origin=lo-local_min*stretch
	var node=Node3D.new()
	add_child(node)
	if data.catalog.has(key):
		var body=model(key)
		body.position=Vector3(origin.x,0,origin.y)
		body.scale=Vector3(stretch.x,1,stretch.y)
		node.add_child(body)
		for b in data.catalog[key]: obstacles.append(obstacle(b,origin,stretch))
	if not center:
		var lines=MultiMesh.new()
		lines.transform_format=MultiMesh.TRANSFORM_3D
		lines.mesh=BoxMesh.new()
		lines.mesh.material=material_for("plain",false)
		var stripes=[]
		for k in range(7,int(area.size.y)-5,6):
			if type!="bay" or posmod(id.x-4,12)==0:
				stripes.append(Transform3D(Basis.from_scale(Vector3(.12,.026,2.2)),Vector3(area.position.x,.015,area.position.y+k)))
		for k in range(7,int(area.size.x)-5,6):
			if type!="bay" or posmod(id.y,10)==0:
				stripes.append(Transform3D(Basis.from_scale(Vector3(2.2,.026,.12)),Vector3(area.position.x+k,.015,area.position.y)))
		if stripes.size():
			lines.instance_count=stripes.size()
			for k in stripes.size(): lines.set_instance_transform(k,stripes[k])
			var markers=MultiMeshInstance3D.new()
			markers.multimesh=lines
			markers.extra_cull_margin=16
			node.add_child(markers)
	lots[id]={"node":node,"barriers":obstacles,"type":type,"area":area}

func stream(p:Vector2):
	if previous.distance_to(p)<9: return
	previous=p
	asphalt.position=Vector3(round(p.x/8)*8,-.012,round(p.y/8)*8)
	var a=cell(p-Vector2(92,92))
	var b=cell(p+Vector2(92,92))
	for id in lots.keys():
		if id.x<a.x or id.y<a.y or id.x>b.x or id.y>b.y:
			lots[id].node.queue_free()
			lots.erase(id)
	for i in range(a.x,b.x+1):
		for j in range(a.y,b.y+1):
			var id=Vector2i(i,j)
			if not lots.has(id): spawn_lot(id)
	barriers=center_obstacles.duplicate()
	for lot in lots.values():
		if lot.area.grow(30).has_point(p): barriers.append_array(lot.barriers)

func blocked(p:Vector2,r:float) -> bool:
	for rect in barriers:
		if rect.grow(r).has_point(p): return true
	return false

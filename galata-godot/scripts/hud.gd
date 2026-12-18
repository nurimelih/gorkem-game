extends Control

const City=preload("res://scripts/city.gd")
const INK=Color("0b1020e6")
const GOLD=Color("ffd383")
const ICE=Color("76eee2")
const WHITE=Color("fffbef")
const DIM=Color("c3ccd9")
var game
var font=ThemeDB.fallback_font
var bold=FontVariation.new()
var buttons={}
var map_origin=Vector2.ZERO
var map_position=Vector2.ZERO
var touch=false
var shade=GradientTexture2D.new()

func _ready():
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter=Control.MOUSE_FILTER_IGNORE
	bold.base_font=font
	bold.variation_embolden=1.15
	touch=DisplayServer.is_touchscreen_available() or OS.has_feature("mobile")
	shade.gradient=Gradient.new()
	shade.gradient.colors=PackedColorArray([Color("080b16fa"),Color("080b16cf"),Color("080b1600")])
	shade.gradient.offsets=PackedFloat32Array([0,.36,1])
	shade.fill_to=Vector2(1,0)

func box(rect,color=INK,r=7):
	var style=StyleBoxFlat.new()
	style.bg_color=color
	style.set_corner_radius_all(r)
	draw_style_box(style,rect)

func label(text,x,y,px=16,color=WHITE,heavy=false):
	draw_string(bold if heavy else font,Vector2(x,y),str(text),HORIZONTAL_ALIGNMENT_LEFT,-1,px,color)

func button(key,text,rect,primary=false):
	buttons[key]=rect
	var color=GOLD if primary else INK
	if game.pointer.values().has(key):color=ICE
	box(rect,color)
	var px=17 if primary else 15
	var width=bold.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	label(text,rect.get_center().x-width*.5,rect.get_center().y+px*.35,px,Color("121527") if primary else WHITE,true)

func hit(p):
	for key in buttons:
		if buttons[key].has_point(p):return key
	return ""

func _draw():
	buttons.clear()
	if not game:return
	var w=size.x
	var h=size.y
	var state=game.state
	if state!="run":
		draw_texture_rect(shade,Rect2(0,0,w*.91,h),false)
		var x=round(w*.072)
		var y=round(h*.4)
		label("G Ö R K E M   İ Ç İ N    /    İ S T A N B U L",x,y-121,13,GOLD,true)
		if state=="won":
			label("GALATA",x,y-28,76,WHITE,true)
			label("KARTPOSTAL TAMAM!",x,y+16,30,GOLD,true)
			for k in game.photos.size():
				var image=Rect2(x+k*205,y+47,192,120)
				draw_rect(image.grow(5),WHITE)
				draw_texture_rect(game.photos[k],image,false)
				label(game.city.data.checkpoints[k].name,image.position.x,y+197,15,WHITE,true)
			button("start","YENİDEN SÜR   →",Rect2(x,y+219,218,54),true)
		else:
			label("GALATA" if state=="intro" else "MOLA",x-4,y-17,94,WHITE,true)
			label("GÜNDÜZ TURU" if state=="intro" else "GALATA BEKLİYOR",x,y+34,36,GOLD,true)
			if state=="intro":
				label("Galata Kulesi’nin çevresindeki üç fotoğraf noktasına",x,y+82,16)
				label("uğra ve İstanbul kartpostalını tamamla.",x,y+107,16)
			else:
				label("Sıradaki durak · "+game.city.data.checkpoints[game.checkpoint].name,x,y+84,18)
			button("start","KONTAĞI ÇEVİR   →" if state=="intro" else "OYUNA DÖN   →",Rect2(x,y+136,227,56),true)
			label("WASD  /  Oklar     Hareket       E     İn / Bin       R     Geri dön",x,y+233,14,DIM)
			label("Boşluk     El freni       H     Korna       I     Laboratuvar",x,y+257,14,DIM)
	else:
		draw_drive()
	box(Rect2(25,20,260,33),INK)
	draw_circle(Vector2(43,36),4,GOLD)
	label("İSTANBUL    /    BEYOĞLU    ·    14:30",56,41,12,WHITE,true)
	button("mute","Ses kapalı" if game.sound.muted else "Ses açık",Rect2(w-193,18,99,39))
	button("lab","I   Lab",Rect2(w-87,18,65,39))
	if state=="run":
		button("pause","II",Rect2(w-242,18,42,39))
		button("switch","E   Bin" if game.walking else "E   İn",Rect2(w-327,18,78,39))
	if game.lab: draw_lab()

func draw_drive():
	var p=game.subject().p
	var w=size.x
	var h=size.y
	var k=mini(2,game.checkpoint)
	var target=game.city.data.checkpoints[k]
	var distance=ceili(game.targets[k].distance_to(p))
	var hint=str(distance)+" m  ·  "+target.hint
	if distance>90:hint=str(distance)+" m  ·  Haritadaki sarı işareti takip et."
	if game.walking:
		var near=game.nearest()
		var d=p.distance_to(near.p)
		hint="E / Bin  ·  "+near.title if d<=3.25 else str(ceili(d))+" m  ·  Sarı araç işaretine git."
	box(Rect2(25,79,392,107))
	draw_rect(Rect2(25,84,3,97),GOLD)
	label("0%d  /  03     ·     FOTOĞRAF ROTASI"%(k+1),43,104,12,GOLD,true)
	label("Yaya modu" if game.walking else target.name,43,133,22,WHITE,true)
	label(hint,43,157,13,ICE)
	for i in 3:
		draw_rect(Rect2(43+i*46,170,40,3),GOLD if i<=k else Color("62646f"))
	var y=h-29-(94 if touch else 0)
	draw_map(p,Vector2(91,y-85))
	if not game.walking:
		box(Rect2(w-200,y-106,175,106))
		var v=game.player.speed
		label("%03d"%roundi(absf(v)*3.6),w-187,y-46,47,WHITE,true)
		label("KM/SA",w-93,y-47,13,GOLD,true)
		draw_rect(Rect2(w-184,y-36,142,4),Color("4d5362"))
		draw_rect(Rect2(w-184,y-36,142*absf(v)/20,4),ICE)
		var gear="N" if absf(v)<.05 else ("D" if v>0 else "R")
		label(gear,w-184,y-12,13,GOLD,true)
		label("SAHİL YOLU" if game.coast else ("KALDIRIM" if City.pavement(p) else "KURU ASFALT"),w-156,y-12,12,DIM,true)
	if game.elapsed<game.until:
		box(Rect2(w/2-154,y-60,308,44))
		label(game.notice,w/2-135,y-32,16,WHITE,true)
	var speaker=game.actors.speaker
	if is_instance_valid(speaker) and game.camera.is_position_in_frustum(speaker.position):
		var pt=game.camera.unproject_position(speaker.position+Vector3.UP*2.1)
		var width=font.get_string_size(game.actors.speech,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+26
		var left=clampf(pt.x-width/2,10,w-width-10)
		box(Rect2(left,pt.y-38,width,34),WHITE)
		label(game.actors.speech,left+13,pt.y-15,15,INK)
	if touch:
		for item in [["left","Sol",23],["right","Sağ",122],["down","Geri",w-220],["up","İleri" if game.walking else "Gaz",w-118]]:
			button(item[0],item[1],Rect2(item[2],h-95,92,72))
		if not game.walking:
			button("brake","Fren",Rect2(w-322,h-95,92,72))

func mp(p):
	var q=City.world(p)
	return Vector2(q.x,q.z)-map_origin

func map_line(a,b):
	var first=Vector2.ZERO
	var second=Vector2.ZERO
	for i in 6:
		first=mp(a.lerp(b,i/6.0))
		second=mp(a.lerp(b,(i+1)/6.0))
		if first.abs().x<57 and first.abs().y<78 and second.abs().x<61 and second.abs().y<82:
			draw_line(map_position+first,map_position+second,Color("606578"),8,true)

func draw_map(p,center):
	box(Rect2(center-Vector2(66,87),Vector2(132,174)))
	map_position=center
	var q=City.world(p)
	map_origin=Vector2(q.x,q.z)
	for id in game.city.lots:
		var lot=game.city.lots[id]
		var r=lot.area
		var mid=mp(r.get_center())
		if absf(mid.x)>90 or absf(mid.y)>112:continue
		var edge=posmod(id.x-4,12)
		var water=lot.type=="bay"
		var tint=Color("236581") if water else (Color("47734c") if lot.type=="park" else Color("a47759"))
		if water or lot.type in ["park","square"]:
			var poly=PackedVector2Array()
			for v in [r.position,Vector2(r.end.x,r.position.y),r.end,Vector2(r.position.x,r.end.y)]:
				poly.append(mp(v).clamp(Vector2(-61,-82),Vector2(61,82))+center)
			if Geometry2D.triangulate_polygon(poly).size():draw_colored_polygon(poly,tint)
		if (not water or edge==0) and id!=Vector2i(2,0):
			map_line(r.position,Vector2(r.position.x,r.end.y))
		if not water or posmod(id.y,10)==0:map_line(r.position,Vector2(r.end.x,r.position.y))
	if game.walking:
		for car in game.garage:
			draw_circle(center+mp(car.p).clamp(Vector2(-55,-75),Vector2(55,75)),4,GOLD)
	else:
		var goal=mp(game.targets[mini(game.checkpoint,2)])
		draw_circle(center+goal/maxf(1,maxf(absf(goal.x)/55,absf(goal.y)/76)),5,GOLD)
	var dir=mp(p+Vector2.from_angle(game.subject().heading-PI/2)).normalized()
	var side=dir.orthogonal()
	draw_colored_polygon(PackedVector2Array([center+dir*9,center-dir*6+side*6,center-dir*3,center-dir*6-side*6]),ICE)
	label("K",center.x+44,center.y-63,13,WHITE,true)

func debug_line(a,b,color):
	var camera=game.camera
	if camera.is_position_in_frustum(a) and camera.is_position_in_frustum(b):
		draw_line(camera.unproject_position(a),camera.unproject_position(b),color,2,true)

func draw_lab():
	var a=game.actors
	if game.state=="run":
		for r in a.people:
			if r.body.visible:debug_line(City.world(r.a,.4),City.world(r.b,.4),ICE)
		for car in a.traffic:
			if not car.body.visible:continue
			var prev=car.body.position
			for k in 12:
				var pt=City.world(car.path.sample_baked(fmod(car.progress+(k+1)*2,car.path.get_baked_length())),.28)
				debug_line(prev,pt,GOLD)
				prev=pt
	var x=size.x-403
	box(Rect2(x,77,380,185))
	label("GÖRKEM’İN OYUN LABORATUVARI",x+16,104,16,GOLD,true)
	label("Sarı çizgiler araçların rotasını gösterir.",x+16,135,14)
	label("Turkuaz çizgiler yayaların yürüdüğü yollar.",x+16,157,14,ICE)
	label("%d yaya    %d araç    %d kedi ve köpek"%[a.people.size(),a.traffic.size(),a.pets.size()],x+16,187,15,WHITE,true)
	label("%d araç yol veriyor     ·     %d FPS"%[a.slowed,Engine.get_frames_per_second()],x+16,210,14,DIM)
	label("Godot Engine   ·   godotengine.org/license",x+16,243,12,DIM)

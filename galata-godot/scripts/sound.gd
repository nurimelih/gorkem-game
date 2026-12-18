extends Node
var beds={}
var sounds={}
var muted=false
var voice=""
var cooldown=0.0

func _ready():
	for key in ["street","crowd","birds","harbor"]:
		var player=AudioStreamPlayer.new()
		add_child(player)
		player.stream=load("res://assets/audio/"+key+".mp3")
		player.stream.loop=true
		player.volume_db=-70
		player.play(randf()*player.stream.get_length())
		beds[key]=player
	var voices=DisplayServer.tts_get_voices_for_language("tr")
	if voices.size(): voice=voices[0]

func silence(value):
	muted=value
	AudioServer.set_bus_mute(0,value)
	if muted: DisplayServer.tts_stop()

func pause(value):
	for player in beds.values(): player.stream_paused=value
	if value: DisplayServer.tts_stop()

func update(city,p,dt):
	var park=0.0
	var coast=0.0
	var square=1.0 if absf(p.x)<25 and p.y< -58 and p.y> -85 else 0.0
	for lot in city.lots.values():
		var r=lot.area.grow(-5)
		var d=p.distance_to(p.clamp(r.position,r.end))
		match lot.type:
			"park": park=maxf(park,1-d/24)
			"square": square=maxf(square,1-d/24)
			"bay": coast=maxf(coast,1-d/32)
	var urban=1-.8*maxf(park,coast)
	var gains={"street":.56*urban,"crowd":(.36+.54*square)*urban,"birds":.12+.78*park,"harbor":.93*coast}
	for key in beds:
		var audio=beds[key]
		audio.volume_db=linear_to_db(maxf(.0001,lerpf(db_to_linear(audio.volume_db),gains[key]*.68,1-exp(-dt/.85))))
	return coast>.38

func speak(text,reply):
	if muted: return
	if voice!="": DisplayServer.tts_speak(text,voice,32,.88 if reply else 1.08,1.05,0,true)
	else: effect("speech2" if reply else "speech")

func effect(key):
	if muted: return
	if not sounds.has(key):
		var clip=AudioStreamPlayer.new()
		add_child(clip)
		clip.stream=load("res://assets/audio/"+key+".wav")
		sounds[key]=clip
	sounds[key].play()

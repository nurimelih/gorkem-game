extends SceneTree

# Run from the Godot project with --script ../godot-tools/drive_test.gd.
var g
func _initialize():
	run.call_deferred()

func measure(label,p):
	g.player.p=p
	g.player.speed=0.0
	g.player.heading=0.0
	g.city.stream(p)
	g.chase(1)
	for i in 35:await process_frame
	assert(g.player.body.global_basis.y.y>.9)
	assert(g.player.joints.size()==4)
	await RenderingServer.frame_post_draw
	var output=OS.get_environment("GALATA_PREVIEWS")
	if output!="":root.get_texture().get_image().save_png(output+"/"+label+".png")
	var start=Time.get_ticks_usec()
	g.pointer[-1]="up"
	var samples=[]
	var last=start
	for i in 110:
		await process_frame
		var now=Time.get_ticks_usec()
		samples.append((now-last)*.001)
		last=now
	g.pointer.clear()
	samples.sort()
	print(label," fps=",snappedf(110000000.0/(last-start),.1)," p95_ms=",snappedf(samples[104],.1)," displacement=",snappedf(g.player.p.distance_to(p),.1))
	assert(g.player.p.distance_to(p)>1)

func run():
	g=load("res://main.tscn").instantiate()
	root.add_child(g)
	g.test_mode=true
	g.action("start")
	await measure("Galata",Vector2(0,61))
	await measure("Sahil",Vector2(57,47))
	await measure("Park",Vector2(-30,24))
	g.action("pause")
	g.action("start")
	g.player.speed=0
	g.action("reset")
	g.action("switch")
	assert(g.walking)
	g.walker.p=g.garage[1].p+Vector2.RIGHT*1.6
	g.action("switch")
	assert(g.player.body==g.garage[1].body)
	for p in g.targets:
		g.player.p=p
		for i in 5:await process_frame
	assert(g.state=="won" and g.photos.size()==3)
	print("DRIVE_TEST_OK")
	g.queue_free()
	await process_frame
	quit()

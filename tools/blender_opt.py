# blender_opt.py — Trellis 가 만든 GLB 를 게임용으로 가볍게 만든다. (개발용, Blender 를 창 없이 실행)
#   blender --background --factory-startup --python tools/blender_opt.py -- in.glb out.glb --tris 800 --tex 512 [--preview out.png] [--yaw 0]
# 하는 일: 메시 합치기 → 바닥 가운데를 원점으로, 키를 1로 → 이음매를 붙이고 삼각형 수 줄이기
#          → UV 를 새로 펴고 원본의 색을 새 텍스처에 굽기 → GLB(JPEG 텍스처) 내보내기
# (원본 UV 는 잘게 쪼개져 있어 그대로 줄이면 검은 틈이 생긴다. 그래서 새로 굽는다.)
import bpy, sys, math, os
from mathutils import Vector, Matrix


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:]
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("dst")
    ap.add_argument("--tris", type=int, default=800)
    ap.add_argument("--tex", type=int, default=512)
    ap.add_argument("--yaw", type=float, default=0.0, help="세로축 회전(도). 정면이 +Z(glTF)를 보게 맞출 때 쓴다")
    ap.add_argument("--preview", default=None)
    ap.add_argument("--fit", default="height", choices=["height", "max"], help="1로 맞출 기준: 키 또는 가장 긴 변")
    ap.add_argument("--quality", type=int, default=86)
    ap.add_argument("--voxel", type=float, default=0.014, help="겉면을 다시 감쌀 복셀 크기(키 1 기준). 0 이면 하지 않는다")
    ap.add_argument("--flat", action="store_true", help="각진 면으로 내보낸다(기본은 부드러운 면)")
    return ap.parse_args(argv)


def tri_count(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def main():
    a = parse()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=a.src)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        sys.exit("메시가 없습니다: " + a.src)
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    hi = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.context.scene.objects):
        if o != hi:
            bpy.data.objects.remove(o, do_unlink=True)
    hi.rotation_mode = "XYZ"

    # 세로축 회전 → 바닥 가운데를 원점으로 → 크기 1
    if a.yaw:
        hi.data.transform(Matrix.Rotation(math.radians(a.yaw), 4, "Z"))
    vs = [v.co for v in hi.data.vertices]
    mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    size = mx - mn
    ref = size.z if a.fit == "height" else max(size)
    s = 1.0 / ref
    hi.data.transform(Matrix.Translation(Vector((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z))))
    hi.data.transform(Matrix.Scale(s, 4))
    hi.data.update()
    dims = (size.x * s, size.y * s, size.z * s)
    before = tri_count(hi)

    # 가벼운 사본: 이음매 붙이기 → 줄이기 → UV 새로 펴기
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = "model"
    bpy.context.scene.collection.objects.link(lo)
    only(lo)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0008)
    bpy.ops.object.mode_set(mode="OBJECT")
    # 겉면만 남기기: 복셀로 다시 감싸면 안쪽에 겹친 면과 구멍이 사라져 줄이기와 굽기가 깔끔해진다
    if a.voxel > 0:
        r = lo.modifiers.new("vox", "REMESH")
        r.mode = "VOXEL"; r.voxel_size = a.voxel; r.adaptivity = 0.0
        bpy.ops.object.modifier_apply(modifier=r.name)
    for _ in range(3):
        n = tri_count(lo)
        if n <= a.tris * 1.08:
            break
        m = lo.modifiers.new("dec", "DECIMATE")
        m.ratio = a.tris / n
        m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    after = tri_count(lo)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in lo.data.polygons:
        p.use_smooth = not a.flat

    # 새 재질 + 구울 그림
    img = bpy.data.images.new("tex", a.tex, a.tex, alpha=False)
    mat = bpy.data.materials.new("model"); mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(nd for nd in nt.nodes if nd.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 1.0
    nt.nodes.active = tex
    lo.data.materials.clear(); lo.data.materials.append(mat)
    # 원본 재질은 무광으로 (굽는 색에 번쩍임이 섞이지 않게)
    for hm in hi.data.materials:
        if hm and hm.use_nodes:
            for nd in hm.node_tree.nodes:
                if nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Metallic"].default_value = 0.0
                    nd.inputs["Roughness"].default_value = 1.0

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    scene.cycles.device = "CPU"
    bpy.ops.object.select_all(action="DESELECT")
    hi.select_set(True); lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bk = scene.render.bake
    bk.use_selected_to_active = True
    bk.cage_extrusion = 0.03
    bk.max_ray_distance = 0.0
    bk.margin = 10
    bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True
    bpy.ops.object.bake(type="DIFFUSE")
    bpy.data.objects.remove(hi, do_unlink=True)

    os.makedirs(os.path.dirname(os.path.abspath(a.dst)), exist_ok=True)
    only(lo)
    bpy.ops.export_scene.gltf(filepath=a.dst, export_format="GLB", export_image_format="JPEG", export_image_quality=a.quality,
                              use_selection=True, export_apply=True, export_yup=True, export_animations=False, export_cameras=False, export_lights=False)
    print(f"OPT {os.path.basename(a.dst)} tris {before}->{after} size(x,y,z-up)=({dims[0]:.2f},{dims[1]:.2f},{dims[2]:.2f}) bytes={os.path.getsize(a.dst)}")

    if a.preview:
        obj = lo
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.light = "FLAT"
        scene.display.shading.color_type = "TEXTURE"
        scene.render.film_transparent = False
        scene.render.resolution_x = 960; scene.render.resolution_y = 320
        scene.view_settings.view_transform = "Standard"
        world = bpy.data.worlds.new("w"); world.color = (0.35, 0.35, 0.38); scene.world = world
        # 정면(-Y 에서 봄) · 90도 돌린 모습 · 뒷모습을 나란히
        step = max(dims[0], dims[1]) * 1.15 + 0.15
        for k, deg in enumerate((90, 180)):
            dup = obj.copy(); dup.data = obj.data
            scene.collection.objects.link(dup)
            dup.rotation_mode = "XYZ"
            dup.location = (step * (k + 1), 0, 0)
            dup.rotation_euler = (0, 0, math.radians(deg))
        cam_data = bpy.data.cameras.new("c"); cam_data.type = "ORTHO"
        cam = bpy.data.objects.new("c", cam_data); scene.collection.objects.link(cam)
        scene.camera = cam
        cam.location = (step, -8, dims[2] * 0.5 + 1.12)
        cam.rotation_euler = (math.radians(82), 0, 0)
        cam_data.ortho_scale = max(step * 3.05, dims[2] * 3.4)
        scene.render.filepath = os.path.abspath(a.preview)
        bpy.ops.render.render(write_still=True)


main()

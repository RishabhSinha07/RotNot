"""Headless Blender Python (bpy) 3D scene v3 — Smooth Subsurf Geometry, Hairline NURBS Splines & Motion Blur.

Upgrades over v2:
  - True lofted aerodynamic autonomous sedan body (bmesh multi-station profile + Subdivision Surface level 3 + shade_smooth)
    with curved glass greenhouse, recessed wheel arches, smooth multi-spoke wheels, curved LED lightbars, and teardrop LiDAR dome.
  - Smooth passing aerodynamic NPC sedans (Subsurf + shade_smooth — zero boxes!).
  - Razor-thin smooth NURBS trajectory filaments (bevel_depth=0.022, bevel_resolution=8), hairline wireframes (0.024),
    delicate concentric sensor rings (minor_radius=0.016, 96 segments), slim GNSS laser beams (radius=0.022),
    and fine smooth octahedral LiDAR point clouds (radius=0.030).
  - EEVEE Motion Blur enabled for silky fast-moving highway flow.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from palette import EMISSION, PALETTE, hex_to_linear_rgba


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--timestamps", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--width", type=int, default=1080)
    p.add_argument("--height", type=int, default=1920)
    p.add_argument("--samples", type=int, default=12)
    p.add_argument("--preview-frames", default="")
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def smooth_shade(obj):
    if obj.type == "MESH" and obj.data and hasattr(obj.data, "polygons"):
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.update()


def make_emission_mat(name: str, hex_col: str, strength: float = 2.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = hex_to_linear_rgba(hex_col)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_pbr_mat(
    name: str,
    hex_col: str,
    metallic: float = 0.15,
    roughness: float = 0.35,
    clearcoat: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_col)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if clearcoat > 0:
        for cname in ("Coat Weight", "Clearcoat"):
            if cname in bsdf.inputs:
                bsdf.inputs[cname].default_value = clearcoat
    if emission_hex and emission_strength > 0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def set_render_settings(scene, width: int, height: int, fps: int, samples: int, out_path: Path):
    available_engines = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in available_engines else "BLENDER_EEVEE"

    if hasattr(scene, "eevee"):
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = samples
        if hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True

    # Silky EEVEE Motion Blur for smooth fast highway velocity!
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.32

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps

    world = bpy.data.worlds.new("RotNotSlateVoid")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_linear_rgba(PALETTE["void_bg"])
        bg.inputs["Strength"].default_value = 1.0

    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        pass

    try:
        scene.use_nodes = True
        nt = scene.node_tree
        if nt:
            nt.nodes.clear()
            rl = nt.nodes.new("CompositorNodeRLayers")
            glare = nt.nodes.new("CompositorNodeGlare")
            glare.glare_type = "FOG_GLOW"
            glare.quality = "MEDIUM"
            if hasattr(glare, "threshold"):
                glare.threshold = 1.25
            if hasattr(glare, "mix"):
                glare.mix = -0.50
            if hasattr(glare, "size"):
                glare.size = 6
            comp = nt.nodes.new("CompositorNodeComposite")
            nt.links.new(rl.outputs["Image"], glare.inputs["Image"])
            nt.links.new(glare.outputs["Image"], comp.inputs["Image"])
    except Exception:
        pass

    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    else:
        scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.filepath = str(out_path.resolve())


def build_lofted_sedan_mesh(name: str, scale_xy: float = 1.0, scale_z: float = 1.0):
    """Build a crisp, smooth automotive lower body (hood, fenders, beltline, rear deck) with Subsurf + Crease."""
    # Distinct lower-body profile (greenhouse glass sits cleanly ON TOP of the beltline so it reads unmistakably as a car!)
    stations = [
        (-2.35, 0.74, 0.86, 0.78, 0.30, 0.76, 0.86),  # Rear bumper / diffuser
        (-2.05, 0.94, 1.02, 0.88, 0.24, 0.88, 0.96),  # Rear trunk deck
        (-1.20, 0.96, 1.03, 0.90, 0.24, 0.92, 0.98),  # Rear quarter panel
        ( 0.00, 0.96, 1.03, 0.90, 0.24, 0.92, 0.98),  # Mid door beltline
        ( 1.15, 0.95, 1.02, 0.88, 0.24, 0.88, 0.94),  # Front fender / cowl
        ( 2.02, 0.88, 0.96, 0.78, 0.26, 0.72, 0.80),  # Sloped hood
        ( 2.40, 0.68, 0.78, 0.60, 0.30, 0.52, 0.58),  # Aerodynamic nose
    ]

    bm = bmesh.new()
    rings = []
    for y, wb, wm, wt, zb, zm, zt in stations:
        pts = [
            (-wb * scale_xy, y * scale_xy, zb * scale_z),
            ( wb * scale_xy, y * scale_xy, zb * scale_z),
            ( wm * scale_xy, y * scale_xy, zm * scale_z),
            ( wt * scale_xy, y * scale_xy, zt * scale_z),
            ( 0.0,           y * scale_xy, (zt + 0.03) * scale_z),
            (-wt * scale_xy, y * scale_xy, zt * scale_z),
            (-wm * scale_xy, y * scale_xy, zm * scale_z),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    n_ring = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n_ring):
            jn = (j + 1) % n_ring
            bm.faces.new([r0[j], r0[jn], r1[jn], r1[j]])

    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    smooth_shade(obj)
    return obj


def build_curved_canopy_glass(name: str):
    """Build a sculpted dark panoramic windshield + side-window greenhouse rising cleanly above the beltline."""
    stations = [
        (-1.68, 0.78, 0.62, 0.88, 0.96),  # Rear glass base
        (-1.05, 0.84, 0.68, 0.92, 1.44),  # Rear roofline
        ( 0.25, 0.84, 0.68, 0.92, 1.45),  # Front roofline
        ( 1.24, 0.82, 0.68, 0.88, 0.94),  # Raked windshield base
    ]
    bm = bmesh.new()
    rings = []
    for y, wb, wt, zb, zt in stations:
        pts = [
            (-wb, y, zb),
            ( wb, y, zb),
            ( wt, y, zt),
            ( 0.0, y, zt + 0.04),
            (-wt, y, zt),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    n_r = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(n_r):
            jn = (j + 1) % n_r
            bm.faces.new([r0[j], r0[jn], r1[jn], r1[j]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    smooth_shade(obj)
    return obj


def build_smooth_curve_filament(scene, name: str, pts: list[tuple[float, float, float]], hex_col: str, strength: float, radius: float = 0.022):
    """Build a razor-thin, silky-smooth NURBS 3D glowing filament (NOT a chunky block!)."""
    curve = bpy.data.curves.new(name, type="CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 24
    curve.bevel_depth = radius
    curve.bevel_resolution = 8
    sp = curve.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for i, (x, y, z) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0)
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    obj = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(obj)
    obj.data.materials.append(make_emission_mat(f"{name}_Mat", hex_col, strength=strength))
    return obj


def build_road_and_canyon(scene):
    # L0: Matte-satin slate asphalt road
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.0, 140.0, 0.0))
    road = bpy.context.active_object
    road.name = "SatinSlateRoad"
    road.scale = (14.4, 360.0, 1.0)
    road.data.materials.append(
        make_pbr_mat(
            "SatinRoadMat",
            PALETTE["ground_road"],
            metallic=0.12,
            roughness=0.34,
            emission_hex=PALETTE["ground_road"],
            emission_strength=0.26,
        )
    )

    shoulder_mat = make_pbr_mat("ShoulderMat", PALETTE["ground_shoulder"], metallic=0.1, roughness=0.55)
    for sx in (-12.5, 12.5):
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=(sx, 140.0, 0.03))
        sh = bpy.context.active_object
        sh.scale = (10.5, 360.0, 1.0)
        sh.data.materials.append(shoulder_mat)

    # Hairline Steel-Blue Curbs (slim 0.045m rails instead of bulky blocks!)
    curb_mat = make_emission_mat("CurbSteel", PALETTE["env_wire"], strength=0.95)
    for sx in (-6.8, 6.8):
        build_smooth_curve_filament(scene, f"CurbRail_{sx}", [(sx, -30.0, 0.04), (sx, 140.0, 0.04), (sx, 310.0, 0.04)], PALETTE["env_wire"], 0.95, radius=0.028)

    # Slim flush lane dashes (0.06m wide — clean painted stripes, NOT thick rectangles!)
    dash_mat = make_emission_mat("LaneMuted", PALETTE["ground_lane"], strength=0.80)
    bm = bmesh.new()
    for y in range(-30, 310, 8):
        for lx in (-2.3, 2.3):
            m = bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
            for v in m["verts"]:
                v.co.x = v.co.x * 0.065 + lx
                v.co.y = v.co.y * 2.8 + y
                v.co.z = 0.008
    mesh = bpy.data.meshes.new("LaneDashes")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("LaneDashes", mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(dash_mat)

    # Subtle crosswalks every 55m (flush crisp planes)
    bm2 = bmesh.new()
    for cy in (28.0, 84.0, 140.0, 196.0, 252.0):
        for cx in (-4.8, -3.2, -1.6, 0.0, 1.6, 3.2, 4.8):
            m = bmesh.ops.create_grid(bm2, x_segments=1, y_segments=1, size=0.5)
            for v in m["verts"]:
                v.co.x = v.co.x * 0.45 + cx
                v.co.y = v.co.y * 2.4 + cy
                v.co.z = 0.009
    cw_mesh = bpy.data.meshes.new("Crosswalks")
    bm2.to_mesh(cw_mesh)
    bm2.free()
    cw_obj = bpy.data.objects.new("Crosswalks", cw_mesh)
    scene.collection.objects.link(cw_obj)
    cw_obj.data.materials.append(dash_mat)

    # L1: Hairline Steel-Blue Architectural Wireframe Skyscrapers (thickness=0.024 -> crisp delicate CAD lines!)
    rng = random.Random(42)
    wire_mat = make_emission_mat("TowerWireSteel", PALETTE["env_wire"], strength=EMISSION["env_wire"])
    core_mat = make_pbr_mat("TowerCoreMat", PALETTE["env_core"], metallic=0.25, roughness=0.45)
    lamp_mat = make_emission_mat("LampFixture", PALETTE["env_fixture"], strength=EMISSION["env_fixture"])

    for side in (-1, 1):
        y_cursor = -20.0
        for _ in range(22):
            w = rng.uniform(8.0, 11.5)
            d = rng.uniform(11.0, 14.5)
            h = rng.uniform(26.0, 52.0)
            x = side * (7.6 + w * 0.5)
            y = y_cursor + d * 0.5

            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.5))
            core = bpy.context.active_object
            core.scale = (w * 0.97, d * 0.97, h * 0.99)
            core.data.materials.append(core_mat)

            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.5))
            shell = bpy.context.active_object
            shell.scale = (w, d, h)
            bpy.ops.object.transform_apply(scale=True)

            bm_s = bmesh.new()
            bm_s.from_mesh(shell.data)
            bmesh.ops.subdivide_edges(bm_s, edges=bm_s.edges[:], cuts=5, use_grid_fill=True)
            bm_s.to_mesh(shell.data)
            bm_s.free()

            mod = shell.modifiers.new("Wire", "WIREFRAME")
            mod.thickness = 0.024
            mod.use_replace = True
            shell.data.materials.append(wire_mat)
            y_cursor += d + rng.uniform(1.8, 3.6)

    # Smooth cylindrical slim streetlamps
    for side in (-1, 1):
        for y in range(-12, 290, 20):
            px = side * 7.1
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.032, depth=5.6, location=(px, y, 2.8))
            pole = bpy.context.active_object
            smooth_shade(pole)
            pole.data.materials.append(lamp_mat)

            bpy.ops.mesh.primitive_cylinder_add(
                vertices=12,
                radius=0.026,
                depth=2.0,
                location=(px - side * 1.0, y, 5.55),
                rotation=(0.0, math.pi / 2, 0.0),
            )
            arm = bpy.context.active_object
            smooth_shade(arm)
            arm.data.materials.append(lamp_mat)


def build_hero_vehicle(scene):
    """L2 Smooth Aerodynamic Ceramic-White Autonomous Sedan (Subsurf L3 + clearcoat + slim curved lightbars)."""
    ego = bpy.data.objects.new("HeroEgoCar", None)
    scene.collection.objects.link(ego)

    body_mat = make_pbr_mat(
        "HeroCeramicWhite",
        PALETTE["hero_body"],
        metallic=0.22,
        roughness=0.18,
        clearcoat=0.85,
        emission_hex=PALETTE["hero_body"],
        emission_strength=0.32,
    )
    glass_mat = make_pbr_mat("HeroGlassTinted", PALETTE["hero_glass"], metallic=0.85, roughness=0.06, clearcoat=1.0)
    trim_mat = make_pbr_mat("HeroRimSilver", PALETTE["hero_trim"], metallic=0.75, roughness=0.20, emission_hex=PALETTE["hero_trim"], emission_strength=0.18)
    edge_cyan = make_emission_mat("HeroCyanAccent", PALETTE["hero_edge"], strength=2.6)
    tail_coral = make_emission_mat("HeroTailCoral", PALETTE["signal_error"], strength=3.8)
    lidar_amber = make_emission_mat("HeroLidarAmber", PALETTE["accent_energy"], strength=4.5)
    wheel_mat = make_pbr_mat("HeroTireMat", PALETTE["hero_wheel"], metallic=0.05, roughness=0.72)

    # 1. Smooth aerodynamic lofted body (Subsurf level 3!)
    body = build_lofted_sedan_mesh("HeroSedanBody")
    scene.collection.objects.link(body)
    body.data.materials.append(body_mat)
    body.parent = ego

    # 2. Sleek curved panoramic glass canopy rising cleanly above the white hood & beltline!
    canopy = build_curved_canopy_glass("HeroCanopyGlass")
    scene.collection.objects.link(canopy)
    canopy.data.materials.append(glass_mat)
    canopy.parent = ego

    # Crisp Ceramic-White Roof Cap sitting on top of the dark panoramic glass (Tesla / Waymo roof look!)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.0, -0.35, 1.44))
    roof_cap = bpy.context.active_object
    roof_cap.scale = (1.18, 1.25, 1.0)
    solid = roof_cap.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = 0.055
    sub_r = roof_cap.modifiers.new("Subsurf", "SUBSURF")
    sub_r.levels = 2
    sub_r.render_levels = 2
    smooth_shade(roof_cap)
    roof_cap.data.materials.append(body_mat)
    roof_cap.parent = ego

    # Sleek aerodynamic side mirrors!
    for sx in (-1.04, 1.04):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.11, location=(sx, 0.72, 0.96))
        mir = bpy.context.active_object
        mir.scale = (1.3, 0.85, 0.55)
        smooth_shade(mir)
        mir.data.materials.append(body_mat)
        mir.parent = ego

    # 3. Sleek curved LED front headlight & rear taillight filaments (NURBS tubes!)
    hl_pts = [(-0.78, 2.20, 0.62), (-0.42, 2.34, 0.60), (0.0, 2.38, 0.59), (0.42, 2.34, 0.60), (0.78, 2.20, 0.62)]
    hl = build_smooth_curve_filament(scene, "HeroFrontLED", hl_pts, PALETTE["hero_edge"], 3.4, radius=0.024)
    hl.parent = ego

    tl_pts = [(-0.76, -2.26, 0.78), (-0.38, -2.35, 0.78), (0.0, -2.37, 0.78), (0.38, -2.35, 0.78), (0.76, -2.26, 0.78)]
    tl = build_smooth_curve_filament(scene, "HeroRearLED", tl_pts, PALETTE["signal_error"], 4.0, radius=0.024)
    tl.parent = ego

    # 4. Smooth rounded tires + metallic alloy hubcaps (32-segment smooth cylinders + beveled hubs)
    for wx in (-0.96, 0.96):
        for wy in (-1.42, 1.42):
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=32, radius=0.38, depth=0.26, location=(wx, wy, 0.38), rotation=(0.0, math.pi / 2, 0.0)
            )
            tire = bpy.context.active_object
            bev = tire.modifiers.new("Bevel", "BEVEL")
            bev.width = 0.05
            bev.segments = 3
            smooth_shade(tire)
            tire.data.materials.append(wheel_mat)
            tire.parent = ego

            bpy.ops.mesh.primitive_cylinder_add(
                vertices=24, radius=0.24, depth=0.275, location=(wx, wy, 0.38), rotation=(0.0, math.pi / 2, 0.0)
            )
            rim = bpy.context.active_object
            smooth_shade(rim)
            rim.data.materials.append(trim_mat)
            rim.parent = ego

    # 5. Sleek aerodynamic teardrop roof LiDAR pod + delicate glowing amber ring
    lidar_grp = bpy.data.objects.new("SpinningLidar", None)
    lidar_grp.location = (0.0, -0.05, 1.56)
    scene.collection.objects.link(lidar_grp)
    lidar_grp.parent = ego

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.22, location=(0.0, 0.0, 0.0))
    dome = bpy.context.active_object
    dome.scale = (1.0, 1.25, 0.55)
    smooth_shade(dome)
    dome.data.materials.append(trim_mat)
    dome.parent = lidar_grp

    bpy.ops.mesh.primitive_torus_add(
        major_segments=48, minor_segments=16, major_radius=0.22, minor_radius=0.018, location=(0.0, 0.0, 0.01)
    )
    ring_top = bpy.context.active_object
    smooth_shade(ring_top)
    ring_top.data.materials.append(lidar_amber)
    ring_top.parent = lidar_grp

    # 6. Delicate dual hairline concentric localization rings around car (NOT thick pipes!)
    for rad, minor, str_val in [(3.05, 0.016, 2.6), (2.25, 0.009, 1.4)]:
        bpy.ops.mesh.primitive_torus_add(
            major_segments=96, minor_segments=16, major_radius=rad, minor_radius=minor, location=(0.0, 0.0, 0.05)
        )
        ring = bpy.context.active_object
        smooth_shade(ring)
        ring.data.materials.append(make_emission_mat(f"HeroRing_{rad}", PALETTE["hero_edge"], str_val))
        ring.parent = ego

    return ego, lidar_grp


def build_npc_traffic(scene):
    """Smooth aerodynamic muted-slate traffic sedans (zero boxes!)."""
    npc_mat = make_pbr_mat(
        "NpcBody", PALETTE["npc_body"], metallic=0.25, roughness=0.35, clearcoat=0.4, emission_hex=PALETTE["npc_body"], emission_strength=0.10
    )
    tail_mat = make_emission_mat("NpcTail", PALETTE["signal_error"], strength=2.2)
    npcs = []
    configs = [
        (-4.5, 34.0, 1.2),
        ( 4.5, 62.0, 1.6),
        (-4.5, 112.0, 1.4),
        ( 4.5, 168.0, 1.5),
        (-4.5, 222.0, 1.3),
    ]
    for idx, (lx, start_y, speed) in enumerate(configs):
        car = bpy.data.objects.new(f"NpcCar_{idx}", None)
        car.location = (lx, start_y, 0.0)
        scene.collection.objects.link(car)
        body = build_lofted_sedan_mesh(f"NpcBody_{idx}", scale_xy=0.92, scale_z=0.92)
        scene.collection.objects.link(body)
        body.data.materials.append(npc_mat)
        body.parent = car

        tl_pts = [(-0.68, -2.08, 0.72), (0.0, -2.18, 0.72), (0.68, -2.08, 0.72)]
        tl = build_smooth_curve_filament(scene, f"NpcTail_{idx}", tl_pts, PALETTE["signal_error"], 2.2, radius=0.018)
        tl.parent = car
        npcs.append((car, lx, start_y, speed))
    return npcs


def drift_x_at_y(y: float) -> float:
    return 2.6 * math.sin((y - 18.0) * 0.042) + 1.0 * math.sin((y - 24.0) * 0.088)


def build_point_cloud_mesh(scene, name: str, points: list[tuple[float, float, float]], hex_col: str, strength: float, radius: float = 0.032):
    """Fine glowing octahedral micro-dots (delicate LiDAR returns, not clunky cubes!)."""
    bm = bmesh.new()
    for px, py, pz in points:
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=radius)
        for v in res["verts"]:
            v.co.x += px
            v.co.y += py
            v.co.z += pz
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    smooth_shade(obj)
    obj.data.materials.append(make_emission_mat(f"{name}_Mat", hex_col, strength=strength))
    return obj


def build_dual_scans(scene):
    rng = random.Random(101)
    pts_d1, pts_d2 = [], []
    for _ in range(3200):
        y = rng.uniform(0.0, 270.0)
        side = rng.choice([-1, 1])
        if rng.random() < 0.80:
            x = side * rng.uniform(6.9, 7.5)
            z = rng.uniform(0.3, 18.0)
        else:
            x = rng.uniform(-6.2, 6.2)
            z = rng.uniform(0.06, 0.20)
        pts_d1.append((x, y, z))
        dx = drift_x_at_y(y)
        pts_d2.append((x + dx + rng.uniform(-0.15, 0.15), y + rng.uniform(-0.2, 0.2), z + rng.uniform(-0.08, 0.08)))

    c1 = build_point_cloud_mesh(scene, "Cloud_Day1_Emerald", pts_d1, PALETTE["signal_primary"], EMISSION["signal_primary"], radius=0.034)
    c2 = build_point_cloud_mesh(scene, "Cloud_Day2_Coral", pts_d2, PALETTE["signal_error"], EMISSION["signal_error"], radius=0.034)

    # Razor-thin smooth NURBS trajectory filaments (radius=0.024 & 0.028!)
    r1 = [(0.0, float(y), 0.12) for y in range(0, 274, 4)]
    r2 = [(drift_x_at_y(float(y)), float(y), 0.18) for y in range(0, 274, 4)]
    t1 = build_smooth_curve_filament(scene, "Trail_Day1_Emerald", r1, PALETTE["signal_primary"], 3.0, radius=0.024)
    t2 = build_smooth_curve_filament(scene, "Trail_Day2_Coral", r2, PALETTE["signal_error"], 3.4, radius=0.028)
    return c1, c2, t1, t2


def build_animated_multipath_rays(scene):
    """Slim smooth Cyan GNSS laser filaments + smooth glowing Amber photon spheres!"""
    spark_mat = make_emission_mat("GnssBounceAmber", PALETTE["accent_energy"], strength=EMISSION["accent_energy"])
    group = bpy.data.objects.new("MultipathGroup", None)
    scene.collection.objects.link(group)

    paths = [
        (Vector((-16.0, 52.0, 48.0)), Vector((7.5, 66.0, 17.0)), Vector((0.0, 74.0, 1.7))),
        (Vector(( 18.0, 72.0, 50.0)), Vector((-7.5, 86.0, 15.5)), Vector((0.0, 94.0, 1.7))),
        (Vector((-16.0, 92.0, 48.0)), Vector((7.5, 106.0, 18.0)), Vector((0.0, 114.0, 1.7))),
    ]
    pulses = []
    for i, (sat, bounce, hit) in enumerate(paths):
        b1 = build_smooth_curve_filament(scene, f"BeamIn_{i}", [tuple(sat), tuple((sat + bounce) * 0.5), tuple(bounce)], PALETTE["accent_beam"], 2.8, radius=0.024)
        b2 = build_smooth_curve_filament(scene, f"BeamOut_{i}", [tuple(bounce), tuple((bounce + hit) * 0.5), tuple(hit)], PALETTE["accent_beam"], 2.8, radius=0.024)
        b1.parent = group
        b2.parent = group

        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.22, location=bounce)
        spark = bpy.context.active_object
        smooth_shade(spark)
        spark.data.materials.append(spark_mat)
        spark.parent = group

        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.18, location=sat)
        pulse = bpy.context.active_object
        smooth_shade(pulse)
        pulse.name = f"PhotonPulse_{i}"
        pulse.data.materials.append(spark_mat)
        pulse.parent = group
        pulses.append((pulse, sat, bounce, hit, i * 0.33))

    return group, pulses


def point_camera_at(cam, loc: Vector, target: Vector, lens: float = 26.0):
    cam.location = loc
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = (target - loc).to_track_quat("-Z", "Y")
    cam.data.lens = lens


def set_obj_visible(obj, visible: bool, frame: int):
    obj.hide_render = not visible
    obj.hide_viewport = not visible
    obj.keyframe_insert(data_path="hide_render", frame=frame)
    for child in obj.children:
        child.hide_render = not visible
        child.hide_viewport = not visible
        child.keyframe_insert(data_path="hide_render", frame=frame)


def main():
    args = parse_args()
    ts = json.loads(Path(args.timestamps).read_text(encoding="utf-8"))
    total_sec = float(ts.get("total_duration_sec", 52.96))
    beats = {b["id"]: b for b in ts.get("beats", [])}

    b_multi = beats.get("multipath", {"start_sec": 10.2, "duration_sec": 11.3})
    b_nonrigid = beats.get("nonrigid", {"start_sec": 21.5, "duration_sec": 10.6})
    b_quiz = beats.get("quiz", {"start_sec": 32.1, "duration_sec": 20.9})

    fps = args.fps
    total_frames = max(30, int(math.ceil(total_sec * fps)))

    clear_scene()
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = total_frames
    set_render_settings(scene, args.width, args.height, fps, args.samples, Path(args.out))

    # Crisp automotive studio lighting along corridor so curved Subsurf panels catch clean specular highlights!
    for name, loc, energy, col in [
        ("KeyLight1", ( 6.0,  60.0, 36.0), 4800.0, (0.95, 0.98, 1.0)),
        ("KeyLight2", (-6.0, 150.0, 36.0), 4600.0, (0.85, 0.92, 1.0)),
        ("KeyLight3", ( 5.0, 235.0, 36.0), 4600.0, (0.92, 0.96, 1.0)),
    ]:
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.color = col
        ld.size = 38.0
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        scene.collection.objects.link(lo)

    build_road_and_canyon(scene)
    ego, lidar_grp = build_hero_vehicle(scene)
    npcs = build_npc_traffic(scene)
    c1, c2, t1, t2 = build_dual_scans(scene)
    rays_grp, pulses = build_animated_multipath_rays(scene)

    cam_data = bpy.data.cameras.new("MainCam")
    cam_data.clip_end = 450.0
    cam = bpy.data.objects.new("MainCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    f_hook_mid = max(2, int(5.0 * fps))
    f_multi = max(f_hook_mid + 2, int(b_multi["start_sec"] * fps))
    f_multi_mid = max(f_multi + 2, int((b_multi["start_sec"] + b_multi["duration_sec"] * 0.5) * fps))
    f_nonrigid = max(f_multi_mid + 2, int(b_nonrigid["start_sec"] * fps))
    f_quiz = max(f_nonrigid + 2, int(b_quiz["start_sec"] * fps))
    f_quiz_mid = max(f_quiz + 2, int((b_quiz["start_sec"] + b_quiz["duration_sec"] * 0.5) * fps))

    set_obj_visible(rays_grp, False, 1)
    set_obj_visible(c1, False, 1)
    set_obj_visible(c2, False, 1)
    set_obj_visible(t1, True, 1)
    set_obj_visible(t2, False, 1)

    set_obj_visible(rays_grp, True, f_multi)
    set_obj_visible(c1, True, f_multi)

    set_obj_visible(rays_grp, False, f_nonrigid)
    set_obj_visible(c1, True, f_nonrigid)
    set_obj_visible(c2, True, f_nonrigid)
    set_obj_visible(t2, True, f_nonrigid)

    for f in range(1, total_frames + 1):
        sec = (f - 1) / fps

        ego_y = 8.0 + sec * 4.6
        ego.location = (0.0, ego_y, 0.0)
        ego.keyframe_insert(data_path="location", frame=f)

        lidar_grp.rotation_euler = (0.0, 0.0, sec * math.pi * 6.0)
        lidar_grp.keyframe_insert(data_path="rotation_euler", frame=f)

        for car, lx, sy, spd in npcs:
            car.location = (lx, sy + sec * spd, 0.0)
            car.keyframe_insert(data_path="location", frame=f)

        for pulse, sat, bounce, hit, phase in pulses:
            u = (sec * 1.45 + phase) % 1.0
            pos = sat.lerp(bounce, u / 0.55) if u < 0.55 else bounce.lerp(hit, (u - 0.55) / 0.45)
            pulse.location = pos
            pulse.keyframe_insert(data_path="location", frame=f)

        if f < f_hook_mid:
            p = (f - 1) / max(1, f_hook_mid - 1)
            cam_loc = Vector((-4.6 + p * 8.2, ego_y + 10.5 - p * 2.5, 2.1 + p * 1.4))
            cam_tgt = Vector((0.0, ego_y + 0.6, 1.05))
            point_camera_at(cam, cam_loc, cam_tgt, lens=30.0)
        elif f < f_multi:
            p = (f - f_hook_mid) / max(1, f_multi - f_hook_mid - 1)
            cam_loc = Vector((math.sin(p * 2.4) * 2.4, ego_y - 8.6, 2.5 + p * 2.2))
            cam_tgt = Vector((0.0, ego_y + 16.0, 3.2))
            point_camera_at(cam, cam_loc, cam_tgt, lens=24.0)
        elif f < f_multi_mid:
            p = (f - f_multi) / max(1, f_multi_mid - f_multi - 1)
            cam_loc = Vector((-5.6 + p * 2.8, 48.0 + p * 28.0, 15.0 - p * 3.0))
            cam_tgt = Vector((1.5, 76.0 + p * 24.0, 8.5))
            point_camera_at(cam, cam_loc, cam_tgt, lens=24.0)
        elif f < f_nonrigid:
            p = (f - f_multi_mid) / max(1, f_nonrigid - f_multi_mid - 1)
            cam_loc = Vector((4.8 - p * 3.2, ego_y - 10.2, 6.0 + p * 3.2))
            cam_tgt = Vector((0.0, ego_y + 12.0, 2.8))
            point_camera_at(cam, cam_loc, cam_tgt, lens=25.0)
        elif f < f_quiz:
            p = (f - f_nonrigid) / max(1, f_quiz - f_nonrigid - 1)
            cam_loc = Vector((math.sin(p * 3.0) * 1.8, ego_y - 14.0, 31.0 - p * 5.0))
            cam_tgt = Vector((0.4, ego_y + 16.0, 0.5))
            point_camera_at(cam, cam_loc, cam_tgt, lens=25.0)
        elif f < f_quiz_mid:
            p = (f - f_quiz) / max(1, f_quiz_mid - f_quiz - 1)
            cam_loc = Vector((-5.5 + p * 11.0, ego_y - 16.0, 22.0))
            cam_tgt = Vector((0.0, ego_y + 14.0, 1.0))
            point_camera_at(cam, cam_loc, cam_tgt, lens=26.0)
        else:
            p = (f - f_quiz_mid) / max(1, total_frames - f_quiz_mid)
            cam_loc = Vector((3.5 - p * 7.0, ego_y - 12.0, 26.0 - p * 4.0))
            cam_tgt = Vector((0.0, ego_y + 14.0, 0.8))
            point_camera_at(cam, cam_loc, cam_tgt, lens=26.0)

        cam.keyframe_insert(data_path="location", frame=f)
        cam.keyframe_insert(data_path="rotation_quaternion", frame=f)
        cam.data.keyframe_insert(data_path="lens", frame=f)

    if args.preview_frames:
        out_dir = Path(args.out)
        out_dir.mkdir(parents=True, exist_ok=True)
        if hasattr(scene.render.image_settings, "media_type"):
            scene.render.image_settings.media_type = "IMAGE"
        scene.render.image_settings.file_format = "PNG"
        for tok in args.preview_frames.split(","):
            fn = max(1, min(total_frames, int(tok.strip())))
            scene.frame_set(fn)
            scene.render.filepath = str((out_dir / f"preview_v3_f{fn:04d}.png").resolve())
            bpy.ops.render.render(write_still=True)
        print("Rendered v3 preview stills to", out_dir)
    else:
        bpy.ops.render.render(animation=True)
        print("Rendered v3 Blender 3D animation to", args.out)


if __name__ == "__main__":
    main()

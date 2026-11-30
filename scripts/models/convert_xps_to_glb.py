#!/usr/bin/env python3
"""
Convert Bandai Namco Jump Force XNALara/XPS (.mesh + .pose + .tga/.png) character models
into self-contained glTF 2.0 Binary (.glb) with full baked pose, PBR BaseColor (with baked
lightmap/AO), OpenGL Y+ Normal maps, glTF ORM maps, Emissive maps, and engine anim nodes.
"""
import io
import math
import os
import struct
import sys
import numpy as np
from PIL import Image
from pygltflib import (
    GLTF2, Scene, Node, Mesh, Primitive, Attributes, Material, PbrMetallicRoughness,
    Texture, Image as GltfImage, Sampler, Accessor, BufferView, Buffer,
    NormalMaterialTexture, OcclusionTextureInfo, TextureInfo,
    ELEMENT_ARRAY_BUFFER, ARRAY_BUFFER, UNSIGNED_INT, FLOAT,
    LINEAR, LINEAR_MIPMAP_LINEAR, REPEAT
)


def read_xps_str(f):
    b1 = struct.unpack("<B", f.read(1))[0]
    b2 = struct.unpack("<B", f.read(1))[0] if b1 >= 128 else 0
    ln = (b1 % 128) + b2 * 128
    return f.read(ln).decode("utf-8-sig", errors="replace")


def parse_xps_bin(mesh_path):
    with open(mesh_path, "rb") as f:
        magic = struct.unpack("<I", f.read(4))[0]
        assert magic == 323232, f"Invalid XPS magic: {magic}"
        vmaj, vmin = struct.unpack("<HH", f.read(4))
        _xna = read_xps_str(f)
        settings_len = struct.unpack("<I", f.read(4))[0]
        _mach = read_xps_str(f)
        _usr = read_xps_str(f)
        _files = read_xps_str(f)
        f.read(settings_len * 4)

        has_tan = (vmin <= 12 and vmaj <= 2)
        has_var_w = (vmaj >= 3)

        bone_count = struct.unpack("<I", f.read(4))[0]
        bones = []
        for bi in range(bone_count):
            bname = read_xps_str(f)
            pid = struct.unpack("<h", f.read(2))[0]
            co = np.array(struct.unpack("<fff", f.read(12)), dtype=np.float64)
            bones.append({"id": bi, "name": bname, "parent": pid, "co": co})

        mesh_count = struct.unpack("<I", f.read(4))[0]
        meshes = []
        for _ in range(mesh_count):
            mname = read_xps_str(f)
            uv_count, tex_count = struct.unpack("<II", f.read(8))
            texs = []
            for _ in range(tex_count):
                tf = os.path.basename(read_xps_str(f).replace("\\", "/"))
                uvl = struct.unpack("<I", f.read(4))[0]
                texs.append((tf, uvl))

            v_count = struct.unpack("<I", f.read(4))[0]
            pos = np.zeros((v_count, 3), dtype=np.float64)
            nrm = np.zeros((v_count, 3), dtype=np.float64)
            uv0 = np.zeros((v_count, 2), dtype=np.float32)
            b_idx = np.zeros((v_count, 4), dtype=np.int32)
            b_wgt = np.zeros((v_count, 4), dtype=np.float64)

            for vi in range(v_count):
                pos[vi] = struct.unpack("<fff", f.read(12))
                nrm[vi] = struct.unpack("<fff", f.read(12))
                f.read(4)  # RGBA vertex color
                for uvi in range(uv_count):
                    u, v = struct.unpack("<ff", f.read(8))
                    if uvi == 0:
                        # Wrap negative shifted UVs to [0, 1] range cleanly while preserving seam spans
                        uv0[vi, 0] = u
                        uv0[vi, 1] = v
                    if has_tan:
                        f.read(16)
                if bone_count > 0:
                    wc = struct.unpack("<h", f.read(2))[0] if has_var_w else 4
                    ids = struct.unpack(f"<{wc}h", f.read(wc * 2))
                    ws = struct.unpack(f"<{wc}f", f.read(wc * 4))
                    for k in range(min(4, wc)):
                        b_idx[vi, k] = max(0, ids[k])
                        b_wgt[vi, k] = ws[k]

            # Shift UVs by integer tile so they sit near [0, 1] instead of [-16, -15]
            if v_count > 0:
                u_shift = math.floor(float(uv0[:, 0].min()))
                v_shift = math.floor(float(uv0[:, 1].min()))
                uv0[:, 0] -= u_shift
                uv0[:, 1] -= v_shift

            f_count = struct.unpack("<I", f.read(4))[0]
            faces_raw = np.frombuffer(f.read(f_count * 12), dtype="<u4").reshape(f_count, 3)
            # Flip XPS CW winding [0, 1, 2] -> glTF CCW [0, 2, 1]
            faces = faces_raw[:, [0, 2, 1]].copy()

            meshes.append({
                "name": mname,
                "texs": [t[0] for t in texs],
                "pos": pos,
                "nrm": nrm,
                "uv": uv0,
                "b_idx": b_idx,
                "b_wgt": b_wgt,
                "faces": faces,
            })
    return bones, meshes


def rot_x(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], dtype=np.float64)


def rot_y(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], dtype=np.float64)


def rot_z(deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], dtype=np.float64)


def compute_skin_matrices(bones, pose_path):
    poses = {}
    if pose_path and os.path.exists(pose_path):
        with open(pose_path, "r", encoding="utf-8-sig") as pf:
            for line in pf:
                if ":" in line:
                    bn, rest = line.strip().split(":", 1)
                    vals = [float(x) for x in rest.split()]
                    while len(vals) < 9:
                        vals.append(1.0 if len(vals) >= 6 else 0.0)
                    poses[bn.strip()] = vals

    n = len(bones)
    M_pose = [None] * n
    M_skin = np.zeros((n, 4, 4), dtype=np.float64)

    def eval_bone(i):
        if M_pose[i] is not None:
            return M_pose[i]
        b = bones[i]
        pid = b["parent"]
        co = b["co"]
        vals = poses.get(b["name"], [0, 0, 0, 0, 0, 0, 1, 1, 1])
        # Exact XPS Y-up rotation equivalent to Blender Euler((rx, -rz, ry), 'YXZ')
        R = rot_y(vals[1]) @ rot_x(vals[0]) @ rot_z(vals[2])
        S = np.diag([vals[6], vals[7], vals[8]])
        t_delta = np.array(vals[3:6], dtype=np.float64)

        L = np.eye(4, dtype=np.float64)
        L[:3, :3] = R @ S
        if pid < 0:
            L[:3, 3] = co + t_delta
            M_pose[i] = L
        else:
            parent_pose = eval_bone(pid)
            L[:3, 3] = (co - bones[pid]["co"]) + t_delta
            M_pose[i] = parent_pose @ L

        # Inverse bind matrix: rest bone has identity orientation at world position co
        inv_bind = np.eye(4, dtype=np.float64)
        inv_bind[:3, 3] = -co
        M_skin[i] = M_pose[i] @ inv_bind
        return M_pose[i]

    for i in range(n):
        eval_bone(i)
    return M_skin, M_pose


def apply_lbs(mesh, M_skin):
    pos = mesh["pos"]
    nrm = mesh["nrm"]
    b_idx = mesh["b_idx"]
    b_wgt = mesh["b_wgt"]

    w_sum = b_wgt.sum(axis=1, keepdims=True)
    w_norm = np.where(w_sum > 1e-6, b_wgt / np.maximum(w_sum, 1e-8), np.array([[1.0, 0.0, 0.0, 0.0]]))

    # Gather (V, 4, 4, 4) matrices
    mats = M_skin[b_idx]  # (V, 4, 4, 4)
    blended = np.einsum("vk,vkij->vij", w_norm, mats)  # (V, 4, 4)

    ones = np.ones((len(pos), 1), dtype=np.float64)
    pos_h = np.hstack([pos, ones])  # (V, 4)
    posed_pos = np.einsum("vij,vj->vi", blended, pos_h)[:, :3]

    posed_nrm = np.einsum("vij,vj->vi", blended[:, :3, :3], nrm)
    n_len = np.linalg.norm(posed_nrm, axis=1, keepdims=True)
    posed_nrm = np.where(n_len > 1e-8, posed_nrm / np.maximum(n_len, 1e-8), np.array([0.0, 1.0, 0.0]))

    return posed_pos.astype(np.float32), posed_nrm.astype(np.float32)


def load_normal_gl_resized(src_dir, n_file):
    im_n = Image.open(os.path.join(src_dir, n_file)).convert("RGB")
    if max(im_n.size) > 1024:
        im_n = im_n.resize((1024, 1024), Image.Resampling.LANCZOS)
    arr = np.array(im_n, dtype=np.uint8)
    # DirectX Y- -> OpenGL/glTF Y+
    arr[:, :, 1] = 255 - arr[:, :, 1]
    return encode_png(Image.fromarray(arr, mode="RGB"))


def encode_png(pil_img):
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG", compress_level=6)
    return buf.getvalue()


def build_xps_glb(src_dir, mesh_file, pose_file, out_glb, role_cfg):
    bones, meshes = parse_xps_bin(os.path.join(src_dir, mesh_file))
    pose_path = os.path.join(src_dir, pose_file) if pose_file else None
    M_skin, M_pose = compute_skin_matrices(bones, pose_path)

    # Filter out XNALara legacy fake environment reflection shell duplicates (27_*), 39_ duplicate, and hidden optional items (_-*)
    kept_meshes = []
    for m in meshes:
        mn = m["name"]
        if mn.startswith("27_") or mn.startswith("39_") or "_-" in mn:
            continue
        posed_pos, posed_nrm = apply_lbs(m, M_skin)
        m["posed_pos"] = posed_pos
        m["posed_nrm"] = posed_nrm
        kept_meshes.append(m)

    # Grounding & X/Z centering across all kept meshes
    all_pts = np.vstack([m["posed_pos"] for m in kept_meshes])
    min_y = float(all_pts[:, 1].min())
    cx = float((all_pts[:, 0].min() + all_pts[:, 0].max()) * 0.5)
    cz = float((all_pts[:, 2].min() + all_pts[:, 2].max()) * 0.5)
    offset = np.array([-cx, -min_y, -cz], dtype=np.float32)

    for m in kept_meshes:
        m["posed_pos"] += offset

    # Texture cache -> glTF image/texture index
    png_blobs = []
    tex_cache = {}

    def get_or_add_png(cache_key, make_fn):
        if cache_key in tex_cache:
            return tex_cache[cache_key]
        png_bytes = make_fn()
        idx = len(png_blobs)
        png_blobs.append((cache_key, png_bytes))
        tex_cache[cache_key] = idx
        return idx

    def load_base_with_lightmap(c_file, l_file, keep_alpha=False):
        def _make():
            im_c = Image.open(os.path.join(src_dir, c_file)).convert("RGBA" if keep_alpha else "RGB")
            arr_c = np.array(im_c, dtype=np.float32)
            if l_file and os.path.exists(os.path.join(src_dir, l_file)):
                im_l = Image.open(os.path.join(src_dir, l_file)).convert("RGB")
                if im_l.size != im_c.size:
                    im_l = im_l.resize(im_c.size, Image.Resampling.BILINEAR)
                arr_l = np.array(im_l, dtype=np.float32) / 238.0
                # Soft anime AO blend: 0.35 + 0.65 * L so crevices stay crisp without crushing colors
                factor = np.clip(0.38 + 0.65 * arr_l, 0.0, 1.08)
                arr_c[:, :, :3] = np.clip(arr_c[:, :, :3] * factor, 0, 255)
            return encode_png(Image.fromarray(arr_c.astype(np.uint8), mode="RGBA" if keep_alpha else "RGB"))
        return get_or_add_png(f"base:{c_file}:{l_file}:{keep_alpha}", _make)

    def load_normal_gl(n_file):
        return get_or_add_png(f"norm:{n_file}", lambda: load_normal_gl_resized(src_dir, n_file))

    def load_orm_gltf(orm_file, base_rough=0.68, metal_scale=0.35):
        def _make():
            im_o = Image.open(os.path.join(src_dir, orm_file)).convert("RGB")
            arr = np.array(im_o, dtype=np.float32)
            # In Jump Force XPS exports, _ORM often has R=G=B specular/cavity mask.
            # Check if channels differ (real UE4 ORM) or are identical grayscale specular:
            diff_rg = np.abs(arr[:, :, 0] - arr[:, :, 1]).mean()
            out = np.zeros_like(arr, dtype=np.uint8)
            if diff_rg > 3.0:
                # True UE4 ORM: R=AO, G=Roughness, B=Metallic
                out[:, :, 0] = np.clip(arr[:, :, 0], 80, 255).astype(np.uint8)
                out[:, :, 1] = np.clip(arr[:, :, 1], 45, 245).astype(np.uint8)
                out[:, :, 2] = np.clip(arr[:, :, 2] * metal_scale, 0, 255).astype(np.uint8)
            else:
                # Grayscale specular mask: higher value = shinier (lower roughness)
                spec = arr[:, :, 0] / 255.0
                out[:, :, 0] = 255  # AO already baked cleanly into BaseColor from _L.png
                rough = np.clip(base_rough - spec * 0.35, 0.22, 0.92)
                metal = np.clip((spec - 0.55) * 1.4 * metal_scale, 0.0, 0.85)
                out[:, :, 1] = (rough * 255.0).astype(np.uint8)
                out[:, :, 2] = (metal * 255.0).astype(np.uint8)
            return encode_png(Image.fromarray(out, mode="RGB"))
        return get_or_add_png(f"orm:{orm_file}:{base_rough}:{metal_scale}", _make)

    def load_lens_alpha(c_file, is_highlight=False):
        def _make():
            im = Image.open(os.path.join(src_dir, c_file)).convert("RGBA")
            arr = np.array(im, dtype=np.uint8)
            if is_highlight:
                # In XPS, 7_EyeREF uses additive/alpha highlight; derive alpha from luminance if needed
                lum = np.maximum(np.maximum(arr[:, :, 0], arr[:, :, 1]), arr[:, :, 2])
                arr[:, :, 3] = np.minimum(arr[:, :, 3], lum)
            return encode_png(Image.fromarray(arr, mode="RGBA"))
        return get_or_add_png(f"alpha:{c_file}:{is_highlight}", _make)

    # Build glTF structure
    gltf = GLTF2()
    gltf.scenes = [Scene(nodes=[0])]
    gltf.scene = 0
    gltf.samplers = [Sampler(magFilter=LINEAR, minFilter=LINEAR_MIPMAP_LINEAR, wrapS=REPEAT, wrapT=REPEAT)]

    # Prepare Root + Anim Groups so modelLoader.ts finds HeadGroup & WeaponArmGroup!
    root_name = role_cfg["root_name"]
    head_group_name = role_cfg["head_group"]
    arm_group_name = role_cfg["arm_group"]

    # Compute pivots for HeadGroup and WeaponArmGroup from posed bone positions + offset!
    bone_by_name = {b["name"]: i for i, b in enumerate(bones)}
    head_bi = bone_by_name.get("head neck lower", 0)
    arm_bi = bone_by_name.get("arm right shoulder 01", 0)
    head_pivot = (M_pose[head_bi][:3, 3].astype(np.float32) + offset).tolist()
    arm_pivot = (M_pose[arm_bi][:3, 3].astype(np.float32) + offset).tolist()

    # Nodes: 0=Root, 1=BodyGroup, 2=HeadGroup, 3=WeaponArmGroup
    gltf.nodes = [
        Node(name=root_name, children=[1, 2, 3]),
        Node(name=f"{root_name}_Body", children=[]),
        Node(name=head_group_name, translation=head_pivot, children=[]),
        Node(name=arm_group_name, translation=arm_pivot, children=[]),
    ]

    bin_chunks = bytearray()

    def append_buffer_view(raw_bytes, target):
        # 4-byte align
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        byte_offset = len(bin_chunks)
        bin_chunks.extend(raw_bytes)
        bv_idx = len(gltf.bufferViews)
        gltf.bufferViews.append(BufferView(
            buffer=0,
            byteOffset=byte_offset,
            byteLength=len(raw_bytes),
            target=target,
        ))
        return bv_idx

    mat_cache = {}

    for m in kept_meshes:
        mn = m["name"]
        texs = m["texs"]
        c_tex = texs[0] if len(texs) > 0 else None
        l_tex = next((t for t in texs if t.endswith("_L.png")), None)
        n_tex = next((t for t in texs if "_N." in t), None)
        orm_tex = next((t for t in texs if "_ORM." in t), None)

        # Decide parent group (Head vs WeaponArm vs Body)
        mn_low = mn.lower()
        if any(k in mn_low for k in ["face", "hair", "eye", "mouth", "hat"]):
            parent_node_idx = 2
            local_origin = np.array(head_pivot, dtype=np.float32)
        elif any(k in mn_low for k in ["cane", "card.card"]):
            parent_node_idx = 3
            local_origin = np.array(arm_pivot, dtype=np.float32)
        else:
            parent_node_idx = 1
            local_origin = np.zeros(3, dtype=np.float32)

        # Material setup
        mat_key = (mn if mn.startswith(("7_", "38_")) else (c_tex, l_tex, n_tex, orm_tex))
        if mat_key not in mat_cache:
            if mn.startswith("7_EyeREF"):
                t_idx = load_lens_alpha(c_tex, is_highlight=True)
                mat = Material(
                    name=f"Mat_{mn}",
                    pbrMetallicRoughness=PbrMetallicRoughness(
                        baseColorTexture=TextureInfo(index=t_idx),
                        metallicFactor=0.0,
                        roughnessFactor=0.15,
                    ),
                    emissiveTexture=TextureInfo(index=t_idx),
                    emissiveFactor=[0.45, 0.45, 0.45],
                    alphaMode="BLEND",
                    doubleSided=True,
                )
            elif mn.startswith("7_EyeShadow"):
                t_idx = load_lens_alpha(c_tex, is_highlight=False)
                mat = Material(
                    name=f"Mat_{mn}",
                    pbrMetallicRoughness=PbrMetallicRoughness(
                        baseColorTexture=TextureInfo(index=t_idx),
                        metallicFactor=0.0,
                        roughnessFactor=0.85,
                    ),
                    alphaMode="BLEND",
                    doubleSided=True,
                )
            elif mn.startswith("38_"):
                # Emissive LED on Duel Disk
                t_idx = load_lens_alpha(c_tex, is_highlight=False)
                mat = Material(
                    name=f"Mat_{mn}",
                    pbrMetallicRoughness=PbrMetallicRoughness(
                        baseColorTexture=TextureInfo(index=t_idx),
                        metallicFactor=0.1,
                        roughnessFactor=0.3,
                    ),
                    emissiveTexture=TextureInfo(index=t_idx),
                    emissiveFactor=[1.0, 0.35, 0.25],
                    doubleSided=True,
                )
            else:
                is_skin_or_eye = any(k in (c_tex or "").lower() for k in ["skin", "eye"])
                is_metal_prop = any(k in (c_tex or "").lower() for k in ["weapon", "suits"])
                base_rough = 0.76 if is_skin_or_eye else (0.45 if is_metal_prop else 0.68)
                metal_scale = 0.05 if is_skin_or_eye else (0.75 if is_metal_prop else 0.25)

                b_idx = load_base_with_lightmap(c_tex, l_tex, keep_alpha=False)
                n_idx = load_normal_gl(n_tex) if n_tex else None
                o_idx = load_orm_gltf(orm_tex, base_rough=base_rough, metal_scale=metal_scale) if orm_tex else None

                pbr = PbrMetallicRoughness(
                    baseColorTexture=TextureInfo(index=b_idx),
                    metallicFactor=1.0 if o_idx is not None else 0.08,
                    roughnessFactor=1.0 if o_idx is not None else base_rough,
                )
                if o_idx is not None:
                    pbr.metallicRoughnessTexture = TextureInfo(index=o_idx)

                mat = Material(
                    name=f"Mat_{os.path.splitext(c_tex)[0]}",
                    pbrMetallicRoughness=pbr,
                    doubleSided=True,
                )
                if n_idx is not None:
                    mat.normalTexture = NormalMaterialTexture(index=n_idx, scale=0.85 if is_skin_or_eye else 1.0)
                if o_idx is not None:
                    mat.occlusionTexture = OcclusionTextureInfo(index=o_idx, strength=0.65)

            mat_idx = len(gltf.materials)
            gltf.materials.append(mat)
            mat_cache[mat_key] = mat_idx
        else:
            mat_idx = mat_cache[mat_key]

        # Localize positions relative to parent group pivot
        pos_local = (m["posed_pos"] - local_origin).astype(np.float32)
        nrm_local = m["posed_nrm"].astype(np.float32)
        uv_local = m["uv"].astype(np.float32)
        faces_u32 = m["faces"].astype(np.uint32).reshape(-1)

        pos_bv = append_buffer_view(pos_local.tobytes(), ARRAY_BUFFER)
        nrm_bv = append_buffer_view(nrm_local.tobytes(), ARRAY_BUFFER)
        uv_bv = append_buffer_view(uv_local.tobytes(), ARRAY_BUFFER)
        idx_bv = append_buffer_view(faces_u32.tobytes(), ELEMENT_ARRAY_BUFFER)

        pos_acc = len(gltf.accessors)
        gltf.accessors.append(Accessor(
            bufferView=pos_bv, componentType=FLOAT, count=len(pos_local), type="VEC3",
            min=pos_local.min(axis=0).tolist(), max=pos_local.max(axis=0).tolist(),
        ))
        nrm_acc = len(gltf.accessors)
        gltf.accessors.append(Accessor(
            bufferView=nrm_bv, componentType=FLOAT, count=len(nrm_local), type="VEC3",
        ))
        uv_acc = len(gltf.accessors)
        gltf.accessors.append(Accessor(
            bufferView=uv_bv, componentType=FLOAT, count=len(uv_local), type="VEC2",
        ))
        idx_acc = len(gltf.accessors)
        gltf.accessors.append(Accessor(
            bufferView=idx_bv, componentType=UNSIGNED_INT, count=len(faces_u32), type="SCALAR",
        ))

        mesh_idx = len(gltf.meshes)
        clean_name = mn.split("_1_16_16")[0].replace("+", "").replace("-", "")
        gltf.meshes.append(Mesh(
            name=clean_name,
            primitives=[Primitive(
                attributes=Attributes(POSITION=pos_acc, NORMAL=nrm_acc, TEXCOORD_0=uv_acc),
                indices=idx_acc,
                material=mat_idx,
            )],
        ))
        node_idx = len(gltf.nodes)
        gltf.nodes.append(Node(name=clean_name, mesh=mesh_idx))
        gltf.nodes[parent_node_idx].children.append(node_idx)

    # Embed all PNG textures into bufferViews
    for cache_key, png_bytes in png_blobs:
        img_bv = append_buffer_view(png_bytes, None)
        img_idx = len(gltf.images)
        gltf.images.append(GltfImage(bufferView=img_bv, mimeType="image/png", name=cache_key))
        gltf.textures.append(Texture(sampler=0, source=img_idx, name=cache_key))

    gltf.buffers = [Buffer(byteLength=len(bin_chunks))]
    gltf.set_binary_blob(bytes(bin_chunks))
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    gltf.save_binary(out_glb)
    total_tris = sum(len(m["faces"]) for m in kept_meshes)
    total_verts = sum(len(m["posed_pos"]) for m in kept_meshes)
    print(f"[OK] Saved {out_glb} ({os.path.getsize(out_glb)/1024/1024:.2f} MB) | meshes={len(kept_meshes)} verts={total_verts} tris={total_tris} textures={len(png_blobs)}")


if __name__ == "__main__":
    JOBS = [
        {
            "src_dir": "/tmp/ygo-community-models/yugi_jf/Jump Force - Yugi Muto",
            "mesh_file": "Generic_Item.mesh",
            "pose_file": "Yugi.pose",
            "out_glb": "/Users/meitianwang/workspace/gameking/public/models/duelist-yugi.glb",
            "role_cfg": {
                "root_name": "Yugi_Root",
                "head_group": "Yugi_HeadGroup",
                "arm_group": "Yugi_WeaponArmGroup",
            },
        },
        {
            "src_dir": "/tmp/ygo-community-models/dmg_jf/Jump Force - Dark Magician Girl",
            "mesh_file": "Generic_Item.mesh",
            "pose_file": "Magician.pose",
            "out_glb": "/Users/meitianwang/workspace/gameking/public/models/38033121.glb",
            "role_cfg": {
                "root_name": "DMG_Root",
                "head_group": "DMG_HeadGroup",
                "arm_group": "DMG_WeaponArmGroup",
            },
        },
    ]
    for job in JOBS:
        build_xps_glb(job["src_dir"], job["mesh_file"], job["pose_file"], job["out_glb"], job["role_cfg"])

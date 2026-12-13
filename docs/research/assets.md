# Forklift Simulator: Asset Catalog (license-checked)

Researched 2026-12-13. The target is Three.js + Rapier with glTF/GLB, in a public GitHub repo, possibly monetized.
**Allowed:** CC0, CC-BY (3.0/4.0), MIT/MIT-0, Apache. CC-BY-SA is commercial-OK but share-alike, so it is flagged where it appears.
**Not allowed in the repo:** CC-NC, CC-ND, Sketchfab/Fab "Free Standard", BlenderKit "Royalty Free", TurboSquid/CGTrader/Free3D custom free licenses, Mixamo raw files, Sonniss GDC raw files. These are collected in section 9.

## How things were verified

- **Sketchfab:** I queried the public v3 search API with `downloadable=true` and paged through it; "forklift" alone was 8 pages, about 190 results. Each candidate was then checked against `https://api.sketchfab.com/v3/models/<uid>` and the viewer endpoint `https://sketchfab.com/i/models/<uid>`. That endpoint returns the same data the model page renders: license, source file name and format, triangle count, material and texture counts and sizes, whether the model is rigged, animation count, AI-generated flag and available archive formats.
  - The HTML model pages return HTTP 202 with an empty body to non-browser clients. The API is the real license source, and it is what the page displays.
  - Every downloadable Sketchfab model offers the original source file plus auto-converted glTF, GLB and USDZ.
  - **Downloading needs a free Sketchfab login.** I did not log in.
- **Freesound:** licenses were read from the live search pages, and 13 key sounds were re-checked on their individual pages.
- **Poly Haven, ambientCG, BlenderKit, NVIDIA (Hugging Face) and AWS (GitHub):** checked through their public APIs.
- **"Separate parts" heuristic for Sketchfab:** the source file can't be opened without logging in, so separability is inferred.
  - The evidence used: the `isRigged` and animation counts, the material count, the author's description, and the size of the viewer's scene-graph file (osgjsSize).
  - A scene-graph file of about 1–4 KB almost always means a single node. 15–120 KB means many nodes.
  - Anything marked "likely" should be confirmed in Blender before committing to it.
- **NVIDIA USD files:** I read the real prim and token names from the USD crate headers with HTTP range requests, without downloading the meshes. Those statements are verified, not inferred.

Every CC-BY asset needs a credit line: author, title, source URL and license, plus a note of changes. Keep them in a `CREDITS.md`.

---

## 1. Forklifts

### TOP PICK (LPG counterbalance): "Forklift Truck" by louis-muir
- **URL:** https://sketchfab.com/3d-models/forklift-truck-060f3f8bc7de4e6ca2f348d414702e9d
- **License:** CC Attribution 4.0
- **Model:** a yellow IC counterbalance truck with a **red horizontal propane cylinder on the rear counterweight**, visible in the thumbnail. 9,645 tris.
- **Format:** source is FBX; Sketchfab also offers glTF, GLB and USDZ.
- **Materials:** PBR metal/rough, 3 materials and 11 textures at 2K.
- **Brand logos:** none seen.
- **Parts:** the scene graph is small (3.7 KB), so it is probably split only by material. Plan to separate the mast, carriage/forks, steer wheels and seat in Blender. The geometry is low enough that this is quick.
- **Realism:** realistic, game-res PBR, 265 likes.

### Ranked candidates
"Separable?" is about mast, carriage/forks, steer wheels and seat.

| # | Name / URL | Author | License | Format (source) | Tris | Separable? | Realism | Notes / logos |
|---|---|---|---|---|---|---|---|---|
| 1 | [Forklift Truck](https://sketchfab.com/3d-models/forklift-truck-060f3f8bc7de4e6ca2f348d414702e9d) | louis-muir | CC-BY 4.0 | FBX (+glTF/GLB) | 9,645 | Likely by material only; split in Blender | Realistic PBR 2K | **LPG cylinder visible.** No logos. |
| 2 | [Forklift machine Onirix](https://sketchfab.com/3d-models/forklift-machine-onirix-8036ea1abc354ec489b2d1f5e1391de9) | onirix | CC-BY 4.0 | GLB (12.9 MB) | 62,286 | **Yes**: rigged, 5 animations, 3 morph targets, many nodes | PBR, 1K textures | **Orange LPG cylinder visible.** Purple Onirix livery and "Onirix branding" need repainting. |
| 3 | [Forklift (bones + anims)](https://sketchfab.com/3d-models/forklift-d40cae50e04145dd997cdca415cd72ad) | Ethian74 (mansta9) | CC-BY 4.0 | .blend | 58,004 | **Yes**: bones for wheels and fork; animations for fork up/down/forward/back and wheels; 40 materials | PBR, Substance 1–2K | Red diesel/IC style, no tank seen. Heavy material count; merge materials. |
| 4 | [Forklift with Rig](https://sketchfab.com/3d-models/forklift-with-rig-bb8b8dab8b4c4fc1ac6af310b70f1b6e) | Daniel Orozco (danorzc) | CC-BY 4.0 | FBX | 6,844 | **Yes**: rigged, 1 animation, multi-node | PBR metal/rough 1K | Yellow; game-engine targeted. No LPG tank. |
| 5 | [ForkLift GameReady](https://sketchfab.com/3d-models/forklift-gameready-31c9702da6a04f4eb534fe83cf135c13) | Mathieu Godard | CC-BY 4.0 | DAE | 17,698 | Likely (multi-node, 28 KB scene graph) | PBR 4K, rusty | Weathered and stylized-realistic. "83" decal. |
| 6 | [Forklift (Toyota-based)](https://sketchfab.com/3d-models/forklift-77a9000b8b584a16b739810fde725037) | tasraven | CC-BY 4.0 | OBJ | 34,376 | Unclear: single node in viewer, but the OBJ may keep groups | PBR, 3 texture sets (4K/2K/1K) | Toyota 8-series styling (trade dress) with "FORKLIFT" text on the mast. No Toyota logo visible. |
| 7 | [NVIDIA SM_Forklift_C01 (Blue/Red)](https://huggingface.co/datasets/nvidia/PhysicalAI-SimReady-Warehouse-01/tree/main/Props/general/SM_Forklift_C01_Blue_01) | NVIDIA | CC-BY 4.0 | USD (49 MB) | high (not listed) | **No**: verified one `merged_1` mesh plus glass and decal materials | Very high realism | Counterbalance. UDIM textures (8 tiles) that three.js can't use directly, so rebake. Convert USD to glTF with Blender. |
| 8 | [Warehouse Forklift Gameready](https://sketchfab.com/3d-models/warehouse-forklift-gameready-94e21059f00c4e989c6403ada034516e) | Kamran Mughal | CC-BY 4.0 | FBX | 7,786 | No (single mesh, 1 material) | Semi-realistic 4K | Small "brand-like" decal on the side; check it. |
| 9 | [Forklift](https://sketchfab.com/3d-models/forklift-bdb03db7036e436286f4e2fd34c02a89) | Arsen Ismailov (fdgasd7) | CC-BY 4.0 | FBX | 11,106 | No (single node) | Realistic worn PBR 4K | Yellow, dirty. Good look; would need cutting up. |
| 10 | [forklift (enclosed cab)](https://sketchfab.com/3d-models/forklift-4438235cea46432aa9ce0c6bdacbc848) | leoxx300 | CC-BY 4.0 | FBX (21 MB) | 76,160 | Likely (118 KB scene graph, many nodes) | PBR 2K | Dark rough-terrain style with an emblem on the door. |
| 11 | [Forklift (Toyota)](https://sketchfab.com/3d-models/forklift-f550f917394449578f5930a46512f169) | FFeller | CC-BY 4.0 | FBX | 10,708 | No | Worn PBR 2K | "Based on a Toyota model." |
| 12 | [Forklift low poly](https://sketchfab.com/3d-models/forklift-low-poly-8ab650b3982243f8b661142de50f79c9) | Ricardo Sanchez | CC-BY 4.0 | FBX/OBJ | 4,426 | No | Low-poly PBR | 12k downloads; good LOD or fallback. |
| 13 | [Forklift Truck (low poly)](https://sketchfab.com/3d-models/forklift-truck-1567f5f71c1a40eebe487b1b8f570250) | kray3d | CC-BY 4.0 | .blend | 6,242 | No | Clean low-poly | Toyota-like orange with "30" decal. |
| 14 | [Industrial Forklift (Pneumatic Tire)](https://sketchfab.com/3d-models/industrial-forklift-pnuematic-tire-930b8091326e4bec9b2607d05548de4a) | doty_aecom | CC-BY 4.0 | GLB | 15,884 | Likely (14 materials, multi-node) | Flat-color CAD look | Vertical exhaust (diesel). |
| 15 | [forklift IBEE Corp](https://sketchfab.com/3d-models/forklift-ibee-corp-model-2403-97-e5766f33ae8f48cd9cd5a7bcee6ca11a) | Gwenaël Hervé | CC-BY 4.0 | FBX | 12,524 (8k tris per author) | **Yes**: "16 objects, separated parts for animation" | Stylized sci-fi PBR | Not realistic. Fictional "IBEE" brand. |
| 16 | [Low poly Forklift Truck](https://sketchfab.com/3d-models/low-poly-forklift-truck-81b895de490646de8c6fb1ba03099e08) | Kolos Studios | CC-BY 4.0 | FBX/glTF | 1,590 | No | Low-poly | Also on Poly Pizza: https://poly.pizza/m/DTQBuenKJY (CC-BY). |
| 17 | [Forklift JUNGHEINRICH DFG 425s (OGA)](https://opengameart.org/content/forklift-jungheinrich-dfg-425s) | luke1985 | CC-BY 4.0 / 3.0 | .blend | n/a | Unknown | Simple | Same model on BlendSwap as CC-0. |
| 18 | [mint.gg Forklift](https://mint.gg/free-3d-models/forklift) | Mint (AI-generated) | CC0 | GLB | 19,964 | **No**: catalog says 1 mesh | AI "realistic" | CC0, but AI-generated, single mesh, topology unknown. |

#### Other forklift types

**Electric counterbalance**
- [Jungheinrich Forklift](https://sketchfab.com/3d-models/jungheinrich-forklift-d659c366e24643f0b72ad0fe1ef1a60b) by aardque. CC-BY 4.0, FBX, 9,471 tris, 2K texture.
  - A 3-wheel electric truck. **"JUNGHEINRICH" logos on the mast and body must be stripped.**
  - Multi-part is unlikely (3.5 KB scene graph).
- [STILL Fork Lift Truck](https://sketchfab.com/3d-models/still-fork-lift-truck-9b06f882a53742d8b17f7999bbbfba26) by jpo1703. CC-BY 4.0, FBX, 112k tris.
  - An untextured 3-wheel electric truck. STILL is a brand name; no logo is visible because it's untextured.
  - Likely multi-node (12 KB).
- [Forklift Baldi srl – Fimsa E40 (LiDAR scan)](https://sketchfab.com/3d-models/forklift-baldi-srl-mod-fimsa-e40-32d757fbd29640ffb5aab34925525a29). CC-BY 4.0, OBJ, 707k tris, single scan mesh. Reference only.
- AI-generated, avoid: [Forklift Unicarriers ES](https://sketchfab.com/3d-models/forklift-unicarriers-es-series-82219b4d3dae4313b65c011ae6f8cc52). CC-BY, but Meshy-generated, 1.3M tris, and carries a brand name.

**Reach truck**
- [Forklift "Retrac" (retractable mast)](https://sketchfab.com/3d-models/forklift-823e98ac4b714b75bb5f43c3ac7a70d4) by raphaelviany. CC-BY 4.0, FBX, 52,776 tris, 18 materials.
  - Likely multi-node (32 KB), so the mast and reach carriage are probably separate.
  - Flat colors. **"DMP" logo on the side.**
- [reach-truck](https://sketchfab.com/3d-models/reach-truck-c4c28d8794fe410bbf7d0e315c5fa2f1) by salaamsadik. CC-BY 4.0, ships .max/.fbx/.obj/.3ds, 41,552 tris, 10 materials, untextured. Likely multi-part.
- [Warehouse Reach Truck 3D Scan](https://sketchfab.com/3d-models/warehouse-reach-truck-3d-scan-25a871b48807456fbaf531470141caf3) by Cygnos. CC-BY 4.0, GLB (107 MB), 400k tris, a single scan mesh. Reference only.

**Pallet jack, manual**
- **Top pick: NVIDIA SM_HeavyDutyPalletTruck_A01** ([folder](https://huggingface.co/datasets/nvidia/PhysicalAI-SimReady-Warehouse-01/tree/main/Props/general/SM_HeavyDutyPalletTruck_A01_01)). CC-BY 4.0, USD (11 MB).
  - Parts are **verified separate**: `Link`, `SteerAxles`, `MainBody`, `ForkCarriage`, `ClomberWheels`, `BackLoadWheels`, `FrontLoadWheels` and others. Realistic.
  - Also in the dataset: SM_LowProfilePalletTruck_A01 and SM_PalletTruckScale_A01.
- [pallet truck](https://sketchfab.com/3d-models/pallet-truck-0419ee072fa4427aaadc2afbcae2894d) by Kwon_Hyuk. CC-BY 4.0, DAE, 4,528 tris, PBR 2K, 471 likes. Single node.
- [Pallet Jack (Low Poly)](https://sketchfab.com/3d-models/pallet-jack-low-poly-55397e1bb66a48bd9d6e1ef93d8456cc) by Berk Gedik. CC-BY 4.0, DAE, 5,068 tris, 5 materials. Likely multi-node.
- [Pallet Jack](https://sketchfab.com/3d-models/pallet-jack-eccf1ee2e5d64743a7b4be69acfc734f) by FFeller. CC-BY 4.0, FBX, 6,450 tris, worn PBR 2K.

**Pallet jack, electric, and walkie stacker**
- [NVIDIA SM_Forklift_A01 (walkie stacker, Orange/Blue)](https://huggingface.co/datasets/nvidia/PhysicalAI-SimReady-Warehouse-01/tree/main/Props/general/SM_Forklift_A01_Orange_01). CC-BY 4.0, USD (16 MB). Merged mesh plus glass; realistic.
- [HELI CBS Semi-Electric Pallet Stacker](https://sketchfab.com/3d-models/heli-cbs-series-semi-electric-pallet-stacker-b5f457d74f5e43ab83dbad4080c5496b) by kendenvert. **This upload is CC-BY 4.0.**
  - GLB, 107k tris. **HELI brand.**
  - The same author's other upload is "Free Standard" and is not allowed.
- [Industrial Electric Pallet Jack](https://sketchfab.com/3d-models/industrial-electric-pallet-jack-9b632c32042f4448a03cdaf59cf7b55f) and [Electric Pallet Jack with Controls](https://sketchfab.com/3d-models/electric-pallet-jack-with-controls-acc0b7593fc9469f9ee3fd5949cd6909) by Cygnos. CC-BY 4.0, scans of 163k and 325k tris, single mesh.
- [mint.gg pallet-jack](https://mint.gg/free-3d-models/pallet-jack). CC0, AI-generated, 1 mesh.

**Order picker**
- [NVIDIA SM_Forklift_B01_Red](https://huggingface.co/datasets/nvidia/PhysicalAI-SimReady-Warehouse-01/tree/main/Props/general/SM_Forklift_B01_Red_01). CC-BY 4.0, USD (43 MB). Merged body mesh plus a separate cab-glass mesh. Realistic.
- [forkliftoderpicker](https://sketchfab.com/3d-models/forkliftoderpicker-5adb8c500d1946609162dbbb8984d9b8) by twinmotion-7edacd. CC-BY 4.0, FBX, 299,703 tris, 23 materials.
  - Many nodes (1.4 MB scene graph), so separable.
  - Untextured CAD look; green and grey.

**Telehandler**
- [Telehandler (Telescopic Forklift)](https://sketchfab.com/3d-models/telehandler-telescopic-forklift-bf47ad2e581d4850ba73b45aa0f88040) by doty_aecom. CC-BY 4.0, GLB, 139k tris, 26 materials, multi-node. Flat colors.
- [Telehandlers / Loader Merlo P.40](https://sketchfab.com/3d-models/telehandlers-loader-merlo-p40-a482d286e1f443fe915c03a6c6dfe21d) by Max-7215. Tagged CC-BY 4.0, FBX, 122k tris, 4K PBR, 1 animation.
  - **Warning:** the description says "This model is not free of rights. You must inform me of your usage."
  - That conflicts with CC-BY. Contact the author or skip it. **Merlo brand.**
- [Day 151: JCB Telehandler (scan)](https://sketchfab.com/3d-models/day-151-jcb-telehandler-94144b0a51fd409380ecc20503e02973). CC-BY, 92k tris, single mesh. **JCB brand.**
- [Telescopic Forklift T30104 (Sambron scan)](https://sketchfab.com/3d-models/telescopic-forklift-t30104-457037406bd945b49b2b1d8ab72a863e). CC-BY, 1.28M tris. Reference only.

**Excluded from Sketchfab hits because they are ripped game assets.** The license tag can't fix the underlying copyright:
- the Call of Duty MW2 forklift by ezbreneman (its source is `codmw2rm/vehicles/forklift.mdl`)
- "Forklift – Halo", "Halo Forklift Separated"
- Half-Life forklifts
- GTA SA forklift
- Batman Arkham forklift
- Poppy Playtime forklift
- Skibidi-toilet forklift variants
- Soviet Military Forklift and Planetshine forklift, which are CC-NC

**Recommendation:** use #1 (the louis-muir LPG truck) as the hero vehicle and split it in Blender. Use #2 (Onirix) or #3 as references for the pivots, or as an alternative that is already rigged. The NVIDIA C01 is the most realistic counterbalance, but it would need retopology and baking and is not articulated.

---

## 2. Propane / LPG forklift cylinder (33 lb)

No free model is specifically a 33 lb horizontal forklift cylinder. Those are about 12" in diameter and 30" long, with a locating pin and a relief valve facing up when mounted.

The closest approach is to take a realistic CC0 cylinder and stretch it along its length in Blender, or to model one from primitives. That's easy: a cylinder with a collar and a valve.

### TOP PICK: Poly Haven "Small Lpg Tank"
- **URL:** https://polyhaven.com/a/small_lpg_tank
- **Author / license:** Ulan Cabanilla, **CC0**
- **Model:** 15,042 tris, about 41 × 41 × 64 cm. Worn red metal, welded seams and a corroded valve.
- **Format:** glTF, FBX or .blend, with 4K PBR textures.
- **Note:** the same mesh is sold on Sketchfab as "Free Standard" by cacybernetic. Take it from Poly Haven to get CC0.

### Alternatives

| Name / URL | Author | License | Format | Tris | Notes |
|---|---|---|---|---|---|
| [Poly Haven Propane Tank](https://polyhaven.com/a/propane_tank) | Slinc | CC0 | glTF/FBX/blend | 5,238 | BBQ-style, 34 × 34 × 55 cm, red, brass valve. The same mesh is "Free Standard" on Sketchfab. |
| [20lb Propane / LP Tank Cylinder](https://sketchfab.com/3d-models/20lb-propane-lp-tank-cylinder-small-c98e437515ef474a9bdaba8fbd23b7bd) | 3DJeff | CC-BY 4.0 | OBJ (Fusion 360) | 18,064 | Accurate dimensions with an OPD valve. Untextured (4 materials). Good base to lengthen into a 33 lb tank. |
| [Propane Tank](https://sketchfab.com/3d-models/propane-tank-d0fd95adb402424c84ef6f715d529363) | Oliver Triplett | CC-BY 4.0 | DAE | 3,690 | PBR 2K, 408 likes. |
| [Propane Tanks (set + exchange cage)](https://sketchfab.com/3d-models/propane-tanks-c2fe560433dd408691b8ec5ab2695d51) | Caboose3d | CC-BY 4.0 | FBX | 12,980 | Several tanks **plus a propane exchange cage**, 11 materials. Multi-node, so the pieces separate. |
| [Propane and Gas Tanks Set](https://sketchfab.com/3d-models/propane-and-gas-tanks-set-game-ready-c3560d3758e94bc5abf0ddbf76070b9f) | Melon Polygons | CC-BY 4.0 | FBX | 13,601 | 2K PBR. |
| [Propane Tank [retopo][pbr]](https://sketchfab.com/3d-models/propane-tankretopopbr-8e7ff4624df84244baff7bd6879c00ba) | SashaRX | CC-BY 4.0 | FBX | 2,404 | Retopologized scan, 1K PBR. |
| [Simple Propane Tank 2](https://sketchfab.com/3d-models/simple-propane-tank-2-cde8b45c57094169a387f59a02a9cf85) | Blender3D | CC-BY 4.0 | OBJ | 4,292 | Huge textures (up to 8K). Downscale. |
| [NVIDIA appliance_gasTank_painted_a01](https://huggingface.co/datasets/nvidia/simready-assets/tree/main/appliance_gasTank_painted_a01) | NVIDIA | CC-BY 4.0 | USD | n/a | Part of the 3,285-asset simready set. |
| [mint.gg portable-propane-tank](https://mint.gg/free-3d-models/portable-propane-tank) / [industrial-gas-cylinder](https://mint.gg/free-3d-models/industrial-gas-cylinder) | Mint (AI) | CC0 | GLB | about 19.7k | AI-generated. |
| [BlendSwap "Propane tank"](https://blendswap.com/blend/11829) | bryanajones | CC-BY | .blend | n/a | BlendSwap needs a free account to download. |

**Propane cage or storage rack:** the Caboose3d set above includes an exchange cage. Otherwise build one from primitives with a chain-link texture; Poly Haven `modular_chainlink_fence` is CC0.

---

## 3. Warehouse (building, interior and props)

### TOP PICK (shell): "Warehouse FBX Model Free" by Nicholas-3D
- **URL:** https://sketchfab.com/3d-models/warehouse-fbx-model-free-daa7fd3ff88945298d00045ca40a4c03
- **License:** CC-BY 4.0
- **Model:** FBX, 11,106 tris, PBR (3 materials, 2K/1K textures).
- **Content:** "interior and exterior details, loading docks, storage areas, office spaces."
- **Look:** a big curved-roof steel hall with fluorescent strips and a wet concrete floor.
- **Popularity:** 2,793 likes and 44k downloads.

### TOP PICK (complete realistic prop kit): NVIDIA Physical AI SimReady Warehouse 01
- **URL:** https://huggingface.co/datasets/nvidia/PhysicalAI-SimReady-Warehouse-01
- **License:** CC-BY 4.0 (dataset README: "NVIDIA Corporation, CC-BY-4.0")
- **Content:** 753 OpenUSD assets with a CSV catalog, about 10–15 GB in total. Each asset can be downloaded on its own.
- **Relevant items** (paths under `Props/general/` and `Props/assembly/`):
  - Racks: `RackLarge_A1…A9`, `RackLong_*`, `RackLargeEmpty_*`, `SM_Rack_F04/F10/L16`, `SM_BulkStorageRack_A03`, `sm_rackcomposition_*` (racks pre-filled with goods), `HeavyDutySteelShelving_A06`
  - Dock: `SM_DockSafetyGate_A02`
  - Fire safety: `SM_ABCFireExtinguisher_A03`
  - Signs: `SM_WarningSign_A04`, `SM_WetFloorSign_*`, `SM_FloorSignMovable_A01`
  - Liquids: `SM_IBCTank_A02`, `SM_StainlessSteelIBCTank_A01`
  - Hand trucks and carts: `SM_ConvertibleSteelHandTruck_*`, `SM_TiltTruck_*`
  - Pallets: `SM_RackablePallet_*`
  - Vehicles: the forklifts and pallet trucks listed in section 1
- **Caveats:** USD must be converted to glTF (Blender imports USD). The textures are high-res and some use UDIM, so rebake.

### Building shell and doors

| Item | Name / URL | Author | License | Format | Tris | Notes |
|---|---|---|---|---|---|---|
| Shell | [Warehouse Building](https://sketchfab.com/3d-models/warehouse-building-1a4c399c0fed41119a4bf5ee9837550c) | jimbogies | CC-BY 4.0 | DAE | 89,522 | 13 materials, PBR, exterior. |
| Shell (modular exterior) | [Poly Haven Modular Factory Facade](https://polyhaven.com/a/modular_factory_facade) | James Ray Cock | CC0 | glTF/FBX/blend | 175,014 | Brick panels, windows, doors and **loading bays**, 8K. |
| Shell (simple, MIT) | [AWS RoboMaker Small Warehouse World](https://github.com/aws-robotics/aws-robomaker-small-warehouse-world) (`ros2` branch, `models/`) | Amazon | **MIT-0** | DAE + textures | low | WallB, RoofB, GroundB, ShelfD/E/F, PalletJackB, Lamp, DeskC, Bucket, TrashCanC, Cluttering*. |
| Shell (untextured) | [3D Industrial Warehouse (OGA)](https://opengameart.org/content/3d-industrial-warehouse) | mixxit | CC-BY 3.0 | zip | n/a | Untextured. |
| Shell (CC0 .blend) | [BlendSwap "Warehouse"](https://blendswap.com/blend/19307) | argonius | CC-0 | .blend | n/a | Needs a BlendSwap account. |
| Roll-up / dock door | [Poly Haven Rollershutter Door](https://polyhaven.com/a/rollershutter_door) | MP | CC0 | glTF | 1,104 | 3.08 × 2.40 m with top housing; clean and graffiti variants. **Top pick for the door.** |
| Roll-up door | [FREE GARAGE DOOR / ROLL UP DOOR](https://sketchfab.com/3d-models/free-garage-door-roll-up-door-1ee7db5a3d1b4237948d0c03bbda317a) | PIPO | CC-BY 4.0 | FBX | 62,894 | 9 materials, many nodes, so the slats are probably separate and can be animated. |
| Loading bay door (scan) | [Loading Bay Door](https://sketchfab.com/3d-models/loading-bay-door-2b2283014172409b8803b5293b78fe2b) | craggle | CC-BY 4.0 | .blend | 233,050 | iPhone scan, 8K textures. Texture or reference only. |
| Dock door (scan) | [Loading Dock Door](https://sketchfab.com/3d-models/loading-dock-door-9e028eb870d045a48e3192c614b78406) / [Day 112: Loading Dock](https://sketchfab.com/3d-models/day-112-loading-dock-ccbd3ce0fa754f5f8ee2388d00b77121) | amyhalasz / alexdelker | CC-BY 4.0 | OBJ | 375k / 320k | Scans. Reference only. |
| Dock leveler | [DLHH Electrohydraulic Dock Leveler (hinged lip)](https://sketchfab.com/3d-models/dlhh-electrohydraulic-dock-leveler-47b0d1d2ed4e4e4a843082f63c9582d9) | Maxwell autodoors | CC-BY 4.0 | FBX | 9,240 | 7 materials. Many nodes (67 KB), so the deck and lip are likely separate. Uploaded by a manufacturer; check for logos. |
| Dock safety gate | NVIDIA `SM_DockSafetyGate_A02` (Warehouse-01) or `barrier_gate_safetyDock_a02` in [simready-assets](https://huggingface.co/datasets/nvidia/simready-assets) | NVIDIA | CC-BY 4.0 | USD | n/a | |
| Dock bumpers | **No good free model found.** | – | – | – | – | Build one: a black rubber box with bevels (about 10 tris). ambientCG has rubber materials. |
| Lighting | [Fluorescent Light Fixtures](https://sketchfab.com/3d-models/fluorescent-light-fixtures-4x-4096px2-2a05034d61dc49bf81b33de44add7aa8) (Mark Peters, CC-BY, 21k) · [Poly Haven mounted_fluorescent_lights](https://polyhaven.com/a/mounted_fluorescent_lights) (CC0) · [Industrial Ceiling Modular FREE](https://sketchfab.com/3d-models/industrial-ceiling-modular-free-0cbc62e33040405a989dc5079a1047a5) (Lady Lion Studios, CC-BY, 226k) | | | | | |

### Racking and shelving

| Name / URL | Author | License | Format | Tris | Notes |
|---|---|---|---|---|---|
| **NVIDIA `RackLarge_*` / `RackLong_*` / `SM_Rack_*`** | NVIDIA | CC-BY 4.0 | USD | high | **Top pick for realism**: real selective pallet racking, empty or loaded. |
| [Warehouse Storage Racking FBX Low Poly FREE](https://sketchfab.com/3d-models/warehouse-storage-racking-fbx-low-poly-free-17cf3c10ae774006a0b93b79fbfdf109) | Lady Lion Studios | CC-BY 4.0 | FBX | 27,384 | Textures from cc0textures; 17 materials. |
| [Pallet Racking](https://sketchfab.com/3d-models/pallet-racking-593e7d15f27346efa2dcc0149edb6ef2) | YadroGames | CC-BY 4.0 | FBX | 1,296 | Very light. PBR 2K, baked. **Top pick for performance.** |
| [Pallet Racking](https://sketchfab.com/3d-models/pallet-racking-68e7aab6eb7a441fbfe2d7505cc44aca) | Haydn_Brown | CC-BY 4.0 | .blend (99 MB) | 185,628 | Industrial reference, solid or mesh decks. |
| [Warehouse Shelving Unit](https://sketchfab.com/3d-models/warehouse-shelving-unit-788cc9b477684951934ff8b1ebb978e1) | jimbogies | CC-BY 4.0 | – | 424 | Popular (923 likes). |
| [Poly Haven steel_frame_shelves_01/02](https://polyhaven.com/a/steel_frame_shelves_01) | James Ray Cock | CC0 | glTF | 4,348 | |
| [Warehouse Assets](https://sketchfab.com/3d-models/warehouse-assets-ed3f44d6395a4abcab43e6c402c2dd04) | andrej.lit | CC-BY 4.0 | FBX | 95,306 | Mixed showcase, 17 materials. |
| [mint.gg warehouse-pallet-rack](https://mint.gg/free-3d-models/warehouse-pallet-rack) | Mint (AI) | CC0 | GLB | 19,222 | Single mesh. |

### Office, break room, safety

| Item | Name / URL | License | Notes |
|---|---|---|---|
| Office | Poly Haven [metal_office_desk](https://polyhaven.com/a/metal_office_desk), [clipboard](https://polyhaven.com/a/clipboard), [wall_clock](https://polyhaven.com/a/wall_clock), [metal_stool_01](https://polyhaven.com/a/metal_stool_01), [classic_laptop](https://polyhaven.com/a/classic_laptop), [fire_alarm](https://polyhaven.com/a/fire_alarm), [security_camera_01](https://polyhaven.com/a/security_camera_01) | CC0 | All realistic, all from Poly Haven. |
| Break room | Poly Haven [vintage_microwave](https://polyhaven.com/a/vintage_microwave), [CoffeeCart_01](https://polyhaven.com/a/CoffeeCart_01), [plastic_monobloc_chair_01](https://polyhaven.com/a/plastic_monobloc_chair_01), [metal_trash_can](https://polyhaven.com/a/metal_trash_can); [Vending Machine](https://sketchfab.com/3d-models/vending-machine-f537e142a592428d85ca7a940be221d3) (¡Jacques, CC-BY, 95k; check for drink brands); NVIDIA `facilityFurniture_lockerUnit_multiDoor_a01` (CC-BY) | CC0 / CC-BY | |
| Safety signage | NVIDIA simready `signage_caution_ppeRequired_*`, `signage_caution_movingParts_*`, `signage_caution_slipperyFloor_*`, `signage_caution_hearingProtection_*`, `signage_danger_flammableMaterials_*`, `signage_danger_electricalRoom_*`, `sign_warning_a04` ([dataset](https://huggingface.co/datasets/nvidia/simready-assets)); [Safety Signs](https://sketchfab.com/3d-models/safety-signs-085b9f5114c7430dbb56111d17968332) (raghib.mohd, CC-BY, 2.3k) | CC-BY 4.0 | Alternatively, make sign textures yourself; ISO 7010 pictograms are CC0 on Wikimedia. |
| Fire extinguisher | **[Fire Extinguisher](https://sketchfab.com/3d-models/fire-extinguisher-5676b179b3b744c0aaae53a3dcea2300)** (Loïc, CC-BY 4.0, DAE, 2,792 tris, PBR 2K, 15k downloads: **top pick**); [Poly Haven korean_fire_extinguisher_01](https://polyhaven.com/a/korean_fire_extinguisher_01) (CC0, 9.9k tris, Korean labels); NVIDIA `fireExtinguisher_abc_a03` + `fireExtinguisher_stand_a01` (CC-BY) | | |
| Floor markings | No good models. Use decals or thin quads with a yellow or white paint material: ambientCG [PaintedMetal016](https://ambientcg.com/view?id=PaintedMetal016) (yellow stripes), [Road007](https://ambientcg.com/view?id=Road007) (lane lines), [Poly Haven concrete_floor_painted](https://polyhaven.com/a/concrete_floor_painted) | CC0 | Procedural is better than baked here. |
| Misc | Poly Haven [WetFloorSign_01](https://polyhaven.com/a/WetFloorSign_01), [hand_truck](https://polyhaven.com/a/hand_truck), [industrial_storage_cart](https://polyhaven.com/a/industrial_storage_cart), [concrete_road_barrier](https://polyhaven.com/a/concrete_road_barrier), [flood_lights](https://polyhaven.com/a/flood_lights), [overhead_crane](https://polyhaven.com/a/overhead_crane), [modular_chainlink_fence](https://polyhaven.com/a/modular_chainlink_fence); NVIDIA traffic cones and ladders | CC0 / CC-BY | |

---

## 4. Pallets, boxes, wrapped loads, drums, crates

### TOP PICK: "Pallets and plastic barrels" by HGowl
- **URL:** https://sketchfab.com/3d-models/pallets-and-plastic-barrels-69a8bf23d8d841299045bf2f8001cf84
- **License:** CC-BY 4.0
- **Format:** OBJ, 37,036 tris for the whole pack, 11 materials.
- **Content, all real-world scale:**
  - pallets: wood 1200×1000, wood EURO 1200×800, plastic EURO 1200×800, plastic Asian 1200×1200
  - plastic barrels: 220 / 200 / 100 / 60 L
- **US pallet:** add a 48×40" GMA, which is easy to model, or scale the 1200×1000 pallet.

| Item | Name / URL | Author | License | Format | Tris | Notes |
|---|---|---|---|---|---|---|
| Wood pallet | [Game Ready Asset – Wood Pallet](https://sketchfab.com/3d-models/game-ready-asset-wood-pallet-c3fd982e932b4ac6951c58200d08f913) | poala | CC-BY 4.0 | FBX | 276 | PBR 2K. Ideal physics proxy plus visual. |
| Wood pallet | [Wooden Pallets](https://sketchfab.com/3d-models/wooden-pallets-dba5c00928cd400796d9f6fffdd724b3) | YadroGames | CC-BY 4.0 | FBX | 384 | PBR 2K. |
| Wood pallet (detailed) | [Euro-pallet](https://sketchfab.com/3d-models/euro-pallet-4f38d1e992e94966b6ceb2754cc16a22) | Wittybacon | CC-BY 4.0 | FBX | 15,736 | Accurate EPAL. |
| Wood pallet (CC0) | [Wood Pallet v1 Pack (OGA)](https://opengameart.org/content/wood-pallet-v1-pack) | Yughues | CC0 | zip | low | |
| Wood pallet + crates (CC0) | [Cc0 crates + wooden pallet (OGA)](https://opengameart.org/content/cc0-crates-wooden-pallet) | Lucian Pavel | CC0 | zip | 100–200 | |
| Plastic pallet | [Plastic Pallet](https://sketchfab.com/3d-models/plastic-pallet-0699da1b0dd04c13b5c6731c8dda75d1) | billy3D | CC-BY 4.0 | DAE | 4,392 | PBR 2K. Also NVIDIA `pallet_rackable_*` (CC-BY). |
| Cartons | **[Set of Cardboard Boxes](https://sketchfab.com/3d-models/set-of-cardboard-boxes-8986ba512f704ac5b253286a0d1ad8bb)** | NotAnotherApocalypticCo. | CC-BY 4.0 | FBX | 1,188 | 4 boxes at real sizes, 108 tris each, 4K PBR, **custom labels with no real brands**. **Top pick for boxes.** |
| Cartons | [Poly Haven cardboard_box_01](https://polyhaven.com/a/cardboard_box_01) | Rahul Chaudhary | CC0 | glTF | 16,952 | Worn hero box. NVIDIA `box_cardboard_a01…d03` (CC-BY, many sizes). |
| Stretch-wrapped load | **Nothing usable free.** The vzense "film wrapped pallet" entries have 0 faces (point clouds). [Drink Boxes Pile, Pallet Cardboard](https://sketchfab.com/3d-models/drink-boxes-pile-pallet-cardboard-eddf2dfc5bde46d883cf95200406ebc2) (Cdog005, CC-BY, 125k) is the closest. | – | – | – | – | Best done procedurally: a box stack with a slightly inflated convex hull, a semi-transparent physical material and a wrinkle normal map. |
| Drums | [Oil Drums](https://sketchfab.com/3d-models/oil-drums-f98003d19cd247f8aa4daad50c28512a) | Oliver Triplett | CC-BY 4.0 | FBX | 7,324 | PBR 2K, 3 variants. Also [Poly Haven Barrel_01](https://polyhaven.com/a/Barrel_01) (CC0, 2,682 tris; "explosive" marking), Barrel_02 and barrel_03; NVIDIA `drum_steel_*` and `drum_plastic_*` (CC-BY). |
| Crates | [Wooden Boxes](https://sketchfab.com/3d-models/wooden-boxes-ddecbe4586594bddb4822a90c0cba222) | MaX3Dd | CC-BY 4.0 | FBX | 4,097 | PBR 2K. Also [Poly Haven wooden_crate_01](https://polyhaven.com/a/wooden_crate_01) and 02 (CC0); NVIDIA `crate_plywood_*` (CC-BY). |
| IBC totes | NVIDIA `ibcTank_a02`, `ibcTank_steel_stainless_a01` | NVIDIA | CC-BY 4.0 | USD | – | |

---

## 5. Semi truck, 53 ft dry van, wheel chocks

### TOP PICK (trailer): "Truck Trailer FREE" by NLM
- **URL:** https://sketchfab.com/3d-models/truck-trailer-free-575958a53e3d4e9f8bcfb1ee2cef67bf
- **License:** CC-BY 4.0
- **Model:** .blend source, 637,398 tris, 9 materials, 1 animation.
- **Features:** a white dry van with **"openable doors and stands"** and full suspension.
- **Caveats:** it's heavy, so decimate it or use it as a bake source. Check the length and scale it to 53 ft (16.15 m). The description is an NLM Discord/Patreon promo; the license is still CC-BY.

### TOP PICK (tractor): "Semi Truck Baked" by 3DE_Study
- **URL:** https://sketchfab.com/3d-models/semi-truck-baked-3e8c5275aeab487fa37d227ce0bd1a9a
- **License:** CC-BY 4.0
- **Model:** FBX, 40,024 tris, PBR (3 materials, 2K/4K).
- **Look:** a US cab-over tractor. No visible brand badge, but check the grille.

| Item | Name / URL | Author | License | Format | Tris | Notes |
|---|---|---|---|---|---|---|
| Trailer (animated, light) | [Semi Trailer Low poly Animated](https://sketchfab.com/3d-models/semi-trailer-low-poly-animated-c40a3fb85f1c4d28a4c6c23710819c14) | Artbor | CC-BY on Sketchfab | FBX/glTF/OBJ | 26,316 | 3 animations: back doors, landing legs, wheels. **The description says "Standard License / NO royalties", which conflicts with the CC-BY tag. Confirm with the author.** |
| Trailer | [Truck Trailer](https://sketchfab.com/3d-models/truck-trailer-cd9a5677626f4b648a4a3b1e0d9ca5b9) | cmitche1 | CC-BY 4.0 | FBX | 7,626 | Game-ready, PBR 2K, dirty white dry van. Doors not separate (single node). |
| Trailer | [Semi Trailer (reflective tape)](https://sketchfab.com/3d-models/semi-trailer-f507a422e9344e76934c5fbf06eb81d7) | NoblecatSoft | CC-BY 4.0 | .blend | 184,236 | 24 materials, many nodes. |
| Trailer | [53' Reefer Trailer](https://sketchfab.com/3d-models/53-reefer-trailer-904c9af9277d410c98c395fd9f8f9250) | mcvehiclessketchfab | CC-BY 4.0 | OBJ | 984 | Correct 53 ft proportions; very low-poly. |
| Tractor + trailer | [Logistics Semi-Truck](https://sketchfab.com/3d-models/logistics-semi-truck-3d-model-cd48bf440b4d4f3a8a7c93b5926be663) | Nez1x75 | CC-BY 4.0 | OBJ | 59,660 | Cascadia/T680-like tractor plus a dry van with fictional "Eagle Trans Logistics" livery. Single mesh. |
| Tractor | [FREIGHTLINER CASCADIA 2020](https://sketchfab.com/3d-models/freightliner-cascadia-2020-2dd8eb87823c4eacabfb9d145eff5450) | gelber (liebherr996litronic) | CC-BY 4.0 | – | 461,683 | **Freightliner brand and trade dress.** |
| Tractor | [Kenworth T-800](https://sketchfab.com/3d-models/kenworth-t-800-f0b7ca0f694c4213b799677e49041896) | danieljorge435 | CC-BY 4.0 | FBX | 24,935 | **Kenworth brand.** Low-mid poly. |
| Tractor (EU) | [MAN TGX 2010 V8](https://sketchfab.com/3d-models/man-tgx-2010-v8-high-detail-semi-truck-34ce748d9a4b4de7b035cfe5cb97f5d1) | DevPoly3D | CC-BY 4.0 | – | 37,692 | **MAN brand.** |
| Tractor / trailer (CC0, AI) | mint.gg [semi-truck-tractor](https://mint.gg/free-3d-models/semi-truck-tractor), [day-cab-semi-truck](https://mint.gg/free-3d-models/day-cab-semi-truck), [semi-box-trailer](https://mint.gg/free-3d-models/semi-box-trailer) | Mint (AI) | CC0 | GLB | about 19k each | Single mesh, so the doors won't open. |
| Wheel chocks | NVIDIA simready `automotive_wheelChock_a01/b01/c01` ([dataset](https://huggingface.co/datasets/nvidia/simready-assets)) | NVIDIA | CC-BY 4.0 | USD | – | **Top pick for chocks.** |
| Wheel chocks | [Wheel Chock](https://sketchfab.com/3d-models/wheel-chock-a2629d73e9b14bad91a3824784c0b2a8) (bimadwiananto, 768 tris, aviation type) · [Wheel Chock for 1/14 Semi Trailer](https://sketchfab.com/3d-models/wheel-chock-for-114-semi-trailer-4734414d6ee54cd2bf0714b3166968ab) (rcroadtrain, 5,802) | | CC-BY 4.0 | FBX | | |

---

## 6. Operator character, vest, hard hat

### Mixamo: not OK for a public repo
Adobe's official Mixamo FAQ is on the Adobe Community forum (Sept 2022); helpx returned 403, so this is quoted from search excerpts of it.
- Mixamo characters and animations are free for commercial use with no royalties.
- But "any type of free distribution of character or animation raw files" is prohibited. Files may be shared within a team, "but you may not distribute the files to customers or non-team members."

Committing Mixamo FBX or GLB files, or GLBs with baked Mixamo clips, to a public repo is raw-file distribution. **Avoid Mixamo.**

### Ready Player Me: gone
Netflix acquired it in Dec 2025, and the public platform, avatar creator and APIs went offline on 2026-01-31. Not usable.

### TOP PICK: Quaternius "Worker" (Ultimate Animated Character Pack)
- **License:** CC0
- **Poly Pizza:** https://poly.pizza/m/Yg2bQZO6Hj ("Worker" by Quaternius, FBX/glTF, CC0, tagged hardhat/construction, animated)
- **Pack page:** https://quaternius.com/packs/ultimatedanimatedcharacter.html ("free to use in personal and commercial projects", CC0, FBX/OBJ/Blend, 52 models)
- **Character:** hard hat plus hi-vis vest built in, about 2.5k tris, 23 bones.
- **Clips** (per a third-party repo that imported it): Idle, Walk, Run, SitDown and others.
- **More clips:** the Poly Pizza "Ultimate Modular Men/Women" packs have a Worker with 24 animations.
- **Look:** low-poly and stylized, not realistic. It suits a sim if the operator is mostly seated in the cab.
- **Possible license change:** Quaternius has said on Patreon that newer packs may use a custom near-CC0 license with a no-reselling-the-kit clause. Check the license file in each download.

### Animation retarget source: Quaternius Universal Animation Library
- **URL:** https://quaternius.com/packs/universalanimationlibrary.html
- **License:** CC0
- **Content:** 120+ animations on a universal humanoid rig, including sitting and 8-way locomotion; FBX/GLB/Blend.
- **Free tier:** only "a portion of the kit is completely free." The full kit is the paid Pro/Source tier.

### Other options

| Name / URL | Author | License | Format | Tris | Rig / anims | Notes |
|---|---|---|---|---|---|---|
| [Low-Poly Construction workers (animated)](https://sketchfab.com/3d-models/low-poly-construction-workers-animated-7b62e6e1b58c476f8b421dd007a4ff90) | Jungle Jim | CC-BY 4.0 | FBX | 7,180 | Rigged, 1 animation (hammering) | Hi-vis and hard hat. Needs walk, idle and sit retargeting. |
| [Mapontes – Animated Worker](https://sketchfab.com/3d-models/mapontes-animated-worker-rigged-character-41dd5a856d454c8aa5834541971cb87e) | Marcelo-Apontes | CC-BY 4.0 | GLB | 9,409 | Mixamo-compatible skeleton, 7 animations (walk, run…) | **Avoid:** it depicts a real person and carries real company logos ("AGUABRIL", "UNIFRAC OILS"). |
| [Worker Man Rigged](https://sketchfab.com/3d-models/ca5d218c51e04c3ba96929dbe8f9b68e) | aayushbhattarai | CC-BY | – | 21,214 | Rigged, 1 animation | Not inspected in detail. |
| [mint.gg warehouse-worker-character](https://mint.gg/free-3d-models/warehouse-worker-character) | Mint (AI) | CC0 | GLB | 19,068 | **No rig** (static) | Would need auto-rigging. Rigging it yourself in Mixamo would make the output Mixamo raw files, so use Blender Rigify instead. |
| Kenney [Animated Characters: Protagonists](https://kenney.nl/assets/animated-characters-protagonists) | Kenney | CC0 | FBX/glTF | low | Rigged plus animations | Very stylized. |
| KayKit [Character Animations](https://kaylousberg.itch.io/kaykit-character-animations) | Kay Lousberg | CC0 (check the pack page) | – | – | Animation set | Stylized. |

### Hi-vis vest and hard hat as separate props

| Item | Name / URL | Author | License | Format | Tris |
|---|---|---|---|---|---|
| Hard hat | **[Hard hat](https://sketchfab.com/3d-models/hard-hat-a1328e74b0f44b4284af05eb2aa5cfb6)** (top pick) | Naira | CC-BY 4.0 | OBJ | 2,750 (4K PBR) |
| Hard hat | NVIDIA `ppe_helmet_hardHat_a01` | NVIDIA | CC-BY 4.0 | USD | – |
| Hard hat | [Hard Hat Scan MEDPOLY](https://sketchfab.com/3d-models/hard-hat-scan-medpoly-10edb2bd02444f3a8a3067b9da7ac2d5) | sixonetwo | CC-BY 4.0 | – | 11,488 |
| Hard hat | [mint.gg yellow-hard-hat](https://mint.gg/free-3d-models/yellow-hard-hat) | Mint (AI) | CC0 | GLB | 18,710 |
| Vest | [safety vest](https://sketchfab.com/3d-models/safety-vest-8510a33da89a41cea6150b2af4d10df0) (top pick) | teacherap123 | CC-BY 4.0 | GLB | 4,362 (4K) |
| Vest | [mint.gg orange-safety-vest](https://mint.gg/free-3d-models/orange-safety-vest) | Mint (AI) | CC0 | GLB | 19,716 |
| Vest | (avoid) [High-visibility safety vest](https://sketchfab.com/3d-models/high-visibility-safety-vest-e3bd8246dc4745f7af42cba9988ebea7) | Dom_vx | CC-BY, AI (Rodin) | OBJ | 19,783 |

A static vest has to be skinned to the character's rig. The Quaternius Worker avoids that because the vest is part of the mesh.

---

## 7. HDRIs and PBR textures (all CC0)

### HDRIs (Poly Haven, CC0, up to 16K)
- **Indoor warehouse:**
  - **[empty_warehouse_01](https://polyhaven.com/a/empty_warehouse_01): top pick for indoor**
  - [hangar_interior](https://polyhaven.com/a/hangar_interior), [small_hangar_01](https://polyhaven.com/a/small_hangar_01), [old_bus_depot](https://polyhaven.com/a/old_bus_depot), [autoshop_01](https://polyhaven.com/a/autoshop_01), [machine_shop_02](https://polyhaven.com/a/machine_shop_02), [skylit_garage](https://polyhaven.com/a/skylit_garage), [burnt_warehouse](https://polyhaven.com/a/burnt_warehouse), [industrial_pipe_and_valve_01](https://polyhaven.com/a/industrial_pipe_and_valve_01)
- **Outdoor yard or dock:**
  - **[freight_station](https://polyhaven.com/a/freight_station): top pick for outdoor**
  - [construction_yard](https://polyhaven.com/a/construction_yard), [docklands_01](https://polyhaven.com/a/docklands_01), [docklands_02](https://polyhaven.com/a/docklands_02), [abandoned_parking](https://polyhaven.com/a/abandoned_parking), [mall_parking_lot](https://polyhaven.com/a/mall_parking_lot), [driving_school](https://polyhaven.com/a/driving_school)
- **Sky only, for a skybox plus sun:** [industrial_sunset_puresky](https://polyhaven.com/a/industrial_sunset_puresky), [industrial_sunset_02_puresky](https://polyhaven.com/a/industrial_sunset_02_puresky)

### Textures

| Use | Poly Haven (CC0) | ambientCG (CC0) |
|---|---|---|
| Concrete floor | **[concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001) (top pick)**, [concrete_floor_painted](https://polyhaven.com/a/concrete_floor_painted), [hangar_concrete_floor](https://polyhaven.com/a/hangar_concrete_floor), [garage_floor](https://polyhaven.com/a/garage_floor), [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) | [Concrete048](https://ambientcg.com/view?id=Concrete048) (industrial floor), [Concrete047A](https://ambientcg.com/view?id=Concrete047A) |
| Corrugated metal | **[corrugated_iron_02](https://polyhaven.com/a/corrugated_iron_02)**, [corrugated_iron](https://polyhaven.com/a/corrugated_iron), [worn_corrugated_iron](https://polyhaven.com/a/worn_corrugated_iron) | **[CorrugatedSteel005](https://ambientcg.com/view?id=CorrugatedSteel005)**, [CorrugatedSteel007A](https://ambientcg.com/view?id=CorrugatedSteel007A) (blue painted), [CorrugatedSteel008A](https://ambientcg.com/view?id=CorrugatedSteel008A) (yellow) |
| Asphalt | **[asphalt_02](https://polyhaven.com/a/asphalt_02)**, [asphalt_floor](https://polyhaven.com/a/asphalt_floor), [clean_asphalt](https://polyhaven.com/a/clean_asphalt) | [Asphalt031](https://ambientcg.com/view?id=Asphalt031), [Road007](https://ambientcg.com/view?id=Road007) (with lane markings), [Road012A](https://ambientcg.com/view?id=Road012A) |
| Painted metal / forklift body / safety stripes | [painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter), [metal_plate](https://polyhaven.com/a/metal_plate) | [PaintedMetal016](https://ambientcg.com/view?id=PaintedMetal016) (yellow hazard stripes), [PaintedMetal009](https://ambientcg.com/view?id=PaintedMetal009) (yellow), [DiamondPlate008C](https://ambientcg.com/view?id=DiamondPlate008C) (dock plate / step) |

The three.js examples repo also ships a few small Poly Haven HDRs (e.g. `textures/equirectangular/*.hdr`), and those are CC0. There are no forklift or warehouse models in three.js `examples/models`. Its Soldier.glb, Xbot.glb and Michelle.glb are Mixamo-derived, so don't copy them.

---

## 8. Audio (Freesound unless noted; licenses read from freesound.org)

**CC0 = no attribution. CC-BY = credit the author.** "Re-checked" means I opened the individual sound page and confirmed the license.

| Need | Sound (URL) | Author | License | Length | Notes |
|---|---|---|---|---|---|
| Forklift run + shutoff | **[forklift.wav](https://freesound.org/people/soundman9826/sounds/571002/)** | soundman9826 | **CC0** (re-checked) | 38.5 s | "forklift running for a short time then shutting it off". **Top pick for the engine bed.** |
| Forklift start | [Forklift starting](https://freesound.org/people/soundman9826/sounds/570979/) | soundman9826 | CC0 (re-checked) | 12.3 s | Same pack as above. |
| Idle (diesel) | [forklift, diesel, idle, operation](https://freesound.org/people/be_a_hero_not_a_patriot/sounds/460764/) | be_a_hero_not_a_patriot | CC0 (re-checked) | 74.4 s | Diesel, not LPG, but a usable idle loop source. |
| Rev to idle | [Forklift_Engine_Rev_Down_to_Idle.wav](https://freesound.org/people/mickyman5000/sounds/340638/) | mickyman5000 | CC0 (re-checked) | 3.2 s | Also from mickyman5000: [Forklift_Engine_Turn](https://freesound.org/people/mickyman5000/sounds/340706/) (CC0) and [Forklift_Engine_Turning_Reverse_Mode](https://freesound.org/people/mickyman5000/sounds/340707/) (CC0). |
| Stall / turn-over | [Industrial Forklift Stall Then turn over](https://freesound.org/people/FrosswireVis/sounds/448519/) | FrosswireVis | CC-BY | 51.9 s | |
| Forklift in context | [Forklift in the Rain](https://freesound.org/people/NearTheAtmoshphere/sounds/702302/) (CC0, 35 s) · [AMBNaut Dock area, mostly forklifts](https://freesound.org/people/vhio/sounds/810719/) (CC0, 10 min) | | CC0 | | |
| LPG engine specifically | **Nothing labelled LPG or propane forklift on Freesound under CC0 or CC-BY.** | – | – | – | LPG forklifts sound like a small 4-cylinder gas engine. Use the idle and rev clips above and pitch-shift with granular RPM blending; small-engine sources like [3008-start-idle-rev-shutoff](https://freesound.org/people/Mihacappy/sounds/815853/) (CC0) help. |
| Backup alarm | **[Forklift reverse beeping](https://freesound.org/people/peridactyloptrix/sounds/221927/)** | peridactyloptrix | **CC0** (re-checked) | 21.1 s | Real forklift. **Top pick.** Also [truck backup beeps](https://freesound.org/people/tambascot/sounds/196567/) (CC0, re-checked, 5k downloads), [Truck safety backup beeps](https://freesound.org/people/SEF7/sounds/702098/) (CC0), [backup_beeper.wav](https://freesound.org/people/Mihacappy/sounds/878172/) (CC0, 1 s, loopable). |
| Horn | [Car horn beep beep](https://freesound.org/people/AmishRob/sounds/423990/) (CC0, 0.7 s) · [CarHorn_Takes](https://freesound.org/people/BaggoNotes/sounds/719428/) (CC0) · [SYT-Vehicle Alert 1](https://freesound.org/people/CAT-FOX_ALEX/sounds/862311/) (CC0) | | CC0 | | No dedicated forklift horn found. A small car horn, pitched up, is close. |
| Hydraulic lift | **[Industrial forklift hydraulics](https://freesound.org/people/peridactyloptrix/sounds/221925/)** | peridactyloptrix | **CC0** (re-checked) | 41.6 s | "industrial forklift moving its lifting arm". **Top pick.** Also [hydraulics.wav](https://freesound.org/people/nuckan/sounds/212941/) (CC0, re-checked), [Machine_Electric_Stacker_Forks_Raising_Sequence](https://freesound.org/people/Nox_Sound/sounds/877385/) (CC0, re-checked), [stacking machine…hydraulics box2](https://freesound.org/people/kyles/sounds/453565/) (CC0), [Take28.wav: electric forklift hydraulic + stretch foil tear](https://freesound.org/people/jocorok/sounds/370763/) (CC0). |
| Electric stacker / pallet jack | [Machine_Electric_Stacker_Steering_Control_Sequence](https://freesound.org/people/Nox_Sound/sounds/877386/) (CC0) · [Machine_Manual_Pallet_Jack_RollingOnConcrete_Loop](https://freesound.org/people/Nox_Sound/sounds/877389/) (CC0) · [PalletJack_PANNED.wav](https://freesound.org/people/mtbusler/sounds/488128/) (CC0, re-checked) | | CC0 | | |
| Pallet drop / impacts | [wood_pallet_impacts.flac](https://freesound.org/people/Troutpack/sounds/590130/) and [wood_pallet_impacts_2](https://freesound.org/people/Troutpack/sounds/590132/) | Troutpack | **CC-BY 4.0** (re-checked) | 37 s each | |
| Chain rattle (mast chain) | [Chain Rattling – 1](https://freesound.org/people/Roxis_Boy/sounds/401622/) (CC0) · [chain light solid rattle](https://freesound.org/people/kyles/sounds/637356/) (CC0) · [Chain rattling](https://freesound.org/people/georgesavic/sounds/593458/) (CC0) | | CC0 | | |
| Seatbelt click | [seatbelt fasten and click](https://freesound.org/people/ChrisRekneb/sounds/490694/) (CC0) · [click-seatbelt-3-cs](https://freesound.org/people/csproductions/sounds/36840/) (CC0) · [Seatbelt close – Suzuki](https://freesound.org/people/LOVEBURD/sounds/329609/) (CC0) · [Seatbelt, In, A](https://freesound.org/people/InspectorJ/sounds/318679/) (CC-BY) | | | | |
| Propane valve hiss | [hiss small pipe ext like propane gas](https://freesound.org/people/kyles/sounds/453443/) (CC0) · [Gas hiss 09](https://freesound.org/people/TRP/sounds/575261/) (CC0) · [Propane Lantern](https://freesound.org/people/clairinski/sounds/159386/) (CC0) | | CC0 | | |
| Dock / roll-up door | [Automatic Garage Roller Door Opening](https://freesound.org/people/freesoundjon01/sounds/202666/) and [Closing](https://freesound.org/people/freesoundjon01/sounds/202667/) (CC0, re-checked) · [loading-dock-door01.aiff](https://freesound.org/people/klangfabrik/sounds/195910/) (CC0, 127 s) · [Loading Dock door close](https://freesound.org/people/SonicRealityFX/sounds/436866/) (CC-BY) · [Roller-shutterdoor](https://freesound.org/people/CastleofSamples/sounds/144993/) (CC-BY) | | | | |
| Warehouse ambience | [Warehouse Ambience (Wind and such)](https://freesound.org/people/matth3wc04/sounds/690009/) (CC0) · [Industrial Hall Drone](https://freesound.org/people/Qvantor/sounds/883872/) (CC0) · [ambience warehouse.wav](https://freesound.org/people/caseymoura/sounds/445490/) (**CC-BY 3.0**, re-checked) · [Warehouse .wav](https://freesound.org/people/tbhicba/sounds/95338/) (CC-BY) | | | | |
| Truck idle / air brake | [truck-idle.aif](https://freesound.org/people/alienistcog/sounds/125169/) (CC0) · [truck mack peterbilt delivery box idle…air release](https://freesound.org/people/kyles/sounds/637922/) (CC0) · [Truck Brakes](https://freesound.org/people/KnapfordMaster98/sounds/192170/) (CC0) · [Air pressure release](https://freesound.org/people/brunoboselli/sounds/457294/) (CC0) | | CC0 | | |

**Freesound sounds to avoid (NC or Sampling+):**
- **NC:** the whole nnus forklift set (126545 backup, 126546 drive-by, 126550 starting, 126559–126561 error codes), miastodzwiekow 130957, Ryan_Anceriz side loader, barcelonetasonora pallet truck, Juane170058 warehouse
- **Sampling+:** doobit forklift1, epolk "Dock ramp", kstein1 GarageDoor

**OpenGameArt audio:** nothing forklift-specific. "Engines – Startup, Idle & Rev" by dklon is **CC-BY-SA 3.0** and is motorcycles.

**Sonniss GDC bundles:** commercial use is fine without attribution. But the license states "Licensee may not distribute, publish, sub-license or otherwise supply the sound effects as sound effects to any other person", and re-designed sounds stay covered. **They can ship inside a built game but cannot sit as raw files in a public repo.** Keep them out of the repo, for example in a private asset submodule, or skip them.

---

## 9. "Free to download" but NOT redistributable (do not commit to a public repo)

| Source / item | Why |
|---|---|
| Sketchfab **"Free Standard"** models (Fab Standard License): FORKLIFT (Lukanimation), [Fork Lift (ramsurya)](https://sketchfab.com/3d-models/61d4ce4884fe4fa5bbaf1a0587385671), Hand Jack (ChristopherKR), [HELI CBS stacker (Free Standard copy)](https://sketchfab.com/3d-models/heli-cbs-semi-electric-pallet-stacker-4e6b9c748be84c3aa53683b073c21807), Korolv trucks (Freightliner Century, Kenworth W900L/T2000, Peterbilt 379), geyges Caterpillar CT680 and Scania Touring, jeandiz HET Civilian, dasy444 "warehouse FREE LOW-POLY", cacybernetic Propane Tank 02 / Small LPG Tank (**use the CC0 Poly Haven copies instead**), Agustin_Honnun Gas Cylinder, TampaJoey City Props | The Standard license allows use in your product but not redistribution of the asset files. |
| **Fab.com** free assets under the Fab Standard License | Same as above. Only Fab listings explicitly tagged CC-BY or CC0 are OK. |
| **BlenderKit "Royalty Free"** free-tier assets, e.g. [Forklift Truck by Alexander Novgorodtsev](https://www.blenderkit.com/asset-gallery-detail/532130a7-f571-48bf-9128-65228ef2ecaf/) (18k faces) | RF forbids standalone redistribution. Only BlenderKit `cc_zero` assets are OK, e.g. [EUR-Pallet](https://www.blenderkit.com/asset-gallery-detail/2371b2d7-f0c5-4fb5-bb6b-f52b5d26b252/) and Poly Haven mirrors. BlenderKit downloads also need an account. |
| **CGTrader free**, e.g. "Realistic Forklift Rigged LPG Counterbalance Truck" and "Low Poly Game-Ready LGP Tank" ([lpg listing](https://www.cgtrader.com/3d-models/lpg)) | CGTrader Royalty Free license: no redistribution of the source files. Also check the price on the product page. |
| **TurboSquid free** ([free fuel-tank search](https://www.turbosquid.com/Search/3D-Models/fuel%2Btank?free=true)) | TurboSquid Standard license: no redistribution. |
| **Free3D** ([propane](https://free3d.com/3d-models/propane)) | "Personal use" or custom licenses for most items. |
| **Mixamo** characters and animations | Adobe FAQ: "any type of free distribution of character or animation raw files" is prohibited. |
| **Sonniss GDC** bundle audio | "may not distribute … the sound effects as sound effects to any other person". |
| **Ready Player Me** | Service shut down 2026-01-31. |
| Ripped game models on Sketchfab (CoD, Halo, Half-Life, GTA, Batman, Poppy Playtime) | Copyrighted regardless of the CC tag. |
| **Poly Pizza API** | Needs an API key, and the site sits behind a Cloudflare challenge. The models themselves (e.g. Quaternius CC0, KolosStudios CC-BY) are fine. |

---

## 10. Notes and trademark checklist

**Brands to strip or avoid (names, logos, trade dress):**
- Toyota: tasraven and FFeller forklifts, kray3d styling
- Jungheinrich: aardque model and the OGA/BlendSwap model
- STILL
- DMP: the reach-truck logo
- HELI: stacker
- Onirix: purple livery and logo
- Merlo, JCB, Sambron: telehandlers
- Freightliner, Kenworth, MAN, Volvo, Scania: trucks
- Caterpillar: "Caterpillar V-90-E" scan and "[XYZ HW] Lift Truck", which used CAT references
- Komatsu, Unicarriers, Baldi/Fimsa: scans or AI models
- Maxwell autodoors: dock leveler uploader
- Drink brands on vending machines

**AI-generated (license OK, quality and provenance uncertain):**
- every mint.gg model (all are single meshes of about 19k tris)
- the Unicarriers forklift (Meshy)
- the Dom_vx vest (Rodin)
- restore50 workers

**Format and pipeline:**
- Sketchfab sources come as FBX, DAE, OBJ, .blend or GLB, and Sketchfab also serves auto-converted glTF and GLB.
- NVIDIA assets are USD (`.usd` crate). Import into Blender 4.x, rebake the UDIM tiles to a single 2K/4K set, then export GLB.
- AWS RoboMaker assets are DAE.

**Separable-parts summary:**
- Already articulated: Onirix (rig, animations, morphs), mansta9 (bones plus fork animations), danorzc (rig), IBEE (16 objects), NVIDIA heavy-duty pallet truck (named parts)
- Single or merged meshes that need cutting: louis-muir, tasraven (maybe), fdgasd7, absologix, NVIDIA C01/A01/B01

**Download gate:** Sketchfab, BlendSwap and BlenderKit downloads need a free account. Poly Haven, ambientCG, Kenney, OpenGameArt, Hugging Face, mint.gg and Freesound previews don't; full-quality Freesound downloads also need a free account.

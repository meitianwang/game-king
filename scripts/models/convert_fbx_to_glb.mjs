#!/usr/bin/env node
/**
 * Convert Jump Force FBX (Blue-Eyes White Dragon / Blue-Eyes Ultimate Dragon)
 * and KONAMI Cross Duel FBX (Dark Magician, Summoned Skull, Black Luster Soldier,
 * Celtic Guardian, Vorse Raider, Gaia the Dragon Champion, Kuriboh) into
 * posed, static-baked, animation-grouped glTF 2.0 Binary (.glb) assets with
 * embedded PNG PBR maps (BaseColor + Normal + ORM + Emissive).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const REPO_ROOT = '/Users/meitianwang/workspace/gameking';
const ROOTS = {
  '/nm/': path.join(REPO_ROOT, 'node_modules/'),
  '/tex/': '/tmp/baked-tex/',
  '/cd/': '/tmp/ygo-community-models/cross_duel/Cross Duel Models/',
  '/bewd/': '/tmp/ygo-community-models/bewd_jf/Raw Files/',
  '/beud/': '/tmp/ygo-community-models/beud_jf/Raw Files/',
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.fbx': 'application/octet-stream',
};

const JOBS = [
  // 1. Blue-Eyes White Dragon (Jump Force - already in roaring flight battle pose)
  {
    id: '89631139',
    name: 'BlueEyesWhiteDragon',
    fbxUrl: '/bewd/Blue Eyes White Dragon.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/89631139.glb'),
    previewPng: '/tmp/fbx-baked-preview/bewd.png',
    mode: 'jf_dragon',
    texTag: 'bewd',
    poses: [
      ['MOUTH', [1, 0, 0], 10], // Roar slightly wider
    ],
    groups: {
      root: 'BEWD_Root',
      head: { name: 'BEWD_HeadGroup', pivotBone: 'NECK', match: /^(HEAD|OPTION_00|OPTION_01|NECK)$/ },
      jaw: { name: 'BEWD_JawGroup', pivotBone: 'MOUTH', match: /^MOUTH$/, parentToHead: true },
      wingL: { name: 'BEWD_WingLGroup', pivotBone: 'OPTION_00_L', match: /^OPTION_0\d_L$/ },
      wingR: { name: 'BEWD_WingRGroup', pivotBone: 'OPTION_00_R', match: /^OPTION_0\d_R$/ },
      tail: { name: 'BEWD_TailGroup', pivotBone: 'TAIL_01', match: /^TAIL_0\d$/ },
    },
  },
  // 2. Blue-Eyes Ultimate Dragon (Jump Force - 3-headed roaring battle pose)
  {
    id: '23995346',
    name: 'BlueEyesUltimateDragon',
    fbxUrl: '/beud/Blue Eyes Ultimate Dragon.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/23995346.glb'),
    previewPng: '/tmp/fbx-baked-preview/beud.png',
    mode: 'jf_dragon',
    texTag: 'beud',
    poses: [
      ['MOUTH', [1, 0, 0], 10],
    ],
    groups: {
      root: 'BEUD_Root',
      head: { name: 'BEUD_HeadGroup', pivotBone: 'NECK', match: /^(HEAD|NECK|OPTION_0[0-3])$/ },
      jaw: { name: 'BEUD_JawGroup', pivotBone: 'MOUTH', match: /^MOUTH$/, parentToHead: true },
      wingL: { name: 'BEUD_WingLGroup', pivotBone: 'OPTION_00_L', match: /^OPTION_0\d_L$/ },
      wingR: { name: 'BEUD_WingRGroup', pivotBone: 'OPTION_00_R', match: /^OPTION_0\d_R$/ },
      tail: { name: 'BEUD_TailGroup', pivotBone: 'TAIL_01', match: /^TAIL_0\d$/ },
    },
  },
  // 3. Dark Magician (Cross Duel - pose from T-pose into iconic rod-pointing spellcaster stance!)
  {
    id: '46986414',
    name: 'DarkMagician',
    fbxUrl: '/cd/dark magician/04041_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/46986414.glb'),
    previewPng: '/tmp/fbx-baked-preview/dm_v8.png',
    mode: 'cd',
    texTag: 'dm',
    poses: [
      ['Hips', [0, 1, 0], -16],
      ['Spine', [1, 0, 0], 6],
      ['Spine1', [0, 1, 0], 14],
      ['Neck', [0, 1, 0], 4],
      ['Head', [1, 0, 0], 4],
      ['L_UpLeg', [0, 0, 1], 11],
      ['L_UpLeg', [1, 0, 0], -14],
      ['L_Leg', [1, 0, 0], 18],
      ['L_Foot', [1, 0, 0], -6],
      ['R_UpLeg', [0, 0, 1], -11],
      ['R_UpLeg', [1, 0, 0], 10],
      ['R_Leg', [1, 0, 0], 12],
      ['R_Foot', [1, 0, 0], -14],
      // Right arm: classic Dark Magician pose — emerald orb head aimed forward-right & upward!
      ['R_Arm', [0, 0, 1], 36],
      ['R_Arm', [0, 1, 0], 34],
      ['R_ForeArm', [0, 1, 0], 26],
      ['R_ForeArm', [0, 0, 1], -28],
      ['R_Hand', [1, 0, 0], -15],
      ['Weapone_R', [0, 1, 0], -52],  // swing emerald orb head (-X) forward toward +Z!
      ['Weapone_R', [0, 0, 1], -28],  // tilt emerald orb head upward!
      ['R_IndexFinger_1', [0, 0, 1], 80], ['R_IndexFinger_2', [0, 0, 1], 85], ['R_IndexFinger_3', [0, 0, 1], 65],
      ['R_MiddleFinger_1', [0, 0, 1], 82], ['R_MiddleFinger_2', [0, 0, 1], 85], ['R_MiddleFinger_3', [0, 0, 1], 65],
      ['R_RingFinger_1', [0, 0, 1], 85], ['R_RingFinger_2', [0, 0, 1], 85], ['R_RingFinger_3', [0, 0, 1], 65],
      ['R_Pinky_1', [0, 0, 1], 85], ['R_Pinky_2', [0, 0, 1], 85], ['R_Pinky_3', [0, 0, 1], 65],
      ['R_PinkyFinger_1', [0, 0, 1], 85], ['R_PinkyFinger_2', [0, 0, 1], 85], ['R_PinkyFinger_3', [0, 0, 1], 65],
      ['R_ThumbFinger_1', [0, 1, 0], -55], ['R_ThumbFinger_2', [0, 1, 0], -55],
      // Left arm: raised spell-casting open hand guarding chest
      ['L_Arm', [0, 0, 1], -44],
      ['L_Arm', [0, 1, 0], -36],
      ['L_ForeArm', [0, 1, 0], -58],
      ['L_ForeArm', [0, 0, 1], 28],
      ['Apron_B_1', [1, 0, 0], -16],
    ],
    groups: {
      root: 'DM_Root',
      head: { name: 'DM_HeadGroup', pivotBone: 'Neck', match: /^(Neck|Head|Hat|Chin|.*Eye|.*Lip|Hair)/i },
      weaponArm: { name: 'DM_WeaponArmGroup', pivotBone: 'R_Arm', match: /^(R_Arm|R_ForeArm|R_Hand|Sub_R_|Weapone_R|R_Thumb|R_Index|R_Middle|R_Ring|R_Pinky)/i },
    },
  },
  // 4. Summoned Skull (Cross Duel - menacing lightning archfiend claw stance + spread wings)
  {
    id: '70781052',
    name: 'SummonedSkull',
    fbxUrl: '/cd/summoned skull/04028_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/70781052.glb'),
    previewPng: '/tmp/fbx-baked-preview/ss_v3.png',
    mode: 'cd',
    texTag: 'ss',
    poses: [
      ['Spine01', [1, 0, 0], 10],
      ['Spine02', [1, 0, 0], 8],
      ['Head01', [1, 0, 0], -12],
      ['Chin01', [1, 0, 0], 16],
      ['L_UpLeg01', [0, 0, 1], 13],
      ['L_UpLeg01', [1, 0, 0], -18],
      ['L_Leg01', [1, 0, 0], 26],
      ['L_Foot01', [1, 0, 0], -10],
      ['R_UpLeg01', [0, 0, 1], -13],
      ['R_UpLeg01', [1, 0, 0], -14],
      ['R_Leg01', [1, 0, 0], 22],
      ['R_Foot01', [1, 0, 0], -10],
      // Demon claws raised forward charging Makiu lightning!
      ['R_Arm01', [0, 0, 1], 32],
      ['R_Arm01', [0, 1, 0], 38],
      ['R_ForeArm01', [0, 1, 0], 48],
      ['R_ForeArm01', [0, 0, 1], -28],
      ['L_Arm01', [0, 0, 1], -32],
      ['L_Arm01', [0, 1, 0], -38],
      ['L_ForeArm01', [0, 1, 0], -48],
      ['L_ForeArm01', [0, 0, 1], 28],
      // Spread demon wings wide!
      ['L_Wing01', [0, 1, 0], 24],
      ['L_Wing02', [0, 0, 1], 16],
      ['R_Wing01', [0, 1, 0], -24],
      ['R_Wing02', [0, 0, 1], -16],
    ],
    groups: {
      root: 'SS_Root',
      head: { name: 'SS_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|Chin01|.*Lip)/i },
      wingL: { name: 'SS_WingLGroup', pivotBone: 'L_Wing01', match: /^L_.*Wing/i },
      wingR: { name: 'SS_WingRGroup', pivotBone: 'R_Wing01', match: /^R_.*Wing/i },
    },
  },
  // 5. Black Luster Soldier (Cross Duel - heroic sword & shield knight stance)
  {
    id: '5405694',
    name: 'BlackLusterSoldier',
    fbxUrl: '/cd/black luster/04370_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/5405694.glb'),
    previewPng: '/tmp/fbx-baked-preview/bls_v4.png',
    mode: 'cd',
    texTag: 'bls',
    poses: [
      ['Hips01', [0, 1, 0], -14],
      ['Spine01', [1, 0, 0], 6],
      ['Spine02', [0, 1, 0], 14],
      ['Head01', [0, 1, 0], 4],
      ['L_UpLeg01', [0, 0, 1], 12],
      ['L_UpLeg01', [1, 0, 0], -16],
      ['L_Leg01', [1, 0, 0], 22],
      ['L_Foot01', [1, 0, 0], -8],
      ['R_UpLeg01', [0, 0, 1], -12],
      ['R_UpLeg01', [1, 0, 0], 10],
      ['R_Leg01', [1, 0, 0], 14],
      ['R_Foot01', [1, 0, 0], -16],
      // Right arm (Chaos Blade): poised heroically outward & forward ready to slash!
      ['R_Arm01', [0, 0, 1], 36],
      ['R_Arm01', [0, 1, 0], 16],
      ['R_ForeArm01', [0, 1, 0], 22],
      ['R_ForeArm01', [0, 0, 1], -32],
      ['R_Hand01', [1, 0, 0], 28],
      ['R_Index01', [0, 0, 1], 75], ['R_Index02', [0, 0, 1], 75],
      ['R_Middle01', [0, 0, 1], 78], ['R_Middle02', [0, 0, 1], 78],
      ['R_Ring01', [0, 0, 1], 78], ['R_Ring02', [0, 0, 1], 78],
      ['R_Pinky01', [0, 0, 1], 78], ['R_Pinky02', [0, 0, 1], 78],
      ['R_Thumb01', [0, 1, 0], -45], ['R_Thumb02', [0, 1, 0], -45],
      // Left arm (Emblem Shield): held upright guarding front-left so golden crest faces opponent (+Z)!
      ['L_Arm01', [0, 0, 1], -36],
      ['L_Arm01', [0, 1, 0], -45],
      ['L_ForeArm01', [0, 1, 0], -38],
      ['L_ForeArm01', [0, 0, 1], 42],
      ['L_Hand01', [1, 0, 0], -15],
      ['L_Index01', [0, 0, 1], -75], ['L_Index02', [0, 0, 1], -75],
      ['L_Middle01', [0, 0, 1], -78], ['L_Middle02', [0, 0, 1], -78],
      ['L_Ring01', [0, 0, 1], -78], ['L_Ring02', [0, 0, 1], -78],
      ['L_Pinky01', [0, 0, 1], -78], ['L_Pinky02', [0, 0, 1], -78],
      // Drape the crimson helmet crest hair naturally down the back!
      ['B_Hair01', [1, 0, 0], -48],
      ['B_Hair02', [1, 0, 0], -22],
      ['B_Hair03', [1, 0, 0], -12],
    ],
    groups: {
      root: 'BLS_Root',
      head: { name: 'BLS_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|Chin01|.*Eye|.*Lip|.*Hair)/i },
      weaponArm: { name: 'BLS_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^(R_Arm01|R_ForeArm|R_Elbow|R_Hand|R_Weapon|R_Thumb|R_Index|R_Middle|R_Ring|R_Pinky)/i },
      shield: { name: 'BLS_ShieldGroup', pivotBone: 'L_Arm01', match: /^(L_Arm01|L_ForeArm|L_Elbow|L_Hand|L_Weapon|L_Thumb|L_Index|L_Middle|L_Ring|L_Pinky)/i },
    },
  },
  // 6. Celtic Guardian (Cross Duel - agile elven swordsman stance)
  {
    id: '91152256',
    name: 'CelticGuardian',
    fbxUrl: '/cd/celtic guardian/04047_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/91152256.glb'),
    previewPng: '/tmp/fbx-baked-preview/cg_v4.png',
    mode: 'cd',
    texTag: 'cg',
    poses: [
      ['Hips01', [0, 1, 0], -18],
      ['Spine01', [1, 0, 0], 8],
      ['Spine02', [0, 1, 0], 16],
      ['Head01', [0, 1, 0], 4],
      ['L_UpLeg01', [0, 0, 1], 12],
      ['L_UpLeg01', [1, 0, 0], -18],
      ['L_Leg01', [1, 0, 0], 24],
      ['L_Foot01', [1, 0, 0], -8],
      ['R_UpLeg01', [0, 0, 1], -10],
      ['R_UpLeg01', [1, 0, 0], 12],
      ['R_Leg01', [1, 0, 0], 14],
      ['R_Foot01', [1, 0, 0], -18],
      ['R_Arm01', [0, 0, 1], 36],
      ['R_Arm01', [0, 1, 0], 44],
      ['R_ForeArm01', [0, 1, 0], 36],
      ['R_ForeArm01', [0, 0, 1], -24],
      ['R_Index01', [0, 0, 1], 75], ['R_Index02', [0, 0, 1], 75],
      ['R_Middle01', [0, 0, 1], 78], ['R_Middle02', [0, 0, 1], 78],
      ['R_Ring01', [0, 0, 1], 78], ['R_Ring02', [0, 0, 1], 78],
      ['R_Pinky01', [0, 0, 1], 78], ['R_Pinky02', [0, 0, 1], 78],
      ['R_Thumb01', [0, 1, 0], -45], ['R_Thumb02', [0, 1, 0], -45],
      ['L_Arm01', [0, 0, 1], -46],
      ['L_Arm01', [0, 1, 0], -30],
      ['L_ForeArm01', [0, 1, 0], -45],
      ['B_C_Mant01', [1, 0, 0], -16],
      ['B_L_Mant01', [1, 0, 0], -14],
      ['B_R_Mant01', [1, 0, 0], -14],
    ],
    groups: {
      root: 'CG_Root',
      head: { name: 'CG_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|.*Eye|.*Lip|.*Hair|.*Ear)/i },
      weaponArm: { name: 'CG_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^(R_Arm|R_ForeArm|R_Elbow|R_Hand|Weapon01|R_Thumb|R_Index|R_Middle|R_Ring|R_Pinky)/i },
    },
  },
  // 7. Vorse Raider (Cross Duel - Kaiba's ferocious axe beast-warrior)
  {
    id: '14898066',
    name: 'VorseRaider',
    fbxUrl: '/cd/vorse raider/05004_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/14898066.glb'),
    previewPng: '/tmp/fbx-baked-preview/vr_v4.png',
    mode: 'cd',
    texTag: 'vr',
    poses: [
      ['Hips01', [0, 1, 0], -15],
      ['Spine01', [1, 0, 0], 12],
      ['Spine02', [0, 1, 0], 14],
      ['Head01', [1, 0, 0], -8],
      ['Chin01', [1, 0, 0], 12],
      ['L_UpLeg01', [0, 0, 1], 14],
      ['L_UpLeg01', [1, 0, 0], -20],
      ['L_Leg01', [1, 0, 0], 26],
      ['L_Foot01', [1, 0, 0], -8],
      ['R_UpLeg01', [0, 0, 1], -12],
      ['R_UpLeg01', [1, 0, 0], 12],
      ['R_Leg01', [1, 0, 0], 16],
      ['R_Foot01', [1, 0, 0], -18],
      ['R_Arm01', [0, 0, 1], 34],
      ['R_Arm01', [0, 1, 0], 42],
      ['R_ForeArm01', [0, 1, 0], 42],
      ['R_ForeArm01', [0, 0, 1], -28],
      ['R_Index01', [0, 0, 1], 75], ['R_Index02', [0, 0, 1], 75],
      ['R_Middle01', [0, 0, 1], 78], ['R_Middle02', [0, 0, 1], 78],
      ['R_Ring01', [0, 0, 1], 78], ['R_Ring02', [0, 0, 1], 78],
      ['R_Pinky01', [0, 0, 1], 78], ['R_Pinky02', [0, 0, 1], 78],
      ['R_Thumb01', [0, 1, 0], -45], ['R_Thumb02', [0, 1, 0], -45],
      ['L_Arm01', [0, 0, 1], -40],
      ['L_Arm01', [0, 1, 0], -38],
      ['L_ForeArm01', [0, 1, 0], -52],
      ['L_ForeArm01', [0, 0, 1], 24],
    ],
    groups: {
      root: 'VR_Root',
      head: { name: 'VR_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|Chin01|.*Eye|.*Lip)/i },
      weaponArm: { name: 'VR_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^(R_Arm|R_ForeArm|R_Elbow|R_Hand|R_Weapon|R_Thumb|R_Index|R_Middle|R_Ring|R_Pinky)/i },
    },
  },
  // 8. Gaia The Fierce Knight (04044_01J is Gaia on his purple warhorse with twin lances -> Card ID 6368038!)
  {
    id: '6368038',
    name: 'GaiaTheFierceKnight',
    fbxUrl: '/cd/gaia/04044_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/6368038.glb'),
    previewPng: '/tmp/fbx-baked-preview/gaia_v8.png',
    mode: 'cd',
    texTag: 'gaia',
    translates: [
      ['C02_Hips01', [0, 0.42, -0.06]], // Seat Gaia up on the warhorse's saddle!
    ],
    poses: [
      ['L02_UpLeg01', [0, 0, 1], 32],
      ['L02_UpLeg01', [1, 0, 0], -42],
      ['L02_Leg01', [1, 0, 0], 56],
      ['R02_UpLeg01', [0, 0, 1], -32],
      ['R02_UpLeg01', [1, 0, 0], -42],
      ['R02_Leg01', [1, 0, 0], 56],
      ['C02_Spine01', [1, 0, 0], 6],
      // Hold twin spiral lances outside warhorse's flanks aiming parallel forward (+Z) & upward!
      ['L02_Arm01', [0, 0, 1], -30],
      ['L02_Arm01', [0, 1, 0], -12],
      ['L02_ForeArm01', [0, 1, 0], -14],
      ['L02_ForeArm01', [0, 0, 1], 22],
      ['Weapone_L02', [0, 1, 0], 150],  // left lance aims forward (+Z) outside horse's left flank!
      ['Weapone_L02', [1, 0, 0], -22],  // tilt lance tip upward!
      ['L02_Index01', [0, 0, 1], -75], ['L02_Middle01', [0, 0, 1], -75], ['L02_Ring01', [0, 0, 1], -75], ['L02_Pinky01', [0, 0, 1], -75],
      ['R02_Arm01', [0, 0, 1], 30],
      ['R02_Arm01', [0, 1, 0], 12],
      ['R02_ForeArm01', [0, 1, 0], 14],
      ['R02_ForeArm01', [0, 0, 1], -22],
      ['Weapone_R02', [0, 1, 0], -150], // right lance aims symmetrically forward (+Z) outside horse's right flank!
      ['Weapone_R02', [1, 0, 0], 10],   // match symmetric upward elevation with L02!
      ['R02_Index01', [0, 0, 1], 75], ['R02_Middle01', [0, 0, 1], 75], ['R02_Ring01', [0, 0, 1], 75], ['R02_Pinky01', [0, 0, 1], 75],
      // Warhorse neck & jaw
      ['C01_Neck02', [1, 0, 0], 8],
      ['C01_Chin01', [1, 0, 0], 12],
    ],
    groups: {
      root: 'Gaia_Root',
      head: { name: 'Gaia_HeadGroup', pivotBone: 'C01_Neck01', match: /^C01_(Neck|Head|Chin)/i },
      weaponArm: { name: 'Gaia_WeaponArmGroup', pivotBone: 'R02_Arm01', match: /^(R02_Arm|R02_ForeArm|R02_Hand|Weapone_R02)/i },
    },
  },
  // 9. Kuriboh (Cross Duel - cute floating puffball with big expressive eyes & little paws)
  {
    id: '40640057',
    name: 'Kuriboh',
    fbxUrl: '/cd/kurbioh/04064_01J.fbx',
    outGlb: path.join(REPO_ROOT, 'public/models/40640057.glb'),
    previewPng: '/tmp/fbx-baked-preview/kuri.png',
    mode: 'cd',
    texTag: 'kuri',
    poses: [
      ['Spine01', [1, 0, 0], -6],
      ['L_ForeArm01', [1, 0, 0], -18],
      ['R_ForeArm01', [1, 0, 0], -18],
      ['L_Leg01', [1, 0, 0], 12],
      ['R_Leg01', [1, 0, 0], -10],
    ],
    groups: {
      root: 'Kuriboh_Root',
    },
  },
];

const HTML = `<!doctype html><html><head><meta charset="utf-8"/>
<style>html,body{margin:0;background:#161d2b;overflow:hidden}</style>
<script type="importmap">
{
  "imports": {
    "three": "/nm/three/build/three.module.js",
    "three/addons/": "/nm/three/examples/jsm/"
  }
}
</script>
</head><body>
<script type="module">
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(900, 720);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

const texLoader = new THREE.TextureLoader();
async function tryLoadTex(url, isColor) {
  try {
    const t = await texLoader.loadAsync(url);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  } catch {
    return null;
  }
}

function findRootBone(root, targetName) {
  let found = null;
  root.traverse((c) => {
    if (!found && c.isBone && c.name === targetName && (!c.parent || c.parent.name !== targetName)) {
      found = c;
    }
  });
  return found;
}

function translateBoneWorld(bone, worldDeltaArr) {
  if (!bone || !worldDeltaArr) return;
  bone.parent.updateMatrixWorld(true);
  const wp = new THREE.Vector3();
  bone.getWorldPosition(wp);
  wp.x += worldDeltaArr[0];
  wp.y += worldDeltaArr[1];
  wp.z += worldDeltaArr[2];
  bone.parent.worldToLocal(wp);
  bone.position.copy(wp);
  bone.updateMatrixWorld(true);
}

function rotateBoneWorld(bone, worldAxisArr, deg) {
  if (!bone || !deg) return;
  bone.parent.updateMatrixWorld(true);
  const parentWorldQ = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQ);
  const worldAxis = new THREE.Vector3(...worldAxisArr).normalize();
  const qWorld = new THREE.Quaternion().setFromAxisAngle(worldAxis, THREE.MathUtils.degToRad(deg));
  // We want newWorldQ = qWorld * oldWorldQ => parentQ * newLocalQ = qWorld * parentQ * oldLocalQ
  // => newLocalQ = parentQ^-1 * qWorld * parentQ * oldLocalQ
  const localAxis = worldAxis.clone().applyQuaternion(parentWorldQ.clone().invert()).normalize();
  const qLocal = new THREE.Quaternion().setFromAxisAngle(localAxis, THREE.MathUtils.degToRad(deg));
  bone.quaternion.premultiply(qLocal);
  bone.updateMatrixWorld(true);
}

// Bake a posed SkinnedMesh (or regular Mesh) into world-space triangles, optionally partitioned by dominant bone group!
function bakeSkinnedMeshPartitioned(mesh, groupDefs, boneBuckets) {
  mesh.updateMatrixWorld(true);
  if (mesh.isSkinnedMesh && mesh.skeleton) mesh.skeleton.update();

  const srcGeo = mesh.geometry;
  const posAttr = srcGeo.attributes.position;
  const nrmAttr = srcGeo.attributes.normal;
  const uvAttr = srcGeo.attributes.uv;
  const skinIdx = srcGeo.attributes.skinIndex;
  const skinWgt = srcGeo.attributes.skinWeight;
  const indexAttr = srcGeo.index;

  const vCount = posAttr.count;
  const worldPos = new Float32Array(vCount * 3);
  const worldNrm = new Float32Array(vCount * 3);
  const vBucket = new Array(vCount).fill('body');

  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const skinMat = new THREE.Matrix4();
  const tempMat = new THREE.Matrix4();
  const nrmMat = new THREE.Matrix3();

  // Precompute bone skinning matrices: mesh.matrixWorld * skeleton.boneMatrices[bi] * bindMatrix
  const bones = mesh.isSkinnedMesh && mesh.skeleton ? mesh.skeleton.bones : [];
  const boneWorldMats = [];
  if (mesh.isSkinnedMesh && mesh.skeleton) {
    for (let b = 0; b < bones.length; b++) {
      const bm = new THREE.Matrix4();
      bm.multiplyMatrices(bones[b].matrixWorld, mesh.skeleton.boneInverses[b]);
      boneWorldMats.push(bm);
    }
  }

  for (let i = 0; i < vCount; i++) {
    v.fromBufferAttribute(posAttr, i);
    n.fromBufferAttribute(nrmAttr, i);

    if (mesh.isSkinnedMesh && skinIdx && skinWgt && boneWorldMats.length > 0) {
      v.applyMatrix4(mesh.bindMatrix);
      n.transformDirection(mesh.bindMatrix);

      const i0 = skinIdx.getX(i), i1 = skinIdx.getY(i), i2 = skinIdx.getZ(i), i3 = skinIdx.getW(i);
      let w0 = skinWgt.getX(i), w1 = skinWgt.getY(i), w2 = skinWgt.getZ(i), w3 = skinWgt.getW(i);
      const wSum = w0 + w1 + w2 + w3;
      if (wSum > 1e-6) { w0 /= wSum; w1 /= wSum; w2 /= wSum; w3 /= wSum; } else { w0 = 1; }

      skinMat.set(0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0);
      const addWeighted = (bi, w) => {
        if (w <= 1e-5 || !boneWorldMats[bi]) return;
        const e = boneWorldMats[bi].elements;
        const s = skinMat.elements;
        for (let k = 0; k < 16; k++) s[k] += e[k] * w;
      };
      addWeighted(i0, w0); addWeighted(i1, w1); addWeighted(i2, w2); addWeighted(i3, w3);

      v.applyMatrix4(skinMat);
      nrmMat.setFromMatrix4(skinMat);
      n.applyMatrix3(nrmMat).normalize();

      // Dominant bone bucket for rigid sub-node animation (wings/jaw/head/weaponArm)
      const pairs = [[i0, w0], [i1, w1], [i2, w2], [i3, w3]].sort((a, b) => b[1] - a[1]);
      const domBoneName = bones[pairs[0][0]]?.name || '';
      for (const [bKey, regex] of boneBuckets) {
        if (regex.test(domBoneName)) {
          vBucket[i] = bKey;
          break;
        }
      }
    } else {
      v.applyMatrix4(mesh.matrixWorld);
      n.transformDirection(mesh.matrixWorld).normalize();
    }

    worldPos[i * 3] = v.x;
    worldPos[i * 3 + 1] = v.y;
    worldPos[i * 3 + 2] = v.z;
    worldNrm[i * 3] = n.x;
    worldNrm[i * 3 + 1] = n.y;
    worldNrm[i * 3 + 2] = n.z;
  }

  // Group triangles by majority vertex bucket
  const triCount = indexAttr ? indexAttr.count / 3 : vCount / 3;
  const bucketTris = new Map();
  for (let t = 0; t < triCount; t++) {
    const a = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const b = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const c = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    const ba = vBucket[a], bb = vBucket[b], bc = vBucket[c];
    // Pick non-body bucket only when ALL 3 vertices belong to it so seams never tear during idle breathing!
    const bucket = (ba !== 'body' && ba === bb && bb === bc) ? ba : 'body';
    if (!bucketTris.has(bucket)) bucketTris.set(bucket, []);
    bucketTris.get(bucket).push(a, b, c);
  }

  const outParts = [];
  for (const [bucket, triVerts] of bucketTris.entries()) {
    const remap = new Map();
    const newIndices = [];
    const pArr = [], nArr = [], uArr = [];
    for (const oldVi of triVerts) {
      let newVi = remap.get(oldVi);
      if (newVi === undefined) {
        newVi = pArr.length / 3;
        remap.set(oldVi, newVi);
        pArr.push(worldPos[oldVi * 3], worldPos[oldVi * 3 + 1], worldPos[oldVi * 3 + 2]);
        nArr.push(worldNrm[oldVi * 3], worldNrm[oldVi * 3 + 1], worldNrm[oldVi * 3 + 2]);
        if (uvAttr) {
          uArr.push(uvAttr.getX(oldVi), uvAttr.getY(oldVi));
        } else {
          uArr.push(0, 0);
        }
      }
      newIndices.push(newVi);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uArr, 2));
    g.setIndex(newIndices);
    outParts.push({ bucket, geometry: g });
  }
  return outParts;
}

window.convertJob = async (job) => {
  const fbx = await new FBXLoader().loadAsync(job.fbxUrl);
  fbx.updateMatrixWorld(true);

  // Apply world-space bone translations & poses cleanly on root bone nodes
  for (const [boneName, dxyz] of (job.translates || [])) {
    const rb = findRootBone(fbx, boneName);
    if (rb) translateBoneWorld(rb, dxyz);
  }
  for (const [boneName, axis, deg] of (job.poses || [])) {
    const rb = findRootBone(fbx, boneName);
    if (rb) rotateBoneWorld(rb, axis, deg);
  }
  fbx.updateMatrixWorld(true);

  // Build materials with embedded PNG textures
  const matMap = new Map();
  if (job.mode === 'jf_dragon') {
    for (const part of ['head', 'body', 'eye']) {
      const [base, norm, orm] = await Promise.all([
        tryLoadTex('/tex/' + job.texTag + '_' + part + '_base.png', true),
        tryLoadTex('/tex/' + job.texTag + '_' + part + '_norm.png', false),
        tryLoadTex('/tex/' + job.texTag + '_' + part + '_orm.png', false),
      ]);
      const mat = new THREE.MeshStandardMaterial({
        name: job.name + '_' + part,
        map: base,
        normalMap: norm,
        aoMap: orm,
        roughnessMap: orm,
        metalnessMap: orm,
        roughness: 1.0,
        metalness: 1.0,
        emissive: part === 'eye' ? new THREE.Color(0x1e88ff) : new THREE.Color(0x000000),
        emissiveIntensity: part === 'eye' ? 0.85 : 0.0,
      });
      matMap.set(part, mat);
    }
  } else {
    const [base, orm, emi] = await Promise.all([
      tryLoadTex('/tex/' + job.texTag + '_base.png', true),
      tryLoadTex('/tex/' + job.texTag + '_orm.png', false),
      tryLoadTex('/tex/' + job.texTag + '_emi.png', true),
    ]);
    const mat = new THREE.MeshStandardMaterial({
      name: job.name + '_Mat',
      map: base,
      roughnessMap: orm,
      metalnessMap: orm,
      roughness: 1.0,
      metalness: 1.0,
      side: THREE.DoubleSide,
    });
    if (emi) {
      mat.emissiveMap = emi;
      mat.emissive = new THREE.Color(0xffffff);
      mat.emissiveIntensity = 0.75;
    }
    matMap.set('default', mat);
  }

  // Prepare bone bucket regexes (jaw before head so jaw wins!)
  const boneBuckets = [];
  const gCfg = job.groups || {};
  for (const key of ['jaw', 'wingL', 'wingR', 'tail', 'weaponArm', 'shield', 'head']) {
    if (gCfg[key]?.match) {
      boneBuckets.push([key, new RegExp(gCfg[key].match.source, gCfg[key].match.flags)]);
    }
  }

  // Collect all baked world-space parts
  const allBaked = [];
  fbx.traverse((c) => {
    if (!c.isMesh) return;
    let mat = matMap.get('default');
    if (job.mode === 'jf_dragon') {
      const mName = (Array.isArray(c.material) ? c.material[0]?.name : c.material?.name || '').toLowerCase();
      if (mName.includes('eye')) mat = matMap.get('eye');
      else if (mName.includes('head')) mat = matMap.get('head');
      else mat = matMap.get('body');
    }
    const parts = bakeSkinnedMeshPartitioned(c, gCfg, boneBuckets);
    for (const p of parts) allBaked.push({ ...p, material: mat, srcName: c.name });
  });

  // Compute global bounding box to ground at Y=0 and center X/Z at 0
  const bbox = new THREE.Box3();
  for (const p of allBaked) {
    p.geometry.computeBoundingBox();
    bbox.union(p.geometry.boundingBox);
  }
  const cx = (bbox.min.x + bbox.max.x) * 0.5;
  const minY = bbox.min.y;
  const cz = (bbox.min.z + bbox.max.z) * 0.5;
  const worldShift = new THREE.Vector3(-cx, -minY, -cz);

  for (const p of allBaked) {
    p.geometry.translate(worldShift.x, worldShift.y, worldShift.z);
  }

  // Build clean export Scene with named AnimGroups at exact bone pivots!
  const exportRoot = new THREE.Group();
  exportRoot.name = gCfg.root || (job.name + '_Root');

  const bodyGroup = new THREE.Group();
  bodyGroup.name = exportRoot.name + '_Body';
  exportRoot.add(bodyGroup);

  const bucketNodes = { body: { node: bodyGroup, worldPivot: new THREE.Vector3(0, 0, 0) } };
  const orderedKeys = ['head', 'jaw', 'wingL', 'wingR', 'tail', 'weaponArm', 'shield'];
  for (const key of orderedKeys) {
    const spec = gCfg[key];
    if (!spec) continue;
    const pivotBone = findRootBone(fbx, spec.pivotBone);
    const wp = new THREE.Vector3();
    if (pivotBone) {
      pivotBone.getWorldPosition(wp);
      wp.add(worldShift);
    }
    const grp = new THREE.Group();
    grp.name = spec.name;
    if (spec.parentToHead && bucketNodes.head) {
      const rel = wp.clone().sub(bucketNodes.head.worldPivot);
      grp.position.copy(rel);
      bucketNodes.head.node.add(grp);
    } else {
      grp.position.copy(wp);
      exportRoot.add(grp);
    }
    bucketNodes[key] = { node: grp, worldPivot: wp };
  }

  let totalTris = 0;
  allBaked.forEach((p, idx) => {
    const target = bucketNodes[p.bucket] || bucketNodes.body;
    if (target.worldPivot.lengthSq() > 0) {
      p.geometry.translate(-target.worldPivot.x, -target.worldPivot.y, -target.worldPivot.z);
    }
    const m = new THREE.Mesh(p.geometry, p.material);
    m.name = job.name + '_' + p.bucket + '_' + idx;
    target.node.add(m);
    totalTris += p.geometry.index.count / 3;
  });

  // Render preview beauty shot (3/4 heroic angle)
  const previewScene = new THREE.Scene();
  previewScene.background = new THREE.Color(0x161d2b);
  previewScene.add(new THREE.HemisphereLight(0xdceaff, 0x26324b, 1.35));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.5);
  key.position.set(4, 7, 6);
  previewScene.add(key);
  const rim = new THREE.DirectionalLight(0x6fb6ff, 1.4);
  rim.position.set(-5, 5, -5);
  previewScene.add(rim);
  previewScene.add(exportRoot);

  exportRoot.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(exportRoot);
  const sz = finalBox.getSize(new THREE.Vector3());
  const ctr = finalBox.getCenter(new THREE.Vector3());
  const maxD = Math.max(sz.x, sz.y, sz.z);
  const cam = new THREE.PerspectiveCamera(36, 900 / 720, 0.05, 200);
  cam.position.set(ctr.x + maxD * 0.62, ctr.y + sz.y * 0.16, ctr.z + maxD * 1.48);
  cam.lookAt(ctr.x, ctr.y + sz.y * 0.04, ctr.z);
  renderer.render(previewScene, cam);

  // Export binary GLB
  const glbBuf = await new Promise((resolve, reject) => {
    new GLTFExporter().parse(
      exportRoot,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true },
    );
  });

  const bytes = new Uint8Array(glbBuf);
  let binaryStr = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binaryStr += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return {
    b64: btoa(binaryStr),
    tris: totalTris,
    size: sz.toArray().map((n) => +n.toFixed(3)),
  };
};
window.ready = true;
</script>
</body></html>`;

/**
 * Fix Three.js GLTFExporter quirk where PNG bufferView.byteLength includes 1-3 trailing 0x00 alignment padding bytes
 * after the PNG IEND+CRC chunk (\x00\x00\x00\x00IEND\xaeB`\x82), so strict glTF validators (like model3d Studio) accept it!
 */
function fixGlbPngLengths(glbBuf) {
  const jLen = glbBuf.readUInt32LE(12);
  const jsonStr = glbBuf.subarray(20, 20 + jLen).toString('utf8');
  const gltf = JSON.parse(jsonStr);
  const binStart = 20 + jLen + 8;
  const iendSig = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  let fixed = 0;
  for (const img of gltf.images || []) {
    if (img.mimeType === 'image/png' && typeof img.bufferView === 'number') {
      const bv = gltf.bufferViews[img.bufferView];
      const slice = glbBuf.subarray(binStart + bv.byteOffset, binStart + bv.byteOffset + bv.byteLength);
      const tailPos = slice.lastIndexOf(iendSig);
      if (tailPos >= 0 && tailPos + 12 < bv.byteLength && bv.byteLength - (tailPos + 12) <= 4) {
        bv.byteLength = tailPos + 12;
        fixed++;
      }
    }
  }
  if (!fixed) return glbBuf;
  let newJsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const pad = (4 - (newJsonBuf.length % 4)) % 4;
  if (pad > 0) newJsonBuf = Buffer.concat([newJsonBuf, Buffer.alloc(pad, 0x20)]);
  const binChunk = glbBuf.subarray(20 + jLen); // includes 8-byte BIN header + bin payload
  const totalLen = 12 + 8 + newJsonBuf.length + binChunk.length;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);
  header.writeUInt32LE(newJsonBuf.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
  return Buffer.concat([header, newJsonBuf, binChunk]);
}

async function main() {
  fs.mkdirSync('/tmp/fbx-baked-preview', { recursive: true });

  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u === '/') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(HTML);
      return;
    }
    for (const [prefix, dir] of Object.entries(ROOTS)) {
      if (u.startsWith(prefix)) {
        const fp = path.join(dir, u.slice(prefix.length));
        if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
          const ext = path.extname(fp).toLowerCase();
          res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
          fs.createReadStream(fp).pipe(res);
          return;
        }
      }
    }
    res.writeHead(404);
    res.end('Not found: ' + u);
  });

  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 720 } });
  page.on('pageerror', (err) => console.error('[PAGE ERROR]', err));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.ready === true);

  const filterId = process.argv[2] || null;
  for (const job of JOBS) {
    if (filterId && job.id !== filterId && job.texTag !== filterId) continue;
    // Serialize regexes cleanly for page.evaluate
    const serialJob = {
      ...job,
      groups: Object.fromEntries(
        Object.entries(job.groups || {}).map(([k, v]) =>
          typeof v === 'string'
            ? [k, v]
            : [k, { ...v, match: v.match ? { source: v.match.source, flags: v.match.flags } : null }],
        ),
      ),
    };
    const res = await page.evaluate((j) => window.convertJob(j), serialJob);
    const glbBytes = fixGlbPngLengths(Buffer.from(res.b64, 'base64'));
    fs.mkdirSync(path.dirname(job.outGlb), { recursive: true });
    fs.writeFileSync(job.outGlb, glbBytes);
    await page.screenshot({ path: job.previewPng });
    console.log(
      `[OK] ${job.name} -> ${job.outGlb} (${(glbBytes.length / 1024 / 1024).toFixed(2)} MB) | tris=${res.tris} | size=${JSON.stringify(res.size)}`,
    );
  }

  await browser.close();
  srv.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

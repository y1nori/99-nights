import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  DEFAULT_APPEARANCE,
  type CharacterAppearance,
  type ChestTier,
} from './types';

export interface SkyRig {
  root: THREE.Group;
  domeGeo: THREE.BufferGeometry;
  domeMat: THREE.MeshBasicMaterial;
  sunMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  stars: THREE.Points;
  starsMat: THREE.PointsMaterial;
  clouds: THREE.Group;
  cloudMat: THREE.MeshStandardMaterial;
}

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  axeMesh: THREE.Group;
  spearMesh: THREE.Group;
  flashlightMesh: THREE.Group;
  lanternMesh: THREE.Group;
  flashLightBeam: THREE.SpotLight;
  flashLightTarget: THREE.Object3D;
  flashMaterials: THREE.MeshStandardMaterial[];
  packMesh: THREE.Mesh;
}

export interface DeerRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  eyeLight: THREE.PointLight;
  leftEyeMat: THREE.MeshStandardMaterial;
  rightEyeMat: THREE.MeshStandardMaterial;
}

export interface WolfRig {
  root: THREE.Group;
  legs: THREE.Mesh[];
  head: THREE.Group;
}

export interface CultistRig {
  root: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export interface RabbitRig {
  root: THREE.Group;
  body: THREE.Group;
}

export interface ChestRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
}

export interface FoodProcessorRig {
  root: THREE.Group;
  bladeGroup: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

export interface CampfireRig {
  root: THREE.Group;
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  flameCore: THREE.Mesh;
  fireLight: THREE.PointLight;
  safeRing: THREE.Mesh;
}

export function createSkyDome(): SkyRig {
  const root = new THREE.Group();

  // Inverted sky dome with vertex colors for crisp zenith-to-horizon gradient
  const domeGeo = new THREE.SphereGeometry(125, 32, 20);
  const posAttr = domeGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const domeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = -10;
  root.add(dome);

  // Sun
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }),
  );
  root.add(sunMesh);

  // Moon
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false }),
  );
  root.add(moonMesh);

  // Stars hemisphere
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44; // upper sky
    const r = 114;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 0.75,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starsMat);
  root.add(stars);

  // Fluffy drifting cloud clusters
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
    fog: false,
  });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.2;
    const dist = 46 + (i % 4) * 14;
    cg.position.set(Math.cos(angle) * dist, 34 + (i % 3) * 6, Math.sin(angle) * dist);
    cg.rotation.y = angle;
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(
        new THREE.BoxGeometry(7 + p * 1.5, 2.2 + (p === 1 ? 1.1 : 0), 4.6),
        cloudMat,
      );
      puff.position.set((p - 1) * 4.2, p === 1 ? 0.8 : 0, (p % 2) * 1.2);
      cg.add(puff);
    }
    clouds.add(cg);
  }
  root.add(clouds);

  return { root, domeGeo, domeMat, sunMesh, moonMesh, stars, starsMat, clouds, cloudMat };
}

export function createNameplateSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 12);
  ctx.fill();
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.position.y = 2.48;
  return sprite;
}

export function createPlayerModel(
  textures: ProceduralTextureSet,
  appearance: CharacterAppearance = DEFAULT_APPEARANCE,
  withSpotlight = true,
): PlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.shirtColor),
    roughness: 0.78,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.pantsColor),
    roughness: 0.85,
    metalness: 0.04,
  });
  const bootsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.bootsColor),
    roughness: 0.7,
    metalness: 0.1,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.skinColor),
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.hairColor),
    roughness: 0.85,
    metalness: 0.04,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.packColor),
    roughness: 0.82,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.28,
    metalness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.plankMap,
    color: 0x9c724d,
    roughness: 0.8,
    metalness: 0.02,
  });

  // Legs + Boots
  const makeLeg = (xOff: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOff, 0.68, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.24), pantsMat);
    legMesh.position.y = -0.28;
    legMesh.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.3), bootsMat);
    boot.position.set(0, -0.61, 0.03);
    boot.castShadow = true;
    legGroup.add(legMesh, boot);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso + Shirt Style Detail
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.34), jacketMat);
  torso.position.y = 1.01;
  torso.castShadow = true;
  bodyPivot.add(torso);

  if (appearance.shirtStyle === 'flannel') {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.12, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }),
    );
    stripe.position.y = 0.96;
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 }),
    );
    collar.position.y = 1.32;
    bodyPivot.add(stripe, collar);
  } else if (appearance.shirtStyle === 'vest') {
    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.65, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }),
    );
    inner.position.y = 1.01;
    bodyPivot.add(inner);
  } else if (appearance.shirtStyle === 'hoodie') {
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.2, 0.05),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(appearance.shirtColor).multiplyScalar(0.75),
        roughness: 0.85,
      }),
    );
    pocket.position.set(0, 0.84, 0.17);
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.16), jacketMat);
    hoodBack.position.set(0, 1.32, -0.18);
    bodyPivot.add(pocket, hoodBack);
  } else if (appearance.shirtStyle === 'parka') {
    const furCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.12, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.92 }),
    );
    furCollar.position.y = 1.33;
    bodyPivot.add(furCollar);
  }

  // Explorer Sack / Backpack
  const packMesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.22), packMat);
  packMesh.position.set(0, 1.03, -0.25);
  packMesh.castShadow = true;
  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.44, 10),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 }),
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.34, -0.25);
  bodyPivot.add(packMesh, bedroll);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  bodyPivot.add(head);

  // Hair / Hat Style
  if (appearance.hairStyle === 'beanie') {
    const beanie = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.19, 12),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(appearance.hairColor), roughness: 0.85 }),
    );
    beanie.position.y = 1.79;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), hairMat);
    pom.position.y = 1.91;
    bodyPivot.add(beanie, pom);
  } else if (appearance.hairStyle === 'ranger') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14), hairMat);
    brim.position.y = 1.77;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12), hairMat);
    crown.position.y = 1.87;
    bodyPivot.add(brim, crown);
  } else if (appearance.hairStyle === 'crop') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.45), hairMat);
    cap.position.y = 1.74;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.12), hairMat);
    back.position.set(0, 1.6, -0.19);
    bodyPivot.add(cap, back);
  } else if (appearance.hairStyle === 'spiky') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.44), hairMat);
    base.position.y = 1.75;
    bodyPivot.add(base);
    for (let s = -1; s <= 1; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 5), hairMat);
      spike.position.set(s * 0.12, 1.88, 0.04);
      spike.rotation.x = 0.2;
      bodyPivot.add(spike);
    }
  } else if (appearance.hairStyle === 'long') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), hairMat);
    top.position.y = 1.74;
    const drapes = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.18), hairMat);
    drapes.position.set(0, 1.48, -0.17);
    bodyPivot.add(top, drapes);
  } else if (appearance.hairStyle === 'ponytail') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.44), hairMat);
    top.position.y = 1.74;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.38, 8), hairMat);
    tail.position.set(0, 1.54, -0.28);
    tail.rotation.x = 0.35;
    bodyPivot.add(top, tail);
  }

  // Face Features — Eyes
  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.eyeColor),
    roughness: 0.25,
  });
  const lEye = new THREE.Mesh(
    new THREE.BoxGeometry(
      0.065,
      appearance.eyeStyle === 'calm' ? 0.04 : 0.065,
      0.04,
    ),
    eyeMat,
  );
  lEye.position.set(-0.09, 1.59, 0.21);
  const rEye = lEye.clone();
  rEye.position.x = 0.09;
  bodyPivot.add(lEye, rEye);

  if (appearance.eyeStyle === 'determined') {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.8 });
    const lBrow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.04), browMat);
    lBrow.position.set(-0.09, 1.65, 0.215);
    lBrow.rotation.z = -0.22;
    const rBrow = lBrow.clone();
    rBrow.position.x = 0.09;
    rBrow.rotation.z = 0.22;
    bodyPivot.add(lBrow, rBrow);
  } else if (appearance.eyeStyle === 'scar') {
    const scar = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.16, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 }),
    );
    scar.position.set(0.09, 1.58, 0.212);
    scar.rotation.z = -0.25;
    bodyPivot.add(scar);
  }

  // Face Features — Mouth
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x451a1a, roughness: 0.7 });
  if (appearance.mouthStyle === 'smile') {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.03), mouthMat);
    mouth.position.set(0, 1.46, 0.21);
    bodyPivot.add(mouth);
  } else if (appearance.mouthStyle === 'serious') {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.03), mouthMat);
    mouth.position.set(0, 1.46, 0.21);
    bodyPivot.add(mouth);
  } else if (appearance.mouthStyle === 'smirk') {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.03), mouthMat);
    mouth.position.set(0.03, 1.47, 0.21);
    mouth.rotation.z = 0.18;
    bodyPivot.add(mouth);
  } else if (appearance.mouthStyle === 'open') {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), mouthMat);
    mouth.position.set(0, 1.46, 0.21);
    bodyPivot.add(mouth);
  }

  // Face Details
  if (appearance.faceDetail === 'freckles') {
    const freckleMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    for (const fx of [-0.12, -0.07, 0.07, 0.12]) {
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), freckleMat);
      dot.position.set(fx, 1.52, 0.212);
      bodyPivot.add(dot);
    }
  } else if (appearance.faceDetail === 'bandage') {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.05, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
    );
    band.position.set(-0.1, 1.52, 0.214);
    band.rotation.z = 0.2;
    bodyPivot.add(band);
  } else if (appearance.faceDetail === 'warpaint') {
    const paintMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const lPaint = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.03), paintMat);
    lPaint.position.set(-0.1, 1.53, 0.213);
    const rPaint = lPaint.clone();
    rPaint.position.x = 0.1;
    bodyPivot.add(lPaint, rPaint);
  } else if (appearance.faceDetail === 'beard') {
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.14), hairMat);
    beard.position.set(0, 1.42, 0.16);
    bodyPivot.add(beard);
  }

  // Left arm (flashlight)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.26, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.2), jacketMat);
  lArmMesh.position.y = -0.22;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);

  const flashlightMesh = new THREE.Group();
  flashlightMesh.position.set(0, -0.45, 0.14);
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.045, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.35, metalness: 0.85 }),
  );
  tube.rotation.x = Math.PI / 2;
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    }),
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.14;
  flashlightMesh.add(tube, lens);
  leftArm.add(flashlightMesh);

  // Brass Lantern attached to hip
  const lanternMesh = new THREE.Group();
  lanternMesh.position.set(-0.32, 0.82, 0.16);
  const lanternBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.09, 0.18, 8),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.6,
    }),
  );
  const lanternCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.07, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.3, metalness: 0.85 }),
  );
  lanternCap.position.y = 0.12;
  lanternMesh.add(lanternBody, lanternCap);
  lanternMesh.visible = false;
  bodyPivot.add(lanternMesh);

  const flashLightBeam = new THREE.SpotLight(0xfff4d6, 0, 26, Math.PI / 5.5, 0.45, 1.3);
  flashLightBeam.position.set(0, 1.15, 0.35);
  const flashLightTarget = new THREE.Object3D();
  flashLightTarget.position.set(0, 0.45, 10);
  if (withSpotlight) {
    root.add(flashLightBeam, flashLightTarget);
    flashLightBeam.target = flashLightTarget;
  }

  // Right arm (Axe / Spear)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 1.26, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.2), jacketMat);
  rArmMesh.position.y = -0.22;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  const axeMesh = new THREE.Group();
  axeMesh.position.set(0, -0.46, 0.16);
  axeMesh.rotation.x = Math.PI / 2.2;
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), woodMat);
  axeHandle.position.y = 0.22;
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.28), metalMat);
  axeHead.position.set(0, 0.5, 0.1);
  axeMesh.add(axeHandle, axeHead);
  rightArm.add(axeMesh);

  const spearMesh = new THREE.Group();
  spearMesh.position.set(0, -0.44, 0.18);
  spearMesh.rotation.x = Math.PI / 2;
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 1.55, 8), woodMat);
  spearShaft.position.y = 0.42;
  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 4), metalMat);
  spearTip.position.y = 1.28;
  spearMesh.add(spearShaft, spearTip);
  spearMesh.visible = false;
  rightArm.add(spearMesh);

  bodyPivot.add(leftArm, rightArm);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    axeMesh,
    spearMesh,
    flashlightMesh,
    lanternMesh,
    flashLightBeam,
    flashLightTarget,
    flashMaterials: [jacketMat, skinMat, pantsMat],
    packMesh,
  };
}

export function createChestModel(textures: ProceduralTextureSet, tier: ChestTier): ChestRig {
  const root = new THREE.Group();
  const baseColor = tier === 'gold' ? 0xd97706 : tier === 'iron' ? 0x64748b : 0x7c4a26;
  const trimColor = tier === 'gold' ? 0xfde047 : tier === 'iron' ? 0xcbd5e1 : 0x374151;
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tier === 'wood' ? textures.plankMap : undefined,
    color: baseColor,
    roughness: tier === 'wood' ? 0.75 : 0.32,
    metalness: tier === 'wood' ? 0.08 : 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.25,
    metalness: 0.88,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.62, 0.84), bodyMat);
  base.position.y = 0.31;
  base.castShadow = true;
  base.receiveShadow = true;

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.88), trimMat);
  bandL.position.set(-0.4, 0.32, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.4;

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.1), trimMat);
  clasp.position.set(0, 0.56, 0.44);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.62, -0.42);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 0.88), bodyMat);
  lid.position.set(0, 0.11, 0.42);
  lid.castShadow = true;
  const lidBandL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.25, 0.9), trimMat);
  lidBandL.position.set(-0.4, 0.11, 0.42);
  const lidBandR = lidBandL.clone();
  lidBandR.position.x = 0.4;
  lidPivot.add(lid, lidBandL, lidBandR);

  root.add(base, bandL, bandR, clasp, lidPivot);
  return { root, lidPivot };
}

export function createTempleModel(textures: ProceduralTextureSet): THREE.Group {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x4b5563,
    roughness: 0.88,
    metalness: 0.08,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x264430,
    roughness: 0.9,
  });
  const torchMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // 2-tier stepped stone platform
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.45, 7.4), stoneMat);
  step1.position.y = 0.225;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 5.6), stoneMat);
  step2.position.y = 0.675;
  step2.receiveShadow = true;
  root.add(step1, step2);

  // 4 corner stone pillars + ritual torches
  const corners: [number, number][] = [
    [-2.2, -2.2],
    [2.2, -2.2],
    [-2.2, 2.2],
    [2.2, 2.2],
  ];
  for (const [cx, cz] of corners) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.2, 0.68), stoneMat);
    pillar.position.set(cx, 2.5, cz);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.86), mossMat);
    cap.position.set(cx, 4.15, cz);
    const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), torchMat);
    brazier.position.set(cx, 4.5, cz);
    root.add(pillar, cap, brazier);
  }

  // Stone shrine roof canopy
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.8, 4), stoneMat);
  roof.position.y = 5.05;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  root.add(roof);

  // Central stone altar
  const altar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 1.5), stoneMat);
  altar.position.set(0, 1.25, -1.2);
  root.add(altar);

  return root;
}

export function createFoodProcessorModel(textures: ProceduralTextureSet): FoodProcessorRig {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.plankMap,
    color: 0x7c5334,
    roughness: 0.82,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.32,
    metalness: 0.86,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 1.1), woodMat);
  base.position.y = 0.375;
  base.castShadow = true;

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.65, 12), ironMat);
  pot.position.set(0, 1.05, 0);
  pot.castShadow = true;

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.32, 0.32, 12), ironMat);
  funnel.position.set(0, 1.48, 0);

  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 1.38, 0);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.14), ironMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.7), ironMat);
  bladeGroup.add(b1, b2);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), glowMat);
  lamp.position.set(0.46, 0.9, 0.45);

  root.add(base, pot, funnel, bladeGroup, lamp);
  return { root, bladeGroup, glowMat };
}

export function createDeerModel(): DeerRig {
  const root = new THREE.Group();

  const hideMat = new THREE.MeshStandardMaterial({
    color: 0x241914,
    roughness: 0.9,
    metalness: 0.04,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.65,
    metalness: 0.06,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0x1a120e,
    roughness: 0.75,
    metalness: 0.12,
  });
  const leftEyeMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1e1e,
    emissiveIntensity: 3.4,
    roughness: 0.1,
  });
  const rightEyeMat = leftEyeMat.clone();

  const makeLimb = (xOff: number, yPos: number, len: number, thick: number) => {
    const g = new THREE.Group();
    g.position.set(xOff, yPos, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick * 0.75, len * 0.55, 8), hideMat);
    upper.position.y = -len * 0.27;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.72, thick * 0.48, len * 0.5, 8), hideMat);
    lower.position.y = -len * 0.75;
    lower.castShadow = true;
    g.add(upper, lower);
    return g;
  };

  const leftLeg = makeLimb(-0.26, 1.85, 1.85, 0.14);
  const rightLeg = makeLimb(0.26, 1.85, 1.85, 0.14);
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 1.85;
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.55, 10), hideMat);
  pelvis.position.y = 0.25;
  const ribcage = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.46), hideMat);
  ribcage.position.y = 0.92;
  ribcage.castShadow = true;
  torso.add(pelvis, ribcage);

  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, 0.49), boneMat);
    rib.position.y = 0.65 + i * 0.24;
    torso.add(rib);
  }

  const leftArm = makeLimb(-0.48, 1.32, 1.65, 0.1);
  const rightArm = makeLimb(0.48, 1.32, 1.65, 0.1);
  torso.add(leftArm, rightArm);

  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.08);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.42, 8), hideMat);
  neck.position.y = 0.18;
  neck.rotation.x = 0.25;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.58), boneMat);
  skull.position.set(0, 0.44, 0.14);
  skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), boneMat);
  snout.position.set(0, 0.34, 0.48);

  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), leftEyeMat);
  lEye.position.set(-0.14, 0.48, 0.41);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), rightEyeMat);
  rEye.position.set(0.14, 0.48, 0.41);

  const addAntler = (side: number) => {
    const ag = new THREE.Group();
    ag.position.set(side * 0.18, 0.64, 0.04);
    const mainStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 1.05, 6), antlerMat);
    mainStem.position.set(side * 0.24, 0.45, -0.05);
    mainStem.rotation.z = -side * 0.52;
    mainStem.rotation.x = -0.18;

    const tine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.48, 5), antlerMat);
    tine1.position.set(side * 0.22, 0.42, 0.12);
    tine1.rotation.z = -side * 0.1;
    tine1.rotation.x = 0.55;

    const tine2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.55, 5), antlerMat);
    tine2.position.set(side * 0.44, 0.72, -0.06);
    tine2.rotation.z = -side * 0.85;

    ag.add(mainStem, tine1, tine2);
    return ag;
  };

  head.add(neck, skull, snout, lEye, rEye, addAntler(-1), addAntler(1));

  const eyeLight = new THREE.PointLight(0xff2b2b, 2.2, 9, 2);
  eyeLight.position.set(0, 0.45, 0.55);
  head.add(eyeLight);

  torso.add(head);
  root.add(torso);

  return {
    root,
    torso,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    eyeLight,
    leftEyeMat,
    rightEyeMat,
  };
}

export function createWolfModel(): WolfRig {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.88, metalness: 0.04 });
  const ruffMat = new THREE.MeshStandardMaterial({ color: 0x3b404e, roughness: 0.85, metalness: 0.05 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 1.08), furMat);
  body.position.y = 0.56;
  body.castShadow = true;
  const ruff = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.54, 0.4), ruffMat);
  ruff.position.set(0, 0.58, 0.34);

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.6);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.38), furMat);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.28), ruffMat);
  snout.position.set(0, -0.05, 0.28);
  const lEar = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), furMat);
  lEar.position.set(-0.12, 0.24, -0.04);
  const rEar = lEar.clone();
  rEar.position.x = 0.12;
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.04), eyeMat);
  lEye.position.set(-0.1, 0.05, 0.19);
  const rEye = lEye.clone();
  rEye.position.x = 0.1;
  head.add(cranium, snout, lEar, rEar, lEye, rEye);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.45), furMat);
  tail.position.set(0, 0.66, -0.68);
  tail.rotation.x = -0.35;

  const legGeo = new THREE.BoxGeometry(0.14, 0.44, 0.14);
  const legOffsets: [number, number][] = [
    [-0.18, 0.36],
    [0.18, 0.36],
    [-0.18, -0.36],
    [0.18, -0.36],
  ];
  const legs = legOffsets.map(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.22, lz);
    leg.castShadow = true;
    root.add(leg);
    return leg;
  });

  root.add(body, ruff, head, tail);
  return { root, legs, head };
}

export function createCultistModel(): CultistRig {
  const root = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x3f1d28, roughness: 0.88, metalness: 0.05 });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0xe5dec9, roughness: 0.55, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.55, 0);
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.2), robeMat);
  lLeg.position.y = -0.275;
  leftLeg.add(lLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.55, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.2), robeMat);
  rLeg.position.y = -0.275;
  rightLeg.add(rLeg);

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.05, 8), robeMat);
  cloak.position.y = 0.82;
  cloak.castShadow = true;

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.52, 8), robeMat);
  hood.position.y = 1.56;
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.14), maskMat);
  mask.position.set(0, 1.46, 0.18);
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), eyeMat);
  lEye.position.set(-0.07, 1.48, 0.25);
  const rEye = lEye.clone();
  rEye.position.x = 0.07;

  const rightArm = new THREE.Group();
  rightArm.position.set(0.32, 1.24, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), robeMat);
  arm.position.y = -0.22;
  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85 }),
  );
  staff.position.set(0, -0.2, 0.22);
  staff.rotation.x = Math.PI / 6;
  const torchOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eyeMat);
  torchOrb.position.set(0, 0.42, 0.56);
  rightArm.add(arm, staff, torchOrb);

  root.add(leftLeg, rightLeg, cloak, hood, mask, lEye, rEye, rightArm);
  return { root, rightArm, leftLeg, rightLeg };
}

export function createRabbitModel(): RabbitRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xa89f91, roughness: 0.88 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.44), furMat);
  torso.position.y = 0.18;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), furMat);
  head.position.set(0, 0.34, 0.2);
  const lEar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), furMat);
  lEar.position.set(-0.06, 0.52, 0.16);
  const rEar = lEar.clone();
  rEar.position.x = 0.06;
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), tailMat);
  tail.position.set(0, 0.2, -0.24);

  body.add(torso, head, lEar, rEar, tail);
  root.add(body);
  return { root, body };
}

export function createCabinLandmark(textures: ProceduralTextureSet): THREE.Group {
  const root = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plankMap,
    color: 0x694a31,
    roughness: 0.86,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0x362417,
    roughness: 0.9,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.8), wallMat);
  base.position.y = 1.3;
  base.castShadow = true;
  base.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.9, 4), roofMat);
  roof.position.y = 3.55;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.85, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x2a1b10, roughness: 0.85 }),
  );
  door.position.set(0, 0.92, 1.9);

  const porchLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.28, 0.22),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  porchLamp.position.set(1.1, 2.0, 2.05);

  root.add(base, roof, door, porchLamp);
  return root;
}

export function createCampfireModel(textures: ProceduralTextureSet, initialSafeRadius: number): CampfireRig {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x6b7280,
    roughness: 0.85,
    metalness: 0.08,
  });
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0x2d1c12,
    roughness: 0.9,
    metalness: 0.02,
  });

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.05, 0), stoneMat);
    stone.position.set(Math.cos(a) * 1.15, 0.18, Math.sin(a) * 1.15);
    stone.scale.set(1.1, 0.72, 1.0);
    stone.rotation.y = a;
    stone.castShadow = true;
    stone.receiveShadow = true;
    root.add(stone);
  }

  const ash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 0.1, 12),
    new THREE.MeshStandardMaterial({
      color: 0x1f140e,
      emissive: 0x9a3412,
      emissiveIntensity: 0.9,
      roughness: 0.92,
    }),
  );
  ash.position.y = 0.05;
  root.add(ash);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 7), logMat);
    log.position.set(Math.cos(a) * 0.25, 0.28, Math.sin(a) * 0.25);
    log.rotation.z = Math.cos(a) * 0.65;
    log.rotation.x = Math.sin(a) * 0.65;
    log.castShadow = true;
    root.add(log);
  }

  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.58, 1.45, 7),
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.82 }),
  );
  flameOuter.position.y = 0.85;

  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 1.08, 6),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }),
  );
  flameInner.position.y = 0.74;

  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.68, 5),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
  );
  flameCore.position.y = 0.56;

  const fireLight = new THREE.PointLight(0xff8c3a, 34, 32, 1.35);
  fireLight.position.set(0, 1.9, 0);
  fireLight.castShadow = false;

  const safeRingGeo = new THREE.RingGeometry(0.985, 1.0, 64);
  safeRingGeo.rotateX(-Math.PI / 2);
  const safeRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const safeRing = new THREE.Mesh(safeRingGeo, safeRingMat);
  safeRing.position.y = 0.03;
  safeRing.scale.setScalar(initialSafeRadius);

  root.add(flameOuter, flameInner, flameCore, fireLight, safeRing);

  return { root, flameOuter, flameInner, flameCore, fireLight, safeRing };
}

export function createWorkbenchModel(textures: ProceduralTextureSet): THREE.Group {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.plankMap,
    color: 0x855e3c,
    roughness: 0.8,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.35,
    metalness: 0.85,
  });

  const legGeo = new THREE.BoxGeometry(0.16, 0.9, 0.16);
  const legPos: [number, number][] = [
    [-0.9, -0.45],
    [0.9, -0.45],
    [-0.9, 0.45],
    [0.9, 0.45],
  ];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.45, lz);
    leg.castShadow = true;
    root.add(leg);
  }

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.25), woodMat);
  top.position.y = 0.96;
  top.castShadow = true;
  top.receiveShadow = true;
  root.add(top);

  const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.28), ironMat);
  anvilBase.position.set(0.55, 1.12, 0);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), ironMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.84, 1.15, 0);
  root.add(anvilBase, anvilHorn);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 6), woodMat);
  post.position.set(-0.88, 1.56, -0.42);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.06), woodMat);
  arm.position.set(-0.74, 2.08, -0.42);
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.22, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  lamp.position.set(-0.62, 1.92, -0.42);
  root.add(post, arm, lamp);

  return root;
}

export function createPineTreeModel(
  textures: ProceduralTextureSet,
  scale = 1,
  shade = 0,
): THREE.Group {
  const root = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0x4f3524,
    roughness: 0.92,
    metalness: 0.02,
  });

  const foliageColor = new THREE.Color(0x1f3d28).offsetHSL(shade * 0.02, 0, shade * 0.04);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: foliageColor,
    roughness: 0.85,
    metalness: 0.02,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.2, 7), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;

  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.5, 7), foliageMat);
  tier1.position.y = 2.75;
  tier1.castShadow = true;

  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.2, 7), foliageMat);
  tier2.position.y = 4.15;
  tier2.castShadow = true;

  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.75, 7), foliageMat);
  tier3.position.y = 5.4;
  tier3.castShadow = true;

  root.add(trunk, tier1, tier2, tier3);
  root.scale.setScalar(scale);
  return root;
}

export function createCoalRockModel(textures: ProceduralTextureSet): THREE.Group {
  const root = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: 0x3b4048,
    roughness: 0.85,
    metalness: 0.15,
  });
  const coalMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.35,
    metalness: 0.45,
  });

  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), rockMat);
  main.position.y = 0.52;
  main.scale.set(1.2, 0.82, 1.0);
  main.castShadow = true;
  const vein1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), coalMat);
  vein1.position.set(0.32, 0.68, 0.25);
  const vein2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), coalMat);
  vein2.position.set(-0.28, 0.58, -0.2);
  root.add(main, vein1, vein2);
  return root;
}

export function createBerryBushModel(): THREE.Group {
  const root = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x264b2e, roughness: 0.85 });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), leafMat);
  bush1.position.y = 0.45;
  bush1.castShadow = true;
  const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafMat);
  bush2.position.set(0.35, 0.35, 0.2);
  root.add(bush1, bush2);

  const offsets: [number, number, number][] = [
    [-0.25, 0.65, 0.42],
    [0.2, 0.72, 0.36],
    [0.44, 0.48, 0.4],
    [-0.1, 0.84, -0.15],
    [0.18, 0.54, -0.45],
  ];
  for (const [bx, by, bz] of offsets) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 7), berryMat);
    berry.position.set(bx, by, bz);
    root.add(berry);
  }
  return root;
}

export function createKidCampModel(textures: ProceduralTextureSet, jacketHex: number): THREE.Group {
  const root = new THREE.Group();
  const tentMat = new THREE.MeshStandardMaterial({
    map: textures.plankMap,
    color: 0x5c4632,
    roughness: 0.85,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.85, 4), tentMat);
  tent.position.y = 0.92;
  tent.rotation.y = Math.PI / 4;
  tent.castShadow = true;

  const kid = new THREE.Group();
  kid.position.set(0, 0, 1.05);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.48, 0.28),
    new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.75 }),
  );
  body.position.y = 0.36;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.34, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.65 }),
  );
  head.position.y = 0.78;
  kid.add(body, head);

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat);
  beacon.position.y = 2.55;
  beacon.name = 'beacon';

  root.add(tent, kid, beacon);
  return root;
}

export function createWallSegment(textures: ProceduralTextureSet): THREE.Group {
  const root = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0x62422a,
    roughness: 0.88,
  });
  for (let i = -1; i <= 1; i++) {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.05, 7), logMat);
    stake.position.set(i * 0.38, 1.02, 0);
    stake.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 7), logMat);
    tip.position.set(i * 0.38, 2.26, 0);
    root.add(stake, tip);
  }
  const crossbar1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.14), logMat);
  crossbar1.position.set(0, 0.65, 0.16);
  const crossbar2 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.14), logMat);
  crossbar2.position.set(0, 1.45, 0.16);
  root.add(crossbar1, crossbar2);
  return root;
}

export function createBearTrapModel(): THREE.Group {
  const root = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.32,
    metalness: 0.86,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.06, 10), metal);
  base.position.y = 0.03;
  const jaw1 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 6, 12, Math.PI), metal);
  jaw1.rotation.x = Math.PI / 2;
  jaw1.position.y = 0.08;
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }),
  );
  pad.position.y = 0.05;
  root.add(base, jaw1, pad);
  return root;
}

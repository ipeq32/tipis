// Malzemeler: oyuncak görünümü için 3 tonlu toon gölgeleme + ters kabuk dış çizgi. Hepsi paylaşılır (hayvan başına
// malzeme yok): normal, solgun (bakımı aksamış: rengi soluk) ve çizgi.

import {
  BackSide,
  CanvasTexture,
  Color,
  DataTexture,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  SRGBColorSpace,
} from "three";

function tonHaritasi(): DataTexture {
  const d = new Uint8Array([90, 170, 255]);
  const t = new DataTexture(d, 3, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

export interface Malzemeler {
  govde: MeshToonMaterial;
  solgun: MeshToonMaterial;
  cizgi: MeshBasicMaterial;
  bulut: MeshToonMaterial;
  golge: MeshBasicMaterial;
}

export function malzemeleriKur(cizgiKalinligi = 0.012): Malzemeler {
  const ton = tonHaritasi();
  const govde = new MeshToonMaterial({ vertexColors: true, gradientMap: ton });
  const solgun = new MeshToonMaterial({ vertexColors: true, gradientMap: ton });
  solgun.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), 0.62) * 0.92;",
    );
  };
  solgun.customProgramCacheKey = () => "tipis-solgun";

  const cizgi = new MeshBasicMaterial({ color: new Color("#2A1E24"), side: BackSide });
  cizgi.onBeforeCompile = (s) => {
    s.uniforms.uKalin = { value: cizgiKalinligi };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uKalin;")
      .replace("#include <skinning_vertex>", "#include <skinning_vertex>\n transformed += normalize(objectNormal) * uKalin;");
  };
  cizgi.customProgramCacheKey = () => `tipis-cizgi-${cizgiKalinligi}`;

  const bulut = new MeshToonMaterial({ vertexColors: true, gradientMap: ton });

  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, "rgba(0,0,0,0.55)");
  r.addColorStop(0.6, "rgba(0,0,0,0.22)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const tx = new CanvasTexture(c);
  tx.colorSpace = SRGBColorSpace;
  const golge = new MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false });

  return { govde, solgun, cizgi, bulut, golge };
}

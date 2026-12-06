import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';


export function applyBoardLighting(renderer, scene) {
  // Symmetric studio reflections: equal illumination on opposing faces, with
  // broad bright panels and darker gaps for metal to reflect.
  const envPixels=new Float32Array(256*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const theta=(y+.5)/128*Math.PI,phi=(x+.5)/256*Math.PI*2;
    const v=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
    const intensity=.55+2.4*v.reduce((sum,n)=>sum+Math.pow(Math.abs(n),32),0),i=(y*256+x)*4;
    envPixels.set([intensity,intensity,intensity,1],i);
  }
  const environment=new THREE.DataTexture(envPixels,256,128,THREE.RGBAFormat,THREE.FloatType);environment.mapping=THREE.EquirectangularReflectionMapping;environment.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer),envMap=pmrem.fromEquirectangular(environment);scene.environment=envMap.texture;scene.environmentIntensity=1;environment.dispose();pmrem.dispose();
  return envMap;
}

export function boardPaint(coating, surface) {
  return new THREE.MeshPhysicalMaterial({
    ...surface, metalness: 0, roughness: coating ? .7 : .9, clearcoat: 0, specularIntensity: .04,
    ...(coating && { opacity: .99, transparent: true }),
  });
}

export const boardMetalFinish = Object.freeze({ metalness: 1, roughness: .25 });

export function boardRenderer(renderer, scene, camera, unitsPerMeter) {
  const composer = new EffectComposer(renderer);
  const samples = Math.min(4, renderer.capabilities.maxSamples);
  composer.renderTarget1.samples = samples;
  composer.renderTarget2.samples = samples;
  const render = new RenderPass(scene, camera);
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({
    radius: .0025 * unitsPerMeter, thickness: .0003 * unitsPerMeter,
    distanceExponent: 1, distanceFallOff: 1, scale: 1, samples: 16, screenSpaceRadius: false,
  });
  ao.updatePdMaterial({ radius: 2 });
  ao.blendIntensity = .7;
  const passes = [render, ao, new OutputPass(), new SMAAPass()];
  for (const pass of passes) composer.addPass(pass);
  return {
    render: () => composer.render(),
    resize(width, height, ratio) {
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
    },
    dispose() {
      for (const pass of passes) pass.dispose();
      composer.dispose();
    },
  };
}

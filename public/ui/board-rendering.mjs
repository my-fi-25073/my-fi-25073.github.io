import * as THREE from 'three';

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

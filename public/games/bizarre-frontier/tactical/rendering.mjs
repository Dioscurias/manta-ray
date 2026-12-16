import * as T from '../vendor/three.module.js';
import {EffectComposer} from '../vendor/addons/postprocessing/EffectComposer.js';
import {RenderPass} from '../vendor/addons/postprocessing/RenderPass.js';
import {SSAOPass} from '../vendor/addons/postprocessing/SSAOPass.js';
import {ShaderPass} from '../vendor/addons/postprocessing/ShaderPass.js';
import {OutputPass} from '../vendor/addons/postprocessing/OutputPass.js';
import {qualityProfile,renderScale} from './quality.mjs';
// Linear-light grade; OutputPass applies the renderer's ACES curve and display transfer once.
const grade={uniforms:{tDiffuse:{value:null},texel:{value:new T.Vector2(1,1)}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 texel;varying vec2 vUv;
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec3 n=(texture2D(tDiffuse,vUv+vec2(texel.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(texel.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,texel.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,texel.y)).rgb)*.25;c=max(c+(c-n)*.12,vec3(0.));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.94);c*=mix(vec3(.96,.985,1.025),vec3(1.025,1.005,.97),smoothstep(.1,1.8,l));gl_FragColor=vec4(c,1.);}`};
export function createDepotRenderer(renderer,scene,camera,view,name='high'){
 const q=qualityProfile(name),savedRatio=renderer.getPixelRatio(),savedExposure=renderer.toneMappingExposure;
 const composer=new EffectComposer(renderer),render=new RenderPass(scene,camera),ao=new SSAOPass(scene,camera,1,1,q.samples),color=new ShaderPass(grade),output=new OutputPass();
 ao.enabled=q.ao;ao.kernelRadius=.65;ao.minDistance=.001;ao.maxDistance=.025;
 // Near-camera hands must not cast exaggerated screen-space halos over the environment.
 const aoExcluded=[view];scene.traverse(o=>{if(o.userData.skipAO)aoExcluded.push(o);});const originalAO=ao.render.bind(ao);ao.render=(...args)=>{const visibility=aoExcluded.map(o=>o.visible);aoExcluded.forEach(o=>o.visible=false);try{originalAO(...args);}finally{aoExcluded.forEach((o,i)=>o.visible=visibility[i]);}};
 composer.renderTarget1.samples=composer.renderTarget2.samples=Math.min(renderer.capabilities.maxSamples||0,q.ao?4:2);
 composer.addPass(render);composer.addPass(ao);composer.addPass(color);composer.addPass(output);
 scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow){o.shadow.mapSize.set(q.shadow,q.shadow);o.shadow.normalBias=.025;o.shadow.bias=-.00015;if(o.shadow.map){o.shadow.map.dispose();o.shadow.map=null;}}});
 let width=0,height=0,ratio=0;
 function resize(){const w=innerWidth,h=innerHeight,r=renderScale(name,w,h,devicePixelRatio||1);if(w===width&&h===height&&r===ratio)return;width=w;height=h;ratio=r;renderer.setPixelRatio(r);renderer.setSize(w,h);composer.setPixelRatio(r);composer.setSize(w,h);color.uniforms.texel.value.set(1/(w*r),1/(h*r));}
 return {render(){resize();renderer.toneMappingExposure=.98;composer.render();},dispose(){for(const pass of composer.passes){pass.dispose?.();}ao.ssaoMaterial.dispose();ao.noiseTexture?.dispose();composer.dispose();renderer.setPixelRatio(savedRatio);renderer.setSize(innerWidth,innerHeight);renderer.toneMappingExposure=savedExposure;}};
}

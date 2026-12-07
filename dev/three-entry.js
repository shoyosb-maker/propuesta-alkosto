/**
 * Entrada del paquete de three.js que se incrusta en el HMI.
 *
 *   THREE       -> núcleo de three.js
 *   THREE_ADDONS-> controles de órbita y post-proceso (bloom)
 *
 * Se empaqueta con `node dev/build-three.js` hacia src/vendor-three.html.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const destino = typeof window !== 'undefined' ? window : globalThis;

destino.THREE = THREE;
destino.THREE_ADDONS = { OrbitControls, EffectComposer, RenderPass, UnrealBloomPass };

import {
  LinearSRGBColorSpace,
  Mesh,
  NearestFilter,
  LinearFilter,
  DepthTexture,
  Vector3,
  Vector4,
  Color,
  Matrix4,
  type DirectionalLight,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Texture,
} from 'three';
import fragmentShader from './crt.frag?raw';
import { RETRO_HEIGHT, retroDefaults } from './retro-config';

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

export class RetroRenderer {
  readonly webgl = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  readonly canvas = this.webgl.domElement;
  readonly options = { ...retroDefaults, adaptive: true };
  private width = 2;
  private height = 2;
  private resolutionLevel = 0;
  private lastFrame = 0;
  private average = 16.7;
  private samples = 0;

  get lowQuality() {
    return this.options.adaptive && this.resolutionLevel >= 2;
  }
  get renderScale() {
    return this.options.adaptive ? [1, 0.82, 0.67, 0.52][this.resolutionLevel] : 1;
  }

  private readonly target = new WebGLRenderTarget(2, 2, {
    depthTexture: new DepthTexture(2, 2),
    minFilter: LinearFilter,
    magFilter: NearestFilter,
    colorSpace: LinearSRGBColorSpace,
    stencilBuffer: false,
  });
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly uniforms = {
    t: { value: this.target.texture as Texture },
    depthMap: { value: this.target.depthTexture },
    projection: { value: new Matrix4() },
    lightRay: { value: new Vector3() },
    traceEnabled: { value: false },
    nativeImage: { value: true },
    cameraUp: { value: new Vector3() },
    cameraWorld: { value: new Matrix4() },
    horizon: { value: new Color() },
    riverBounds: { value: new Vector4() },
    sunlight: { value: 0 },
    fineTrace: { value: true },
    wetness: { value: 0 },
    res: { value: new Vector2() },
    time: { value: 0 },
    crt: { value: 1 },
    pal: { value: 1 },
    kick: { value: 0 },
  };

  constructor() {
    const quad = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: VERTEX_SHADER,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    quad.frustumCulled = false;
    this.scene.add(quad);
    this.webgl.setPixelRatio(1);
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = PCFShadowMap;
  }

  resize(width: number, height: number) {
    this.width = Math.max(width, 2);
    this.height = Math.max(height, 2);

    const cappedHeight = this.options.pixels ? Math.min(this.height, RETRO_HEIGHT) : this.height;
    const targetHeight = Math.max(2, Math.round(cappedHeight * this.renderScale));
    const targetWidth = Math.max(2, Math.round((targetHeight * this.width) / this.height));
    // The final pass must shade each pixel once. CSS scales the finished grid.
    const tube = this.options.crt > .001;
    this.webgl.setSize(tube?Math.round(this.width*this.renderScale):targetWidth,
      tube?Math.round(this.height*this.renderScale):targetHeight,false);
    const filter = this.options.pixels ? NearestFilter : LinearFilter;
    if(this.target.texture.magFilter!==filter) {
      this.target.texture.magFilter = this.target.texture.minFilter = filter;
      this.target.dispose();
    }
    this.target.setSize(targetWidth, targetHeight);
    this.uniforms.res.value.set(targetWidth, targetHeight);
  }

  private adjustResolution(now: number) {
    const elapsed = this.lastFrame ? now - this.lastFrame : 16.7;
    this.lastFrame = now;
    if (!this.options.adaptive || elapsed > 600) return;
    this.average += (Math.max(8, Math.min(elapsed, 250)) - this.average) * 0.13;
    this.samples++;
    if (this.samples < 32) return;
    const level =
      this.average > 27
        ? Math.min(3, this.resolutionLevel + 1)
        : this.average < 16.5 && this.samples > 150
          ? Math.max(0, this.resolutionLevel - 1)
          : this.resolutionLevel;
    if (level !== this.resolutionLevel) {
      this.resolutionLevel = level;
      this.samples = 0;
      this.resize(this.width, this.height);
    }
  }

  render(scene: Scene, camera: PerspectiveCamera, now: number, kick: number) {
    this.adjustResolution(now);
    this.webgl.shadowMap.enabled = !this.lowQuality;
    const sun = scene.children.find(light => light.name === 'ItabunaSun') as DirectionalLight | undefined;
    const trace = sun && this.options.rays && !this.lowQuality;
    this.uniforms.traceEnabled.value = Boolean(trace);
    this.uniforms.nativeImage.value = !this.options.pixels;
    this.uniforms.projection.value.copy(camera.projectionMatrix);
    if (trace) {
      camera.updateMatrixWorld();
      this.uniforms.cameraUp.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
      this.uniforms.cameraWorld.value.copy(camera.matrixWorld);
      const sky=scene.userData.citySky?.skyHorizon.value;
      if(sky)this.uniforms.horizon.value.copy(sky).convertLinearToSRGB();
      else this.uniforms.horizon.value.setRGB(.53,.68,.82);
      const bounds=scene.userData.riverBounds;
      if(bounds)this.uniforms.riverBounds.value.copy(bounds);
      else this.uniforms.riverBounds.value.set(0,0,0,0);
      this.uniforms.fineTrace.value=this.renderScale===1;
      this.uniforms.wetness.value=scene.userData.wetness??0;
      this.uniforms.lightRay.value.subVectors(sun.position, sun.target.position).transformDirection(camera.matrixWorldInverse);
      this.uniforms.sunlight.value = Math.min(1, sun.intensity * .45);
    }
    if (this.lowQuality && !this.options.pixels && this.options.crt <= 0.001 && !this.options.palette) {
      this.webgl.render(scene, camera);
      return;
    }
    this.uniforms.time.value = (now / 1000) % 600;
    this.uniforms.kick.value = Math.min(kick, 1) * this.options.crt;
    this.uniforms.crt.value = Number(this.options.crt);
    this.uniforms.pal.value = Number(this.options.palette);
    this.webgl.setRenderTarget(this.target);
    this.webgl.render(scene, camera);
    this.webgl.setRenderTarget(null);
    this.webgl.render(this.scene, this.camera);
  }
}

import {
  Box3, Color, DirectionalLight, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Vector3, WebGLRenderer,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** The same softboxes that lit the pictures, used for soft light and reflections. */
function softboxes() {
  const room = new Scene();
  room.background = new Color(0.2, 0.21, 0.23);
  const add = (at: [number, number, number], width: number, height: number, power: number, colour = 0xffffff) => {
    const light = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power), side: DoubleSide }));
    light.position.set(...at);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  add([-5, 5, 4], 6, 6, 9);
  add([6, 2, 2], 3, 6, 4, 0xfff4e6);
  add([3, 4, -6], 7, 3, 10);
  add([-6, 0, -4], 2, 6, 6, 0xe8f0ff);
  add([0, -6, 0], 9, 9, 0.7);
  return room;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** Puts a turnable model in `box`. Resolves once it is on screen, with a function that removes it. */
export async function openStudio(box: HTMLElement, url: string, [yaw, pitch, roll]: [number, number, number], onTurn: () => void) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(softboxes(), 0.02);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;

  const dispose = () => {
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) {
        for (const value of Object.values(m)) if (value && typeof value === "object" && "isTexture" in value) (value as unknown as { dispose(): void }).dispose();
        m.dispose();
      }
    });
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };

  let model: Group;
  try {
    model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene;
  } catch (error) {
    dispose();
    throw error;
  }
  model.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  const bounds = new Box3().setFromObject(model);
  model.position.sub(bounds.getCenter(new Vector3()));
  const root = new Group();
  root.add(model);
  root.scale.setScalar(2 / bounds.getSize(new Vector3()).length());
  scene.add(root);

  for (const [x, y, z, power, colour] of [[-3, 4, 3.4, 2.1, 0xffffff], [3, 3, -4, 1.6, 0xfff1e0]] as const) {
    const light = new DirectionalLight(colour, power);
    light.position.set(x, y, z);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.radius = 5;
    light.shadow.normalBias = 0.015;
    light.shadow.bias = -0.0005;
    Object.assign(light.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 0.5, far: 12 });
    scene.add(light);
  }
  const camera = new PerspectiveCamera(20, 1, 0.1, 50);
  camera.position.z = 6;

  const turn = { yaw, pitch, roll, speedYaw: 0, speedPitch: 0 };
  let frame = 0;
  let held = false;
  const draw = () => {
    frame = 0;
    if (!held) {
      turn.yaw += turn.speedYaw;
      turn.pitch = MathUtils.clamp(turn.pitch + turn.speedPitch, -60, 80);
      turn.speedYaw *= 0.94;
      turn.speedPitch *= 0.9;
    }
    const about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, MathUtils.degToRad(degrees));
    root.quaternion.copy(about(Z, turn.roll)).multiply(about(X, turn.pitch)).multiply(about(Y, turn.yaw));
    renderer.render(scene, camera);
    if (!held && Math.abs(turn.speedYaw) + Math.abs(turn.speedPitch) > 0.02) request();
  };
  const request = () => {
    frame ||= requestAnimationFrame(draw);
  };

  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(box.clientWidth, box.clientHeight);
    draw();
  };
  const watcher = new ResizeObserver(resize);
  const down = (e: PointerEvent) => {
    held = true;
    turn.speedYaw = turn.speedPitch = 0;
    box.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!held) return;
    turn.speedYaw = e.movementX * 0.45;
    turn.speedPitch = e.pointerType === "touch" ? 0 : e.movementY * 0.3;
    turn.yaw += turn.speedYaw;
    turn.pitch = MathUtils.clamp(turn.pitch + turn.speedPitch, -60, 80);
    turn.roll *= 0.94;
    onTurn();
    request();
  };
  const up = () => {
    held = false;
    request();
  };
  const key = (e: KeyboardEvent) => {
    const push = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -2.5], ArrowDown: [0, 2.5] }[e.key];
    if (!push) return;
    e.preventDefault();
    turn.speedYaw += push[0]!;
    turn.speedPitch += push[1]!;
    onTurn();
    request();
  };

  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "absolute inset-0";
  resize();
  box.prepend(renderer.domElement);
  watcher.observe(box);
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("keydown", key);

  return () => {
    cancelAnimationFrame(frame);
    watcher.disconnect();
    box.removeEventListener("pointerdown", down);
    box.removeEventListener("pointermove", move);
    box.removeEventListener("pointerup", up);
    box.removeEventListener("pointercancel", up);
    box.removeEventListener("keydown", key);
    dispose();
  };
}

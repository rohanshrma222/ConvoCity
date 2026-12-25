import {
  AmbientLight,
  Color,
  DirectionalLight,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  OrthographicCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Isometric corner view, so each block shows its top and two sides.
const CAMERA_ELEVATION = (42 * Math.PI) / 180;
const CAMERA_YAW = Math.PI / 4;
const BLOCK_PX = 72;
const BLOCK_PX_SMALL = 48;
const HOVER_RADIUS = 2.8;
const HOVER_LIFT = 1.1;
const HOVER_TILT = 0.45;
const STIFFNESS = 130;
const DAMPING = 13;
const RIPPLE_SPEED = 9;
const RIPPLE_LIFE = 2;

const SHADES = ["#e3efff", "#cfe3ff", "#b9d8ff", "#9CC8FF", "#7BB4FF"].map((hex) => new Color(hex));
const ACTIVE = new Color("#3D85FF");

type Block = {
  x: number;
  z: number;
  shade: Color;
  y: number;
  vy: number;
  tiltX: number;
  tiltZ: number;
};

type Ripple = { x: number; z: number; age: number };

export type BlockField = {
  setActive: (active: boolean) => void;
  dispose: () => void;
};

/** Throws if WebGL is unavailable. */
export function createBlockField(host: HTMLElement, reducedMotion: boolean): BlockField {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const sun = new DirectionalLight("#ffffff", 2.4);
  sun.position.set(2, 10, 6);
  scene.add(new AmbientLight("#ffffff", 1.5), sun);

  const camera = new OrthographicCamera();
  camera.near = 0.1;
  camera.far = 200;
  camera.position
    .set(
      Math.sin(CAMERA_YAW) * Math.cos(CAMERA_ELEVATION),
      Math.sin(CAMERA_ELEVATION),
      Math.cos(CAMERA_YAW) * Math.cos(CAMERA_ELEVATION),
    )
    .multiplyScalar(80);
  camera.lookAt(0, 0, 0);

  const geometry = new RoundedBoxGeometry(0.94, 0.94, 0.94, 3, 0.08);
  const material = new MeshLambertMaterial();
  let mesh: InstancedMesh | null = null;
  let blocks: Block[] = [];

  const dummy = new Object3D();
  const color = new Color();
  const raycaster = new Raycaster();
  const floor = new Plane(new Vector3(0, 1, 0), -0.5);
  const ndc = new Vector2();
  const hit = new Vector3();

  // Last cursor position in client coordinates, so scrolling keeps it honest.
  let pointer: { x: number; y: number } | null = null;
  let ripples: Ripple[] = [];
  let active = false;
  let frame = 0;
  let last = 0;
  let time = 0;

  function build() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;

    const blockPx = width < 640 ? BLOCK_PX_SMALL : BLOCK_PX;
    const viewWidth = width / blockPx;
    const viewHeight = height / blockPx;

    renderer.setSize(width, height, false);
    camera.left = -viewWidth / 2;
    camera.right = viewWidth / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();

    // Keep every grid cell that lands in view, plus a margin so lifted blocks never expose an edge.
    const halfX = viewWidth / 2 + 2;
    const halfY = viewHeight / 2 + 2;
    const reach = Math.ceil(halfX + halfY / Math.sin(CAMERA_ELEVATION));
    blocks = [];
    for (let z = -reach; z <= reach; z++) {
      for (let x = -reach; x <= reach; x++) {
        const screenX = x * Math.cos(CAMERA_YAW) - z * Math.sin(CAMERA_YAW);
        const screenY =
          (x * Math.sin(CAMERA_YAW) + z * Math.cos(CAMERA_YAW)) * Math.sin(CAMERA_ELEVATION);
        if (Math.abs(screenX) > halfX || Math.abs(screenY) > halfY) continue;
        // Hashed from the cell, so shades look scattered but survive a resize.
        const noise = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        blocks.push({
          x,
          z,
          shade: SHADES[Math.floor(noise * SHADES.length)]!,
          y: 0,
          vy: 0,
          tiltX: 0,
          tiltZ: 0,
        });
      }
    }

    if (mesh) {
      scene.remove(mesh);
      mesh.dispose();
    }
    mesh = new InstancedMesh(geometry, material, blocks.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    update(0);
    renderer.render(scene, camera);
  }

  function project(clientX: number, clientY: number) {
    const rect = host.getBoundingClientRect();
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2,
    );
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null;
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(floor, hit);
  }

  function update(dt: number) {
    if (!mesh) return;
    time += dt;
    for (const ripple of ripples) ripple.age += dt;
    ripples = ripples.filter((ripple) => ripple.age < RIPPLE_LIFE);
    const cursor = pointer && project(pointer.x, pointer.y);
    const ease = 1 - Math.exp(-12 * dt);

    blocks.forEach((block, i) => {
      let target = 0;
      let tiltX = 0;
      let tiltZ = 0;

      if (!reducedMotion) {
        target += Math.sin(block.x * 0.55 + block.z * 0.35 - time * 1.3) * 0.12;
      }

      if (cursor) {
        const dx = block.x - cursor.x;
        const dz = block.z - cursor.z;
        const distance = Math.hypot(dx, dz);
        if (distance < HOVER_RADIUS) {
          const t = 1 - distance / HOVER_RADIUS;
          const strength = t * t * (3 - 2 * t);
          target += strength * (reducedMotion ? 0.3 : HOVER_LIFT);
          if (!reducedMotion && distance > 0.01) {
            // Lean away from the cursor.
            tiltX = (dz / distance) * strength * HOVER_TILT;
            tiltZ = (-dx / distance) * strength * HOVER_TILT;
          }
        }
      }

      for (const ripple of ripples) {
        const offset = Math.hypot(block.x - ripple.x, block.z - ripple.z) - ripple.age * RIPPLE_SPEED;
        target += Math.exp(-offset * offset * 0.6) * 1.3 * (1 - ripple.age / RIPPLE_LIFE);
      }

      block.vy += ((target - block.y) * STIFFNESS - block.vy * DAMPING) * dt;
      block.y += block.vy * dt;
      block.tiltX += (tiltX - block.tiltX) * ease;
      block.tiltZ += (tiltZ - block.tiltZ) * ease;

      dummy.position.set(block.x, block.y, block.z);
      dummy.rotation.set(block.tiltX, 0, block.tiltZ);
      dummy.updateMatrix();
      mesh!.setMatrixAt(i, dummy.matrix);

      const heat = Math.min(Math.max((block.y - 0.12) / 0.8, 0), 1);
      color.copy(block.shade).lerp(ACTIVE, heat);
      mesh!.setColorAt(i, color);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function tick(now: number) {
    // Clamped so the springs stay stable after a dropped frame or a hidden tab.
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  }

  const onMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
  };
  const onLeave = () => {
    pointer = null;
  };
  const onDown = (event: PointerEvent) => {
    onMove(event);
    if (reducedMotion) return;
    const point = project(event.clientX, event.clientY);
    if (point) ripples = [...ripples.slice(-3), { x: point.x, z: point.z, age: 0 }];
  };

  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointercancel", onLeave);
  const resizeObserver = new ResizeObserver(build);
  resizeObserver.observe(host);

  return {
    setActive(next) {
      if (next === active) return;
      active = next;
      cancelAnimationFrame(frame);
      if (active) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointercancel", onLeave);
      mesh?.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

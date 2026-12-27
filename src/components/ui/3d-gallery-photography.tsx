"use client";

/**
 * InfiniteGallery — pictures fly out of the dark towards the visitor, like a walk
 * through a tunnel of posters. Adapted from "3D Gallery Photography" (21st.dev).
 *
 * Kept from the original: wheel and arrow keys drive the flight, fade and blur
 * by depth, the bend while moving fast, and the flag wave under the pointer.
 *
 * Changed for this site:
 * - Pictures load just before they come into view (the original loads all at once).
 * - Any picture opens on click; a sideways swipe drives the flight on touch screens,
 *   while an up/down swipe keeps scrolling the page.
 * - The wheel is only taken over once the stage is in view, and never in the middle
 *   of a page scroll that is already under way.
 * - Wheel input eases back to the automatic flight speed from the next frame.
 * - Same speed on every screen refresh rate; stops while out of view.
 */

import * as React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export type GalleryImage = {
  src: string;
  /** Tried when `src` cannot be loaded. */
  fallbackSrc?: string;
};

type Range = { start: number; end: number };

export type InfiniteGalleryHandle = {
  /** Fly on by whole pictures; negative goes back. */
  step: (pictures: number) => void;
};

export type InfiniteGalleryProps = {
  images: GalleryImage[];
  /** Multiplies wheel, key and automatic speed. */
  speed?: number;
  /** Distance between two pictures, in world units. */
  zSpacing?: number;
  /** Shares of the flight path: 0 is far away, 1 is right in front of the visitor. */
  fadeSettings?: { fadeIn: Range; fadeOut: Range };
  blurSettings?: { blurIn: Range; blurOut: Range; maxBlur: number };
  /** Stops everything, for example while a dialog covers the stage. */
  suspended?: boolean;
  /** Turns off the automatic flight; wheel, keys and swipes keep working. */
  autoPlay?: boolean;
  onSelect?: (index: number) => void;
  /** WebGL is missing or was lost. */
  onUnavailable?: () => void;
  label: string;
  className?: string;
  children?: React.ReactNode;
  ref?: React.Ref<InfiniteGalleryHandle>;
};

const FAR = -26;
const NEAR = -2.6;
const DEPTH = NEAR - FAR;
/** World units per second when nobody touches it. */
const CRUISE = 1.5;
/** Speed kept after 1/60 s, as in the original. */
const DAMPING = 0.95;
/** Preserve the original inertia during a wheel gesture, then settle quickly. */
const WHEEL_RELEASE_MS = 100;
const WHEEL_RELEASE_DAMPING = 0.72;
const WHEEL_SETTLED_SPEED = 0.05;
const MAX_VELOCITY = 34;
/** Square root of a picture's area in world units: landscape and portrait weigh the same. */
const PICTURE_SIZE = 3;
const WHEEL_GESTURE_MS = 180;
const TAP_SLOP_PX = 8;

const DEFAULT_FADE = { fadeIn: { start: 0.02, end: 0.34 }, fadeOut: { start: 0.9, end: 0.985 } };
const DEFAULT_BLUR = { blurIn: { start: 0, end: 0.3 }, blurOut: { start: 0.87, end: 1 }, maxBlur: 7 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const progress = (value: number, range: Range) =>
  clamp((value - range.start) / Math.max(1e-4, range.end - range.start), 0, 1);
const modulo = (value: number, count: number) => ((value % count) + count) % count;

const vertexShader = /* glsl */ `
  uniform float scrollForce;
  uniform float time;
  uniform float hover;
  varying vec2 vUv;

  void main() {
    // Image rows arrive top first.
    vUv = vec2(uv.x, 1.0 - uv.y);
    vec3 pos = position;

    // Bend with speed, plus small cloth ripples.
    float bend = scrollForce * 0.3;
    float curve = dot(pos.xy, pos.xy) * bend;
    float ripples = sin(pos.x * 2.0 + scrollForce * 3.0) * 0.02 + sin(pos.y * 2.5 + scrollForce * 2.0) * 0.015;
    float cloth = ripples * abs(bend) * 2.0;

    // Flag wave under the pointer: the left edge is held, the right edge is free.
    float free = smoothstep(-0.5, 0.5, pos.x);
    float flag = (sin(pos.x * 3.0 + time * 8.0) * 0.1 + sin(pos.x * 5.0 + time * 12.0) * 0.03) * free * hover;

    pos.z -= curve + cloth + flag;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 texel;
  uniform vec2 size;
  uniform float opacity;
  uniform float blurAmount;
  uniform float scrollForce;
  varying vec2 vUv;

  void main() {
    vec4 color;
    if (blurAmount > 0.05) {
      // 5 x 5 samples from a smaller copy of the picture: soft, without double edges.
      float level = log2(1.0 + blurAmount);
      vec4 sum = vec4(0.0);
      float total = 0.0;
      for (float x = -2.0; x <= 2.0; x += 1.0) {
        for (float y = -2.0; y <= 2.0; y += 1.0) {
          float weight = 1.0 / (1.0 + length(vec2(x, y)));
          sum += texture2D(map, vUv + vec2(x, y) * texel * blurAmount, level) * weight;
          total += weight;
        }
      }
      color = sum / total;
    } else {
      color = texture2D(map, vUv);
    }

    color.rgb += abs(scrollForce) * 0.012;

    // Rounded corners; the edge softens together with the picture.
    vec2 point = abs(vUv - 0.5) * size;
    float radius = 0.09;
    vec2 corner = point - size * 0.5 + radius;
    float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
    float soft = max(fwidth(edge), blurAmount * 0.012);
    float mask = 1.0 - smoothstep(-soft, 0.0, edge);

    gl_FragColor = vec4(color.rgb, color.a * opacity * mask);
  }
`;

/** Decodes off the main thread where the browser can, so a new picture never stalls the flight. */
async function loadPicture(src: string): Promise<ImageBitmap | HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(image);
    } catch {
      /* use the image itself */
    }
  }
  return image;
}

type Entry = { texture: THREE.Texture | null; width: number; height: number; usedAt: number };

/** Holds the pictures around the current position and frees the rest. */
class PictureStore {
  private entries = new Map<number, Entry>();
  private clock = 0;
  private closed = false;

  constructor(
    private images: GalleryImage[],
    private capacity: number,
  ) {}

  get(index: number): Entry | null {
    const known = this.entries.get(index);
    if (known) {
      known.usedAt = ++this.clock;
      return known.texture ? known : null;
    }
    const entry: Entry = { texture: null, width: 1, height: 1, usedAt: ++this.clock };
    this.entries.set(index, entry);
    this.trim();
    const { src, fallbackSrc } = this.images[index];
    loadPicture(src)
      .catch(() => {
        if (!fallbackSrc) throw new Error(`Picture not available: ${src}`);
        return loadPicture(fallbackSrc);
      })
      .then((picture) => {
        if (this.closed || this.entries.get(index) !== entry) {
          if ("close" in picture) picture.close();
          return;
        }
        const texture = new THREE.Texture(picture);
        texture.flipY = false;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        entry.width = picture.width;
        entry.height = picture.height;
        entry.texture = texture;
      })
      .catch(() => {
        /* The slot stays empty; the full list below still shows the picture. */
      });
    return null;
  }

  private free(entry: Entry) {
    if (!entry.texture) return;
    const picture = entry.texture.image as ImageBitmap | HTMLImageElement;
    entry.texture.dispose();
    if ("close" in picture) picture.close();
  }

  private trim() {
    if (this.entries.size <= this.capacity) return;
    const [oldest, entry] = [...this.entries].reduce((a, b) => (b[1].usedAt < a[1].usedAt ? b : a));
    this.free(entry);
    this.entries.delete(oldest);
  }

  close() {
    this.closed = true;
    this.entries.forEach((entry) => this.free(entry));
    this.entries.clear();
  }
}

/** Shared between the DOM listeners and the render loop; never causes a React render. */
type Flight = {
  velocity: number;
  lastWheelAt: number | null;
  pointer: { x: number; y: number } | null;
  /** Picture under the pointer, or null. */
  hovered: number | null;
};

type SceneProps = Required<Pick<InfiniteGalleryProps, "images" | "speed" | "zSpacing" | "autoPlay">> & {
  fade: NonNullable<InfiniteGalleryProps["fadeSettings"]>;
  blur: NonNullable<InfiniteGalleryProps["blurSettings"]>;
  flight: React.RefObject<Flight>;
  onHover: (hovering: boolean) => void;
};

type Slot = { mesh: THREE.Mesh; material: THREE.ShaderMaterial; order: number; shown: number; hover: number };

const REACH = [1, 0.42, 0.78, 0.24, 0.62];

/** Left and right in turn, near and far from the middle, so neighbours never sit on top of each other. */
function placeOf(order: number, aspect: number) {
  const side = modulo(order, 2) ? -1 : 1;
  // Narrow screens pull the pictures to the middle instead of cutting them off.
  const spreadX = clamp(aspect * 3, 1, 7.2);
  const spreadY = clamp(3.4 / Math.sqrt(aspect), 1.9, 3.4);
  return {
    x: side * REACH[modulo(order, REACH.length)] * spreadX,
    y: Math.sin(order * 2.39996 + 0.6) * spreadY,
  };
}

function GalleryScene({ images, speed, zSpacing, autoPlay, fade, blur, flight, onHover }: SceneProps) {
  const { camera, size } = useThree();
  const groupRef = React.useRef<THREE.Group>(null);
  const slotsRef = React.useRef<Slot[]>([]);
  const storeRef = React.useRef<PictureStore | null>(null);
  // Starts with a few pictures already on their way.
  const travelRef = React.useRef(DEPTH * 0.72);
  const slotCount = Math.ceil(DEPTH / zSpacing) + 1;
  const raycaster = React.useMemo(() => new THREE.Raycaster(), []);

  React.useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const store = new PictureStore(images, slotCount + 6);
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 32);
    const slots = Array.from({ length: slotCount }, (): Slot => {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader,
        fragmentShader,
        uniforms: {
          map: { value: null },
          texel: { value: new THREE.Vector2(1, 1) },
          size: { value: new THREE.Vector2(1, 1) },
          opacity: { value: 0 },
          blurAmount: { value: 0 },
          scrollForce: { value: 0 },
          time: { value: 0 },
          hover: { value: 0 },
        },
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, material, order: Number.NaN, shown: 0, hover: 0 };
    });
    storeRef.current = store;
    slotsRef.current = slots;
    return () => {
      slotsRef.current = [];
      storeRef.current = null;
      slots.forEach(({ mesh, material }) => {
        group.remove(mesh);
        material.dispose();
      });
      geometry.dispose();
      store.close();
    };
  }, [images, slotCount]);

  useFrame((state, rawDelta) => {
    const store = storeRef.current;
    const slots = slotsRef.current;
    const current = flight.current;
    if (!store || !slots.length || !current) return;

    // A tab that was in the background must not jump ahead.
    const delta = Math.min(rawDelta, 1 / 20);
    // Always ease toward the automatic speed, including between wheel events.
    const cruise = autoPlay ? CRUISE * speed : 0;
    const wheelReleased = current.lastWheelAt !== null && performance.now() - current.lastWheelAt > WHEEL_RELEASE_MS;
    const keep = Math.pow(wheelReleased ? WHEEL_RELEASE_DAMPING : DAMPING, delta * 60);
    current.velocity = clamp(cruise + (current.velocity - cruise) * keep, -MAX_VELOCITY, MAX_VELOCITY);
    if (wheelReleased && Math.abs(current.velocity - cruise) < WHEEL_SETTLED_SPEED) {
      current.velocity = cruise;
      current.lastWheelAt = null;
    }
    travelRef.current += current.velocity * delta;

    const travel = travelRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const force = clamp((current.velocity - cruise) / 10, -2.2, 2.2);
    const first = Math.ceil((travel - DEPTH) / zSpacing);

    for (let k = first; k < first + slots.length; k += 1) {
      const slot = slots[modulo(k, slots.length)];
      const { mesh, material } = slot;
      const uniforms = material.uniforms;
      if (slot.order !== k) {
        slot.order = k;
        slot.shown = 0;
        slot.hover = 0;
      }
      const depth = (travel - k * zSpacing) / DEPTH;
      const entry = store.get(modulo(k, images.length));
      if (!entry?.texture || depth < 0 || depth > 1) {
        mesh.visible = false;
        slot.shown = 0;
        continue;
      }
      if (uniforms.map.value !== entry.texture) {
        const ratio = Math.sqrt(entry.width / entry.height);
        uniforms.map.value = entry.texture;
        uniforms.texel.value.set(1 / entry.width, 1 / entry.height);
        uniforms.size.value.set(PICTURE_SIZE * ratio, PICTURE_SIZE / ratio);
        mesh.scale.set(PICTURE_SIZE * ratio, PICTURE_SIZE / ratio, 1);
      }

      // A late picture still fades in instead of popping up.
      slot.shown = Math.min(1, slot.shown + delta / 0.45);
      const opacity = progress(depth, fade.fadeIn) * (1 - progress(depth, fade.fadeOut)) * slot.shown;
      const hovering = current.hovered === modulo(k, images.length) ? 1 : 0;
      slot.hover += (hovering - slot.hover) * (1 - Math.exp(-delta * 9));

      const place = placeOf(k, aspect);
      mesh.visible = opacity > 0.004;
      mesh.position.set(place.x, place.y, FAR + depth * DEPTH);
      uniforms.opacity.value = opacity;
      uniforms.blurAmount.value =
        blur.maxBlur * Math.max(1 - progress(depth, blur.blurIn), progress(depth, blur.blurOut));
      uniforms.scrollForce.value = force;
      uniforms.time.value = state.clock.elapsedTime;
      uniforms.hover.value = slot.hover;
    }

    // One more picture ahead in the direction of travel.
    const ahead = current.velocity < -0.1 ? first - 1 : first + slots.length;
    store.get(modulo(ahead, images.length));

    // The pictures move under a still pointer too, so this runs every frame.
    let hovered: number | null = null;
    if (current.pointer) {
      raycaster.setFromCamera(new THREE.Vector2(current.pointer.x, current.pointer.y), camera);
      const reachable = slots.filter(({ mesh, material }) => mesh.visible && material.uniforms.opacity.value > 0.35);
      const hit = raycaster.intersectObjects(reachable.map(({ mesh }) => mesh), false)[0];
      const slot = hit && reachable.find(({ mesh }) => mesh === hit.object);
      if (slot) hovered = modulo(slot.order, images.length);
    }
    if ((hovered === null) !== (current.hovered === null)) onHover(hovered !== null);
    current.hovered = hovered;
  });

  return <group ref={groupRef} />;
}

function hasWebGL(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

export default function InfiniteGallery({
  images,
  speed = 1,
  zSpacing = 2.5,
  fadeSettings = DEFAULT_FADE,
  blurSettings = DEFAULT_BLUR,
  suspended = false,
  autoPlay = true,
  onSelect,
  onUnavailable,
  label,
  className = "h-96 w-full",
  children,
  ref,
}: InfiniteGalleryProps) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const flight = React.useRef<Flight>({ velocity: 0, lastWheelAt: null, pointer: null, hovered: null });
  const mountedRef = React.useRef(true);
  const [ready, setReady] = React.useState(false);
  const [inView, setInView] = React.useState(false);
  const [hovering, setHovering] = React.useState(false);

  const push = React.useCallback((amount: number, fromWheel = false) => {
    const current = flight.current;
    current.velocity = clamp(current.velocity + amount, -MAX_VELOCITY, MAX_VELOCITY);
    current.lastWheelAt = fromWheel ? performance.now() : null;
  }, []);

  // With this damping a push of v adds about v / 3.08 units to the flight.
  const step = React.useCallback((pictures: number) => push(pictures * zSpacing * 3.08), [push, zSpacing]);

  React.useImperativeHandle(ref, () => ({ step }), [step]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  React.useEffect(() => {
    if (hasWebGL()) setReady(true);
    else onUnavailable?.();
  }, [onUnavailable]);

  React.useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "120px 0px",
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let lastWheel = Number.NEGATIVE_INFINITY;
    let gestureOwner: "page" | "stage" = "page";

    // Runs before the page's smooth scrolling sees the event.
    const onWheel = (event: WheelEvent) => {
      // When the wheel turned, not when a busy page got round to it.
      const now = event.timeStamp;
      const overStage = event.target instanceof Node && stage.contains(event.target);
      if (now - lastWheel > WHEEL_GESTURE_MS) {
        // A gesture belongs to whoever it started on, until the wheel rests.
        const rect = stage.getBoundingClientRect();
        const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        const settled = visible >= Math.min(rect.height, window.innerHeight) * 0.92;
        gestureOwner = overStage && settled ? "stage" : "page";
      }
      lastWheel = now;
      // Ctrl + wheel is the browser's own zoom.
      if (gestureOwner !== "stage" || !overStage || event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1;
      push(clamp(event.deltaY * unit, -240, 240) * 0.1 * speed, true);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const active = stage.contains(document.activeElement) || stage.matches(":hover");
      if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
      const direction =
        event.key === "ArrowDown" || event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowUp" || event.key === "ArrowLeft"
            ? -1
            : 0;
      if (!direction) return;
      event.preventDefault();
      step(direction);
    };

    if (suspended) return;
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [push, speed, step, suspended]);

  // Pointer: hover and click for a mouse, tap and sideways swipe for a finger.
  const pressRef = React.useRef<{ id: number; x: number; y: number; lastX: number; moved: boolean } | null>(null);

  const aim = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    flight.current.pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: 1 - ((event.clientY - rect.top) / rect.height) * 2,
    };
  };

  const select = () => {
    if (flight.current.hovered !== null) onSelect?.(flight.current.hovered);
  };

  const release = (event: React.PointerEvent) => {
    const press = pressRef.current;
    pressRef.current = null;
    const tapped = press !== null && press.id === event.pointerId && !press.moved;
    if (event.pointerType === "mouse") {
      if (tapped) select();
      return;
    }
    if (!tapped) {
      flight.current.pointer = null;
      return;
    }
    // A quick tap can end before the render loop has looked under the finger.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        select();
        flight.current.pointer = null;
      }),
    );
  };

  return (
    <div
      ref={stageRef}
      role="group"
      aria-label={label}
      tabIndex={0}
      className={className}
      style={{ touchAction: "pan-y", cursor: hovering ? "pointer" : undefined }}
    >
      <div
        className="absolute inset-0"
        onPointerMove={(event) => {
          const press = pressRef.current;
          if (press && press.id === event.pointerId) {
            if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP_PX) press.moved = true;
            if (event.pointerType !== "mouse" && press.moved) {
              // Pull to the left: on to the next pictures.
              push((press.lastX - event.clientX) * 0.16 * speed);
              flight.current.pointer = null;
            }
            press.lastX = event.clientX;
          }
          if (event.pointerType === "mouse") aim(event);
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          pressRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, moved: false };
          aim(event);
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          pressRef.current = null;
          flight.current.pointer = null;
        }}
        onPointerLeave={(event) => {
          // A lifted finger leaves too; `release` still needs to know where it was.
          if (event.pointerType === "mouse") flight.current.pointer = null;
        }}
      >
        {ready && (
          <Canvas
            aria-hidden
            camera={{ position: [0, 0, 0], fov: 55, near: 0.1, far: 60 }}
            dpr={[1, 1.75]}
            flat
            frameloop={inView && !suspended ? "always" : "never"}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener("webglcontextlost", () => {
                // Unmounting drops the context on purpose.
                if (mountedRef.current) onUnavailable?.();
              });
            }}
          >
            <GalleryScene
              images={images}
              speed={speed}
              zSpacing={zSpacing}
              autoPlay={autoPlay}
              fade={fadeSettings}
              blur={blurSettings}
              flight={flight}
              onHover={setHovering}
            />
          </Canvas>
        )}
      </div>
      {children}
    </div>
  );
}

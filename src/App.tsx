import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { testPathPoints } from './data/testPath';
import type { Coordinate3D } from './types';

type NormalizedPath = {
  bounds: THREE.Box3;
  center: THREE.Vector3;
  scale: number;
  vectors: THREE.Vector3[];
};

const getNormalizedPath = (points: Coordinate3D[]): NormalizedPath => {
  const rawVectors = points.map((point) => new THREE.Vector3(point.x, point.y, point.z));
  const bounds = new THREE.Box3().setFromPoints(rawVectors);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z, 1);
  const scale = 230 / maxDimension;
  const vectors = rawVectors.map((point) => point.sub(center).multiplyScalar(scale));

  return { bounds, center, scale, vectors };
};

const formatCoordinate = (value: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);

const createPathColors = (pointCount: number) => {
  const colorStops: number[] = [];

  for (let index = 0; index < pointCount; index += 1) {
    const progress = index / Math.max(pointCount - 1, 1);
    const color = new THREE.Color().setHSL(0.49 - progress * 0.35, 0.9, 0.6);
    colorStops.push(color.r, color.g, color.b);
  }

  return colorStops;
};

const toScenePosition = (point: Coordinate3D, normalizedPath: NormalizedPath) =>
  new THREE.Vector3(point.x, point.y, point.z).sub(normalizedPath.center).multiplyScalar(normalizedPath.scale);

const toWorldCoordinate = (position: THREE.Vector3, normalizedPath: NormalizedPath): Coordinate3D => ({
  x: position.x / normalizedPath.scale + normalizedPath.center.x,
  y: position.y / normalizedPath.scale + normalizedPath.center.y,
  z: position.z / normalizedPath.scale + normalizedPath.center.z,
});

function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const placeCursorRef = useRef<((point: Coordinate3D) => void) | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPoint, setCursorPoint] = useState<Coordinate3D>(testPathPoints[0]);
  const selectedPoint = testPathPoints[selectedIndex];

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return undefined;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x081018);
    scene.fog = new THREE.Fog(0x081018, 330, 620);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      canvas,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1200);
    camera.position.set(185, 150, 225);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
    controls.maxDistance = 620;
    controls.minDistance = 45;
    controlsRef.current = controls;

    const normalizedPath = getNormalizedPath(testPathPoints);
    const groundY = normalizedPath.bounds.min.y * normalizedPath.scale - normalizedPath.center.y * normalizedPath.scale - 8;
    const pathGeometry = new THREE.BufferGeometry().setFromPoints(normalizedPath.vectors);
    pathGeometry.setAttribute('color', new THREE.Float32BufferAttribute(createPathColors(testPathPoints.length), 3));

    const pathLine = new THREE.Line(
      pathGeometry,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        linewidth: 2,
      }),
    );
    scene.add(pathLine);

    const pathPoints = new THREE.Points(
      pathGeometry.clone(),
      new THREE.PointsMaterial({
        size: 3.6,
        sizeAttenuation: true,
        vertexColors: true,
      }),
    );
    scene.add(pathPoints);

    const selectionMarker = new THREE.Mesh(
      new THREE.SphereGeometry(4.8, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff1a6 }),
    );
    selectionMarker.position.copy(normalizedPath.vectors[0]);
    scene.add(selectionMarker);

    const cursorMarker = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 28, 18),
      new THREE.MeshBasicMaterial({ color: 0xff7a59 }),
    );
    cursorMarker.position.copy(normalizedPath.vectors[0]);
    scene.add(cursorMarker);

    const cursorGuide = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([cursorMarker.position.clone(), new THREE.Vector3(cursorMarker.position.x, groundY, cursorMarker.position.z)]),
      new THREE.LineDashedMaterial({
        color: 0xff7a59,
        dashSize: 3,
        gapSize: 2,
        transparent: true,
        opacity: 0.72,
      }),
    );
    cursorGuide.computeLineDistances();
    scene.add(cursorGuide);

    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setMode('translate');
    transformControls.setSize(0.82);
    transformControls.attach(cursorMarker);
    const transformControlsHelper = transformControls.getHelper();
    scene.add(transformControlsHelper);

    const grid = new THREE.GridHelper(280, 28, 0x375568, 0x183042);
    grid.position.y = groundY;
    scene.add(grid);

    scene.add(new THREE.AxesHelper(86));
    scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x203242, 2.4));

    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 4.5;
    const pointer = new THREE.Vector2();

    const updateCursorGuide = () => {
      const guidePositions = cursorGuide.geometry.attributes.position;
      guidePositions.setXYZ(0, cursorMarker.position.x, cursorMarker.position.y, cursorMarker.position.z);
      guidePositions.setXYZ(1, cursorMarker.position.x, groundY, cursorMarker.position.z);
      guidePositions.needsUpdate = true;
      cursorGuide.computeLineDistances();
    };

    const updateCursorCoordinate = () => {
      setCursorPoint(toWorldCoordinate(cursorMarker.position, normalizedPath));
      updateCursorGuide();
    };

    placeCursorRef.current = (point: Coordinate3D) => {
      cursorMarker.position.copy(toScenePosition(point, normalizedPath));
      updateCursorCoordinate();
    };

    const setPointerFromEvent = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    };

    const selectNearestPoint = (event: PointerEvent) => {
      if (transformControls.axis !== null) {
        return;
      }

      setPointerFromEvent(event);
      raycaster.setFromCamera(pointer, camera);

      const [hit] = raycaster.intersectObject(pathPoints);

      if (hit?.index !== undefined) {
        selectionMarker.position.copy(normalizedPath.vectors[hit.index]);
        setSelectedIndex(hit.index);
      }
    };

    const handleTransformDrag = (event: { value: unknown }) => {
      controls.enabled = !event.value;
    };

    const handleTransformChange = () => {
      updateCursorCoordinate();
    };

    const resizeRenderer = () => {
      const { innerWidth, innerHeight } = window;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    };

    let animationFrame = 0;
    const render = () => {
      controls.update();
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(render);
    };

    canvas.addEventListener('pointerdown', selectNearestPoint);
    transformControls.addEventListener('dragging-changed', handleTransformDrag);
    transformControls.addEventListener('objectChange', handleTransformChange);
    window.addEventListener('resize', resizeRenderer);
    render();

    return () => {
      cancelAnimationFrame(animationFrame);
      canvas.removeEventListener('pointerdown', selectNearestPoint);
      transformControls.removeEventListener('dragging-changed', handleTransformDrag);
      transformControls.removeEventListener('objectChange', handleTransformChange);
      window.removeEventListener('resize', resizeRenderer);
      transformControls.detach();
      transformControls.dispose();
      transformControlsHelper.dispose();
      controls.dispose();
      renderer.dispose();
      pathGeometry.dispose();
      pathLine.material.dispose();
      pathPoints.geometry.dispose();
      if (Array.isArray(pathPoints.material)) {
        pathPoints.material.forEach((material) => material.dispose());
      } else {
        pathPoints.material.dispose();
      }
      selectionMarker.geometry.dispose();
      selectionMarker.material.dispose();
      cursorMarker.geometry.dispose();
      cursorMarker.material.dispose();
      cursorGuide.geometry.dispose();
      cursorGuide.material.dispose();
      placeCursorRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  const resetView = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;

    if (!camera || !controls) {
      return;
    }

    camera.position.set(185, 150, 225);
    controls.target.set(0, 0, 0);
    controls.update();
  };

  const snapCursorToSelectedPoint = () => {
    placeCursorRef.current?.(selectedPoint);
  };

  return (
    <main className="viewer-shell">
      <section className="scene-wrap" aria-label="3D 游戏路径场景">
        <canvas className="scene-canvas" ref={canvasRef} data-scene />
        <div className="topbar">
          <div>
            <h1>游戏路径绘制器</h1>
            <p>内置测试路径：{testPathPoints.length.toLocaleString('zh-CN')} 个连续坐标点</p>
          </div>
          <button className="reset-button" type="button" onClick={resetView} aria-label="重置 3D 视角">
            重置视角
          </button>
        </div>
        <aside className="info-panel" aria-live="polite">
          <span className="panel-kicker">路径采样点</span>
          <h2>#{selectedIndex + 1}</h2>
          <dl>
            <div>
              <dt>X</dt>
              <dd>{formatCoordinate(selectedPoint.x)}</dd>
            </div>
            <div>
              <dt>Y</dt>
              <dd>{formatCoordinate(selectedPoint.y)}</dd>
            </div>
            <div>
              <dt>Z</dt>
              <dd>{formatCoordinate(selectedPoint.z)}</dd>
            </div>
          </dl>
          <div className="panel-divider" />
          <span className="panel-kicker">3D 游标坐标</span>
          <dl>
            <div>
              <dt>X</dt>
              <dd>{formatCoordinate(cursorPoint.x)}</dd>
            </div>
            <div>
              <dt>Y</dt>
              <dd>{formatCoordinate(cursorPoint.y)}</dd>
            </div>
            <div>
              <dt>Z</dt>
              <dd>{formatCoordinate(cursorPoint.z)}</dd>
            </div>
          </dl>
          <button className="panel-action" type="button" onClick={snapCursorToSelectedPoint}>
            对齐到采样点
          </button>
        </aside>
        <div className="status-strip">拖拽旋转 · 滚轮缩放 · 点击路径点选中 · 拖动 X/Y/Z 手柄读取任意 3D 坐标</div>
      </section>
    </main>
  );
}

export default App;

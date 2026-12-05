import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Box, Camera, Grid, Layers, RotateCcw } from 'lucide-react'
import type { CuttingPlane, SliceMetrics } from '../types'
import { computePlaneSliceRaw, normalizeVec3 } from '../lib/geometry'

export interface Viewer3DHandle {
  captureSnapshot: () => string | null
  resetCamera: () => void
}

interface Viewer3DProps {
  geometry: THREE.BufferGeometry
  asPoints: boolean
  planes?: CuttingPlane[]
  linearScaleCmPerUnit?: number
  onSlicesComputed?: (slices: SliceMetrics[]) => void
}

type CameraPreset = 'front' | 'side' | 'back' | 'top'

const Viewer3D = forwardRef<Viewer3DHandle, Viewer3DProps>(function Viewer3D(
  { geometry, asPoints, planes = [], linearScaleCmPerUnit = 1, onSlicesComputed },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const overlayGroupRef = useRef<THREE.Group | null>(null)
  const meshRef = useRef<THREE.Mesh | THREE.Points | null>(null)
  const centerRef = useRef<THREE.Vector3>(new THREE.Vector3())
  const radiusRef = useRef<number>(40)

  const [wireframe, setWireframe] = useState(false)
  const [showPlanes, setShowPlanes] = useState(true)
  const [showGrid, setShowGrid] = useState(true)
  const [contextLost, setContextLost] = useState(false)

  // Compute exact mesh-plane cross-section contours whenever geometry or planes change
  const slices = useMemo<SliceMetrics[]>(() => {
    if (asPoints || planes.length === 0) return []
    const posAttr = geometry.attributes.position
    if (!posAttr) return []
    const pos = posAttr.array as Float32Array
    const idx = geometry.index ? (geometry.index.array as Uint32Array | Uint16Array) : null
    return planes.map((p, i) => computePlaneSliceRaw(pos, idx, p, linearScaleCmPerUnit, i))
  }, [geometry, asPoints, planes, linearScaleCmPerUnit])

  const onSlicesRef = useRef(onSlicesComputed)
  onSlicesRef.current = onSlicesComputed

  useEffect(() => {
    onSlicesRef.current?.(slices)
  }, [slices])

  const applyCameraPreset = (preset: CameraPreset) => {
    const cam = cameraRef.current
    const controls = controlsRef.current
    if (!cam || !controls) return
    const d = radiusRef.current * 2.15
    controls.target.set(0, 0, 0)
    if (preset === 'front') cam.position.set(0, 0, d)
    else if (preset === 'back') cam.position.set(0, 0, -d)
    else if (preset === 'side') cam.position.set(d, 0, 0)
    else if (preset === 'top') cam.position.set(0, d, 0.01)
    cam.lookAt(0, 0, 0)
    controls.update()
  }

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => {
      const renderer = rendererRef.current
      const scene = sceneRef.current
      const camera = cameraRef.current
      if (!renderer || !scene || !camera) return null
      renderer.render(scene, camera)
      return renderer.domElement.toDataURL('image/png')
    },
    resetCamera: () => applyCameraPreset('front'),
  }))

  // Core Three.js scene lifecycle
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    setContextLost(false)

    const width = Math.max(el.clientWidth, 300)
    const height = Math.max(el.clientHeight, 320)

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    el.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const handleContextLost = (e: Event) => {
      e.preventDefault()
      setContextLost(true)
    }
    const handleContextRestored = () => {
      setContextLost(false)
    }
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false)
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf1f5f9)
    sceneRef.current = scene

    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15)
    keyLight.position.set(1.5, 2.5, 3)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.55)
    rimLight.position.set(-2, -1, -2.5)
    scene.add(rimLight)

    geometry.computeBoundingBox()
    const box = geometry.boundingBox!
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const radius = Math.max(size.x, size.y, size.z, 1)
    centerRef.current = center
    radiusRef.current = radius

    const hasColor = !!geometry.attributes.color
    const mainMaterial = asPoints
      ? new THREE.PointsMaterial({ size: radius / 220, vertexColors: hasColor, color: hasColor ? 0xffffff : 0x0f766e })
      : new THREE.MeshStandardMaterial({
          color: hasColor ? 0xffffff : 0xdcb49a,
          roughness: 0.58,
          metalness: 0.04,
          vertexColors: hasColor,
          side: THREE.DoubleSide,
          wireframe,
        })

    const meshObj = asPoints
      ? new THREE.Points(geometry, mainMaterial)
      : new THREE.Mesh(geometry, mainMaterial)
    meshObj.position.copy(center).negate()
    scene.add(meshObj)
    meshRef.current = meshObj

    // Reference grid below mesh
    const grid = new THREE.GridHelper(radius * 2.2, 16, 0x94a3b8, 0xcbd5e1)
    grid.position.y = -size.y / 2
    grid.visible = showGrid
    grid.name = 'reference-grid'
    scene.add(grid)

    const overlayGroup = new THREE.Group()
    overlayGroup.position.copy(center).negate()
    scene.add(overlayGroup)
    overlayGroupRef.current = overlayGroup

    const camera = new THREE.PerspectiveCamera(42, width / height, Math.max(radius / 200, 0.01), radius * 100)
    camera.position.set(0, 0, radius * 2.15)
    cameraRef.current = camera

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controlsRef.current = controls

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 100)
        const h = Math.max(Math.floor(entry.contentRect.height), 100)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
    })
    resizeObserver.observe(el)

    let animId = 0
    const animate = () => {
      animId = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored)
      controls.dispose()
      mainMaterial.dispose()
      grid.geometry.dispose()
      if (Array.isArray(grid.material)) grid.material.forEach((m) => m.dispose())
      else grid.material.dispose()
      disposeGroup(overlayGroup)
      renderer.dispose()
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement)
      }
      rendererRef.current = null
      sceneRef.current = null
      cameraRef.current = null
      controlsRef.current = null
      overlayGroupRef.current = null
      meshRef.current = null
    }
  }, [geometry, asPoints])

  // Sync wireframe toggle without rebuilding the scene
  useEffect(() => {
    const obj = meshRef.current
    if (obj && obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      obj.material.wireframe = wireframe
    }
  }, [wireframe])

  // Sync grid visibility
  useEffect(() => {
    const grid = sceneRef.current?.getObjectByName('reference-grid')
    if (grid) grid.visible = showGrid
  }, [showGrid])

  // Sync cutting plane discs + real-time cross-section contour rings
  useEffect(() => {
    const group = overlayGroupRef.current
    if (!group) return
    disposeGroup(group)
    group.visible = showPlanes

    if (!showPlanes || planes.length === 0) return

    const radius = radiusRef.current
    const planeColors = [0x0ea5e9, 0x10b981]
    const ringColors = [0x0369a1, 0x047857]

    planes.forEach((plane, idx) => {
      const n = normalizeVec3(plane.normal)
      const normalVec = new THREE.Vector3(n[0], n[1], n[2])
      const planeSize = radius * 0.72

      // Translucent clinical cutting plane quad
      const pGeo = new THREE.PlaneGeometry(planeSize, planeSize)
      const pMat = new THREE.MeshBasicMaterial({
        color: planeColors[idx % planeColors.length],
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const pMesh = new THREE.Mesh(pGeo, pMat)
      pMesh.position.set(plane.centroid[0], plane.centroid[1], plane.centroid[2])
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalVec)
      pMesh.quaternion.copy(quat)
      group.add(pMesh)

      // Subtle border frame on plane
      const borderGeo = new THREE.EdgesGeometry(pGeo)
      const borderMat = new THREE.LineBasicMaterial({
        color: planeColors[idx % planeColors.length],
        transparent: true,
        opacity: 0.8,
      })
      const border = new THREE.LineSegments(borderGeo, borderMat)
      border.position.copy(pMesh.position)
      border.quaternion.copy(quat)
      group.add(border)

      // Real-time exact cross-section ring intersecting the leg mesh
      const slice = slices[idx]
      if (slice && slice.segmentPositions.length > 0) {
        const lineGeo = new THREE.BufferGeometry()
        lineGeo.setAttribute('position', new THREE.BufferAttribute(slice.segmentPositions, 3))
        const lineMat = new THREE.LineBasicMaterial({
          color: ringColors[idx % ringColors.length],
          linewidth: 2,
        })
        const ring = new THREE.LineSegments(lineGeo, lineMat)
        group.add(ring)
      }
    })
  }, [planes, slices, showPlanes])

  return (
    <div className="viewer-wrapper">
      <div className="viewer-toolbar">
        <div className="viewer-btn-group">
          <button type="button" className="viewer-btn" onClick={() => applyCameraPreset('front')}>
            ด้านหน้า
          </button>
          <button type="button" className="viewer-btn" onClick={() => applyCameraPreset('side')}>
            ด้านข้าง
          </button>
          <button type="button" className="viewer-btn" onClick={() => applyCameraPreset('back')}>
            ด้านหลัง
          </button>
          <button type="button" className="viewer-btn" onClick={() => applyCameraPreset('top')}>
            ด้านบน
          </button>
          <button type="button" className="viewer-btn" onClick={() => applyCameraPreset('front')} title="รีเซ็ตมุมกล้อง">
            <RotateCcw size={14} />
          </button>
        </div>
        <div className="viewer-btn-group">
          {!asPoints && (
            <button
              type="button"
              className={`viewer-btn ${wireframe ? 'active' : ''}`}
              onClick={() => setWireframe((v) => !v)}
              title="สลับโหมด Wireframe"
            >
              <Box size={14} />
              <span>Wireframe</span>
            </button>
          )}
          <button
            type="button"
            className={`viewer-btn ${showPlanes ? 'active' : ''}`}
            onClick={() => setShowPlanes((v) => !v)}
            title="แสดง/ซ่อนระนาบตัด"
          >
            <Layers size={14} />
            <span>ระนาบตัด</span>
          </button>
          <button
            type="button"
            className={`viewer-btn ${showGrid ? 'active' : ''}`}
            onClick={() => setShowGrid((v) => !v)}
            title="แสดง/ซ่อนตารางอ้างอิง"
          >
            <Grid size={14} />
          </button>
        </div>
      </div>

      <div ref={containerRef} className="viewer-canvas-box">
        {contextLost && (
          <div className="viewer-overlay-msg">
            <Camera size={20} />
            <span>WebGL Context ขาดการเชื่อมต่อชั่วคราว กำลังกู้คืนหน้าจอ 3 มิติ…</span>
          </div>
        )}
      </div>
      <div className="viewer-hint">
        ลากเมาส์เพื่อหมุนโมเดล • สกรอลล์เพื่อซูม • คลิกขวาค้างเพื่อเลื่อนตำแหน่ง
      </div>
    </div>
  )
})

function disposeGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0]
    group.remove(child)
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose()
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose())
      else child.material.dispose()
    }
  }
}

export default Viewer3D

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Float, OrbitControls, Sparkles } from '@react-three/drei'
import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'

const TRACK_POINTS = [
  [-25, 1.2, 13], [-29, 1.5, 2], [-25, 1.3, -13], [-12, 1.3, -18],
  [1, 1.5, -17], [10, 2.2, -10], [23, 2.8, -13], [29, 1.3, -3],
  [26, 1.2, 12], [13, 1.3, 18], [-3, 1.4, 19], [-14, 2.8, 13],
] as const

const STAR_COUNT = 24
type CameraMode = 'map' | 'chase'
type QualityLevel = 'low' | 'medium' | 'high'

type GameState = {
  running: boolean
  speed: number
  lap: number
  resetKey: number
  cameraMode: CameraMode
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D scene failed to render', error, info)
  }

  render() {
    if (this.state.error) {
      return <div className="scene-error">3D scene unavailable: {this.state.error.message}</div>
    }
    return this.props.children
  }
}

function seeded(index: number, salt: number) {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return value - Math.floor(value)
}

function DreamTree({ position, scale = 1, color = '#9ccfbd' }: {
  position: [number, number, number]
  scale?: number
  color?: string
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position-y={.65}>
        <cylinderGeometry args={[.2, .32, 1.3, 7]} />
        <meshStandardMaterial color="#9a715d" />
      </mesh>
      <mesh position-y={1.65}>
        <dodecahedronGeometry args={[.95, 1]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[.25, 2.25, 0]}>
        <dodecahedronGeometry args={[.65, 1]} />
        <meshStandardMaterial color="#c8e5d0" flatShading />
      </mesh>
    </group>
  )
}

type TreeInstance = {
  position: [number, number, number]
  scale: number
  color: string
}

function InstancedForest({ trees }: { trees: TreeInstance[] }) {
  const trunks = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)
  const tops = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const quaternion = new THREE.Quaternion()

    trees.forEach((tree, index) => {
      const [x, y, z] = tree.position
      position.set(x, y + .65 * tree.scale, z)
      scale.set(.2 * tree.scale, .65 * tree.scale, .2 * tree.scale)
      matrix.compose(position, quaternion, scale)
      trunks.current?.setMatrixAt(index, matrix)

      position.set(x, y + 1.65 * tree.scale, z)
      scale.setScalar(.95 * tree.scale)
      matrix.compose(position, quaternion, scale)
      crowns.current?.setMatrixAt(index, matrix)
      crowns.current?.setColorAt(index, new THREE.Color(tree.color))

      position.set(x + .25 * tree.scale, y + 2.25 * tree.scale, z)
      scale.setScalar(.65 * tree.scale)
      matrix.compose(position, quaternion, scale)
      tops.current?.setMatrixAt(index, matrix)
    })

    for (const mesh of [trunks.current, crowns.current, tops.current]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [trees])

  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[1, 1.6, 2, 7]} />
        <meshStandardMaterial color="#9a715d" />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, trees.length]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={tops} args={[undefined, undefined, trees.length]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#c8e5d0" flatShading />
      </instancedMesh>
    </>
  )
}

function Mushroom({ position, color = '#ef8ca5', scale = 1 }: {
  position: [number, number, number]
  color?: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position-y={.45}>
        <cylinderGeometry args={[.22, .32, .9, 8]} />
        <meshStandardMaterial color="#fff0d0" />
      </mesh>
      <mesh position-y={1.05}>
        <sphereGeometry args={[.65, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {[-.25, .08, .3].map((x, i) => (
        <mesh key={x} position={[x, 1.28 + (i % 2) * .08, .25]}>
          <sphereGeometry args={[.08, 8, 6]} />
          <meshBasicMaterial color="#fff9ea" />
        </mesh>
      ))}
    </group>
  )
}

function Crystal({ position, color = '#b592e8', scale = 1 }: {
  position: [number, number, number]
  color?: string
  scale?: number
}) {
  return (
    <Float speed={1.2} floatIntensity={.18}>
      <mesh position={position} scale={scale}>
        <octahedronGeometry args={[.7, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={.45}
          roughness={.25}
        />
      </mesh>
    </Float>
  )
}

function Castle() {
  const towers = [[-4, -2.5], [4, -2.5], [-4, 2.5], [4, 2.5]] as const
  return (
    <group position={[0, .35, 1]}>
      <mesh position-y={2.2} castShadow>
        <boxGeometry args={[7.2, 4.4, 5]} />
        <meshStandardMaterial color="#f6d5e7" />
      </mesh>
      <mesh position={[0, 4.7, 0]} castShadow>
        <boxGeometry args={[4.2, 3, 3.2]} />
        <meshStandardMaterial color="#e9c9ec" />
      </mesh>
      {towers.map(([x, z], index) => (
        <group key={index} position={[x, 0, z]}>
          <mesh position-y={3} castShadow>
            <cylinderGeometry args={[1.35, 1.55, 6, 10]} />
            <meshStandardMaterial color={index % 2 ? '#f4c9df' : '#e6d0f1'} />
          </mesh>
          <mesh position-y={6.5} castShadow>
            <coneGeometry args={[1.9, 3.2, 10]} />
            <meshStandardMaterial color={index % 2 ? '#a58ed5' : '#79b9ca'} />
          </mesh>
          <mesh position={[0, 8.35, 0]}>
            <cylinderGeometry args={[.06, .06, 1.2, 6]} />
            <meshStandardMaterial color="#d7a14d" />
          </mesh>
          <mesh position={[.35, 8.55, 0]}>
            <planeGeometry args={[.75, .45]} />
            <meshBasicMaterial color="#f59aaa" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.3, 2.56]}>
        <boxGeometry args={[1.45, 2.6, .12]} />
        <meshStandardMaterial color="#7b5d7c" />
      </mesh>
      {[-2, 0, 2].map(x => (
        <mesh key={x} position={[x, 3.1, 2.57]}>
          <circleGeometry args={[.42, 12]} />
          <meshStandardMaterial color="#8ccee1" emissive="#8ccee1" emissiveIntensity={.2} />
        </mesh>
      ))}
    </group>
  )
}

function Windmill() {
  const blades = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (blades.current) blades.current.rotation.z -= delta * .65
  })
  return (
    <group position={[-18, .35, -6]} rotation-y={.22}>
      <mesh position-y={2.3} castShadow>
        <cylinderGeometry args={[1.4, 2, 4.6, 8]} />
        <meshStandardMaterial color="#fff0d5" />
      </mesh>
      <mesh position-y={5} castShadow>
        <coneGeometry args={[2.2, 2.5, 8]} />
        <meshStandardMaterial color="#d892a8" />
      </mesh>
      <group ref={blades} position={[0, 4.3, 1.75]}>
        {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map(angle => (
          <group key={angle} rotation-z={angle}>
            <mesh position-y={2}>
              <boxGeometry args={[.38, 3.7, .12]} />
              <meshStandardMaterial color="#9a725d" />
            </mesh>
            <mesh position={[0, 2.35, .08]}>
              <boxGeometry args={[1.05, 1.8, .08]} />
              <meshStandardMaterial color="#f5d7a4" />
            </mesh>
          </group>
        ))}
        <mesh>
          <sphereGeometry args={[.48, 12, 8]} />
          <meshStandardMaterial color="#c47d78" />
        </mesh>
      </group>
    </group>
  )
}

function GiantFlower({ position, color, scale = 1 }: {
  position: [number, number, number]
  color: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position-y={2.5} castShadow>
        <cylinderGeometry args={[.18, .28, 5, 8]} />
        <meshStandardMaterial color="#64a873" />
      </mesh>
      <mesh position={[-.65, 2.1, 0]} rotation-z={-.65}>
        <sphereGeometry args={[.8, 10, 6]} />
        <meshStandardMaterial color="#78bd80" flatShading />
      </mesh>
      <group position-y={5.2} rotation-x={-.15}>
        {Array.from({ length: 8 }, (_, i) => {
          const angle = i / 8 * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(angle) * 1.3, Math.sin(angle) * 1.3, 0]} rotation-z={angle}>
              <sphereGeometry args={[.78, 12, 8]} />
              <meshStandardMaterial color={color} />
            </mesh>
          )
        })}
        <mesh position-z={.35}>
          <sphereGeometry args={[.85, 14, 10]} />
          <meshStandardMaterial color="#ffd968" emissive="#ffd968" emissiveIntensity={.15} />
        </mesh>
      </group>
    </group>
  )
}

function Unicorn({ position, rotation = 0, color = '#fff7fa' }: {
  position: [number, number, number]
  rotation?: number
  color?: string
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position-y={1.4} scale={[1.5, .85, .75]} castShadow>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[1.35, 2.05, 0]} rotation-z={-.4} castShadow>
        <cylinderGeometry args={[.38, .5, 1.5, 9]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[1.72, 2.72, 0]} scale={[.7, .55, .55]} castShadow>
        <sphereGeometry args={[.75, 14, 9]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[1.95, 3.45, 0]} rotation-z={-.22}>
        <coneGeometry args={[.16, 1.15, 8]} />
        <meshStandardMaterial color="#e8bd58" emissive="#e8bd58" emissiveIntensity={.3} />
      </mesh>
      {[-.75, .65].flatMap(x => [-.38, .38].map(z => (
        <mesh key={`${x}-${z}`} position={[x, .45, z]}>
          <cylinderGeometry args={[.15, .19, 1.6, 7]} />
          <meshStandardMaterial color="#e7d8e8" />
        </mesh>
      )))}
      {['#ef91b6', '#a68cdb', '#80c8d2'].map((maneColor, index) => (
        <mesh key={maneColor} position={[.95 - index * .22, 2.5 - index * .15, -.42]} scale={.42}>
          <dodecahedronGeometry args={[.75, 0]} />
          <meshStandardMaterial color={maneColor} />
        </mesh>
      ))}
      <mesh position={[-1.55, 1.6, 0]} rotation-z={.8} scale={[1.2, .5, .5]}>
        <sphereGeometry args={[.85, 12, 8]} />
        <meshStandardMaterial color="#a68cdb" />
      </mesh>
      <mesh position={[2.2, 2.86, .5]}>
        <sphereGeometry args={[.08, 8, 6]} />
        <meshBasicMaterial color="#3f3a52" />
      </mesh>
    </group>
  )
}

function FloatingIslands() {
  return (
    <>
      {[[-22, 13, -22], [22, 16, -21], [30, 11, 8]].map((position, index) => (
        <Float key={index} speed={.5 + index * .15} floatIntensity={.8}>
          <group position={position as [number, number, number]}>
            <mesh castShadow>
              <coneGeometry args={[3.5, 5.5, 7]} />
              <meshStandardMaterial color="#c8b0d3" flatShading />
            </mesh>
            <mesh position-y={2.6}>
              <cylinderGeometry args={[3.5, 3.2, .5, 7]} />
              <meshStandardMaterial color="#a8d5bb" />
            </mesh>
            <DreamTree position={[0, 2.8, 0]} scale={.8} color="#d1b8dc" />
          </group>
        </Float>
      ))}
    </>
  )
}

function Rainbow() {
  const colors = ['#f49bb2', '#f5cb73', '#9ed7ad', '#82cbdc', '#b39bdd']
  return (
    <group position={[0, 0, -27]} rotation-y={Math.PI}>
      {colors.map((color, index) => {
        const radius = 13 - index * .85
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, i) => {
          const angle = Math.PI * (i / 35)
          return new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
        }))
        return (
          <mesh key={color} geometry={new THREE.TubeGeometry(curve, 48, .46, 8, false)}>
            <meshStandardMaterial color={color} />
          </mesh>
        )
      })}
    </group>
  )
}

function Terrain() {
  const trees = useMemo(() => Array.from({ length: 105 }, (_, index) => {
    let x = seeded(index, 1) * 62 - 31
    let z = seeded(index, 2) * 44 - 22
    if (Math.abs(x) < 12 && Math.abs(z) < 10) x += x < 0 ? -12 : 12
    return {
      position: [x, .5, z] as [number, number, number],
      scale: .42 + seeded(index, 3) * .55,
      color: ['#9fcfb8', '#c4d9ad', '#c7b6dc'][index % 3],
    }
  }), [])

  return (
    <group>
      <mesh position-y={-1} receiveShadow castShadow>
        <boxGeometry args={[68, 2.4, 50]} />
        <meshStandardMaterial color="#bfabc9" />
      </mesh>
      <mesh position-y={.22} receiveShadow>
        <boxGeometry args={[67.3, .14, 49.3]} />
        <meshStandardMaterial color="#e8efcf" />
      </mesh>
      <mesh position={[21, .35, 13]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[5.3, 28]} />
        <meshStandardMaterial color="#9bd8e2" roughness={.18} metalness={.08} />
      </mesh>
      <mesh position={[-23, .35, -7]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[3.5, 24]} />
        <meshStandardMaterial color="#b4dce6" />
      </mesh>

      <InstancedForest trees={trees} />
      {Array.from({ length: 18 }, (_, index) => (
        <Mushroom
          key={index}
          position={[seeded(index, 5) * 48 - 24, .35, seeded(index, 6) * 30 - 15]}
          color={index % 2 ? '#d99bcf' : '#f08fa8'}
          scale={.55 + seeded(index, 7) * .55}
        />
      ))}
      {Array.from({ length: 14 }, (_, index) => (
        <Crystal
          key={index}
          position={[seeded(index, 8) * 54 - 27, .8, seeded(index, 9) * 36 - 18]}
          color={index % 2 ? '#a98be2' : '#79d6df'}
          scale={.6 + seeded(index, 4) * .6}
        />
      ))}

      <Castle />
      <Windmill />
      <GiantFlower position={[17, .2, -5]} color="#f29abc" scale={1.1} />
      <GiantFlower position={[20, .2, 3]} color="#a795e1" scale={.85} />
      <GiantFlower position={[-9, .2, 10]} color="#84cbd1" scale={.75} />
      <Unicorn position={[16, .3, 8]} rotation={-1.2} />
      <Unicorn position={[-12, .3, -9]} rotation={.5} color="#fff2e2" />
      <Rainbow />
      <FloatingIslands />
    </group>
  )
}

function Road({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const samples = 240
  const { geometry, edgeGeometry, markers } = useMemo(() => {
    const vertices: number[] = []
    const indices: number[] = []
    const leftPoints: THREE.Vector3[] = []
    const rightPoints: THREE.Vector3[] = []
    const width = 2.05
    for (let i = 0; i <= samples; i++) {
      const t = i / samples
      const point = curve.getPointAt(t)
      const tangent = curve.getTangentAt(t).normalize()
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize()
      const left = point.clone().add(side.clone().multiplyScalar(width))
      const right = point.clone().add(side.clone().multiplyScalar(-width))
      vertices.push(left.x, left.y, left.z, right.x, right.y, right.z)
      leftPoints.push(left.clone().add(new THREE.Vector3(0, .08, 0)))
      rightPoints.push(right.clone().add(new THREE.Vector3(0, .08, 0)))
      if (i < samples) {
        const a = i * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    const road = new THREE.BufferGeometry()
    road.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    road.setIndex(indices)
    road.computeVertexNormals()
    const edges = [
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPoints, true), samples, .1, 6, true),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPoints, true), samples, .1, 6, true),
    ]
    const roadMarkers = Array.from({ length: 48 }, (_, index) => {
      const t = index / 48
      const point = curve.getPointAt(t)
      const tangent = curve.getTangentAt(t)
      return { point, angle: Math.atan2(tangent.x, tangent.z) }
    })
    return { geometry: road, edgeGeometry: edges, markers: roadMarkers }
  }, [curve])

  return (
    <group>
      <mesh geometry={geometry} receiveShadow castShadow>
        <meshStandardMaterial color="#8c7da8" roughness={.82} side={THREE.DoubleSide} />
      </mesh>
      {edgeGeometry.map((geometry, index) => (
        <mesh key={index} geometry={geometry}>
          <meshStandardMaterial color="#f5d6ed" emissive="#dfabd8" emissiveIntensity={.18} />
        </mesh>
      ))}
      {markers.map(({ point, angle }, index) => (
        <mesh key={index} position={[point.x, point.y + .05, point.z]} rotation={[-Math.PI / 2, 0, -angle]}>
          <planeGeometry args={[.16, 1.2]} />
          <meshBasicMaterial color="#fff0ae" />
        </mesh>
      ))}
    </group>
  )
}

function StarTrail({ curve, cartPosition, collected, onCollect }: {
  curve: THREE.CatmullRomCurve3
  cartPosition: React.MutableRefObject<THREE.Vector3>
  collected: Set<number>
  onCollect: (index: number) => void
}) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const stars = useMemo(() => Array.from({ length: STAR_COUNT }, (_, index) => ({
    index,
    point: curve.getPointAt((index + .5) / STAR_COUNT).add(new THREE.Vector3(0, 2.1, 0)),
  })), [curve])

  useFrame(({ clock }, delta) => {
    refs.current.forEach((star, index) => {
      if (!star || collected.has(index)) return
      star.rotation.y += delta * 1.8
      star.position.y = stars[index].point.y + Math.sin(clock.elapsedTime * 2.2 + index) * .22
      if (star.position.distanceTo(cartPosition.current) < 2.25) onCollect(index)
    })
  })

  return (
    <>
      {stars.map(({ index, point }) => !collected.has(index) && (
        <Float key={index} speed={1.8} floatIntensity={.25}>
          <group ref={node => { refs.current[index] = node }} position={point}>
            <mesh>
              <octahedronGeometry args={[.55, 0]} />
              <meshBasicMaterial color="#fff2a1" toneMapped={false} />
            </mesh>
          </group>
        </Float>
      ))}
    </>
  )
}

function PumpkinCarriage({ curve, game, onLap, cartPosition }: {
  curve: THREE.CatmullRomCurve3
  game: GameState
  onLap: () => void
  cartPosition: React.MutableRefObject<THREE.Vector3>
}) {
  const carriage = useRef<THREE.Group>(null)
  const progress = useRef(0)
  const previous = useRef(0)
  const position = useMemo(() => new THREE.Vector3(), [])
  const tangent = useMemo(() => new THREE.Vector3(), [])
  const desiredCamera = useMemo(() => new THREE.Vector3(), [])
  const cameraTarget = useMemo(() => new THREE.Vector3(), [])
  const { camera } = useThree()

  useEffect(() => {
    progress.current = 0
    previous.current = 0
  }, [game.resetKey])

  useFrame((_, delta) => {
    if (!carriage.current) return
    if (game.running) progress.current = (progress.current + delta * game.speed * .00135) % 1
    if (progress.current < previous.current) onLap()
    previous.current = progress.current

    curve.getPointAt(progress.current, position)
    curve.getTangentAt(progress.current, tangent).normalize()
    position.y += 1.15
    carriage.current.position.copy(position)
    carriage.current.rotation.y = Math.atan2(tangent.x, tangent.z)
    cartPosition.current.copy(position)

    if (game.cameraMode === 'chase') {
      desiredCamera.copy(tangent).multiplyScalar(-10).add(position)
      desiredCamera.y += 4.65
      camera.position.lerp(desiredCamera, 1 - Math.pow(.001, delta))
      cameraTarget.copy(tangent).multiplyScalar(5).add(position)
      camera.lookAt(cameraTarget)
    }
  })

  return (
    <group ref={carriage} scale={.9}>
      <mesh position-y={1.1} scale={[1.25, 1, 1.4]} castShadow>
        <sphereGeometry args={[1.25, 14, 10]} />
        <meshStandardMaterial color="#ef8a42" roughness={.65} />
      </mesh>
      {[-.7, 0, .7].map(x => (
        <mesh key={x} position={[x, 1.1, 0]} scale={[.18, 1.02, 1.42]} castShadow>
          <sphereGeometry args={[1.22, 12, 9]} />
          <meshStandardMaterial color="#f39b4e" roughness={.7} />
        </mesh>
      ))}
      <mesh position-y={2.6}>
        <cylinderGeometry args={[.12, .18, .8, 8]} />
        <meshStandardMaterial color="#669064" />
      </mesh>
      <mesh position={[0, 1.15, 1.28]}>
        <circleGeometry args={[.48, 12]} />
        <meshStandardMaterial color="#74bcd1" emissive="#74bcd1" emissiveIntensity={.25} />
      </mesh>
      <group>
        {[-1.35, 1.35].flatMap(x => [-.85, .85].map(z => (
          <group key={`${x}-${z}`} position={[x, .25, z]} rotation-z={Math.PI / 2}>
            <mesh>
              <torusGeometry args={[.55, .1, 8, 16]} />
              <meshStandardMaterial color="#e2ba64" metalness={.25} />
            </mesh>
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[.08, .08, 1.05, 8]} />
              <meshStandardMaterial color="#d8a94e" />
            </mesh>
          </group>
        )))}
      </group>
      <mesh position={[0, 2.2, -.85]} castShadow>
        <boxGeometry args={[1.7, .2, .2]} />
        <meshStandardMaterial color="#d9ae5c" metalness={.2} />
      </mesh>
      <pointLight position={[0, 1.5, 1.5]} color="#ffd979" intensity={2} distance={5} />
    </group>
  )
}

function CameraRig({ mode }: { mode: CameraMode }) {
  const { camera } = useThree()
  const controls = useRef<any>(null)
  useEffect(() => {
    if (mode === 'map') {
      camera.position.set(0, 49, 47)
      camera.lookAt(0, 0, 0)
      controls.current?.target.set(0, 0, 0)
      controls.current?.update()
    }
  }, [camera, mode])
  return mode === 'map' ? (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, 1, 0]}
      minDistance={30}
      maxDistance={82}
      minPolarAngle={.35}
      maxPolarAngle={1.35}
      enablePan={false}
    />
  ) : null
}

const QUALITY_SETTINGS: Record<QualityLevel, {
  dpr: [number, number]
  sparkles: number
  shadows: boolean
}> = {
  low: { dpr: [0.75, 1], sparkles: 28, shadows: false },
  medium: { dpr: [1, 1.15], sparkles: 60, shadows: true },
  high: { dpr: [1, 1.35], sparkles: 100, shadows: true },
}

function detectInitialQuality(): QualityLevel {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4
  const cores = navigator.hardwareConcurrency ?? 4
  const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760
  if (mobile || memory <= 4 || cores <= 4) return 'low'
  if (memory >= 8 && cores >= 8) return 'high'
  return 'medium'
}

function PerformanceGuard({ quality, onDowngrade }: {
  quality: QualityLevel
  onDowngrade: () => void
}) {
  const elapsed = useRef(0)
  const frames = useRef(0)
  const warmup = useRef(0)
  const downgradedAtLevel = useRef<QualityLevel | null>(null)

  useEffect(() => {
    elapsed.current = 0
    frames.current = 0
    warmup.current = 0
    downgradedAtLevel.current = null
  }, [quality])

  useFrame((_, delta) => {
    if (document.hidden || quality === 'low') return
    warmup.current += delta
    if (warmup.current < 3) return
    elapsed.current += delta
    frames.current += 1
    if (elapsed.current < 4) return

    const fps = frames.current / elapsed.current
    elapsed.current = 0
    frames.current = 0
    if (fps < 42 && downgradedAtLevel.current !== quality) {
      downgradedAtLevel.current = quality
      onDowngrade()
    }
  })

  return null
}

function Scene({ game, quality, collected, onCollect, onLap, onDowngrade }: {
  game: GameState
  quality: QualityLevel
  collected: Set<number>
  onCollect: (index: number) => void
  onLap: () => void
  onDowngrade: () => void
}) {
  const settings = QUALITY_SETTINGS[quality]
  const cartPosition = useRef(new THREE.Vector3(999, 999, 999))
  const curve = useMemo(() => new THREE.CatmullRomCurve3(
    TRACK_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
    'catmullrom',
    .28,
  ), [])
  return (
    <>
      <color attach="background" args={['#b9dff1']} />
      <fog attach="fog" args={['#c4def1', 76, 130]} />
      <hemisphereLight intensity={2.3} color="#fff5e2" groundColor="#8d83a2" />
      <directionalLight
        position={[-18, 35, 20]}
        intensity={2.8}
        castShadow={settings.shadows}
        shadow-mapSize={quality === 'high' ? [1024, 1024] : [512, 512]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
      />
      <Terrain />
      <Road curve={curve} />
      <StarTrail curve={curve} cartPosition={cartPosition} collected={collected} onCollect={onCollect} />
      <PumpkinCarriage curve={curve} game={game} onLap={onLap} cartPosition={cartPosition} />
      <Sparkles count={settings.sparkles} scale={[66, 22, 48]} size={2.4} speed={.22} color="#fff2b0" />
      <CameraRig mode={game.cameraMode} />
      <PerformanceGuard quality={quality} onDowngrade={onDowngrade} />
    </>
  )
}

function App() {
  const [quality, setQuality] = useState<QualityLevel>(detectInitialQuality)
  const [pageVisible, setPageVisible] = useState(() => !document.hidden)
  const [game, setGame] = useState<GameState>({
    running: false,
    speed: 68,
    lap: 0,
    resetKey: 0,
    cameraMode: 'map',
  })
  const [collected, setCollected] = useState<Set<number>>(() => new Set())
  const renderGame = useMemo(
    () => ({ ...game, running: game.running && pageVisible }),
    [game, pageVisible],
  )
  const addLap = useCallback(() => setGame(current => ({ ...current, lap: current.lap + 1 })), [])
  const downgradeQuality = useCallback(() => {
    setQuality(current => current === 'high' ? 'medium' : 'low')
  }, [])
  const collectStar = useCallback((index: number) => {
    setCollected(current => {
      if (current.has(index)) return current
      const next = new Set(current)
      next.add(index)
      return next
    })
  }, [])
  const restart = () => {
    setCollected(new Set())
    setGame(current => ({
      ...current,
      lap: 0,
      running: false,
      resetKey: current.resetKey + 1,
      cameraMode: 'map',
    }))
  }

  useEffect(() => {
    const handleVisibility = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  const settings = QUALITY_SETTINGS[quality]

  return (
    <main>
      <SceneErrorBoundary>
        <Canvas
          shadows={settings.shadows}
          dpr={settings.dpr}
          frameloop={pageVisible ? 'always' : 'demand'}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ position: [0, 49, 47], fov: 39 }}
        >
          <Scene
            game={renderGame}
            quality={quality}
            collected={collected}
            onCollect={collectStar}
            onLap={addLap}
            onDowngrade={downgradeQuality}
          />
        </Canvas>
      </SceneErrorBoundary>

      <section className="score-card" aria-label="Collected stars">
        <span className="score-star">★</span>
        <div><strong>{collected.size}</strong><small>of {STAR_COUNT}</small></div>
      </section>

      <section className="ride-progress">
        <span>Enchanted gate</span>
        <div className="progress-track"><i style={{ width: `${collected.size / STAR_COUNT * 100}%` }} /></div>
        <b>Lap {game.lap + 1}</b>
      </section>

      <section className="toolbar" aria-label="Ride controls">
        <button onClick={() => setGame(current => ({
          ...current,
          cameraMode: current.cameraMode === 'map' ? 'chase' : 'map',
        }))}>
          <span className="icon">{game.cameraMode === 'map' ? '◉' : '⌂'}</span>
          {game.cameraMode === 'map' ? 'Chase' : 'Map'}
        </button>
        <button onClick={() => setGame(current => ({ ...current, running: !current.running }))}>
          <span className="icon">{game.running ? 'Ⅱ' : '▶'}</span>
          {game.running ? 'Pause' : 'Start'}
        </button>
        <button onClick={restart}>
          <span className="icon">↻</span>
          Restart
        </button>
      </section>

      <label className="pace-control">
        Carriage speed <b>{game.speed} · {quality}</b>
        <input
          type="range"
          min="30"
          max="120"
          value={game.speed}
          onChange={event => setGame(current => ({ ...current, speed: Number(event.target.value) }))}
        />
      </label>

      <div className="map-label">
        <span>Starlight Kingdom</span>
        <small>Pumpkin carriage adventure</small>
      </div>
      {collected.size === STAR_COUNT && (
        <div className="victory">All stars found! The castle is awake.</div>
      )}
    </main>
  )
}

export default App

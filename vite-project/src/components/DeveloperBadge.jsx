
import { Suspense, useEffect, useMemo, useRef } from 'react'

import { Canvas, useFrame } from '@react-three/fiber'

import {
  Float,
  RoundedBox,
  Text,
  useTexture,
} from '@react-three/drei'

import * as THREE from 'three'

const qrSize = 21
const finderOrigins = [
  [0, 0],
  [qrSize - 7, 0],
  [0, qrSize - 7],
]

function createQrTexture() {
  const moduleScale = 8
  const canvas = document.createElement('canvas')
  canvas.width = qrSize * moduleScale
  canvas.height = qrSize * moduleScale

  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not create the QR texture canvas')

  context.fillStyle = '#E5E7D2'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#111310'

  for (let row = 0; row < qrSize; row += 1) {
    for (let column = 0; column < qrSize; column += 1) {
      let reserved = false
      let dark = false

      for (const [left, top] of finderOrigins) {
        const inFinderArea =
          column >= left - 1 &&
          column <= left + 7 &&
          row >= top - 1 &&
          row <= top + 7

        if (!inFinderArea) continue

        reserved = true
        const x = column - left
        const y = row - top
        const inFinder = x >= 0 && x < 7 && y >= 0 && y < 7

        dark =
          inFinder &&
          (x === 0 ||
            x === 6 ||
            y === 0 ||
            y === 6 ||
            (x >= 2 && x <= 4 && y >= 2 && y <= 4))
        break
      }

      if (!reserved) {
        dark =
          row === 6 || column === 6
            ? (row + column) % 2 === 0
            : (row * row + column * 7 + row * column * 3) % 11 < 5
      }

      if (dark) {
        context.fillRect(
          column * moduleScale,
          row * moduleScale,
          moduleScale,
          moduleScale,
        )
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  return texture
}

function HangingBadge() {
  const badgeGroup = useRef(null)
  const portrait = useTexture('/profile.png')
  const qrTexture = useMemo(() => createQrTexture(), [])

  useEffect(() => {
    portrait.colorSpace = THREE.SRGBColorSpace
    portrait.repeat.set(0.6, 0.6)
    portrait.offset.set(0.2, 0.2)
    portrait.needsUpdate = true
  }, [portrait])

  const spring = useRef({
    x: 0,
    y: 0,
    velocityX: 0,
    velocityY: 0,
  })

  const { pointer } = useMemo(
    () => ({
      pointer: new THREE.Vector2(),
    }),
    [],
  )

  const strapCurves = useMemo(
    () =>
      [-1, 1].map(
        (side) =>
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.9, -0.12),
            new THREE.Vector3(side * 0.38, 2.00, -0.12),
            new THREE.Vector3(side * 0.72, 2.45, -0.12),
          ]),
      ),
    [],
  )

  useFrame((state, delta) => {
    if (!badgeGroup.current) return

    pointer.set(
      state.pointer.x,
      state.pointer.y,
    )

    const targetRotationX = -pointer.y * 0.2
    const targetRotationY = pointer.x * 0.3

    const stiffness = 48
    const damping = 11

    spring.current.velocityX +=
      (targetRotationX - spring.current.x) *
      stiffness *
      delta

    spring.current.velocityY +=
      (targetRotationY - spring.current.y) *
      stiffness *
      delta

    spring.current.velocityX *= Math.exp(-damping * delta)
    spring.current.velocityY *= Math.exp(-damping * delta)

    spring.current.x += spring.current.velocityX * delta
    spring.current.y += spring.current.velocityY * delta

    badgeGroup.current.rotation.x = spring.current.x
    badgeGroup.current.rotation.y = spring.current.y

    badgeGroup.current.rotation.z = THREE.MathUtils.lerp(
      badgeGroup.current.rotation.z,
      Math.sin(state.clock.elapsedTime * 0.8) * 0.035,
      1 - Math.exp(-5 * delta),
    )

    badgeGroup.current.position.y =
      -0.18 + Math.sin(state.clock.elapsedTime * 1.15) * 0.035
  })

  return (
    <group ref={badgeGroup}>

      {/* LANYARD STRAP */}

      {strapCurves.map((curve, index) => (
        <mesh key={index}>
          <tubeGeometry args={[curve, 48, 0.04, 10, false]} />

          <meshStandardMaterial
            color="#A3E635"
            emissive="#A3E635"
            emissiveIntensity={0.65}
            roughness={0.35}
            metalness={0.15}
          />
        </mesh>
      ))}

      {/* METAL CLIP */}

      <mesh
        position={[0, 0.88, 0.02]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[0.105, 0.025, 12, 32]} />

        <meshStandardMaterial
          color="#9D9F91"
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>

      {/* ID CARD */}

      <group position={[0, -0.2, 0]}>

        <RoundedBox
          args={[1.76, 2.24, 0.16]}
          radius={0.13}
          smoothness={8}
        >
          <meshPhysicalMaterial
            color="#111310"
            roughness={0.32}
            metalness={0.42}
            clearcoat={0.35}
          />
        </RoundedBox>

        {/* CARD SURFACE */}

        <mesh position={[0, 0, 0.083]}>
          <planeGeometry args={[1.58, 2.06]} />

          <meshStandardMaterial
            color="#151914"
            roughness={0.55}
          />
        </mesh>

        {/* PROFILE IMAGE */}

        <mesh position={[0.49, 0.3, 0.115]}>
          <planeGeometry args={[0.54, 0.72]} />

          <meshBasicMaterial
            color="#A3E635"
            toneMapped={false}
          />
        </mesh>

        <mesh position={[0.49, 0.3, 0.12]}>
          <planeGeometry args={[0.5, 0.68]} />

          <meshBasicMaterial
            map={portrait}
            toneMapped={false}
          />
        </mesh>

        {/* BRAND DOT */}

        <mesh position={[-0.59, 0.78, 0.095]}>
          <circleGeometry args={[0.045, 32]} />

          <meshBasicMaterial color="#A3E635" />
        </mesh>

        <Text
          position={[-0.48, 0.78, 0.105]}
          fontSize={0.075}
          letterSpacing={0.12}
          color="#B8B4A7"
          anchorX="left"
          anchorY="middle"
        >
          JD / DEVELOPER
        </Text>

        {/* NAME */}

        <Text
          position={[-0.68, 0.35, 0.11]}
          fontSize={0.11}
          maxWidth={0.84}
          color="#DED6C6"
          anchorX="left"
          anchorY="middle"
          fontWeight={700}
        >
          Joshuel Dinong
        </Text>

        {/* JOB TITLE */}

        <Text
          position={[-0.61, 0.08, 0.11]}
          fontSize={0.065}
          maxWidth={0.84}
          letterSpacing={0.02}
          color="#9E998E"
          anchorX="left"
          anchorY="middle"
        >
          JUNIOR WEB DEVELOPER
        </Text>

        {/* DIVIDER */}

        <mesh position={[0, -0.18, 0.105]}>
          <planeGeometry args={[1.25, 0.012]} />

          <meshBasicMaterial color="#343B2C" />
        </mesh>

        {/* AVAILABILITY BADGE */}

        <RoundedBox
          args={[1.23, 0.27, 0.025]}
          radius={0.1}
          smoothness={6}
          position={[0, -0.38, 0.115]}
        >
          <meshBasicMaterial color="#26351B" />
        </RoundedBox>

        <mesh position={[-0.49, -0.38, 0.134]}>
          <circleGeometry args={[0.035, 24]} />

          <meshBasicMaterial color="#A3E635" />
        </mesh>

        <Text
          position={[-0.4, -0.38, 0.14]}
          fontSize={0.071}
          letterSpacing={0.06}
          color="#C5F58B"
          anchorX="left"
          anchorY="middle"
        >
          AVAILABLE FOR WORK
        </Text>

        {/* SPECIALIZATION */}

        <Text
          position={[-0.61, -0.78, 0.11]}
          fontSize={0.058}
          letterSpacing={0.13}
          color="#9E998E"
          anchorX="left"
          anchorY="middle"
        >
          FULL-STACK / WEB
        </Text>

        {/* QR CODE */}

        <mesh position={[0.44, -0.79, 0.12]}>
          <planeGeometry args={[0.48, 0.48]} />

          <meshBasicMaterial
            map={qrTexture}
            toneMapped={false}
          />
        </mesh>

      </group>
    </group>
  )
}

export default function DeveloperBadge() {
  return (
    <div
      className="badge-canvas"
      aria-label="Interactive 3D developer identity badge"
    >
      <Canvas
        camera={{
          position: [0, 0.25, 6.4],
          fov: 34,
        }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: true,
        }}
      >
        <Suspense fallback={null}>

          <ambientLight intensity={1.15} />

          <directionalLight
            position={[-3, 4, 4]}
            intensity={2.2}
          />

          <pointLight
            color="#A3E635"
            position={[1.3, 0.15, 2.2]}
            intensity={15}
            distance={5}
          />

          <Float
            speed={1.15}
            rotationIntensity={0.015}
            floatIntensity={0.12}
          >
            <HangingBadge />
          </Float>

        </Suspense>
      </Canvas>
    </div>
  )
}

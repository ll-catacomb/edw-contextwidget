'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import * as THREE from 'three'

interface ContextChunk {
  id: string
  title: string
  description: string
  content: string
  tokens: number
  type: 'sonnet' | 'biography' | 'guide' | 'historical' | 'topics'
}

const CONTEXT_WINDOW_LIMIT = 2048
const ANSWER_TOKENS = 400
const REQUEST_TOKENS = 50
const AVAILABLE_TOKENS = CONTEXT_WINDOW_LIMIT - ANSWER_TOKENS - REQUEST_TOKENS

const TYPE_COLORS: Record<string, [number, number, number]> = {
  sonnet: [0.45, 0.25, 0.75],
  biography: [0.02, 0.28, 0.42],
  guide: [0.65, 0.35, 0.02],
  historical: [0.6, 0.15, 0.2],
  topics: [0.2, 0.5, 0.25],
  request: [0.2, 0.2, 0.25],
}

const contextChunks: ContextChunk[] = [
  {
    id: 'sonnet1',
    title: 'Sonnet 18',
    description: 'Example poem about beauty and eternal summer',
    content: `Shall I compare thee to a summer's day?\nThou art more lovely and more temperate:\nRough winds do shake the darling buds of May,\nAnd summer's lease hath all too short a date...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'sonnet2',
    title: 'Sonnet 116',
    description: 'Example poem about the constancy of true love',
    content: `Let me not to the marriage of true minds\nAdmit impediments. Love is not love\nWhich alters when it alteration finds,\nOr bends with the remover to remove...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'sonnet3',
    title: 'Sonnet 130',
    description: 'Example poem subverting romantic conventions',
    content: `My mistress' eyes are nothing like the sun;\nCoral is far more red than her lips' red:\nIf snow be white, why then her breasts are dun;\nIf hairs be wires, black wires grow on her head...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'sonnet4',
    title: 'Sonnet 73',
    description: 'Meditation on aging through metaphors of autumn, twilight, and dying embers',
    content: `That time of year thou mayst in me behold\nWhen yellow leaves, or none, or few, do hang\nUpon those boughs which shake against the cold,\nBare ruin'd choirs, where late the sweet birds sang...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'sonnet5',
    title: 'Sonnet 29',
    description: 'From despair to joy — the transformative power of remembered love',
    content: `When, in disgrace with fortune and men's eyes,\nI all alone beweep my outcast state,\nAnd trouble deaf heaven with my bootless cries,\nAnd look upon myself and curse my fate...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'sonnet6',
    title: 'Sonnet 55',
    description: 'Bold claim that poetry outlasts marble, monuments, and war',
    content: `Not marble nor the gilded monuments\nOf princes shall outlive this powerful rhyme;\nBut you shall shine more bright in these contents\nThan unswept stone, besmear'd with sluttish time...`,
    tokens: 200,
    type: 'sonnet'
  },
  {
    id: 'biography',
    title: 'Shakespeare Biography',
    description: 'Biographical context on the Bard of Avon — his life, works, and legacy across 39 plays and 154 sonnets',
    content: `William Shakespeare (1564–1616) was an English playwright, poet, and actor. Born in Stratford-upon-Avon, he produced 39 plays, 154 sonnets, and several long narrative poems...`,
    tokens: 800,
    type: 'biography'
  },
  {
    id: 'guide',
    title: 'Sonnet Writing Guide',
    description: 'Secondary source on form: iambic pentameter, ABAB CDCD EFEF GG rhyme scheme, volta, and thematic structure',
    content: `The Shakespearean sonnet consists of 14 lines in iambic pentameter with an ABAB CDCD EFEF GG rhyme scheme. The volta typically appears around line 9...`,
    tokens: 800,
    type: 'guide'
  },
  {
    id: 'historical',
    title: 'Elizabethan Context',
    description: 'Historical backdrop: the English Renaissance, patronage culture, the Globe Theatre, plague closures, and the literary milieu of 1590s–1610s London',
    content: `Shakespeare wrote during the English Renaissance under Elizabeth I and James I. London\'s theatres — the Globe, the Rose — were cultural epicentres. Plague closures in 1593–94 may have driven Shakespeare toward poetry; his sonnets circulated privately before publication in 1609...`,
    tokens: 400,
    type: 'historical'
  },
  {
    id: 'topics',
    title: 'Common Themes',
    description: 'Recurring subjects across the 154 sonnets: time and mortality, beauty and procreation, love and desire, jealousy, the rival poet, and the power of verse',
    content: `Shakespeare\'s sonnets return obsessively to several themes: the ravages of Time and mortality (Sonnets 1–19, 63–65), the preservation of beauty through procreation or poetry, the intensity of romantic and erotic desire, jealousy and betrayal, a mysterious rival poet, and the bold claim that verse itself can confer immortality...`,
    tokens: 350,
    type: 'topics'
  }
]

const userRequest = `Write a new sonnet in Shakespeare's style — 14 lines, iambic pentameter, ABAB CDCD EFEF GG rhyme scheme. Draw on the imagery, themes, and emotional register of the sonnets above, but write something original. Do not copy lines.`

const FLOAT_ANIMATIONS = ['float1', 'float2', 'float3']

// ===== Mini Nebula (2D canvas with soft radial blobs matching main nebula) =====

interface MiniDot {
  x: number; y: number; radius: number; alpha: number
  angle: number; angleSpeed: number; orbitR: number; orbitCx: number; orbitCy: number; phase: number
  r: number; g: number; b: number
}

function MiniNebula({ type, size, seed }: { type: string; size: number; seed: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    const col = TYPE_COLORS[type] || [0.3, 0.3, 0.3]
    const cx = size / 2
    const cy = size / 2
    const count = type === 'sonnet' ? 30 : 45

    let s = seed
    const rand = () => { s = (s * 16807 + 0) % 2147483647; return s / 2147483647 }

    const dots: MiniDot[] = Array.from({ length: count }, () => {
      const a = rand() * Math.PI * 2
      const dist = rand() * size * 0.25
      const vary = 0.15
      return {
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist,
        radius: rand() * size * 0.18 + size * 0.06,
        alpha: rand() * 0.12 + 0.03,
        angle: rand() * Math.PI * 2,
        angleSpeed: (rand() - 0.5) * 0.003,
        orbitR: rand() * size * 0.15 + size * 0.02,
        orbitCx: cx + (rand() - 0.5) * size * 0.15,
        orbitCy: cy + (rand() - 0.5) * size * 0.15,
        phase: rand() * 100,
        r: Math.round(Math.min(255, Math.max(0, (col[0] + (rand() - 0.5) * vary) * 255))),
        g: Math.round(Math.min(255, Math.max(0, (col[1] + (rand() - 0.5) * vary) * 255))),
        b: Math.round(Math.min(255, Math.max(0, (col[2] + (rand() - 0.5) * vary) * 255))),
      }
    })

    let t = 0
    const render = () => {
      t += 0.016
      ctx.clearRect(0, 0, size, size)

      for (const d of dots) {
        d.angle += d.angleSpeed
        const wobX = Math.sin(t * 0.4 + d.phase) * 3
        const wobY = Math.cos(t * 0.3 + d.phase * 1.3) * 3
        const tx = d.orbitCx + Math.cos(d.angle) * d.orbitR + wobX
        const ty = d.orbitCy + Math.sin(d.angle) * d.orbitR + wobY
        d.x += (tx - d.x) * 0.02
        d.y += (ty - d.y) * 0.02

        const flicker = 0.6 + 0.4 * Math.sin(t * 1.2 + d.phase)
        const a = d.alpha * flicker

        const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.radius)
        grad.addColorStop(0, `rgba(${d.r},${d.g},${d.b},${a})`)
        grad.addColorStop(1, `rgba(${d.r},${d.g},${d.b},0)`)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      animRef.current = requestAnimationFrame(render)
    }
    animRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(animRef.current)
  }, [type, size, seed])

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size, display: 'block' }}
    />
  )
}

// ===== Vertex Shader =====
const vertexShader = `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uMouse;
  uniform float uMouseActive;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vColor = color;
    float flicker = 0.6 + 0.4 * sin(uTime * 1.2 + aPhase);
    vAlpha = aAlpha * flicker;

    vec3 pos = position;
    // cursor repulsion
    if (uMouseActive > 0.5) {
      vec3 diff = pos - uMouse;
      float dist = length(diff);
      float repulse = 0.8 / (dist * dist + 0.08);
      repulse = min(repulse, 2.0);
      pos += normalize(diff + vec3(0.001)) * repulse * 0.15;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uPixelRatio * (40.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

// ===== Fragment Shader =====
const fragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float alpha = vAlpha * smoothstep(0.5, 0.0, dist);
    gl_FragColor = vec4(vColor, alpha);
  }
`

// ===== Three.js Nebula =====

interface ParticleData {
  angle: number
  angleSpeed: number
  orbitRadius: number
  orbitCx: number
  orbitCy: number
  wobblePhase: number
}

function NebulaThree({ chunks }: { chunks: ContextChunk[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mouseWorld = useRef(new THREE.Vector3(0, 0, 0))
  const mouseActive = useRef(false)

  // Single effect: init scene + build particles together
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000)
    camera.position.z = 5

    const raycaster = new THREE.Raycaster()
    const mousePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const mouseNDC = new THREE.Vector2(999, 999)

    // Mouse tracking
    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(mouseNDC, camera)
      const intersection = new THREE.Vector3()
      raycaster.ray.intersectPlane(mousePlane, intersection)
      if (intersection) {
        mouseWorld.current.copy(intersection)
        mouseActive.current = true
      }
    }
    const onMouseLeave = () => { mouseActive.current = false }
    container.addEventListener('mousemove', onMouseMove)
    container.addEventListener('mouseleave', onMouseLeave)

    // Responsive sizing
    const resize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    // Build particles — all radii scaled by sqrt(tokens/limit) so area is proportional
    const maxR = 2.3 // Slightly larger than SVG circle so nebula fills visually to the edge
    const requestR = Math.sqrt(REQUEST_TOKENS / CONTEXT_WINDOW_LIMIT) * maxR
    const baseR = Math.sqrt((REQUEST_TOKENS + ANSWER_TOKENS) / CONTEXT_WINDOW_LIMIT) * maxR

    // Collect all chunk colors for blending
    const allColors = chunks.map(c => TYPE_COLORS[c.type] || [0.3, 0.3, 0.3])

    const positions: number[] = []
    const colors: number[] = []
    const sizes: number[] = []
    const alphas: number[] = []
    const phases: number[] = []
    const particleData: ParticleData[] = []

    // User request particles — compact cluster at center
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * requestR * 0.8
      positions.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.04)
      colors.push(0.5, 0.5, 0.6)
      sizes.push(Math.random() * 6 + 3)
      alphas.push(Math.random() * 0.5 + 0.2)
      phases.push(Math.random() * 100)
      particleData.push({
        angle: Math.random() * Math.PI * 2,
        angleSpeed: (Math.random() - 0.5) * 0.001,
        orbitRadius: Math.random() * requestR * 0.5 + 0.01,
        orbitCx: (Math.random() - 0.5) * requestR * 0.2,
        orbitCy: (Math.random() - 0.5) * requestR * 0.2,
        wobblePhase: Math.random() * 100,
      })
    }

    // Answer reservation particles — ring from requestR to baseR
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2
      const r = requestR * 0.5 + Math.random() * (baseR - requestR * 0.5) * 0.9
      positions.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.06)
      colors.push(0.25, 0.25, 0.32)
      sizes.push(Math.random() * 6 + 3)
      alphas.push(Math.random() * 0.35 + 0.1)
      phases.push(Math.random() * 100)
      particleData.push({
        angle: Math.random() * Math.PI * 2,
        angleSpeed: (Math.random() - 0.5) * 0.001,
        orbitRadius: requestR * 0.5 + Math.random() * (baseR - requestR * 0.5) * 0.7,
        orbitCx: (Math.random() - 0.5) * 0.05,
        orbitCy: (Math.random() - 0.5) * 0.05,
        wobblePhase: Math.random() * 100,
      })
    }

    // Chunk particles — fill the circle from center outward, full 360°
    const totalChunkTokens = chunks.reduce((s, c) => s + c.tokens, 0)
    const lastIdx = chunks.length - 1

    chunks.forEach((chunk, ci) => {
      const baseCol = TYPE_COLORS[chunk.type] || [0.3, 0.3, 0.3]
      const count = Math.floor(chunk.tokens / 1.5) // dense particle fill
      const isLatest = ci === lastIdx

      // Each chunk's particles fill from center to totalR (all tokens so far)
      // spread across full circle, with a slight radial bias toward the outer part
      const totalSoFar = REQUEST_TOKENS + ANSWER_TOKENS + chunks.slice(0, ci + 1).reduce((s, c) => s + c.tokens, 0)
      const fillR = Math.sqrt(totalSoFar / CONTEXT_WINDOW_LIMIT) * maxR

      for (let i = 0; i < count; i++) {
        // Full 360° spread, biased toward outer region for this chunk
        const a = Math.random() * Math.PI * 2
        const rMin = baseR * 0.3 // some particles fill toward center for cohesion
        const r = rMin + Math.random() * (fillR - rMin)
        positions.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.12)

        // Slight color blending only at edges (15% chance, low blend)
        let cr = baseCol[0], cg = baseCol[1], cb = baseCol[2]
        if (allColors.length > 1 && Math.random() < 0.15) {
          const other = allColors[Math.floor(Math.random() * allColors.length)]
          const blend = Math.random() * 0.25
          cr = cr * (1 - blend) + other[0] * blend
          cg = cg * (1 - blend) + other[1] * blend
          cb = cb * (1 - blend) + other[2] * blend
        }
        colors.push(cr, cg, cb)

        sizes.push(Math.random() * 12 + 6)
        alphas.push(isLatest ? Math.random() * 0.5 + 0.15 : Math.random() * 0.35 + 0.08)
        phases.push(Math.random() * 100)
        particleData.push({
          angle: Math.random() * Math.PI * 2,
          angleSpeed: (Math.random() - 0.5) * 0.002,
          orbitRadius: rMin + Math.random() * (fillR - rMin) * 0.7,
          orbitCx: (Math.random() - 0.5) * 0.06,
          orbitCy: (Math.random() - 0.5) * 0.06,
          wobblePhase: Math.random() * 100,
        })
      }
    })

    // Shuffle all particles so colors interleave instead of layering
    const n = particleData.length
    const indices = Array.from({ length: n }, (_, i) => i)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[indices[i], indices[j]] = [indices[j], indices[i]]
    }
    const sPos: number[] = [], sCol: number[] = [], sSize: number[] = [], sAlpha: number[] = [], sPhase: number[] = []
    const sPD: ParticleData[] = []
    for (const idx of indices) {
      sPos.push(positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2])
      sCol.push(colors[idx * 3], colors[idx * 3 + 1], colors[idx * 3 + 2])
      sSize.push(sizes[idx])
      sAlpha.push(alphas[idx])
      sPhase.push(phases[idx])
      sPD.push(particleData[idx])
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3))
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sSize, 1))
    geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(sAlpha, 1))
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sPhase, 1))

    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uMouse: { value: new THREE.Vector3(0, 0, 0) },
        uMouseActive: { value: 0 },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })

    const points = new THREE.Points(geo, mat)
    scene.add(points)

    // Animation loop
    const clock = new THREE.Clock()
    let animId = 0
    const animate = () => {
      animId = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()

      const geo = points.geometry
      const posArr = geo.attributes.position.array as Float32Array

      for (let i = 0; i < sPD.length; i++) {
        const d = sPD[i]
        d.angle += d.angleSpeed
        const wobX = Math.sin(t * 0.4 + d.wobblePhase) * 0.08
        const wobY = Math.cos(t * 0.3 + d.wobblePhase * 1.3) * 0.08

        const tx = d.orbitCx + Math.cos(d.angle) * d.orbitRadius + wobX
        const ty = d.orbitCy + Math.sin(d.angle) * d.orbitRadius + wobY

        const ix = i * 3
        posArr[ix] += (tx - posArr[ix]) * 0.02
        posArr[ix + 1] += (ty - posArr[ix + 1]) * 0.02
      }
      geo.attributes.position.needsUpdate = true

      mat.uniforms.uTime.value = t
      mat.uniforms.uMouse.value.copy(mouseWorld.current)
      mat.uniforms.uMouseActive.value = mouseActive.current ? 1.0 : 0.0

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      ro.disconnect()
      container.removeEventListener('mousemove', onMouseMove)
      container.removeEventListener('mouseleave', onMouseLeave)
      points.geometry.dispose()
      mat.dispose()
      
      renderer.dispose()
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [chunks])

  return (
    <div ref={containerRef} className="nebula-container" style={{ position: 'relative' }}>
      {/* Dotted circle outline representing token limit */}
      <svg
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '86%',
          height: '86%',
          pointerEvents: 'none',
        }}
        viewBox="0 0 100 100"
      >
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke="rgba(80,80,95,0.4)"
          strokeWidth="0.5"
          strokeDasharray="2 2"
        />
      </svg>
    </div>
  )
}

// ===== Main Page =====

export default function Home() {
  const [selectedChunks, setSelectedChunks] = useState<ContextChunk[]>([])
  const [generatedSonnet, setGeneratedSonnet] = useState<string>('')
  const [isDragOver, setIsDragOver] = useState(false)
  const [hoveredChunk, setHoveredChunk] = useState<ContextChunk | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })

  const usedTokens = selectedChunks.reduce((sum: number, chunk: ContextChunk) => sum + chunk.tokens, 0)
  const remainingTokens = AVAILABLE_TOKENS - usedTokens

  const handleDragStart = (e: any, chunk: ContextChunk) => {
    e.dataTransfer.setData('text/plain', JSON.stringify(chunk))
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: any) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setIsDragOver(true)
  }

  const handleDragLeave = () => {
    setIsDragOver(false)
  }

  const handleDrop = (e: any) => {
    e.preventDefault()
    setIsDragOver(false)
    try {
      const chunk = JSON.parse(e.dataTransfer.getData('text/plain')) as ContextChunk
      if (usedTokens + chunk.tokens <= AVAILABLE_TOKENS) {
        if (!selectedChunks.find((c: ContextChunk) => c.id === chunk.id)) {
          setSelectedChunks([...selectedChunks, chunk])
        }
      }
    } catch {}
  }

  const removeChunk = (chunkId: string) => {
    setSelectedChunks(selectedChunks.filter((c: ContextChunk) => c.id !== chunkId))
  }

  const handleBubbleHover = useCallback((e: any, chunk: ContextChunk) => {
    setHoveredChunk(chunk)
    setTooltipPos({ x: e.clientX, y: e.clientY })
  }, [])

  const handleBubbleMove = useCallback((e: any) => {
    setTooltipPos({ x: e.clientX, y: e.clientY })
  }, [])

  const handleBubbleLeave = useCallback(() => {
    setHoveredChunk(null)
  }, [])

  const handleClick = useCallback((chunk: ContextChunk) => {
    if (selectedChunks.find((c: ContextChunk) => c.id === chunk.id)) return
    if (usedTokens + chunk.tokens <= AVAILABLE_TOKENS) {
      setSelectedChunks((prev) => [...prev, chunk])
    }
  }, [selectedChunks, usedTokens])

  const generateSonnet = () => {
    const hasSonnets = selectedChunks.some((c: ContextChunk) => c.type === 'sonnet')
    const hasGuide = selectedChunks.some((c: ContextChunk) => c.type === 'guide')
    const hasBio = selectedChunks.some((c: ContextChunk) => c.type === 'biography')
    const hasHistorical = selectedChunks.some((c: ContextChunk) => c.type === 'historical')
    const hasTopics = selectedChunks.some((c: ContextChunk) => c.type === 'topics')
    const sonnetCount = selectedChunks.filter((c: ContextChunk) => c.type === 'sonnet').length

    if (hasSonnets && hasTopics && hasHistorical) {
      setGeneratedSonnet(`When plague did close the playhouse doors of old,
And silence fell on Bankside's storied ground,
The poet turned to ink what tongues had told —
Of Time and beauty, loss and love unbound.
Mortality, that theme which haunts each verse,
Still drives the pen across the waiting page;
We write against the slow relentless hearse,
And bid our passions outlive every age.
Desire and jealousy entwine like vine
Round columns raised by those who came before;
The rival poet sharpens every line,
And makes us reach for something truly more.
  So here, where history and theme converge,
  I set my voice upon the selfsame surge.`)
    } else if (hasSonnets && hasHistorical) {
      setGeneratedSonnet(`In London's fog, where groundlings packed the pit,
And candle-smoke hung thick above the stage,
A glover's son first proved his mother wit
And set his name upon a golden age.
The plague that shuttered every painted door
Drove poets inward, to the private quill;
What could not sound across the playhouse floor
Was whispered onto paper, burning still.
Four centuries dissolve like morning frost,
Yet still those fourteen lines command the ear;
No revolution's fire, no empire lost,
Can dim the voice that time has held so dear.
  I write within that same uncertain light:
  A modern hand, an Elizabethan night.`)
    } else if (hasSonnets && hasTopics) {
      setGeneratedSonnet(`Of Time and beauty Shakespeare ever wrote,
Of roses fading and of youth's swift end,
Of jealousy that tightens at the throat,
And love that will not bow, nor break, nor bend.
He begged the fair young man: beget an heir,
That beauty might outlive its mortal lease;
Then turned his pen to verse beyond compare
And swore that poetry would never cease.
Now I, who know his themes as well as breath,
Take up the torch of beauty, time, and art,
And set against the certainty of death
These syllables that stammer from my heart.
  Immortal themes in mortal hands I hold —
  New silver poured in Shakespeare's ancient mould.`)
    } else if (hasHistorical && hasGuide) {
      setGeneratedSonnet(`The Globe once rang with pentametric song,
Where groundlings roared and monarchs lent their ear;
In measured feet the playwright marched along
Through quatrain, turn, and couplet sharp and clear.
The form itself was forged in Tudor heat —
Italian bones dressed up in English skin —
Where every stressed and unstressed syllable beat
Like hammers on the anvil, forging sin
And virtue both into a single frame.
ABAB the rhymes proceed like courtly dance,
Until the volta strikes and shifts the aim,
And two last lines seal fortune or mischance.
  So craft and context marry on this page:
  A Renaissance of verse for our own age.`)
    } else if (hasTopics && hasGuide) {
      setGeneratedSonnet(`Fourteen lines to cage eternity —
The sonnet's form constrains what themes would sprawl:
Time, beauty, love, and dark mortality
Each given room within this narrow hall.
Iambic drums beat out the heart's own pace,
The quatrains turn the subject like a gem,
And jealousy or longing finds its place
Between the rhymes that hold and shelter them.
The volta turns: from praise to bitter truth,
From love's bright morning to its evening shade;
The couplet seals what's left of fleeting youth
In two sharp lines that will not rust or fade.
  Where theme meets form, the poem finds its breath —
  A measured shout against the dark of death.`)
    } else if (hasSonnets && hasGuide) {
      setGeneratedSonnet(`When morning light doth pierce the veil of night,
And gilded rays upon the meadow fall,
I think on thee, my heart's supreme delight,
Whose voice doth echo through time's hollow hall.
As rivers carve their passage through the stone,
So hath thy love engraved upon my breast
A mark indelible; I am thine own,
And in thy gentle harbour find my rest.
Yet Time, that thief who robs the rose of bloom,
Cannot diminish what our souls have wrought;
For love like ours defies the darkest gloom
And lives eternal, deeper than all thought.
  So whilst these words upon the page endure,
  Our love remains immutable and pure.`)
    } else if (hasSonnets && hasBio) {
      setGeneratedSonnet(`From Stratford's fields to London's teeming stage,
The Bard once set his quill to parchment bare,
And captured truths that speak to every age —
Of mortal beauty, loss, and love's repair.
Now I, a humble student of his art,
Take up the pen where mighty Shakespeare wrote,
And try to voice the stirrings of my heart
In measures fit to keep his works afloat.
The summer fades, as all fair things must do,
And winter's breath shall silver every brow,
But poetry preserves what once was true
And binds the then forever to the now.
  Though I am not the Bard, these lines I give:
  Through borrowed form, my own devotion lives.`)
    } else if (sonnetCount >= 2) {
      setGeneratedSonnet(`If love be constant as the northern star,
Then let me chart my course by thy bright face,
For thou art lovelier than all things are,
And time cannot thy radiance erase.
The tempest howls, the winter strips the bough,
Yet in my mind thy summer ever stays;
I made to thee an everlasting vow
To sing thy worth through all my numbered days.
Some say that beauty is a fleeting thing,
A flower fair that withers on the stem,
But thou art like an everlasting spring
Whose waters are a living diadem.
  So long as verse can capture love's own tune,
  I'll praise thee, constant as the climbing moon.`)
    } else if (hasGuide) {
      setGeneratedSonnet(`In measured feet of five I set my pace,
Each stressed and unstressed beat a steady drum,
And weave through quatrains in the proper place
The thoughts that to my restless spirit come.
The first four lines present the central theme,
The next develop further what was shown,
The third may twist the thread of the initial dream,
And in the couplet all is sealed and known.
Yet craft alone cannot a sonnet make —
The heart must quicken underneath the form,
And words must tremble, not for metre's sake,
But for the feeling glowing bright and warm.
  So here I wed my passion to the art:
  Technique is bone, but love must be the heart.`)
    } else if (hasHistorical) {
      setGeneratedSonnet(`When Elizabeth did hold the English crown,
And Drake returned with plunder from the sea,
In Southwark's shadow, south of London town,
The playhouse rose — a shrine to poetry.
The plague crept through the alleys, rank and sour,
And shuttered every stage from Rose to Globe;
The poet, cloistered in his rented bower,
Stitched private verse like thread into a robe.
What world was this, of patronage and wit,
Where ink was currency and fame the stake?
A world that burned, yet from its fire was lit
A torch no century of rain could slake.
  I write now in the embers of that age,
  And find its heat still glowing on my page.`)
    } else if (hasTopics) {
      setGeneratedSonnet(`Time is the tyrant every sonnet fights,
And beauty is the kingdom it defends;
Desire inflames the long and restless nights,
And jealousy corrodes what love intends.
The rival poet lurks in every line,
A shadow cast across the poet's art;
Mortality, that uninvited wine,
Is poured at every feast within the heart.
Procreation — Shakespeare's early plea —
Would cheat the grave by copying the face;
But verse alone achieves eternity,
And holds the loved one in its tight embrace.
  These are the themes that coursed through Shakespeare's pen;
  I take them up and make them new again.`)
    } else if (hasBio) {
      setGeneratedSonnet(`What spirit moved the glover's son to write
Such words as pierce the ages like a spear?
From Stratford's quiet lanes to stage's light,
He made the distant intimate and near.
With borrowed plots and language richly spun,
He gave us kings and fools, and lovers crossed,
Showed how a tyrant's reign may be undone,
And weighed in verse the price of what we've lost.
Three daughters, and a son returned to dust —
Perhaps in sonnets was his grief confined,
Transmuting private sorrow into trust
That art endures when flesh is left behind.
  The man is gone, but still his voices speak;
  In every line, the eternal and the meek.`)
    } else {
      setGeneratedSonnet(`When I behold the twilight's gentle fade,
And watch the stars emerge in velvet night,
My heart finds solace in the peace you made,
Your love a beacon, ever burning bright.
Like ancient oak that stands through winter's storm,
Your strength and grace have weathered every test,
In your warm arms I find my sheltered form,
And in your eyes, my soul finds perfect rest.
The world may change, the seasons come and go,
But one truth constant as the morning dew:
My love for you continues still to grow,
In every thought, in all I say and do.
  So take this sonnet, written with true care,
  A testament of love beyond compare.`)
    }
  }

  const getBubbleSize = (tokens: number) => {
    return 80 + Math.sqrt(tokens / 200) * 60
  }

  return (
    <div className="min-h-screen text-white relative" style={{ background: '#000' }}>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Explanation */}
        <div className="mb-12 sm:mb-16 max-w-3xl mx-auto text-sm sm:text-base leading-relaxed text-gray-500">
          <p className="mb-4">
            the first thing people discovered: a bare prompt isn&apos;t enough.
          </p>
          <p className="mb-4">
            say you ask a chat model to write a function that makes an API call to an LLM. the model will generate something &mdash; but it might use an old version of the API, or a library that&apos;s been deprecated, or a pattern that doesn&apos;t match your project. it doesn&apos;t know what you know.
          </p>
          <p className="mb-4">
            so you start adding context. you paste in the API documentation. you include an example from your own codebase. you specify the library version. now the input string isn&apos;t just your question &mdash; it&apos;s your question plus all the relevant information the model needs to get the answer right.
          </p>
          <p className="mb-6 pl-4 border-l-2 border-gray-700 text-gray-400 italic">
            &ldquo;good context engineering means finding the smallest possible set of high-signal tokens that maximize the likelihood of some desired outcome.&rdquo; &mdash; Anthropic, &ldquo;Building Effective Agents&rdquo;
          </p>
          <p className="mb-4">
            this is <span className="text-white font-semibold">context engineering</span>: the practice of curating what goes into the model&apos;s input window so that what comes out is actually useful. the more relevant context you provide &mdash; documentation, code samples, constraints, style preferences &mdash; the less the model has to guess, and the more deterministic the output becomes.
          </p>
        </div>

        {/* Widget */}
        <div className="rounded-lg p-6 sm:p-8 mb-12 sm:mb-16" style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.015)' }}>
          <div className="mb-6">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-200 mb-2">build a shakespearean sonnet</h2>
            <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
              you have a <span className="text-gray-300">{CONTEXT_WINDOW_LIMIT}-token</span> context window. <span className="text-gray-400">{REQUEST_TOKENS}t</span> are reserved for the request and <span className="text-gray-400">{ANSWER_TOKENS}t</span> for the output, leaving <span className="text-gray-300">{AVAILABLE_TOKENS}t</span> for context. drag or click chunks into the nebula to shape what the model sees.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">

          {/* Left: Floating Bubbles */}
          <div>
            <h2 className="text-lg sm:text-xl font-semibold mb-2 text-gray-300 text-center">Available Context</h2>
            <p className="text-sm text-gray-600 mb-6 text-center">Hover to inspect. Drag or click to add.</p>

            <div className="flex flex-wrap justify-center gap-6 sm:gap-8 min-h-[280px] sm:min-h-[340px] items-center py-4">
              {contextChunks.map((chunk, i) => {
                const isSelected = selectedChunks.some((c: ContextChunk) => c.id === chunk.id)
                const wouldOverflow = usedTokens + chunk.tokens > AVAILABLE_TOKENS && !isSelected
                const size = getBubbleSize(chunk.tokens)
                const floatAnim = FLOAT_ANIMATIONS[i % FLOAT_ANIMATIONS.length]
                const duration = 6 + (i * 1.5)

                return (
                  <div
                    key={chunk.id}
                    draggable={!isSelected}
                    onDragStart={(e) => handleDragStart(e, chunk)}
                    onMouseEnter={(e) => handleBubbleHover(e, chunk)}
                    onMouseMove={handleBubbleMove}
                    onMouseLeave={handleBubbleLeave}
                    onClick={() => !isSelected && handleClick(chunk)}
                    className={`chunk-nebula relative cursor-grab active:cursor-grabbing ${isSelected ? 'opacity-20 cursor-default' : ''} ${wouldOverflow ? 'opacity-30' : ''}`}
                    style={{
                      width: size,
                      height: size,
                      animation: `${floatAnim} ${duration}s ease-in-out infinite`,
                      animationDelay: `${i * -1.3}s`,
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                    }}
                  >
                    <MiniNebula type={chunk.type} size={size} seed={i * 7919 + 1} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
                      <span className="text-white font-semibold text-sm drop-shadow-lg opacity-0 transition-opacity duration-300 hover-show">
                        {chunk.tokens}t
                      </span>
                    </div>
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-gray-600 font-medium">
                      {chunk.title}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right: Context Window Nebula */}
          <div>
            <h2 className="text-lg sm:text-xl font-semibold mb-2 text-gray-300 text-center">Context Window</h2>
            <p className="text-sm text-gray-600 mb-6 text-center">
              {selectedChunks.length === 0
                ? <span>Already contains your <span className="relative inline-block group"><span className="underline decoration-dotted underline-offset-2 cursor-help text-gray-400">user request</span><span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 text-xs text-gray-400 leading-relaxed hidden group-hover:block z-50" style={{ background: 'rgba(15,15,20,0.95)', border: '1px solid rgba(255,255,255,0.1)' }}>{userRequest}</span></span> ({REQUEST_TOKENS}t) and {ANSWER_TOKENS}t reserved for output</span>
                : `${selectedChunks.length} chunk${selectedChunks.length > 1 ? 's' : ''} loaded`}
            </p>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className="relative"
            >
              <NebulaThree chunks={selectedChunks} />

              {isDragOver && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="text-gray-400 text-sm font-semibold animate-pulse">drop here</span>
                </div>
              )}
            </div>

            {/* Chunk tags */}
            {selectedChunks.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {selectedChunks.map((chunk: ContextChunk) => (
                  <button
                    key={chunk.id}
                    onClick={() => removeChunk(chunk.id)}
                    className="text-xs px-3 py-1 rounded-full border border-white/10 text-gray-400 transition-all hover:text-white hover:border-white/25"
                  >
                    {chunk.title} ({chunk.tokens}t) &times;
                  </button>
                ))}
              </div>
            )}

            {/* Color-coded Token Budget Bar */}
            <div className="mt-6">
              <div className="flex justify-between text-xs mb-1.5 text-gray-500">
                <span>{usedTokens + ANSWER_TOKENS + REQUEST_TOKENS} / {CONTEXT_WINDOW_LIMIT} tokens</span>
                <span className={remainingTokens < 200 ? (remainingTokens < 0 ? 'text-red-400' : 'text-yellow-400') : 'text-gray-400'}>
                  {remainingTokens >= 0 ? `${remainingTokens} remaining` : `${Math.abs(remainingTokens)} over!`}
                </span>
              </div>
              <div className="h-3 w-full rounded overflow-hidden flex" style={{ background: 'rgba(255,255,255,0.04)' }}>
                <div
                  style={{
                    width: `${(REQUEST_TOKENS / CONTEXT_WINDOW_LIMIT) * 100}%`,
                    background: `rgb(${Math.round(TYPE_COLORS.request[0]*255)},${Math.round(TYPE_COLORS.request[1]*255)},${Math.round(TYPE_COLORS.request[2]*255)})`,
                    opacity: 0.7,
                  }}
                />
                <div
                  style={{
                    width: `${(ANSWER_TOKENS / CONTEXT_WINDOW_LIMIT) * 100}%`,
                    background: 'rgba(64,64,76,0.8)',
                  }}
                />
                {selectedChunks.map((chunk: ContextChunk) => {
                  const col = TYPE_COLORS[chunk.type] || [0.3, 0.3, 0.3]
                  return (
                    <div
                      key={chunk.id}
                      style={{
                        width: `${(chunk.tokens / CONTEXT_WINDOW_LIMIT) * 100}%`,
                        background: `rgb(${Math.round(col[0]*255)},${Math.round(col[1]*255)},${Math.round(col[2]*255)})`,
                      }}
                    />
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] mt-1.5 text-gray-600">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-sm" style={{ background: `rgb(${Math.round(TYPE_COLORS.request[0]*255)},${Math.round(TYPE_COLORS.request[1]*255)},${Math.round(TYPE_COLORS.request[2]*255)})` }} />
                  Request ({REQUEST_TOKENS}t)
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-sm" style={{ background: 'rgba(64,64,76,1)' }} />
                  Output ({ANSWER_TOKENS}t)
                </span>
                {selectedChunks.map((chunk: ContextChunk) => {
                  const col = TYPE_COLORS[chunk.type] || [0.3, 0.3, 0.3]
                  return (
                    <span key={chunk.id} className="flex items-center gap-1">
                      <span className="inline-block w-1.5 h-1.5 rounded-sm" style={{ background: `rgb(${Math.round(col[0]*255)},${Math.round(col[1]*255)},${Math.round(col[2]*255)})` }} />
                      {chunk.title} ({chunk.tokens}t)
                    </span>
                  )
                })}
                {remainingTokens > 0 && (
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-1.5 h-1.5 rounded-sm" style={{ background: 'rgba(255,255,255,0.06)' }} />
                    Available ({remainingTokens}t)
                  </span>
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Generate Button */}
          <div className="text-center mt-8">
          <button
            onClick={generateSonnet}
            disabled={selectedChunks.length === 0 || remainingTokens < 0}
            className="generate-btn px-8 sm:px-10 py-3 sm:py-4 rounded-full text-base sm:text-lg font-semibold tracking-wide text-white"
          >
            <span className="relative z-10">Generate Sonnet</span>
          </button>
          {selectedChunks.length === 0 && (
            <p className="text-gray-700 text-sm mt-3 italic">Add context to enable generation</p>
          )}
          </div>

          {/* Generated Sonnet */}
          {generatedSonnet && (
            <div className="max-w-2xl mx-auto mt-8">
              <div className="sonnet-output rounded-none p-6 sm:p-8">
                <h3 className="text-xl sm:text-2xl font-bold mb-6 text-center text-gray-200">
                  Generated Sonnet
                </h3>
                <p className="whitespace-pre-line text-base sm:text-lg leading-loose text-gray-400 text-center italic">
                  {generatedSonnet}
                </p>
                <div className="mt-6 text-center">
                  <p className="text-xs text-gray-600">
                    Context used: {selectedChunks.map((c: ContextChunk) => c.title).join(', ')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoveredChunk && (
        <div
          className="chunk-tooltip"
          style={{
            left: tooltipPos.x + 20,
            top: tooltipPos.y - 10,
          }}
        >
          <div className="font-semibold text-white mb-1">{hoveredChunk.title}</div>
          <div className="text-xs text-gray-500 mb-2">{hoveredChunk.tokens} tokens &middot; {hoveredChunk.type}</div>
          <p className="text-sm text-gray-400 leading-relaxed">{hoveredChunk.description}</p>
          <p className="text-xs text-gray-600 mt-2 italic whitespace-pre-line line-clamp-3">{hoveredChunk.content}</p>
        </div>
      )}
    </div>
  )
}

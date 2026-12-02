export interface StlTriangle {
  v0: [number, number, number]
  v1: [number, number, number]
  v2: [number, number, number]
}

export interface StlAnalysis {
  triangleCount: number
  widthMm: number
  depthMm: number
  heightMm: number
  volumeCm3: number
  previewTriangles: StlTriangle[]
}

const MATERIAL_DENSITY_G_CM3: Record<string, number> = {
  pla: 1.24,
  petg: 1.27,
  abs: 1.04,
  asa: 1.07,
  tpu: 1.21,
}

export function estimateFdmWeightGrams(
  volumeCm3: number,
  materialId: string,
  infillPercent: number,
): number {
  const density = MATERIAL_DENSITY_G_CM3[materialId.toLowerCase()] ?? 1.24
  const infill = Math.min(100, Math.max(10, infillPercent))
  // FDM parts have solid walls/top/bottom (~32% effective shell) + infill core
  const effectiveFill = 0.32 + (infill / 100) * 0.68
  return Math.max(5, Math.round(volumeCm3 * density * effectiveFill))
}

function signedTetVolume(
  v0: [number, number, number],
  v1: [number, number, number],
  v2: [number, number, number],
): number {
  return (
    (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) -
      v0[1] * (v1[0] * v2[2] - v1[2] * v2[0]) +
      v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) /
    6
  )
}

function isBinaryStl(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 84) return false
  const view = new DataView(buffer)
  const triCount = view.getUint32(80, true)
  const expectedSize = 84 + triCount * 50
  if (expectedSize === buffer.byteLength) return true

  // Fallback check: ASCII STL starts with "solid" and contains "facet normal"
  const head = new TextDecoder('ascii').decode(buffer.slice(0, Math.min(256, buffer.byteLength)))
  if (head.trimStart().toLowerCase().startsWith('solid') && head.toLowerCase().includes('facet')) {
    return false
  }
  return expectedSize <= buffer.byteLength && triCount > 0
}

function finalizeAnalysis(rawTriangles: StlTriangle[]): StlAnalysis | null {
  if (rawTriangles.length === 0) return null

  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity
  let signedVolMm3 = 0

  for (const t of rawTriangles) {
    signedVolMm3 += signedTetVolume(t.v0, t.v1, t.v2)
    for (const v of [t.v0, t.v1, t.v2]) {
      if (v[0] < minX) minX = v[0]
      if (v[1] < minY) minY = v[1]
      if (v[2] < minZ) minZ = v[2]
      if (v[0] > maxX) maxX = v[0]
      if (v[1] > maxY) maxY = v[1]
      if (v[2] > maxZ) maxZ = v[2]
    }
  }

  const widthMm = Math.max(0.1, maxX - minX)
  const depthMm = Math.max(0.1, maxY - minY)
  const heightMm = Math.max(0.1, maxZ - minZ)
  const volumeCm3 = Math.max(0.1, Math.abs(signedVolMm3) / 1000)

  // Center and normalize to [-1, 1] for 3D canvas rendering
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const cz = (minZ + maxZ) / 2
  const scale = Math.max(widthMm, depthMm, heightMm) / 2 || 1

  const maxPreview = 3200
  const step = Math.max(1, Math.ceil(rawTriangles.length / maxPreview))
  const previewTriangles: StlTriangle[] = []

  const norm = (v: [number, number, number]): [number, number, number] => [
    (v[0] - cx) / scale,
    (v[1] - cy) / scale,
    (v[2] - cz) / scale,
  ]

  for (let i = 0; i < rawTriangles.length; i += step) {
    const t = rawTriangles[i]
    previewTriangles.push({
      v0: norm(t.v0),
      v1: norm(t.v1),
      v2: norm(t.v2),
    })
  }

  return {
    triangleCount: rawTriangles.length,
    widthMm: Number(widthMm.toFixed(1)),
    depthMm: Number(depthMm.toFixed(1)),
    heightMm: Number(heightMm.toFixed(1)),
    volumeCm3: Number(volumeCm3.toFixed(2)),
    previewTriangles,
  }
}

export function parseStlBuffer(buffer: ArrayBuffer): StlAnalysis | null {
  try {
    if (isBinaryStl(buffer)) {
      const view = new DataView(buffer)
      const count = view.getUint32(80, true)
      const maxReadable = Math.min(count, Math.floor((buffer.byteLength - 84) / 50))
      const triangles: StlTriangle[] = []
      let offset = 84

      for (let i = 0; i < maxReadable; i++) {
        // skip 12-byte normal
        offset += 12
        const v0: [number, number, number] = [
          view.getFloat32(offset, true),
          view.getFloat32(offset + 4, true),
          view.getFloat32(offset + 8, true),
        ]
        offset += 12
        const v1: [number, number, number] = [
          view.getFloat32(offset, true),
          view.getFloat32(offset + 4, true),
          view.getFloat32(offset + 8, true),
        ]
        offset += 12
        const v2: [number, number, number] = [
          view.getFloat32(offset, true),
          view.getFloat32(offset + 4, true),
          view.getFloat32(offset + 8, true),
        ]
        offset += 14 // 12 bytes vertex + 2 bytes attribute count
        triangles.push({ v0, v1, v2 })
      }
      return finalizeAnalysis(triangles)
    }

    // ASCII STL parser
    const text = new TextDecoder('utf-8').decode(buffer)
    const vertexRegex = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/gi
    const verts: [number, number, number][] = []
    let match = vertexRegex.exec(text)
    while (match !== null) {
      verts.push([Number(match[1]), Number(match[2]), Number(match[3])])
      match = vertexRegex.exec(text)
    }

    const triangles: StlTriangle[] = []
    for (let i = 0; i + 2 < verts.length; i += 3) {
      triangles.push({ v0: verts[i], v1: verts[i + 1], v2: verts[i + 2] })
    }
    return finalizeAnalysis(triangles)
  } catch {
    return null
  }
}

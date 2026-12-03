import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three'
import { setGroundPicker } from './anchors'

const raycaster = new Raycaster()
const ndc = new Vector2()
const ground = new Plane(new Vector3(0, 1, 0), 0)
const hit = new Vector3()
const viewport = { w: 1, h: 1 }
let activeCamera: Camera | null = null

setGroundPicker((x, y, planeY) => {
  if (!activeCamera) return null
  ndc.set((x / viewport.w) * 2 - 1, -(y / viewport.h) * 2 + 1)
  raycaster.setFromCamera(ndc, activeCamera)
  ground.constant = -planeY
  return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null
})

/** Called by the Director every frame with the camera used to render. */
export function setActiveCamera(camera: Camera, w: number, h: number) {
  activeCamera = camera
  viewport.w = w
  viewport.h = h
}

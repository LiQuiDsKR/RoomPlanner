import { isFloorItem } from './catalog'
import { furnitureCorners, polygonsOverlap, wallPolygon } from './geometry'
import type { Plan } from './types'

/** Ids of furniture that overlap another piece or a wall. Rugs never count. */
export function findCollisions(plan: Plan): Set<string> {
  const hits = new Set<string>()
  const items = plan.furniture
    .filter((f) => !isFloorItem(f.type))
    .map((f) => ({ id: f.id, poly: furnitureCorners(f) }))
  const walls = plan.walls.map((w) => wallPolygon(w, plan.walls))
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (polygonsOverlap(items[i].poly, items[j].poly)) {
        hits.add(items[i].id)
        hits.add(items[j].id)
      }
    }
    if (!hits.has(items[i].id) && walls.some((w) => polygonsOverlap(items[i].poly, w))) hits.add(items[i].id)
  }
  return hits
}

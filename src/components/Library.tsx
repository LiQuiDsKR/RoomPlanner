import { CATALOG, type CatalogItem } from '../catalog'
import { FurnitureGlyph } from './FurnitureGlyph'

function Preview({ item }: { item: CatalogItem }) {
  const S = Math.max(item.w, item.d) * 1.15
  return (
    <svg viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} width="44" height="44" aria-hidden="true">
      <FurnitureGlyph shape={item.shape} w={item.w} d={item.d} color={item.color} />
    </svg>
  )
}

export function Library({ onAdd }: { onAdd: (type: string) => void }) {
  return (
    <div className="library">
      <p className="help library-help">누르면 화면 가운데에 놓여요. 캔버스로 끌어다 놓을 수도 있어요.</p>
      {CATALOG.map((group) => (
        <section key={group.id} className="library-group">
          <h3>{group.name}</h3>
          <div className="library-grid">
            {group.items.map((item) => (
              <button
                key={item.type}
                type="button"
                className="library-item"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/x-roomplanner', item.type)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => onAdd(item.type)}
              >
                <Preview item={item} />
                <span className="library-name">{item.name}</span>
                <span className="library-size">
                  {item.w}×{item.d}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

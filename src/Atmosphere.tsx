import { memo } from 'react'

// The folds and grain are rendered together in artwork/textures.js. Only one
// opaque texture and five tiny points move. No route or input dependencies.
export const Atmosphere = memo(function Atmosphere() {
  return <div className="atmosphere" aria-hidden="true">
    <div className="fold-high"/>
    {Array.from({ length: 5 }, (_, i) => <i className="stardust" key={i}/>)}
  </div>
})

import React from 'react'
import { IconBuildingStore } from '@tabler/icons-react'

const branded = import.meta.env.VITE_STUDIO_EDITION === 'branded'

export function Logo({ dark = true }) {
  if (!branded)
    return (
      <span className="cm-word">
        <IconBuildingStore stroke={1.8} /> EcomAIO
      </span>
    )
  return (
    <img
      className="cm-logo"
      src={'./edition/perplexity-wordmark' + (dark ? '-offwhite.svg' : '-offblack.svg')}
      alt="Perplexity"
    />
  )
}

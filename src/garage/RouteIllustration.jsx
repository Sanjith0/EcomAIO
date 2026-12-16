import React, { memo, useId } from 'react'
import { chart, line, positionAt, routeColor } from './routes.js'

const paths = (items) => items.map(line).join(' ')
const area = (items) => items.map((ring) => line(ring) + 'Z').join(' ')
const roads = Object.fromEntries(Object.entries(chart.roads).map(([k, lines]) => [k, paths(lines)]))
const parks = area(chart.parks)
const lakes = area(chart.lakes)
const creeks = paths(chart.creeks)
const access = paths(chart.access)
const streetNames = ['W Campbell Rd', 'N Floyd Rd', 'E Arapaho Rd', 'N Waterview Dr', 'E Main St']

// One projected coordinate system for terrain, labels, pins and vehicle.
// See geo/SOURCES.md for data attribution and the fictional depot.
const Richardson = memo(function Richardson() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <rect x="-75" y="-75" width="830" height="650" fill="#e9eeeb" />
      <path d={parks} fill="#cde7d3" fillRule="evenodd" />
      <path d={creeks} stroke="#b2dbe3" strokeWidth="2.7" fill="none" />
      <path d={lakes} fill="#b2dbe3" fillRule="evenodd" />
      <g stroke="#fff" fill="none">
        <path d={roads.service + access} strokeWidth="2.6" />
        <path d={roads.local} strokeWidth="2.1" />
        <path d={roads.collector} strokeWidth="4.2" />
        <path d={roads.arterial} stroke="#d7dfdb" strokeWidth="8.5" />
        <path d={roads.arterial} strokeWidth="6.1" />
        <path d={roads.ramp} strokeWidth="3.2" />
        <path d={roads.freeway} stroke="#cfd9d6" strokeWidth="10" />
        <path d={roads.freeway} strokeWidth="7.8" />
      </g>
      <g
        fontWeight="500"
        fontSize="13.7"
        textAnchor="middle"
        fill="#71827d"
        stroke="#f8fbfa"
        strokeWidth="3.3"
        paintOrder="stroke"
      >
        {streetNames.map((name) => {
          const [x, y, a] = chart.labels[name]
          return (
            <text key={name} transform={'translate(' + x + ' ' + y + ') rotate(' + a + ')'} y="4.8">
              {name}
            </text>
          )
        })}
      </g>
    </g>
  )
})

const callouts = {
  UPS: [-55, -86, 108],
  FedEx: [29, -21, 142],
  USPS: [75, -8, 132],
  Depot: [-142, 28, 284],
}
const Pin = memo(function Pin({ name, shadow, color }) {
  const [x, y] = chart.stops[name]
  const [dx, dy, w] = callouts[name]
  const garage = name === 'Depot'
  const h = garage ? 51 : 48
  const lead = dx < 0 ? [0, dy < 0 ? dy + h : dy] : [dx, dy + h / 2]
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} data-stop={name}>
      <line x2={lead[0]} y2={lead[1]} stroke="white" strokeWidth="6" />
      <line x2={lead[0]} y2={lead[1]} stroke={color} strokeWidth="2.4" />
      <circle r={garage ? 13 : 11} fill={color} stroke="white" strokeWidth="3" />
      <circle r={garage ? 5.2 : 4} fill="#fff" />
      <g transform={'translate(' + dx + ' ' + dy + ')'}>
        <g className="garage-map-label">
          <rect width={w} height={h} rx="13" fill={garage ? '#112c2d' : 'white'} filter={shadow} />
          {garage ? (
            <path
              d="M15 37V19L28 12L41 19V37H15M20 37V22H36V37M20 27H36M20 32H36"
              strokeWidth="2.4"
              stroke="#fff"
              fill="none"
              strokeLinejoin="round"
            />
          ) : (
            <image
              href={'./images/' + name.toLowerCase() + '.com.png'}
              x="12"
              y="10"
              width="28"
              height="28"
            />
          )}
          <text
            x={garage ? 51 : 49}
            y={garage ? 33 : 32}
            fill={garage ? 'white' : '#102321'}
            fontSize={garage ? 22 : 23}
            letterSpacing="-.5"
            fontWeight={garage ? 570 : 620}
          >
            {garage ? 'Your shipping garage' : name}
          </text>
        </g>
      </g>
    </g>
  )
})

// A small top-down SUV. The local +x axis points down the hood.
function Palisade({ shadow, point: [x, y], angle, color, opacity }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} opacity={opacity} data-vehicle="Palisade">
      <circle r="31" fill={color} opacity=".17" />
      <circle r="26.5" fill="#fff" stroke={color} strokeWidth="2.5" />
      <g transform={'rotate(' + angle + ')'} filter={shadow}>
        <path
          d="M-19 -9 Q-17 -12 -9 -12 L11 -12 Q21 -11 22 -7 V7 Q21 11 11 12 H-9 Q-17 12 -19 9Z"
          fill="#182b36"
          stroke="#0b1b21"
          strokeWidth="1.4"
        />
        <path
          d="M-16 -8L-11 -9V9L-16 8Q-18 0 -16 -8M6 -9L13 -8Q15 0 13 8L6 9Q7 0 6 -9"
          fill="#97bec6"
        />
        <path d="M-8 -7H5V7H-8Z" fill="#445d66" />
        <path d="M-13 -10H7M-13 10H7M-6 -5H4" stroke="#b6ced3" strokeWidth="1.2" />
        <path d="M18 -9L20 -5M18 9L20 5" stroke="#fff7ce" strokeWidth="2.3" />
        <path d="M-18 -9V-4M-18 9V4" stroke="#f17c54" strokeWidth="2" />
        <path d="M9 -11L7 -14M9 11L7 14" stroke="#1a333b" strokeWidth="3" strokeLinecap="round" />
      </g>
    </g>
  )
}

export default function RouteIllustration({ route, progress = 1, preview = false }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const shadow = 'url(#garage-shadow-' + id + ')'
  const car = positionAt(route, progress)
  const stops = new Set(route.legs.map((edge) => edge.to))
  const opacity = Math.min(1, (1 - progress) * 24)
  return (
    <svg
      className="garage-map-art"
      viewBox={chart.viewBox.join(' ')}
      width="100%"
      role="img"
      aria-label={
        'Richardson, Texas. Your shipping garage → ' +
        route.legs.map((leg) => (leg.to === 'Depot' ? 'Your shipping garage' : leg.to)).join(' → ')
      }
    >
      <defs>
        <filter id={'garage-shadow-' + id} x="-30%" y="-55%" width="160%" height="220%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0a2223" floodOpacity=".22" />
        </filter>
      </defs>
      <Richardson />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {route.legs.map((edge, index) => (
          <g key={index}>
            <path d={edge.d} stroke="white" strokeWidth="11" />
            <path
              d={edge.d}
              stroke={routeColor(edge.trip)}
              strokeWidth="6.6"
              strokeDasharray="5 10"
              opacity={preview ? 0.45 : 0.36}
            />
          </g>
        ))}
        {!preview &&
          route.legs
            .slice(0, car.index + 1)
            .map((edge, index) => (
              <path
                key={index}
                d={edge.d}
                stroke={routeColor(edge.trip)}
                strokeWidth={edge.trip % 2 ? 6.4 : 8.8}
                strokeDasharray={
                  index === car.index && car.current < 1
                    ? edge.size * car.current + ' ' + (edge.size + 1)
                    : undefined
                }
              />
            ))}
      </g>
      {Array.from(stops, (stop) => {
        const leg = route.legs.find((edge) => edge.to === stop)
        return (
          <Pin
            key={stop}
            name={stop}
            shadow={shadow}
            color={stop === 'Depot' ? '#112c2d' : routeColor(leg.trip)}
          />
        )
      })}
      {!preview &&
        route.legs.map((edge, index) => {
          const age = (progress - edge.end) * route.legs.length * 2.8
          if (age < 0 || age >= 1) return null
          const [x, y] = chart.stops[edge.to]
          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={15 + age * 31}
              stroke={routeColor(edge.trip)}
              strokeWidth="4"
              opacity={(1 - age) * opacity}
              fill="none"
            />
          )
        })}
      {!preview && opacity > 0 && (
        <Palisade {...car} shadow={shadow} color={routeColor(car.trip)} opacity={opacity} />
      )}
    </svg>
  )
}

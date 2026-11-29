const NODES = [
  [105, 102],
  [233, 146],
  [358, 52],
  [508, 124],
  [638, 56],
  [791, 146],
  [906, 81],
  [1090, 75],
  [1301, 137],
  [145, 210],
  [434, 188],
  [710, 168],
  [975, 196],
  [1129, 254],
]

const ROUTE_A =
  'M-40 180L105 102l128 44 125-94 150 72 130-68 122 90 151-65 115 71 150-77 145 62 151-85'
const ROUTE_B =
  'M0 286l145-76 124 50 165-72 120 42 156-62 126 86 159-58 134 58 151-68 120 34'

export function NetworkBackdrop() {
  return (
    <div className="network" aria-hidden="true">
      <svg viewBox="0 0 1440 390" preserveAspectRatio="none">
        <g>
          <path id="net-route-a" pathLength={1} d={ROUTE_A} />
          <path id="net-route-b" pathLength={1} d={ROUTE_B} />
          <path
            pathLength={1}
            d="M94 14l70 92M233 146l36 114M358 52l76 136M508 124l46 106M638 56l72 112M791 146l45 108M906 81l69 115M1090 75l39 179M1301 137l-41 49"
          />
        </g>
        {NODES.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" />
        ))}
        {/* pacotes de dados viajando pela rede */}
        <g className="packets">
          <circle r="2.6" className="packet-cyan">
            <animateMotion dur="9s" begin="1.6s" repeatCount="indefinite">
              <mpath href="#net-route-a" />
            </animateMotion>
          </circle>
          <circle r="2.2" className="packet-purple">
            <animateMotion dur="11s" begin="3s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
              <mpath href="#net-route-a" />
            </animateMotion>
          </circle>
          <circle r="2.4" className="packet-purple">
            <animateMotion dur="8s" begin="2.2s" repeatCount="indefinite">
              <mpath href="#net-route-b" />
            </animateMotion>
          </circle>
          <circle r="2" className="packet-cyan">
            <animateMotion dur="12s" begin="5s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
              <mpath href="#net-route-b" />
            </animateMotion>
          </circle>
        </g>
      </svg>
    </div>
  )
}

import { For, splitProps, type JSX } from 'solid-js'

const defaultAttributes = {
  xmlns: 'http://www.w3.org/2000/svg',
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': 2,
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
}

function hasA11yProp(props: Record<string, unknown>) {
  for (const prop in props) {
    if (prop.startsWith('aria-') || prop === 'role' || prop === 'title') return true
  }
  return false
}

function mergeClasses(...classes: Array<string | undefined>) {
  return classes
    .filter((className, index, array) => Boolean(className?.trim()) && array.indexOf(className) === index)
    .join(' ')
    .trim()
}

function toCamelCase(value: string) {
  return value.replace(/^([A-Z])|[\s-_]+(\w)/g, (_, p1: string, p2: string) =>
    p2 ? p2.toUpperCase() : p1.toLowerCase(),
  )
}

function toKebabCase(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function toPascalCase(value: string) {
  const camelCase = toCamelCase(value)
  return camelCase.charAt(0).toUpperCase() + camelCase.slice(1)
}

/**
 * 按标签渲染 lucide 的单个 SVG 节点。
 * 不用 Dynamic：水合时 Dynamic 会调用无模板的 getNextElement，registry 对不上就会抛 `t is not a function`。
 */
function SvgShape(props: { tag: string; attrs: Record<string, string> }) {
  const attrs = () => {
    const { key: _key, ...rest } = props.attrs
    return rest
  }

  switch (props.tag) {
    case 'path':
      return <path {...attrs()} />
    case 'polyline':
      return <polyline {...attrs()} />
    case 'polygon':
      return <polygon {...attrs()} />
    case 'line':
      return <line {...attrs()} />
    case 'circle':
      return <circle {...attrs()} />
    case 'ellipse':
      return <ellipse {...attrs()} />
    case 'rect':
      return <rect {...attrs()} />
    default:
      return null
  }
}

type IconProps = {
  color?: string
  size?: string | number
  strokeWidth?: string | number
  children?: JSX.Element
  class?: string
  name?: string
  iconNode?: Array<[string, Record<string, string>]>
  absoluteStrokeWidth?: boolean
} & Record<string, unknown>

/**
 * lucide-solid Icon 的替代实现：用静态 SVG 标签代替 Dynamic，避免水合阶段崩溃。
 */
export default function Icon(props: IconProps) {
  const [localProps, rest] = splitProps(props, [
    'color',
    'size',
    'strokeWidth',
    'children',
    'class',
    'name',
    'iconNode',
    'absoluteStrokeWidth',
  ])
  const size = () => localProps.size ?? defaultAttributes.width
  const strokeWidth = () => {
    const width = Number(localProps.strokeWidth ?? defaultAttributes['stroke-width'])
    if (localProps.absoluteStrokeWidth === true) {
      return (width * 24) / Number(size())
    }
    return width
  }
  const className = mergeClasses(
    'lucide',
    'lucide-icon',
    localProps.name != null ? `lucide-${toKebabCase(toPascalCase(localProps.name))}` : undefined,
    localProps.name != null ? `lucide-${toKebabCase(localProps.name)}` : undefined,
    localProps.class,
  )

  return (
    <svg
      {...defaultAttributes}
      width={size()}
      height={size()}
      stroke={localProps.color ?? defaultAttributes.stroke}
      stroke-width={strokeWidth()}
      class={className}
      aria-hidden={!localProps.children && !hasA11yProp(rest) ? 'true' : undefined}
      {...rest}
    >
      <For each={localProps.iconNode}>
        {([elementName, attrs]) => <SvgShape tag={elementName} attrs={attrs} />}
      </For>
    </svg>
  )
}

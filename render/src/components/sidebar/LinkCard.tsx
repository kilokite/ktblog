import { Folder } from 'lucide-solid'
import './LinkCard.scss'

export default function LinkCard(props: {
  title: string
  description: string
  color?: string
}) {
  return (
    <div class="link-card" style={{ background: props.color ?? '#FF6699' }}>
      <div class="link-card-icon">
        <Folder size={20} fill="currentColor" aria-hidden="true" />
      </div>
      <div class="link-card-content">
        <span class="link-card-title">{props.title}</span>
        <span class="link-card-desc">{props.description}</span>
      </div>
    </div>
  )
}

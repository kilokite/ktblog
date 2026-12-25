import { For, Show, createMemo } from 'solid-js'
import { A } from '@solidjs/router'
import { useSiteConfig } from '../lib/site-config'
import './Footer.scss'

export default function Footer(props: { ref?: (el: HTMLElement) => void }) {
	const siteConfig = useSiteConfig()
	const footer = createMemo(() => siteConfig().renderUi.footer)

	return (
		<footer
			ref={props.ref}
			class="site-footer"
			classList={{ 'site-footer--with-bar': footer().gradientBar.enabled }}
		>
			<Show when={footer().gradientBar.enabled}>
				<div
					class={`footer-gradient-bar footer-gradient-bar--${footer().gradientBar.preset}`}
				/>
			</Show>
			<div class="footer-inner">
				<div class="footer-top">
					<Show
						when={footer().brand.type === 'image' && footer().brand.imageUrl}
						fallback={
							<span
								class="footer-brand-name"
								style={
									footer().brand.color
										? { color: footer().brand.color }
										: undefined
								}
							>
								{footer().brand.text || siteConfig().siteName}
							</span>
						}
					>
						<img
							class="footer-brand-image"
							src={footer().brand.imageUrl}
							alt={siteConfig().siteName}
						/>
					</Show>
					<nav class="footer-links">
						<For each={footer().links}>
							{(link) => (
								<A href={link.href} class="footer-link">
									{link.label}
								</A>
							)}
						</For>
					</nav>
				</div>
				<Show when={siteConfig().footerText}>
					<div class="footer-bottom">
						<p class="footer-text">{siteConfig().footerText}</p>
					</div>
				</Show>
			</div>
		</footer>
	)
}

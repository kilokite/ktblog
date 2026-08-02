import type { RouteSectionProps } from "@solidjs/router";
import { useLocation } from "@solidjs/router";
import { createMemo, Show, Suspense, type ParentProps } from "solid-js";
import { isServer } from "solid-js/web";
import { Transition } from "solid-transition-group";
import Footer from "./components/Footer";
import NavBar from "./components/NavBar";
import { getLayoutConfig } from "./lib/layoutConfig";
import { useSiteConfig } from "./lib/site-config";
import "./App.scss";

function HeroSection() {
	const siteConfig = useSiteConfig();
	const location = useLocation();
	const hero = createMemo(() => siteConfig().renderUi.hero);
	/** 个人页可覆盖背景；未配置时回退到全局 Hero 背景 */
	const backgroundUrl = createMemo(() => {
		if (location.pathname === "/profile") {
			return (
				siteConfig().renderUi.pages.profile.backgroundUrl ||
				hero().backgroundUrl
			);
		}
		return hero().backgroundUrl;
	});
	const accentIndex = createMemo(() =>
		hero().accentText ? hero().title.indexOf(hero().accentText) : -1,
	);

	return (
		<section class="hero">
			<img class="hero-bg" src={backgroundUrl()} alt="" />
			<div class="hero-overlay">
				<div class="hero-title">
					<h1>
						{accentIndex() === -1 ? (
							hero().title
						) : (
							<>
								{hero().title.slice(0, accentIndex())}
								<span
									class="hero-title-accent"
									style={{ color: hero().accentColor }}
								>
									{hero().title.slice(accentIndex(), accentIndex() + hero().accentText.length)}
								</span>
								{hero().title.slice(accentIndex() + hero().accentText.length)}
							</>
						)}
					</h1>
					<p>{hero().subtitle}</p>
				</div>
			</div>
		</section>
	);
}

/**
 * 页面主内容区；客户端用 Transition 做路由切换动画。
 * 以 pathname 作为 keyed 条件，确保同组件不同参数（如标签/分类互切）也会卸载并重挂载，从而触发过渡。
 */
function PageContent(props: ParentProps) {
	const location = useLocation();

	return (
		<div class="page-content">
			<Suspense>
				{isServer ? (
					props.children
				) : (
					<Transition name="fade" mode="outin">
						<Show when={location.pathname} keyed>
							{props.children}
						</Show>
					</Transition>
				)}
			</Suspense>
		</div>
	);
}

export default function App(props: RouteSectionProps) {
	const location = useLocation();
	const config = createMemo(() => getLayoutConfig(location.pathname));

	return (
		<div class={config().className}>
			<NavBar />
			<HeroSection />
			<PageContent>{props.children}</PageContent>
			<Footer />
		</div>
	);
}

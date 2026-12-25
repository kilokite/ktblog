import type { RouteSectionProps } from "@solidjs/router";
import { useLocation } from "@solidjs/router";
import {
	createEffect,
	createMemo,
	createSignal,
	on,
	onCleanup,
	Show,
	Suspense,
	type ParentProps,
} from "solid-js";
import Footer from "./components/Footer";
import NavBar from "./components/NavBar";
import Sidebar from "./components/sidebar/Sidebar";
import { getLayoutConfig } from "./lib/layoutConfig";
import {
	APPLE_FLUID,
	prefersReducedMotion,
	usePageTransition,
} from "./lib/page-transition";
import { PostAsideProvider } from "./lib/post-aside";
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

	// 仅在客户端切换不同 Hero 背景图时做交叉淡入淡出，SSR 与首屏水合时始终为 null
	const [prevBg, setPrevBg] = createSignal<string | null>(null);
	let currentImg: HTMLImageElement | undefined;
	let bgAnim: Animation | null = null;

	createEffect(
		on(
			backgroundUrl,
			(next, prev) => {
				if (!prev || next === prev || prefersReducedMotion()) return;
				bgAnim?.cancel();
				setPrevBg(prev);
				if (currentImg && typeof currentImg.animate === "function") {
					bgAnim = currentImg.animate([{ opacity: 0 }, { opacity: 1 }], {
						duration: 500,
						easing: APPLE_FLUID,
					});
					const finish = () => {
						bgAnim = null;
						setPrevBg(null);
					};
					bgAnim.onfinish = finish;
					bgAnim.oncancel = finish;
				} else {
					setPrevBg(null);
				}
			},
			{ defer: true },
		),
	);
	onCleanup(() => bgAnim?.cancel());

	return (
		<section class="hero">
			<Show when={prevBg()}>
				{(src) => <img class="hero-bg hero-bg--prev" src={src()} alt="" />}
			</Show>
			<img class="hero-bg" ref={currentImg} src={backgroundUrl()} alt="" />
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
									{hero().title.slice(
										accentIndex(),
										accentIndex() + hero().accentText.length,
									)}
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
 * 页面主内容区；主站页面共用持久化的 .site-grid + <Sidebar />，
 * 切页动效仅作用于左侧主栏（或个人页主舞台），侧栏卡片由 Sidebar 自行做独立进出场与 FLIP 补位。
 */
function PageContent(
	props: ParentProps<{
		hasSidebar: boolean;
		getFooter: () => HTMLElement | undefined;
	}>,
) {
	let mainWrapEl: HTMLDivElement | undefined;
	let mainEl: HTMLDivElement | undefined;
	let stageEl: HTMLDivElement | undefined;
	usePageTransition(
		() => (props.hasSidebar ? mainEl : stageEl),
		() => (props.hasSidebar ? mainWrapEl : undefined),
		props.getFooter,
	);

	return (
		<div class="page-content">
			<Show
				when={props.hasSidebar}
				fallback={
					<div class="page-stage" ref={stageEl}>
						<Suspense>{props.children}</Suspense>
					</div>
				}
			>
				<div class="site-grid">
					<div class="site-main-wrap" ref={mainWrapEl}>
						<div class="site-main" ref={mainEl}>
							<Suspense>{props.children}</Suspense>
						</div>
					</div>
					<Sidebar />
				</div>
			</Show>
		</div>
	);
}

export default function App(props: RouteSectionProps) {
	const location = useLocation();
	const config = createMemo(() => getLayoutConfig(location.pathname));
	const hasSidebar = createMemo(() => location.pathname !== "/profile");
	let footerEl: HTMLElement | undefined;

	return (
		<PostAsideProvider>
			<div class={`app-shell ${config().className}`}>
				<NavBar />
				<HeroSection />
				<PageContent
					hasSidebar={hasSidebar()}
					getFooter={() => footerEl}
				>
					{props.children}
				</PageContent>
				<Footer
					ref={(el) => {
						footerEl = el;
					}}
				/>
			</div>
		</PostAsideProvider>
	);
}

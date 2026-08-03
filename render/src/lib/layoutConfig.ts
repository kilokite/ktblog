export interface LayoutConfig {
	className: string;
}

const LAYOUT_CONFIGS: Record<string, LayoutConfig> = {
	"/":           { className: "layout-default" },
	"/post/:slug": { className: "layout-detail" },
	"/archive":    { className: "layout-default" },
	"/profile":    { className: "layout-profile" },
	"/friends":    { className: "layout-compact" },
};

const DEFAULT_CONFIG: LayoutConfig = { className: "layout-default" };

// 分类/标签等列表页：背景更矮、标题靠左的紧凑 hero
const COMPACT_CONFIG: LayoutConfig = { className: "layout-compact" };

export function getLayoutConfig(pathname: string): LayoutConfig {
	if (pathname in LAYOUT_CONFIGS) return LAYOUT_CONFIGS[pathname];
	if (pathname.startsWith("/post/")) return LAYOUT_CONFIGS["/post/:slug"];
	if (
		pathname.startsWith("/tag/")
		|| pathname.startsWith("/category/")
		|| pathname.startsWith("/series/")
	) {
		return COMPACT_CONFIG;
	}
	return DEFAULT_CONFIG;
}
